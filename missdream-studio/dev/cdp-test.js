/* 开发自检 v4：详情页同步、页面栏改名/排序、插入到选中之后、无红框、无 Demo。
 * 用法：node dev/cdp-test.js <port>
 */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const PORT = process.argv[2] || '9237';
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
    return evalJS("!!document.getElementById('pvFrame').contentDocument.querySelector(" + JSON.stringify(sel) + ")");
  }
  async function pvHidden(sel) {
    return evalJS(
      "(function(){var d=document.getElementById('pvFrame').contentDocument;var el=d.querySelector(" +
        JSON.stringify(sel) + ");return el?el.hidden:null;})()"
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
  await sleep(800);

  /* ---------- 初始结构 ---------- */
  check('初始渲染', true);
  const tabs = await evalJS("document.querySelectorAll('[data-tab]').length");
  check('9 个页面标签（3 主 + 6 详情）', tabs === 9, 'tabs=' + tabs);
  const pages = await evalJS("MD.Store.get().pages.length");
  check('工程共 14 页（微界 9 + 噼哩 4 + 官网 1）', pages === 14, 'pages=' + pages);
  const status0 = await evalJS("document.getElementById('statusLeft').textContent");
  check('首页 9 个组件', /9 个组件/.test(status0), status0);
  const bootErr = await evalJS("window.__bootErrors ? window.__bootErrors.join(' | ') : ''");
  check('启动无脚本错误', !bootErr, bootErr);
  const noDemo = await evalJS("document.body.innerText.indexOf('DEMO') < 0");
  check('去掉 Demo 标识', noDemo);
  const noMarks = await evalJS("document.querySelectorAll('.md-region-mark').length === 0 && !document.getElementById('btnMarks')");
  check('编辑时不显示红框', noMarks);
  const topName = await evalJS("(document.querySelector('[data-pal=\"header\"] .pal-name') || {}).textContent || ''");
  check('二级名称为“顶栏”', topName === '顶栏', topName);
  const detailName = await evalJS("(document.querySelector('[data-tab]') && Array.from(document.querySelectorAll('[data-tab]')).map(x=>x.textContent).filter(t=>t.indexOf('详情')===0)[0]) || ''");
  check('存在独立详情页标签', detailName.indexOf('详情') === 0, detailName);

  /* ---------- 干净导出样例 ---------- */
  const sample = await evalJS("MD.Exporter.buildGameHTML(MD.Store.get(), 'p1')");
  const samplePath = path.join(ROOT, '示例导出-微界.html');
  fs.writeFileSync(samplePath, sample);
  check(
    '生成独立导出样例',
    sample.length > 50000 && sample.indexOf('"flow"') >= 0 && sample.indexOf('togglePanel') >= 0 && sample.indexOf('详情 · 林晚') >= 0,
    'bytes=' + sample.length
  );
  await shot(path.join(__dirname, 'shot-editor.png'));

  /* ---------- 两种编辑模式同步 ---------- */
  const ids = await evalJS(`(function(){
    var s = MD.Store.get();
    var p1 = s.pages.find(function(p){return p.id==='p1';});
    var post = p1.nodes.find(function(n){return n.type==='post';});
    var detail = s.pages.find(function(p){return (p.nodes||[]).some(function(n){return n.type==='post'&&n.refId===post.id;});});
    return { post: post.id, detail: detail ? detail.id : '' };
  })()`);
  check('找到源帖子与详情页', !!ids.post && !!ids.detail, JSON.stringify(ids));

  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var node = root.querySelector('.md-node[data-node-id="${ids.post}"]');
    var t = node.querySelector('.wj-post-text');
    var r = t.getBoundingClientRect();
    t.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 41, pointerType: 'mouse',
      clientX: r.left + 10, clientY: r.top + 10, screenX: r.left + 10, screenY: r.top + 10
    }));
    return true;
  })()`);
  await sleep(300);
  await evalJS(`(function(){
    var i = document.querySelector('#inspector [data-path="commentList.0.content"]');
    if (!i) return false;
    i.focus();
    i.value = '同步测试A';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(500);
  await evalJS(`document.querySelector('[data-tab="${ids.detail}"]').click(); true`);
  await sleep(800);
  const detailPanel = await evalJS(`(function(){
    var p = document.getElementById('stage').__md.root.querySelector('[data-panel="comment"]');
    return p ? { hidden: p.hidden, text: p.innerText } : null;
  })()`);
  check('详情页默认展开评论', detailPanel && detailPanel.hidden === false, detailPanel ? 'hidden=' + detailPanel.hidden : 'missing');
  check('首页改评论同步到详情页', detailPanel && detailPanel.text.indexOf('同步测试A') >= 0);
  await shot(path.join(__dirname, 'shot-detail.png'));

  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var node = root.querySelector('.md-node[data-type="post"]');
    var t = node.querySelector('.wj-post-text');
    var r = t.getBoundingClientRect();
    t.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 42, pointerType: 'mouse',
      clientX: r.left + 10, clientY: r.top + 10, screenX: r.left + 10, screenY: r.top + 10
    }));
    return true;
  })()`);
  await sleep(300);
  await evalJS(`(function(){
    var i = document.querySelector('#inspector [data-path="content"]');
    if (!i) return false;
    i.focus();
    i.value = '详情页修改B';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(500);
  await evalJS("document.querySelector('[data-tab=\"p1\"]').click(); true");
  await sleep(700);
  const feedSynced = await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var node = root.querySelector('.md-node[data-node-id="${ids.post}"]');
    return node ? node.innerText.indexOf('详情页修改B') >= 0 : false;
  })()`);
  check('详情页改正文同步回首页', feedSynced);

  /* ---------- 页面栏重命名 ---------- */
  await evalJS("window.prompt = function(){ return '改名测试'; }; true");
  const p1Rect = await evalJS(`(function(){
    var b = document.querySelector('[data-tab="p1"]');
    var r = b.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: p1Rect.x, y: p1Rect.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p1Rect.x, y: p1Rect.y, button: 'left', clickCount: 1 });
  await sleep(120);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: p1Rect.x, y: p1Rect.y, button: 'left', clickCount: 2 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p1Rect.x, y: p1Rect.y, button: 'left', clickCount: 2 });
  await sleep(500);
  const renamed = await evalJS("(document.querySelector('[data-tab=\"p1\"]') || {}).textContent || ''");
  check('双击页面标签重命名', renamed === '改名测试', renamed);

  /* ---------- 页面栏拖拽排序 ---------- */
  await evalJS(`(function(){
    var from = document.querySelector('[data-tab="p1"]');
    var to = document.querySelector('[data-tab="p3"]');
    if (!from || !to) return false;
    var dt = new DataTransfer();
    from.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
    var r = to.getBoundingClientRect();
    to.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.right - 2, clientY: r.top + 5 }));
    to.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.right - 2, clientY: r.top + 5 }));
    return true;
  })()`);
  await sleep(600);
  const order = await evalJS("MD.Store.get().pages.slice(0, 3).map(function(p){return p.id;})");
  check('拖拽页面标签改变顺序', order[0] === 'p3' && order[1] === 'p1', JSON.stringify(order));

  /* ---------- 插入到选中之后 ---------- */
  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var node = root.querySelector('.md-node[data-type="composer"]');
    if (!node) return false;
    var t = node.querySelector('.wj-composer');
    var r = t.getBoundingClientRect();
    t.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 43, pointerType: 'mouse',
      clientX: r.left + 10, clientY: r.top + 10, screenX: r.left + 10, screenY: r.top + 10
    }));
    return true;
  })()`);
  await sleep(300);
  await evalJS("document.getElementById('insertAfter').checked = true; true");
  await evalJS("document.querySelector('[data-pal=\"text\"]').click(); true");
  await sleep(600);
  const insertedAfter = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='p1';});
    var composer = p.nodes.find(function(n){return n.type==='composer';});
    var ci = p.nodes.indexOf(composer);
    var newText = p.nodes.find(function(n){return n.type==='text' && String((n.props||{}).content||'').indexOf('在这里写一段文字')>=0;});
    return newText ? p.nodes.indexOf(newText) === ci + 1 : false;
  })()`);
  check('插入到选中组件之后', insertedAfter);

  /* ---------- 帖子增删 + 详情页联动 ---------- */
  const count0 = await evalJS("MD.Store.get().pages.length");
  const posts0 = await evalJS("document.getElementById('stage').__md.root.querySelectorAll('.md-node[data-type=\"post\"]').length");
  await evalJS("(function(){var b=document.getElementById('stage').__md.root.querySelector('.md-node[data-type=\"post\"] [data-post-add]');if(!b)return false;b.click();return true;})()");
  await sleep(700);
  const count1 = await evalJS("MD.Store.get().pages.length");
  const posts1 = await evalJS("document.getElementById('stage').__md.root.querySelectorAll('.md-node[data-type=\"post\"]').length");
  check('增加帖子同时新增详情页', posts1 === posts0 + 1 && count1 === count0 + 1, posts0 + '/' + count0 + ' -> ' + posts1 + '/' + count1);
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
  await sleep(700);
  const count2 = await evalJS("MD.Store.get().pages.length");
  const posts2 = await evalJS("document.getElementById('stage').__md.root.querySelectorAll('.md-node[data-type=\"post\"]').length");
  check('删除帖子同时删除详情页', posts2 === posts0 && count2 === count0, posts2 + '/' + count2);

  /* ---------- 试玩：详情页入口与内联 ---------- */
  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1000);
  check('打开试玩预览', await evalJS("!document.getElementById('previewOverlay').hidden"));
  await pvClick('.wj-post-text');
  await sleep(250);
  check('点正文不跳转', (await pvTitle()) === '改名测试', await pvTitle());
  await pvClick('[data-region="comment"]');
  await sleep(400);
  check('点评论展开列表', (await pvHidden('[data-panel="comment"]')) === false);
  await pvClick('[data-region="detail"]');
  await sleep(500);
  check('点“···”进入详情页', (await pvTitle()).indexOf('详情 · 林晚') === 0, await pvTitle());
  check('详情页默认展开评论', (await pvHidden('[data-panel="comment"]')) === false);
  check('详情页显示同步后的正文', (await pvHas('.wj-post-text')) && (await evalJS("document.getElementById('pvFrame').contentDocument.querySelector('.wj-post-text').innerText.indexOf('详情页修改B')>=0")));
  await shot(path.join(__dirname, 'shot-preview-detail.png'));
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(250);

  /* ---------- 超话：正文首行徽章、自动卡片、详情同步、富文本、导出跳转 ---------- */
  await evalJS("document.querySelector('[data-tab-add]').click(); true");
  await sleep(700);
  const stPage = await evalJS("MD.Store.get().pages[MD.Store.get().pages.length - 1].id");
  const stPageName = await evalJS("MD.Store.get().pages[MD.Store.get().pages.length - 1].name");
  check('新建超话页', !!stPage, stPage + ' / ' + stPageName);

  await evalJS("document.querySelector('[data-pal=\"supertopicHeader\"]').click(); true");
  await sleep(600);
  const stHead = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='${stPage}';});
    return p ? p.nodes.filter(function(n){return n.type==='supertopicHeader';}).length : -1;
  })()`);
  check('新增“超话头”组件', stHead === 1, 'count=' + stHead);

  await evalJS("document.querySelector('[data-tab=\"p1\"]').click(); true");
  await sleep(600);
  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var node = root.querySelector('.md-node[data-node-id="${ids.post}"]');
    var t = node.querySelector('.wj-post-text');
    var r = t.getBoundingClientRect();
    t.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 51, pointerType: 'mouse',
      clientX: r.left + 10, clientY: r.top + 10, screenX: r.left + 10, screenY: r.top + 10
    }));
    return true;
  })()`);
  await sleep(300);
  await evalJS(`(function(){
    var i = document.querySelector('#inspector [data-path="supertopic"]');
    if (!i) return false;
    i.focus();
    i.value = '捕梦网';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(300);
  await evalJS(`(function(){
    var sel = document.querySelector('#inspector [data-path="supertopicPage"]');
    if (!sel) return false;
    sel.value = '${stPage}';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await sleep(800);
  const stState = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='p1';});
    var post = p.nodes.find(function(n){return n.id==='${ids.post}';});
    return { name: post.props.supertopic, page: post.props.supertopicPage, act: JSON.stringify(post.regionActions.supertopic || null) };
  })()`);
  check('帖子写入超话名 / 超话页面', stState.name === '捕梦网' && stState.page === stPage, JSON.stringify(stState));
  check('自动生成 goto 区域动作', stState.act.indexOf('"goto"') >= 0, stState.act);

  const badgeInfo = await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var node = root.querySelector('.md-node[data-node-id="${ids.post}"]');
    var line = node.querySelector('.wj-post-text > .wj-supertopic-line');
    var badge = line ? line.querySelector('.wj-supertopic') : null;
    var timeBadge = node.querySelector('.wj-post-head .wj-supertopic');
    return {
      text: badge ? badge.textContent : '',
      first: line ? node.querySelector('.wj-post-text').firstElementChild === line : false,
      timeBadge: !!timeBadge
    };
  })()`);
  check('徽章在正文第一行', badgeInfo.first && badgeInfo.text === '#捕梦网#', JSON.stringify(badgeInfo));
  check('时间行不再显示徽章', badgeInfo.timeBadge === false);

  await sleep(600);
  const autoCard = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='${stPage}';});
    if (!p) return null;
    var card = p.nodes.filter(function(n){return n.type==='post' && n.refId==='${ids.post}' && n.autoSupertopic;})[0];
    return card ? { id: card.id } : null;
  })()`);
  check('超话页自动出现绑定帖子', !!autoCard, autoCard ? autoCard.id : 'none');

  await evalJS(`(function(){
    var i = document.querySelector('#inspector [data-path="supertopic"]');
    i.focus(); i.value = '';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(800);
  const afterClear = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='${stPage}';});
    var root = document.getElementById('stage').__md.root;
    return {
      page: !!p,
      cards: p ? p.nodes.filter(function(n){return n.autoSupertopic;}).length : -1,
      head: p ? p.nodes.filter(function(n){return n.type==='supertopicHeader';}).length : -1,
      badge: !!root.querySelector('.wj-supertopic')
    };
  })()`);
  check('清空超话后卡片移除、页面与组件保留', afterClear.page && afterClear.cards === 0 && afterClear.head === 1 && afterClear.badge === false, JSON.stringify(afterClear));

  await evalJS(`(function(){
    var i = document.querySelector('#inspector [data-path="supertopic"]');
    i.focus(); i.value = '捕梦网';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(250);
  await evalJS(`(function(){
    var sel = document.querySelector('#inspector [data-path="supertopicPage"]');
    sel.value = '${stPage}';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await sleep(800);
  const restored = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='${stPage}';});
    return p ? p.nodes.filter(function(n){return n.autoSupertopic;}).length : -1;
  })()`);
  check('重新挂上后卡片恢复', restored === 1, 'cards=' + restored);

  /* 删帖只删卡片、不删超话页 */
  await evalJS("(function(){var b=document.getElementById('stage').__md.root.querySelector('.md-node[data-type=\"post\"] [data-post-add]');if(!b)return false;b.click();return true;})()");
  await sleep(800);
  const tempPost = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='p1';});
    var n = p.nodes.filter(function(x){return x.type==='post' && String((x.props||{}).content||'').indexOf('在这里写一条新帖子')>=0;})[0];
    return n ? n.id : '';
  })()`);
  check('已加一张临时帖子', !!tempPost, tempPost);
  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var n = root.querySelector('.md-node[data-node-id="${tempPost}"]');
    var t = n.querySelector('.wj-post-text');
    var r = t.getBoundingClientRect();
    t.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 61, pointerType: 'mouse',
      clientX: r.left + 10, clientY: r.top + 10, screenX: r.left + 10, screenY: r.top + 10
    }));
    return true;
  })()`);
  await sleep(300);
  await evalJS(`(function(){
    var i = document.querySelector('#inspector [data-path="supertopic"]');
    i.focus(); i.value = '捕梦网';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(250);
  await evalJS(`(function(){
    var sel = document.querySelector('#inspector [data-path="supertopicPage"]');
    sel.value = '${stPage}';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await sleep(800);
  const cardsTwo = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='${stPage}';});
    return p ? p.nodes.filter(function(n){return n.autoSupertopic;}).length : -1;
  })()`);
  check('第二张帖子也自动进超话页', cardsTwo === 2, 'cards=' + cardsTwo);
  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var n = root.querySelector('.md-node[data-node-id="${tempPost}"]');
    var b = n.querySelector('[data-post-del]');
    if (!b) return false;
    b.click();
    return true;
  })()`);
  await sleep(900);
  const afterDel = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='${stPage}';});
    return { page: !!p, cards: p ? p.nodes.filter(function(n){return n.autoSupertopic;}).length : -1, pages: s.pages.length };
  })()`);
  check('删帖只删卡片、不删超话页', afterDel.page && afterDel.cards === 1, JSON.stringify(afterDel));

  /* 富文本：弹窗 → 选中片段改字重/字号/颜色 → 段落改对齐/行高 */
  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var node = root.querySelector('.md-node[data-node-id="${ids.post}"]');
    var t = node.querySelector('.wj-post-text');
    var r = t.getBoundingClientRect();
    t.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 71, pointerType: 'mouse',
      clientX: r.left + 10, clientY: r.top + 10, screenX: r.left + 10, screenY: r.top + 10
    }));
    return true;
  })()`);
  await sleep(400);
  await evalJS("document.querySelector('#inspector [data-rich-edit]').click(); true");
  await sleep(400);
  check('打开正文富文本弹窗', await evalJS("!document.getElementById('rtOverlay').hidden"));
  await evalJS(`(function(){
    var a = document.getElementById('rtArea');
    a.innerHTML = '<div>第一段正文</div><div>第二段正文</div>';
    var first = a.children[0].firstChild;
    var r = document.createRange();
    r.setStart(first, 0);
    r.setEnd(first, first.nodeValue.length);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
    document.dispatchEvent(new Event('selectionchange'));
    return true;
  })()`);
  await sleep(150);
  await evalJS(`(function(){var s=document.getElementById('rtWeight');s.value='700';s.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);
  await sleep(120);
  await evalJS(`(function(){var s=document.getElementById('rtSize');s.value='18';s.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);
  await sleep(120);
  await evalJS(`(function(){var s=document.getElementById('rtColor');s.value='#ff8200';s.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);
  await sleep(150);
  await evalJS(`(function(){
    var a = document.getElementById('rtArea');
    var d = a.children[1];
    var r = document.createRange();
    r.selectNodeContents(d);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
    document.dispatchEvent(new Event('selectionchange'));
    return true;
  })()`);
  await sleep(150);
  await evalJS(`(function(){var s=document.getElementById('rtAlign');s.value='center';s.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);
  await sleep(120);
  await evalJS(`(function(){var s=document.getElementById('rtLH');s.value='1.8';s.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);
  await sleep(200);
  await evalJS("document.getElementById('rtSave').click(); true");
  await sleep(900);
  const rich = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='p1';});
    var post = p.nodes.find(function(n){return n.id==='${ids.post}';});
    return { fmt: post.props.contentFormat, html: String(post.props.content || '') };
  })()`);
  check('富文本保存为 HTML 格式', rich.fmt === 'html');
  check('选中片段写入字重 / 字号 / 颜色', /font-weight:\s*700/.test(rich.html) && /font-size:\s*18px/.test(rich.html) && /color:\s*(#ff8200|rgb\(255,\s*130,\s*0\))/i.test(rich.html), rich.html.slice(0, 200));
  check('段落写入对齐 / 行高', /text-align:\s*center/.test(rich.html) && /line-height:\s*1\.8/.test(rich.html), rich.html.slice(0, 200));

  const richCanvas = await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var body = root.querySelector('.md-node[data-node-id="${ids.post}"] .wj-post-body');
    return { cls: body ? body.className : '', html: body ? body.innerHTML : '' };
  })()`);
  check('画布按富文本渲染', richCanvas.cls.indexOf('is-rich') >= 0 && richCanvas.html.indexOf('font-weight') >= 0, richCanvas.cls);

  await sleep(600);
  const cardSynced = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='${stPage}';});
    var card = p ? p.nodes.filter(function(n){return n.autoSupertopic;})[0] : null;
    return card ? String(card.props.content || '') : '';
  })()`);
  check('超话页卡片同步富文本正文', cardSynced.indexOf('第一段正文') >= 0, cardSynced.slice(0, 100));

  await evalJS(`document.querySelector('[data-tab="${ids.detail}"]').click(); true`);
  await sleep(800);
  const dInfo = await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var badge = root.querySelector('.wj-post-text > .wj-supertopic-line .wj-supertopic');
    var body = root.querySelector('.wj-post-body');
    return { badge: badge ? badge.textContent : '', rich: body ? body.innerHTML : '' };
  })()`);
  check('详情页徽章在正文第一行', dInfo.badge === '#捕梦网#', dInfo.badge);
  check('详情页同步富文本', dInfo.rich.indexOf('font-weight') >= 0 && /text-align:\s*center/.test(dInfo.rich), dInfo.rich.slice(0, 160));

  const stExport = await evalJS("MD.Exporter.buildGameHTML(MD.Store.get(), 'p1')");
  const stSamplePath = path.join(__dirname, 'st-export.html');
  fs.writeFileSync(stSamplePath, stExport);
  check('导出包含超话徽章与富文本', stExport.indexOf('wj-supertopic') >= 0 && stExport.indexOf('font-weight') >= 0);
  await send('Page.navigate', { url: pathToFileURL(stSamplePath).href });
  await sleep(1700);
  const stBadge = await evalJS(`(function(){
    var el = document.querySelector('.wj-supertopic');
    return el ? { text: el.textContent, hot: el.classList.contains('md-hot') } : null;
  })()`);
  check('导出首页超话徽章可点', !!stBadge && stBadge.hot === true, JSON.stringify(stBadge));
  await evalJS("(function(){var el=document.querySelector('.wj-supertopic');if(el)el.click();return true;})()");
  await sleep(900);
  check('点超话徽章跳到超话页', (await evalJS("document.title")) === stPageName, await evalJS("document.title"));
  const stPagePosts = await evalJS("document.querySelectorAll('.wj-post').length");
  check('导出超话页含绑定的帖子卡', stPagePosts >= 1, 'posts=' + stPagePosts);
  try { fs.unlinkSync(stSamplePath); } catch (e) {}

  /* ---------- 独立导出：详情页入口 ---------- */
  const sampleUrl = pathToFileURL(samplePath).href;
  await send('Page.navigate', { url: sampleUrl });
  await sleep(1500);
  check('独立导出首页 3 帖', (await evalJS("document.querySelectorAll('.wj-post').length")) === 3);
  await evalJS("(function(){var el=document.querySelector('[data-region=\"detail\"]');if(el)el.click();return true;})()");
  await sleep(600);
  check('独立导出进入详情页', (await evalJS("document.title")).indexOf('详情 · 林晚') === 0, await evalJS("document.title"));
  check('独立导出详情页评论默认展开', (await evalJS("(function(){var p=document.querySelector('[data-panel=\"comment\"]');return p?!p.hidden:false;})()")));
  await shot(path.join(__dirname, 'shot-standalone.png'));

  /* ---------- 分区：默认归属、空分区、组件隔离、跨分区跳转 ---------- */
  await send('Page.navigate', { url: pathToFileURL(path.join(ROOT, 'index.html')).href });
  await sleep(1800);
  await waitFor("document.querySelectorAll('[data-section]').length === 5", 10000);

  const secInfo = await evalJS(`(function(){
    var s = MD.Store.get();
    return {
      sections: s.sections.map(function(x){return x.id;}),
      pages: s.pages.length,
      bad: s.pages.filter(function(p){return !p.section;}).length,
      chips: document.querySelectorAll('[data-section]').length
    };
  })()`);
  check('5 个分区：微界 / OO / 噼哩噼哩 / 论坛 / 官网', JSON.stringify(secInfo.sections) === JSON.stringify(['weijie','oo','bili','forum','official']), JSON.stringify(secInfo.sections));
  check('现有页面全部归入分区', secInfo.bad === 0 && secInfo.pages > 0, 'pages=' + secInfo.pages);
  check('分区条渲染 5 个入口', secInfo.chips === 5, 'chips=' + secInfo.chips);
  const grouped = await evalJS("document.querySelectorAll('.page-group-title').length");
  check('页面列表按分区分组', grouped === 5, 'groups=' + grouped);

  await evalJS("document.querySelector('[data-section=\"oo\"]').click(); true");
  await sleep(800);
  const emptySec = await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    return {
      hint: !!root.querySelector('.md-empty-section'),
      tabs: document.querySelectorAll('[data-tab]').length,
      palPost: !!document.querySelector('[data-pal="post"]'),
      palText: !!document.querySelector('[data-pal="text"]')
    };
  })()`);
  check('空分区显示引导、页面栏为空', emptySec.hint && emptySec.tabs === 0, JSON.stringify(emptySec));
  check('非微界分区不显示微界专属组件', emptySec.palPost === false && emptySec.palText === true, JSON.stringify(emptySec));

  await evalJS("document.querySelector('[data-tab-add]').click(); true");
  await sleep(900);
  const biliPage = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages[s.pages.length - 1];
    return { id: p.id, section: p.section, name: p.name, tabs: document.querySelectorAll('[data-tab]').length };
  })()`);
  check('在 OO 分区新建页面', biliPage.section === 'oo' && biliPage.tabs === 1, JSON.stringify(biliPage));
  const shortHint = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages[s.pages.length - 1];
    var c = (p.nodes[0] && p.nodes[0].props && p.nodes[0].props.content) || '';
    return { text: c, long: c.indexOf('该分区暂时只有通用组件') >= 0 };
  })()`);
  check('非微界新建页保留短提示、不再写长占位', shortHint.long === false && shortHint.text.indexOf('从左侧组件库') >= 0, JSON.stringify(shortHint));

  await evalJS("document.querySelector('[data-pal=\"button\"]').click(); true");
  await sleep(700);
  const btnNode = await evalJS(`(function(){
    var p = MD.Store.get().pages.find(function(x){return x.id==='${biliPage.id}';});
    var n = p.nodes.filter(function(x){return x.type==='button';})[0];
    return n ? n.id : '';
  })()`);
  check('通用组件可加到新分区', !!btnNode, btnNode);

  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var el = root.querySelector('.md-node[data-node-id="${btnNode}"] .wj-btn');
    if (!el) return false;
    var r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 81, pointerType: 'mouse',
      clientX: r.left + 5, clientY: r.top + 5, screenX: r.left + 5, screenY: r.top + 5
    }));
    return true;
  })()`);
  await sleep(400);
  await evalJS(`(function(){
    if (!document.querySelector('#inspector [data-act-add]')) {
      var t = document.querySelector('#inspector [data-region-toggle="button"]');
      if (t) t.click();
    }
    return true;
  })()`);
  await sleep(300);
  await evalJS("document.querySelector('#inspector [data-act-add]').click(); true");
  await sleep(300);
  await evalJS(`(function(){
    var sel = document.querySelector('#inspector [data-act-type="0"]');
    if (!sel) return false;
    sel.value = 'goto';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await sleep(400);
  await evalJS(`(function(){
    var sel = document.querySelector('#inspector [data-act-field="page"][data-act-index="0"]');
    if (!sel) return false;
    sel.value = 'p3';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await sleep(400);
  const actInfo = await evalJS(`(function(){
    var p = MD.Store.get().pages.find(function(x){return x.id==='${biliPage.id}';});
    var n = p.nodes.filter(function(x){return x.id==='${btnNode}';})[0];
    return n ? JSON.stringify(n.regionActions.button || null) : '';
  })()`);
  check('跨分区 goto 可配置到微界页面', actInfo.indexOf('"page":"p3"') >= 0, actInfo);

  const mig = await evalJS(`(function(){
    var old = { version: 4, name: '旧工程', width: 1000, pages: [{ id: 'x1', name: '旧页', nodes: [] }], activePage: 'x1' };
    var out = MD.Store.migrate(old);
    return { sections: out.sections.length, section: out.pages[0].section, activeSection: out.activeSection };
  })()`);
  check('旧工程迁移到微界分区', mig.sections === 5 && mig.section === 'weijie' && mig.activeSection === 'weijie', JSON.stringify(mig));

  const cleanTest = await evalJS(`(function(){
    var longText = 'OO 分区的新页面。该分区暂时只有通用组件（文本 / 图片 / 按钮）；专属组件以后再加。';
    var fake = {
      version: 4, width: 1000, sections: MD.defaultSections(), activePage: 'oo1',
      pages: [
        { id: 'w1', section: 'weijie', name: '微界页', nodes: [{ id: 't1', type: 'text', props: { content: longText } }] },
        { id: 'oo1', section: 'oo', name: 'OO 页', nodes: [{ id: 't2', type: 'text', props: { content: longText } }] }
      ]
    };
    var c = MD.Store.cleanPlaceholderText(fake);
    return { changed: c, weijie: fake.pages[0].nodes.length, oo: fake.pages[1].nodes.length, pages: fake.pages.length };
  })()`);
  check('占位文案只清非微界、页面保留', cleanTest.changed === 1 && cleanTest.weijie === 1 && cleanTest.oo === 0 && cleanTest.pages === 2, JSON.stringify(cleanTest));

  const seedTest = await evalJS(`(function(){
    var fake = { version: 4, width: 1000, sections: MD.defaultSections(), activeSection: 'weijie', activePage: 'p1',
      pages: [{ id: 'p1', section: 'weijie', name: '首页', nodes: [] }] };
    var n = MD.Store.seedDemoPages(fake);
    var again = MD.Store.seedDemoPages(fake);
    return {
      added: n,
      again: again,
      pages: fake.pages.length,
      space: fake.pages.some(function(p){return p.id==='b_space';}),
      video: fake.pages.some(function(p){return p.id==='b_video';}),
      official: fake.pages.some(function(p){return p.id==='o_school';})
    };
  })()`);
  check('旧工程自动补齐噼哩示例页且只补一次', seedTest.added === 5 && seedTest.again === 0 && seedTest.space && seedTest.video && seedTest.official, JSON.stringify(seedTest));

  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1300);
  await pvClick('[data-region="button"]');
  await sleep(700);
  check('试玩中跨分区跳转（OO → 微界个人主页）', (await pvTitle()) === '个人主页', await pvTitle());
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);

  const xExport = await evalJS(`MD.Exporter.buildGameHTML(MD.Store.get(), '${biliPage.id}')`);
  const xPath = path.join(__dirname, 'st-sections.html');
  fs.writeFileSync(xPath, xExport);
  check('导出单文件包含两个分区的页面', xExport.indexOf('"p3"') >= 0 && xExport.indexOf(biliPage.id) >= 0);
  await send('Page.navigate', { url: pathToFileURL(xPath).href });
  await sleep(1600);
  await evalJS("(function(){var el=document.querySelector('[data-region=\"button\"]');if(el)el.click();return true;})()");
  await sleep(800);
  check('导出中跨分区跳转生效', (await evalJS("document.title")) === '个人主页', await evalJS("document.title"));
  try { fs.unlinkSync(xPath); } catch (e) {}

  /* ---------- 噼哩噼哩：组件、页面、跨分区跳转 ---------- */
  const editorUrl = pathToFileURL(path.join(ROOT, 'index.html')).href;
  await send('Page.navigate', { url: editorUrl });
  await sleep(1800);
  await waitFor("document.querySelectorAll('[data-section]').length === 5", 10000);
  await evalJS("document.querySelector('[data-section=\"bili\"]').click(); true");
  await sleep(900);

  const biliInfo = await evalJS(`(function(){
    var s = MD.Store.get();
    var bp = s.pages.filter(function(p){return p.section==='bili';});
    return {
      pages: bp.map(function(p){return p.id;}),
      tabs: document.querySelectorAll('[data-tab]').length,
      pals: document.querySelectorAll('[data-pal]').length,
      hasHeader: !!document.querySelector('[data-pal="biliHeader"]'),
      noMicro: !document.querySelector('[data-pal="header"]')
    };
  })()`);
  check('噼哩噼哩分区含 4 个默认示例页', ['b_space','b_dynamic','b_video','b_collection'].every(function (id) { return biliInfo.pages.indexOf(id) >= 0; }), biliInfo.pages.join(','));
  check('噼哩分区页面栏跟随页面数', biliInfo.tabs === biliInfo.pages.length, 'tabs=' + biliInfo.tabs + '/' + biliInfo.pages.length);
  check('噼哩组件库 16 个专属组件', biliInfo.pals === 20 && biliInfo.hasHeader && biliInfo.noMicro, JSON.stringify(biliInfo));

  const spaceInfo = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='b_space';});
    var types = p.nodes.map(function(n){return n.type;});
    var pin = p.nodes.filter(function(n){return n.type==='biliPinnedVideo';})[0];
    var side = p.nodes.filter(function(n){return n.type==='biliSpaceSidebar';})[0];
    var tabs = p.nodes.filter(function(n){return n.type==='biliSpaceTabs';})[0];
    return {
      types: types.join(','),
      pin: pin && pin.regionActions.cover ? pin.regionActions.cover[0].page : '',
      school: side && side.regionActions.school ? side.regionActions.school[0].page : '',
      collections: tabs && tabs.regionActions['tab.collections'] ? tabs.regionActions['tab.collections'][0].page : ''
    };
  })()`);
  check('空间页组件齐全', spaceInfo.types.indexOf('biliHeader') >= 0 && spaceInfo.types.indexOf('biliVideoGrid') >= 0 && spaceInfo.types.indexOf('biliCollectionBlock') >= 0, spaceInfo.types);
  check('置顶视频跳视频页', spaceInfo.pin === 'b_video', spaceInfo.pin);
  check('学校跳官网分区', spaceInfo.school === 'o_school', spaceInfo.school);
  check('合集入口跳合集页', spaceInfo.collections === 'b_collection', spaceInfo.collections);

  const dynInfo = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='b_dynamic';});
    var cards = p.nodes.filter(function(n){return n.type==='biliDynamicCard';});
    return { cards: cards.length, toggle: cards[0] && cards[0].regionActions.comment ? cards[0].regionActions.comment[0].type : '' };
  })()`);
  check('动态页含动态卡与评论面板', dynInfo.cards === 2 && dynInfo.toggle === 'toggle', JSON.stringify(dynInfo));

  const cmtInfo = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='b_video';});
    var c = p.nodes.filter(function(n){return n.type==='biliComments';})[0];
    var a = c.regionActions;
    return {
      lightbox: a['image.1'] && a['image.1'][0].type,
      replies: a['replies.0'] && a['replies.0'][0].type,
      avatar: a['avatar.0'] && a['avatar.0'][0].page
    };
  })()`);
  check('评论图 / 楼中楼 / 评论者动作齐全', cmtInfo.lightbox === 'lightbox' && cmtInfo.replies === 'toggle' && cmtInfo.avatar === 'b_space', JSON.stringify(cmtInfo));

  await evalJS("document.querySelector('[data-tab=\"b_space\"]').click(); true");
  await sleep(700);
  const bLayout = await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    function rect(t) {
      var el = root.querySelector('.md-node[data-type="' + t + '"]');
      return el ? el.getBoundingClientRect() : null;
    }
    var b = rect('biliSpaceBanner');
    var t = rect('biliSpaceTabs');
    var p = rect('biliPinnedVideo');
    var g = rect('biliVideoGrid');
    if (!b || !t || !p || !g) return null;
    return { bannerBottom: b.bottom, tabsTop: t.top, tabsBottom: t.bottom, pinTop: p.top, pinBottom: p.bottom, gridTop: g.top };
  })()`);
  check('空间页通栏与下方栏目不重叠', bLayout && bLayout.bannerBottom <= bLayout.tabsTop + 1 && bLayout.tabsBottom <= bLayout.pinTop + 1 && bLayout.pinBottom <= bLayout.gridTop + 1, JSON.stringify(bLayout));

  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1400);
  check('试玩打开空间页', (await pvTitle()) === '个人主页 · 林晚', await pvTitle());
  await pvClick('[data-region="cover"]');
  await sleep(900);
  check('点置顶视频进视频页', (await pvTitle()) === '视频 · 捕梦网', await pvTitle());
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);

  await evalJS("document.querySelector('[data-tab=\"b_space\"]').click(); true");
  await sleep(600);
  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1200);
  await pvClick('[data-region="school"]');
  await sleep(900);
  check('学校跳转官网分区页面', (await pvTitle()) === '南城大学官网', await pvTitle());
  await pvClick('[data-region="button"]');
  await sleep(800);
  check('官网返回噼哩空间', (await pvTitle()) === '个人主页 · 林晚', await pvTitle());
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);

  await evalJS("document.querySelector('[data-tab=\"b_video\"]').click(); true");
  await sleep(700);
  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1400);
  await pvClick('[data-region="replies.0"]');
  await sleep(500);
  check('视频页楼中楼可展开', (await pvHidden('[data-panel="replies.0"]')) === false);
  await pvClick('[data-region="creator.0"]');
  await sleep(800);
  check('创作团队头像进空间页', (await pvTitle()) === '个人主页 · 林晚', await pvTitle());
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);

  await evalJS("document.querySelector('[data-tab=\"b_dynamic\"]').click(); true");
  await sleep(700);
  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1300);
  await pvClick('[data-region="comment"]');
  await sleep(500);
  check('动态卡评论可展开', (await pvHidden('[data-panel="comment"]')) === false);
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);

  const bExport = await evalJS("MD.Exporter.buildGameHTML(MD.Store.get(), 'b_space')");
  const bPath = path.join(__dirname, 'st-bili.html');
  fs.writeFileSync(bPath, bExport);
  check('导出包含噼哩页面与官网占位', bExport.indexOf('b_video') >= 0 && bExport.indexOf('南城大学') >= 0);
  await send('Page.navigate', { url: pathToFileURL(bPath).href });
  await sleep(1600);
  await evalJS("(function(){var el=document.querySelector('[data-region=\"school\"]');if(el)el.click();return true;})()");
  await sleep(900);
  check('导出中跨分区到官网', (await evalJS("document.title")) === '南城大学官网', await evalJS("document.title"));
  try { fs.unlinkSync(bPath); } catch (e) {}

  const failed = results.filter((r) => !r.ok);
  console.log('\nRESULT ' + (failed.length ? 'FAIL' : 'OK') + ' total=' + results.length + ' failed=' + failed.length);
  ws.close();
  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.error('SELFTEST ERROR: ' + (e && e.stack ? e.stack : e));
  process.exit(2);
});
