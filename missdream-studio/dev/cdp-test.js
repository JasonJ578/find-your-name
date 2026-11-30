/* 开发自检 v3：锁定布局、帖子增删、内联转发/评论、3 页与导出。
 * 用法：node dev/cdp-test.js <port>
 */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const PORT = process.argv[2] || '9234';
const ROOT = path.join(__dirname, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];

function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail === undefined ? '' : ' :: ' + detail));
}

async function getTarget() {
  const t0 = Date.now();
  while (Date.now() - t0 < 12000) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json();
      const page = list.find((t) => t.type === 'page' && t.url.indexOf('index.html') >= 0) || list.find((t) => t.type === 'page');
      if (page && page.webSocketDebuggerUrl) return page;
    } catch (e) {}
    await sleep(300);
  }
  throw new Error('Chrome DevTools endpoint not ready');
}

(async () => {
  const target = await getTarget();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res);
    ws.addEventListener('error', rej);
  });

  let msgId = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    let msg;
    try {
      msg = JSON.parse(ev.data);
    } catch (e) {
      return;
    }
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message));
      else p.resolve(msg.result);
    }
  });

  function send(method, params) {
    return new Promise((resolve, reject) => {
      const id = ++msgId;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params: params || {} }));
    });
  }

  async function evalJS(expression) {
    const r = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
      userGesture: true,
    });
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error((d.exception && d.exception.description) || d.text || 'evaluate failed');
    }
    return r.result.value;
  }

  async function waitFor(expr, timeout) {
    const t0 = Date.now();
    const limit = timeout || 10000;
    while (Date.now() - t0 < limit) {
      try {
        if (await evalJS(expr)) return true;
      } catch (e) {}
      await sleep(250);
    }
    throw new Error('timeout waiting for: ' + expr);
  }

  async function shot(file) {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  }

  async function pvTitle() {
    return evalJS("document.getElementById('pvFrame').contentDocument.title");
  }
  async function pvHas(sel) {
    return evalJS(
      "!!document.getElementById('pvFrame').contentDocument.querySelector(" + JSON.stringify(sel) + ")"
    );
  }
  async function pvHidden(sel) {
    return evalJS(
      "(function(){var d=document.getElementById('pvFrame').contentDocument;var el=d.querySelector(" +
        JSON.stringify(sel) +
        ");return el?el.hidden:null;})()"
    );
  }
  async function pvClick(sel) {
    return evalJS(`(function(){
      var d = document.getElementById('pvFrame').contentDocument;
      var el = d.querySelector(${JSON.stringify(sel)});
      if (!el) return false;
      el.click();
      return true;
    })()`);
  }

  await send('Page.enable');
  await send('Runtime.enable');

  await waitFor(
    "document.querySelectorAll('[data-pal]').length >= 10 && document.getElementById('stage').__md.root.querySelectorAll('.md-node').length > 0",
    15000
  );
  await sleep(700);

  /* ---------- 初始状态 ---------- */
  check('初始渲染', true);
  const tabs = await evalJS("document.querySelectorAll('[data-tab]').length");
  check('3 个页面标签', tabs === 3, 'tabs=' + tabs);
  const status0 = await evalJS("document.getElementById('statusLeft').textContent");
  check('首页 9 个组件', /9 个组件/.test(status0), status0);
  const bootErr = await evalJS("window.__bootErrors ? window.__bootErrors.join(' | ') : ''");
  check('启动无脚本错误', !bootErr, bootErr);
  const marks = await evalJS("document.getElementById('stage').__md.root.querySelectorAll('.md-region-mark').length");
  check('红框标注数量', marks === 11, 'marks=' + marks);

  /* ---------- 组件库 ---------- */
  const groups = await evalJS("document.querySelectorAll('.pal-group').length");
  check('一级分组 3 个', groups === 3, 'groups=' + groups);
  const topName = await evalJS("(document.querySelector('[data-pal=\"header\"] .pal-name') || {}).textContent || ''");
  check('二级名称为“顶栏”', topName === '顶栏', topName);
  await evalJS("document.querySelector('[data-group-toggle=\"微界\"]').click(); true");
  await sleep(150);
  let collapsed = await evalJS("document.querySelector('.pal-group[data-group=\"微界\"]').classList.contains('collapsed')");
  check('一级分组可折叠', collapsed);
  await evalJS("document.querySelector('[data-group-toggle=\"微界\"]').click(); true");
  await sleep(150);
  collapsed = await evalJS("document.querySelector('.pal-group[data-group=\"微界\"]').classList.contains('collapsed')");
  check('一级分组可展开', !collapsed);

  /* ---------- 干净导出样例 ---------- */
  const sample = await evalJS("MD.Exporter.buildGameHTML(MD.Store.get(), 'p1')");
  const samplePath = path.join(ROOT, '示例导出-微界.html');
  fs.writeFileSync(samplePath, sample);
  check(
    '生成独立导出样例',
    sample.length > 30000 && sample.indexOf('"flow"') >= 0 && sample.indexOf('"toggle"') >= 0 && sample.indexOf('md-search-overlay') >= 0,
    'bytes=' + sample.length
  );
  await shot(path.join(__dirname, 'shot-editor.png'));

  /* ---------- 悬停帖子工具 ---------- */
  const postPoint = await evalJS(`(function(){
    var el = document.getElementById('stage').__md.root.querySelector('.md-node[data-type="post"]');
    if (!el) return null;
    var r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (postPoint) {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: postPoint.x, y: postPoint.y });
    await sleep(250);
  }
  const toolsDisplay = await evalJS(`(function(){
    var t = document.getElementById('stage').__md.root.querySelector('.md-node[data-type="post"] .md-post-tools');
    return t ? getComputedStyle(t).display : 'missing';
  })()`);
  check('悬停帖子出现工具', toolsDisplay === 'flex', toolsDisplay);
  await shot(path.join(__dirname, 'shot-post-tools.png'));

  /* ---------- 锁定：不可拖动 ---------- */
  const before = await evalJS(`(function(){
    var el = document.getElementById('stage').__md.root.querySelector('.md-node[data-type="post"]');
    return { left: el.style.left, top: el.style.top };
  })()`);
  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var node = root.querySelector('.md-node[data-type="post"]');
    var t = node.querySelector('.wj-post-text');
    var r = t.getBoundingClientRect();
    t.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 21, pointerType: 'mouse',
      clientX: r.left + 20, clientY: r.top + 10, screenX: r.left + 20, screenY: r.top + 10
    }));
    window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 21, pointerType: 'mouse', screenX: r.left + 180, screenY: r.top + 120 }));
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 21, pointerType: 'mouse' }));
    return true;
  })()`);
  await sleep(350);
  const after = await evalJS(`(function(){
    var el = document.getElementById('stage').__md.root.querySelector('.md-node[data-type="post"]');
    return { left: el.style.left, top: el.style.top };
  })()`);
  check('组件锁定不可拖动', before.left === after.left && before.top === after.top, before.left + ',' + before.top + ' -> ' + after.left + ',' + after.top);
  const geomFields = await evalJS("document.querySelectorAll('#inspector [data-geom]').length");
  check('检查器无位置尺寸输入', geomFields === 0, 'geom=' + geomFields);

  /* ---------- 帖子卡增加 / 删除 ---------- */
  const count0 = await evalJS("document.getElementById('stage').__md.root.querySelectorAll('.md-node[data-type=\"post\"]').length");
  await evalJS("(function(){var b=document.getElementById('stage').__md.root.querySelector('.md-node[data-type=\"post\"] [data-post-add]');if(!b)return false;b.click();return true;})()");
  await sleep(500);
  const count1 = await evalJS("document.getElementById('stage').__md.root.querySelectorAll('.md-node[data-type=\"post\"]').length");
  check('帖子卡下方增加帖子', count1 === count0 + 1, count0 + ' -> ' + count1);
  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var nodes = Array.prototype.slice.call(root.querySelectorAll('.md-node[data-type="post"]'));
    var n = nodes.filter(function (x) { return x.innerText.indexOf('在这里写一条新帖子') >= 0; })[0];
    if (!n) return false;
    var b = n.querySelector('[data-post-del]');
    if (!b) return false;
    b.click();
    return true;
  })()`);
  await sleep(500);
  const count2 = await evalJS("document.getElementById('stage').__md.root.querySelectorAll('.md-node[data-type=\"post\"]').length");
  check('删除帖子卡', count2 === count0, count2 + ' posts');

  /* ---------- 编辑器内联评论/转发 ---------- */
  const topBefore = await evalJS(`(function(){
    var nodes = document.getElementById('stage').__md.root.querySelectorAll('.md-node[data-type="post"]');
    return nodes[1] ? nodes[1].style.top : '';
  })()`);
  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var post = root.querySelector('.md-node[data-type="post"]');
    var el = post.querySelector('[data-region="comment"]');
    var r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 22, pointerType: 'mouse',
      clientX: r.left + 10, clientY: r.top + 10, screenX: r.left + 10, screenY: r.top + 10
    }));
    return true;
  })()`);
  await sleep(500);
  const panelVisible = await evalJS(`(function(){
    var p = document.getElementById('stage').__md.root.querySelector('.md-node[data-type="post"] [data-panel="comment"]');
    return p ? !p.hidden : false;
  })()`);
  const topAfter = await evalJS(`(function(){
    var nodes = document.getElementById('stage').__md.root.querySelectorAll('.md-node[data-type="post"]');
    return nodes[1] ? nodes[1].style.top : '';
  })()`);
  check('编辑器点评论展开列表', panelVisible);
  check('展开后下方帖子下移', parseFloat(topAfter) > parseFloat(topBefore), topBefore + ' -> ' + topAfter);
  const openRegion = await evalJS("(document.querySelector('#inspector .region-card.open b') || {}).textContent || ''");
  check('检查器打开评论区域', openRegion === '评论', openRegion);
  await shot(path.join(__dirname, 'shot-panel.png'));
  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var post = root.querySelector('.md-node[data-type="post"]');
    var el = post.querySelector('[data-region="repost"]');
    var r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 23, pointerType: 'mouse',
      clientX: r.left + 10, clientY: r.top + 10, screenX: r.left + 10, screenY: r.top + 10
    }));
    return true;
  })()`);
  await sleep(400);
  const repostPanel = await evalJS(`(function(){
    var post = document.getElementById('stage').__md.root.querySelector('.md-node[data-type="post"]');
    return { repost: !post.querySelector('[data-panel="repost"]').hidden, comment: !post.querySelector('[data-panel="comment"]').hidden };
  })()`);
  check('编辑器点转发切换为转发列表', repostPanel.repost && !repostPanel.comment, JSON.stringify(repostPanel));

  /* ---------- 试玩预览 ---------- */
  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1000);
  check('打开试玩预览', await evalJS("!document.getElementById('previewOverlay').hidden"));
  check('预览首页标题', (await pvTitle()) === '首页', await pvTitle());

  await pvClick('.wj-post-text');
  await sleep(300);
  check('点非红框正文不跳转', (await pvTitle()) === '首页', await pvTitle());

  await pvClick('[data-region="comment"]');
  await sleep(450);
  check('试玩点评论展开下方列表', (await pvHidden('[data-panel="comment"]')) === false);
  check('展开列表不跳转页面', (await pvTitle()) === '首页', await pvTitle());
  await shot(path.join(__dirname, 'shot-preview.png'));

  await pvClick('[data-region="repost"]');
  await sleep(400);
  check('试玩点转发切换为转发列表', (await pvHidden('[data-panel="repost"]')) === false && (await pvHidden('[data-panel="comment"]')) === true);

  await pvClick('[data-region="avatar"]');
  await sleep(400);
  check('头像进入个人主页', (await pvTitle()) === '个人主页', await pvTitle());
  check('个人主页头部渲染', await pvHas('.wj-profile'));

  await pvClick('.wj-post-media');
  await sleep(400);
  check('个人主页图片放大', await pvHas('#md-lightbox'));
  await evalJS("(function(){var d=document.getElementById('pvFrame').contentDocument;var b=d.querySelector('.md-lightbox-close');if(b)b.click();return true;})()");
  await sleep(250);

  await pvClick('[data-region="searchMine"]');
  await sleep(350);
  check('打开“搜索我的微博”', await pvHas('#md-search-input'));
  await evalJS(`(function(){
    var d = document.getElementById('pvFrame').contentDocument;
    var i = d.getElementById('md-search-input');
    if (!i) return false;
    i.value = '捕梦网';
    i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    return true;
  })()`);
  await sleep(500);
  check('搜索关键词跳热搜页', (await pvTitle()) === '热搜词条', await pvTitle());
  check('热搜词条头渲染', await pvHas('.wj-topic'));

  await pvClick('[data-region="logo"]');
  await sleep(400);
  await pvClick('[data-region="item.0"]');
  await sleep(400);
  check('点热搜条目进词条页', (await pvTitle()) === '热搜词条', await pvTitle());
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(250);

  /* ---------- 导出构建 ---------- */
  const info = await evalJS("(function(){var h=MD.Exporter.buildGameHTML(MD.Store.get(),'p1');return {len:h.length,flow:h.indexOf('\"flow\"')>=0,toggle:h.indexOf('togglePanel')>=0,lightbox:h.indexOf('md-lightbox')>=0};})()");
  check('导出包含自动排版/内联列表/放大', info.len > 30000 && info.flow && info.toggle && info.lightbox, JSON.stringify(info));

  /* ---------- 独立导出文件 ---------- */
  const sampleUrl = pathToFileURL(samplePath).href;
  await send('Page.navigate', { url: sampleUrl });
  await sleep(1400);
  const standalonePosts = await evalJS("document.querySelectorAll('.wj-post').length");
  const standaloneHot = await evalJS("document.querySelectorAll('.md-hot').length");
  check('独立导出可打开', standalonePosts === 3 && standaloneHot === 11, 'posts=' + standalonePosts + ' hot=' + standaloneHot);
  const topS0 = await evalJS("(function(){var n=document.querySelectorAll('#game .md-node[data-type=\"post\"]');return n[1]?n[1].style.top:'';})()");
  await evalJS("(function(){var el=document.querySelector('[data-region=\"comment\"]');if(el)el.click();return true;})()");
  await sleep(500);
  const panelStandalone = await evalJS("(function(){var p=document.querySelector('[data-panel=\"comment\"]');return p?!p.hidden:false;})()");
  const topS1 = await evalJS("(function(){var n=document.querySelectorAll('#game .md-node[data-type=\"post\"]');return n[1]?n[1].style.top:'';})()");
  check('独立导出点评论展开列表', panelStandalone);
  check('独立导出展开后下方帖子下移', parseFloat(topS1) > parseFloat(topS0), topS0 + ' -> ' + topS1);
  await shot(path.join(__dirname, 'shot-standalone.png'));

  const failed = results.filter((r) => !r.ok);
  console.log('\nRESULT ' + (failed.length ? 'FAIL' : 'OK') + ' total=' + results.length + ' failed=' + failed.length);
  ws.close();
  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.error('SELFTEST ERROR: ' + (e && e.stack ? e.stack : e));
  process.exit(2);
});
