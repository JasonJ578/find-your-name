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

  async function pvEval(code) {
    return evalJS(`(function(){
      var d = document.getElementById('pvFrame').contentDocument;
      ${code}
    })()`);
  }

  async function setInspectorSelect(sel, value) {
    return evalJS(`(function(){
      var el = document.querySelector(${JSON.stringify(sel)});
      if (!el) return false;
      el.value = ${JSON.stringify(String(value))};
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
  }

  async function setRichHTML(html) {
    await evalJS(`(function(){
      var a = document.getElementById('rtArea');
      a.innerHTML = ${JSON.stringify(html)};
      var first = a.children[0] && a.children[0].firstChild;
      if (first && first.nodeType === 3) {
        var r = document.createRange();
        r.setStart(first, 0);
        r.setEnd(first, first.nodeValue.length);
        var s = window.getSelection();
        s.removeAllRanges();
        s.addRange(r);
        document.dispatchEvent(new Event('selectionchange'));
      }
      return true;
    })()`);
    await sleep(150);
  }

  async function applyRichWeight(v) {
    await evalJS(`(function(){var s=document.getElementById('rtWeight');s.value=${JSON.stringify(String(v))};s.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);
    await sleep(140);
  }

  async function saveRich() {
    await evalJS("document.getElementById('rtSave').click(); true");
    await sleep(750);
  }

  async function selectCanvasEl(selector) {
    return evalJS(`(function(){
      var root = document.getElementById('stage').__md.root;
      var el = root.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      var r = el.getBoundingClientRect();
      el.dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, cancelable: true, button: 0, pointerId: 41, pointerType: 'mouse',
        clientX: r.left + 8, clientY: r.top + 8, screenX: r.left + 8, screenY: r.top + 8
      }));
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
  check('4 个页面标签（3 主 + 微界登录；详情页收进页面列表）', tabs === 4, 'tabs=' + tabs);
  const pages = await evalJS("MD.Store.get().pages.length");
  check('工程共 33 页（微界 10 + OO 5 + 噼哩 4 + 论坛 5 + 官网 9）', pages === 33, 'pages=' + pages);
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
  const detailInList = await evalJS("(function(){var btns=Array.from(document.querySelectorAll('[data-page-switch]')).map(function(b){return b.textContent;});var tabs=Array.from(document.querySelectorAll('[data-tab]')).map(function(b){return b.textContent;});return { list: btns.filter(function(t){return t.indexOf('详情')===0;}).length, tabs: tabs.filter(function(t){return t.indexOf('详情')>=0;}).length };})()");
  check('详情页收进页面列表、不占标签栏', detailInList.list >= 6 && detailInList.tabs === 0, JSON.stringify(detailInList));

  const topicKicker = await evalJS(`(function(){
    var h = MD.renderNode({ id: 't_topic_kicker', type: 'topicHeader', x: 0, y: 0, w: 600, props: { tag: '#测试#', heat: '', desc: '' } });
    return { ok: h.indexOf('wj-topic-kicker">微界词条<') >= 0, old: h.indexOf('wj-topic-kicker">微界热搜<') >= 0 };
  })()`);
  check('热搜词条头显示「微界词条」', topicKicker.ok && !topicKicker.old, JSON.stringify(topicKicker));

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
  await evalJS(`document.querySelector('[data-page-switch="${ids.detail}"]').click(); true`);
  await sleep(800);
  const detailPanel = await evalJS(`(function(){
    var p = document.getElementById('stage').__md.root.querySelector('[data-panel="comment"]');
    return p ? { hidden: p.hidden, text: p.innerText } : null;
  })()`);
  check('详情页默认展开评论', detailPanel && detailPanel.hidden === false, detailPanel ? 'hidden=' + detailPanel.hidden : 'missing');
  check('首页改评论同步到详情页', detailPanel && detailPanel.text.indexOf('同步测试A') >= 0);
  const dBack = await evalJS("(function(){var b=document.querySelector('#stage').__md.root.querySelector('.wj-back');return { has: !!b, region: b ? b.getAttribute('data-region') : '' };})()");
  check('详情页有「返回原帖」入口', dBack.has && dBack.region === 'back', JSON.stringify(dBack));

  await evalJS("(function(){var el=document.getElementById('stage').__md.root.querySelector('[data-post-del]');if(el)el.click();return true;})()");
  await sleep(400);
  const confirmBox = await evalJS("(function(){var b=document.getElementById('mdConfirm');return { open: !!b, buttons: b ? b.querySelectorAll('[data-confirm]').length : 0 };})()");
  check('详情页删除先弹确认（三个选项）', confirmBox.open && confirmBox.buttons === 3, JSON.stringify(confirmBox));
  await evalJS("(function(){var b=document.getElementById('mdConfirm');if(b){b.querySelector('[data-confirm=cancel]').click();}return true;})()");
  await sleep(300);
  const afterCancel = await evalJS("(function(){var b=document.getElementById('mdConfirm');var nodes=document.getElementById('stage').__md.root.querySelectorAll('.md-node[data-type=post]').length;return { closed: !b, posts: nodes };})()");
  check('取消后不删除详情页帖子', afterCancel.closed && afterCancel.posts === 1, JSON.stringify(afterCancel));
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

  await evalJS(`document.querySelector('[data-page-switch="${ids.detail}"]').click(); true`);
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
  const homeTitleExp = await evalJS("document.title");
  await evalJS("(function(){var el=document.querySelector('[data-region=\"detail\"]');if(el)el.click();return true;})()");
  await sleep(600);
  check('独立导出进入详情页', (await evalJS("document.title")).indexOf('详情 · 林晚') === 0, await evalJS("document.title"));
  check('独立导出详情页评论默认展开', (await evalJS("(function(){var p=document.querySelector('[data-panel=\"comment\"]');return p?!p.hidden:false;})()")));
  await shot(path.join(__dirname, 'shot-standalone.png'));
  const backBtn = await evalJS("(function(){var b=document.querySelector('.wj-back');return { has: !!b, text: b ? b.textContent : '' };})()");
  await evalJS("(function(){var b=document.querySelector('.wj-back');if(b)b.click();return true;})()");
  await sleep(700);
  check('独立导出详情页「返回原帖」回首页', backBtn.has && (await evalJS("document.title")) === homeTitleExp, JSON.stringify({ back: backBtn, title: await evalJS("document.title"), expect: homeTitleExp }));

  /* ---------- 微界独立导出：未登录 → 登录 ---------- */
  await send('Page.navigate', { url: sampleUrl });
  await sleep(1400);
  await evalJS("try{sessionStorage.removeItem('mdweibo');}catch(e){}; location.reload(); true");
  await sleep(1500);
  await evalJS("(function(){var a=document.querySelector('.wj-header [data-region=\"avatar\"]');if(a)a.click();return true;})()");
  await sleep(900);
  const wxExpGuest = await evalJS("(function(){var ns=document.querySelectorAll('.md-node[data-visibility]');var hidden=0;for(var i=0;i<ns.length;i++){if(ns[i].hidden)hidden++;}var pill=document.querySelector('.wj-header .wj-login');var ava=document.querySelector('.wj-header img.wj-avatar');var nm=document.querySelector('.wj-header [data-weibo-user-name]');var b=document.querySelector('.wj-profile-logout');return { title: document.title, vis: ns.length, hidden: hidden, pill: pill?getComputedStyle(pill).display:null, pillText: pill?pill.textContent:'', ava: ava?getComputedStyle(ava).display:null, avaGuest: ava?ava.classList.contains('is-guest'):null, avaSrc: ava?String(ava.getAttribute('src')||'').slice(0,28):'', name: nm?nm.textContent:'', logoutHidden: b?b.hidden:null, logoutDisp: b?getComputedStyle(b).display:null };})()");
  check('微界导出未登录时隐藏私密帖', wxExpGuest.title === '个人主页' && wxExpGuest.vis === 3 && wxExpGuest.hidden === 3 && wxExpGuest.pillText === '登录', JSON.stringify(wxExpGuest));
  check('微界导出未登录：橙色药丸 + 灰色访客头像', wxExpGuest.pill !== 'none' && wxExpGuest.ava !== 'none' && wxExpGuest.avaGuest === true && wxExpGuest.avaSrc.indexOf('data:image/svg+xml') === 0, JSON.stringify(wxExpGuest));
  check('微界导出未登录时隐藏退出按钮', wxExpGuest.logoutHidden === true && wxExpGuest.logoutDisp === 'none', JSON.stringify(wxExpGuest));
  await evalJS("(function(){var el=document.querySelector('.wj-header [data-region=\"login\"]');if(el)el.click();return true;})()");
  await sleep(800);
  await evalJS("(function(){document.querySelector('.wj-user').value='linwan';document.querySelector('.wj-pass').value='linwan0523';document.querySelector('[data-region=\"login\"]').click();return true;})()");
  await sleep(900);
  const wxExpAuthed = await evalJS("(function(){var ns=document.querySelectorAll('.md-node[data-visibility]');var hidden=0;for(var i=0;i<ns.length;i++){if(ns[i].hidden)hidden++;}var pill=document.querySelector('.wj-header .wj-login');var ava=document.querySelector('.wj-header img.wj-avatar');var nm=document.querySelector('.wj-header [data-weibo-user-name]');var b=document.querySelector('.wj-profile-logout');return { title: document.title, hidden: hidden, pill: pill?getComputedStyle(pill).display:null, ava: ava?getComputedStyle(ava).display:null, avaGuest: ava?ava.classList.contains('is-guest'):null, name: nm?nm.textContent:'', bars: document.querySelectorAll('.wj-vis').length, logoutHidden: b?b.hidden:null, logoutDisp: b?getComputedStyle(b).display:null };})()");
  check('微界导出登录后显示私密帖与标注', wxExpAuthed.title === '个人主页' && wxExpAuthed.hidden === 0 && wxExpAuthed.bars === 3, JSON.stringify(wxExpAuthed));
  check('微界导出登录后：药丸隐藏、头像恢复本人、昵称可见', wxExpAuthed.pill === 'none' && wxExpAuthed.ava !== 'none' && wxExpAuthed.avaGuest === false && wxExpAuthed.name === '林晚', JSON.stringify(wxExpAuthed));
  check('微界导出登录后显示退出按钮', wxExpAuthed.logoutHidden === false && wxExpAuthed.logoutDisp !== 'none', JSON.stringify(wxExpAuthed));
  await evalJS("(function(){var n=document.querySelector('.md-node[data-visibility=\"self\"]');var r=n&&n.querySelector('[data-region=\"repost\"]');if(r)r.click();return true;})()");
  await sleep(500);
  const wxExpRepost = await evalJS("(function(){var n=document.querySelector('.md-node[data-visibility=\"self\"]');var pn=n&&n.querySelector('[data-panel=\"repost\"]');return { hidden: pn?pn.hidden:null };})()");
  check('微界导出里非公开帖点转发不展开列表', wxExpRepost.hidden === true, JSON.stringify(wxExpRepost));
  await evalJS("try{sessionStorage.removeItem('mdweibo');}catch(e){}; true");

  /* ---------- 分区：默认归属、空分区、组件隔离、跨分区跳转 ---------- */
  await send('Page.navigate', { url: pathToFileURL(path.join(ROOT, 'index.html')).href });
  await sleep(1800);
  await waitFor("document.querySelectorAll('[data-section]').length === 5", 10000);

  /* ---------- 微界账号与可见性 ---------- */
  const weiboInfo = await evalJS(`(function(){
    var s = MD.Store.get();
    var login = s.pages.find(function(p){return p.id==='w_login';});
    var p3 = s.pages.find(function(p){return p.id==='p3';});
    var posts = p3.nodes.filter(function(n){return n.type==='post';});
    var ph = p3.nodes.filter(function(n){return n.type==='profileHeader';})[0];
    var header = s.pages.find(function(p){return p.id==='p1';}).nodes.find(function(n){return n.type==='header';});
    return {
      login: !!login,
      loginNode: login && login.nodes[0].type,
      account: login && login.nodes[0].props.account,
      vis: posts.map(function(n){return (n.props.visibility||'public');}).join(','),
      detailActions: posts.filter(function(n){return n.regionActions && n.regionActions.detail;}).length,
      headerAct: header.regionActions.login && header.regionActions.login[0].page,
      logoutAct: ph && ph.regionActions && ph.regionActions.logout ? ph.regionActions.logout[0].type : ''
    };
  })()`);
  check('微界登录页存在、账号已配置', weiboInfo.login && weiboInfo.loginNode === 'weiboLogin' && weiboInfo.account === 'linwan', JSON.stringify(weiboInfo));
  check('个人主页 3 条私密帖、只有公开帖有详情入口', weiboInfo.vis === 'public,fans,friends,self' && weiboInfo.detailActions === 1, JSON.stringify(weiboInfo));
  check('顶栏登录入口指向微界登录页', weiboInfo.headerAct === 'w_login', weiboInfo.headerAct);
  check('个人主页头部配置「退出登录」动作', weiboInfo.logoutAct === 'weibologout', weiboInfo.logoutAct);

  /* 旧工程缺「微界登录」页：应自动补页并把顶栏登录跳转修好 */
  const weiboBackfill = await evalJS(`(function(){
    var s = MD.Store.get();
    var old = JSON.parse(JSON.stringify(s));
    old.pages = old.pages.filter(function(p){ return p.id !== 'w_login'; });
    var header = null;
    old.pages.forEach(function(p){ (p.nodes||[]).forEach(function(n){ if(n.type==='header' && !header) header = n; }); });
    var added = MD.Store.ensureWeiboLoginPage(old);
    var again = MD.Store.ensureWeiboLoginPage(old);
    var page = old.pages.find(function(p){ return p.id === 'w_login'; });
    return { added: added, again: again, page: !!page, node: page && page.nodes[0].type, act: header && header.regionActions.login[0].page };
  })()`);
  check('旧工程缺登录页时自动补页并修正登录跳转', weiboBackfill.added >= 1 && weiboBackfill.again === 0 && weiboBackfill.page && weiboBackfill.node === 'weiboLogin' && weiboBackfill.act === 'w_login', JSON.stringify(weiboBackfill));

  await evalJS("try{sessionStorage.removeItem('mdweibo');}catch(e){}; document.querySelector('[data-tab=\"p3\"]').click(); true");
  await sleep(600);
  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1400);
  const wxGuest = await pvEval("var ns=d.querySelectorAll('.md-node[data-visibility]');var hidden=0;for(var i=0;i<ns.length;i++){if(ns[i].hidden)hidden++;}var posts=d.querySelectorAll('.md-node[data-type=\"post\"]');var visible=0;for(var j=0;j<posts.length;j++){if(!posts[j].hidden)visible++;}var tip=d.querySelector('.md-node[data-weibo-guest]');var pill=d.querySelector('.wj-header .wj-login');var ava=d.querySelector('.wj-header img.wj-avatar');return { title: d.title, vis: ns.length, hidden: hidden, visiblePosts: visible, tip: tip ? tip.hidden : null, pill: pill?d.defaultView.getComputedStyle(pill).display:null, pillText: pill?pill.textContent:'', ava: ava?d.defaultView.getComputedStyle(ava).display:null, avaGuest: ava?ava.classList.contains('is-guest'):null, avaSrc: ava?String(ava.getAttribute('src')||'').slice(0,28):'' };");
  check('未登录：个人主页隐藏 3 条私密帖、公开帖可见', wxGuest.vis === 3 && wxGuest.hidden === 3 && wxGuest.visiblePosts === 1 && wxGuest.tip === false, JSON.stringify(wxGuest));
  check('未登录顶栏：橙色药丸「登录」+ 灰色访客头像', wxGuest.pill !== 'none' && wxGuest.pillText === '登录' && wxGuest.ava !== 'none' && wxGuest.avaGuest === true && wxGuest.avaSrc.indexOf('data:image/svg+xml') === 0, JSON.stringify(wxGuest));

  await pvClick('.wj-header [data-region="login"]');
  await sleep(800);
  check('顶栏登录入口进入微界登录页', (await pvTitle()) === '微界登录');
  await pvEval("d.querySelector('.wj-user').value='bad'; d.querySelector('.wj-pass').value='bad'; d.querySelector('[data-region=\"login\"]').click(); return true;");
  await sleep(400);
  const wxBad = await pvEval("var ts=d.querySelectorAll('.md-toast'); return { toast: ts.length?ts[ts.length-1].textContent:'', title: d.title };");
  check('微界错误密码提示且停留登录页', wxBad.toast.indexOf('不正确') >= 0 && wxBad.title === '微界登录', JSON.stringify(wxBad));
  await pvEval("d.querySelector('.wj-user').value='linwan'; d.querySelector('.wj-pass').value='linwan0523'; d.querySelector('[data-region=\"login\"]').click(); return true;");
  await sleep(900);
  const wxAuthed = await pvEval("var ns=d.querySelectorAll('.md-node[data-visibility]');var hidden=0;for(var i=0;i<ns.length;i++){if(ns[i].hidden)hidden++;}var tip=d.querySelector('.md-node[data-weibo-guest]');var bars=[];var bs=d.querySelectorAll('.wj-vis-text');for(var j=0;j<bs.length;j++)bars.push(bs[j].textContent);var pill=d.querySelector('.wj-header .wj-login');var ava=d.querySelector('.wj-header img.wj-avatar');var nm=d.querySelector('.wj-header [data-weibo-user-name]');return { title: d.title, hidden: hidden, tip: tip?tip.hidden:null, pill: pill?d.defaultView.getComputedStyle(pill).display:null, ava: ava?d.defaultView.getComputedStyle(ava).display:null, avaGuest: ava?ava.classList.contains('is-guest'):null, name: nm?nm.textContent:'', bars: bars.join('|') };");
  check('微界登录后进入个人主页并显示私密帖', wxAuthed.title === '个人主页' && wxAuthed.hidden === 0 && wxAuthed.tip === true, JSON.stringify(wxAuthed));
  check('登录后顶栏：药丸隐藏、头像恢复本人、昵称可见', wxAuthed.pill === 'none' && wxAuthed.ava !== 'none' && wxAuthed.avaGuest === false && wxAuthed.name === '林晚', JSON.stringify(wxAuthed));
  check('私密帖顶部显示可见范围标注', wxAuthed.bars.indexOf('仅粉丝可见') >= 0 && wxAuthed.bars.indexOf('好友圈') >= 0 && wxAuthed.bars.indexOf('仅自己可见') >= 0, wxAuthed.bars);

  /* ---------- 微界可见性收尾：退出登录 + 非公开帖禁转发 ---------- */
  const wxLogoutBtn = await pvEval("var b=d.querySelector('.wj-profile-logout');return { exists: !!b, hidden: b?b.hidden:null, txt: b?b.textContent:'', disp: b?d.defaultView.getComputedStyle(b).display:null };");
  check('登录后个人主页头部显示退出登录按钮', wxLogoutBtn.exists && wxLogoutBtn.hidden === false && wxLogoutBtn.txt === '退出登录' && wxLogoutBtn.disp !== 'none', JSON.stringify(wxLogoutBtn));
  const wxLocked = await pvEval("return d.querySelectorAll('.wj-act-locked').length;");
  check('3 条非公开帖的转发按钮标为禁用', wxLocked === 3, 'locked=' + wxLocked);
  await pvClick('.md-node[data-visibility="fans"] [data-region="repost"]');
  await sleep(500);
  const wxRepost = await pvEval("var n=d.querySelector('.md-node[data-visibility=\"fans\"]');var pn=n.querySelector('[data-panel=\"repost\"]');var ts=d.querySelectorAll('.md-toast');return { hidden: pn?pn.hidden:null, toast: ts.length?ts[ts.length-1].textContent:'' };");
  check('非公开帖点转发只提示、不展开列表', wxRepost.hidden === true && wxRepost.toast.indexOf('不能转发') >= 0, JSON.stringify(wxRepost));
  const p1Name = await evalJS("MD.Store.get().pages.find(function(p){return p.id==='p1';}).name");
  await pvClick('.wj-profile-logout');
  await sleep(900);
  const wxLoggedOut = await pvEval("var pill=d.querySelector('.wj-header .wj-login');var ava=d.querySelector('.wj-header img.wj-avatar');return { title: d.title, pill: pill?d.defaultView.getComputedStyle(pill).display:null, pillText: pill?pill.textContent:'', ava: ava?d.defaultView.getComputedStyle(ava).display:null, avaGuest: ava?ava.classList.contains('is-guest'):null, sess: (function(){try{return sessionStorage.getItem('mdweibo');}catch(e){return 'x';}})() };");
  check('点退出登录回到首页、清掉登录态', wxLoggedOut.title === p1Name && wxLoggedOut.pillText === '登录' && wxLoggedOut.avaGuest === true && wxLoggedOut.sess === null, JSON.stringify(wxLoggedOut) + ' p1=' + p1Name);
  await pvClick('.wj-header [data-region="avatar"]');
  await sleep(800);
  const wxOutP3 = await pvEval("var ns=d.querySelectorAll('.md-node[data-visibility]');var h=0;for(var i=0;i<ns.length;i++){if(ns[i].hidden)h++;}var b=d.querySelector('.wj-profile-logout');var tip=d.querySelector('.md-node[data-weibo-guest]');return { title: d.title, hidden: h, tip: tip?tip.hidden:null, btn: b?b.hidden:null };");
  check('未登录点头像进个人主页、私密帖仍隐藏', wxOutP3.title === '个人主页' && wxOutP3.hidden === 3 && wxOutP3.tip === false && wxOutP3.btn === true, JSON.stringify(wxOutP3));
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);
  await evalJS("try{sessionStorage.removeItem('mdweibo');}catch(e){}; true");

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
  check('OO 分区默认 5 页、不再显示空分区引导', emptySec.hint === false && emptySec.tabs === 5, JSON.stringify(emptySec));
  check('非微界分区不显示微界专属组件', emptySec.palPost === false && emptySec.palText === true, JSON.stringify(emptySec));

  await evalJS("document.querySelector('[data-tab-add]').click(); true");
  await sleep(900);
  const biliPage = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages[s.pages.length - 1];
    return { id: p.id, section: p.section, name: p.name, tabs: document.querySelectorAll('[data-tab]').length };
  })()`);
  check('在 OO 分区新建页面', biliPage.section === 'oo' && biliPage.tabs === 6, JSON.stringify(biliPage));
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
  check('学校跳转官网分区页面', (await pvTitle()) === '南城大学 · 音乐学院', await pvTitle());
  await pvClick('[data-region="back"]');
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
  await pvClick('[data-region="replies.2"]');
  await sleep(500);
  const replyMulti = { first: await pvHidden('[data-panel="replies.0"]'), second: await pvHidden('[data-panel="replies.2"]') };
  check('视频页另一条楼中楼也能展开', replyMulti.second === false && replyMulti.first === true, JSON.stringify(replyMulti));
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

  /* ---------- 合集三列：与视频网格同宽 ---------- */
  await evalJS("document.querySelector('[data-tab=\"b_space\"]').click(); true");
  await sleep(800);
  const colGrid = await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var col = root.querySelector('.bl-col-grid');
    var grid = root.querySelector('.bl-grid');
    if (!col || !grid) return null;
    var c0 = col.querySelector('.bl-vcard'), g0 = grid.querySelector('.bl-vcard');
    return {
      colCols: getComputedStyle(col).gridTemplateColumns.split(' ').length,
      gridCols: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
      colW: c0 ? Math.round(c0.getBoundingClientRect().width) : 0,
      gridW: g0 ? Math.round(g0.getBoundingClientRect().width) : 0
    };
  })()`);
  check('合集一排三个', colGrid && colGrid.colCols === 3, JSON.stringify(colGrid));
  check('合集卡片与视频网格对齐', colGrid && Math.abs(colGrid.colW - colGrid.gridW) <= 2, JSON.stringify(colGrid));

  /* ---------- 动态富文本：正文 / 评论 / 转发 ---------- */
  await evalJS("document.querySelector('[data-tab=\"b_dynamic\"]').click(); true");
  await sleep(800);
  await selectCanvasEl('.md-node[data-type="biliDynamicCard"] .bl-dyn-text');
  await sleep(500);
  await evalJS("document.querySelector('#inspector [data-rich-edit][data-rich-field=\"content\"]:not([data-rich-target])').click(); true");
  await sleep(450);
  check('动态正文打开富文本弹窗', await evalJS("!document.getElementById('rtOverlay').hidden"));
  check('富文本弹窗标题区分内容类型', (await evalJS("document.getElementById('rtTitle').textContent")) === '编辑正文');
  await setRichHTML('<div>录音室的灯还亮着。</div><div>《捕梦网》最后一段，今晚一定要把它录完。</div>');
  await applyRichWeight(700);
  await saveRich();
  const dynRich = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='b_dynamic';});
    var n = p.nodes.filter(function(x){return x.type==='biliDynamicCard';})[0];
    var root = document.getElementById('stage').__md.root;
    var body = root.querySelector('.md-node[data-node-id="' + n.id + '"] .bl-dyn-text');
    return { fmt: n.props.contentFormat, html: String(n.props.content || ''), cls: body ? body.className : '' };
  })()`);
  check('动态正文保存为富文本', dynRich.fmt === 'html' && /font-weight:\s*700/.test(dynRich.html), dynRich.html.slice(0, 120));
  check('画布按富文本渲染动态正文', dynRich.cls.indexOf('is-rich') >= 0);

  await evalJS("document.querySelector('#inspector [data-rich-target=\"commentList.0\"]').click(); true");
  await sleep(400);
  check('动态评论打开富文本弹窗', (await evalJS("document.getElementById('rtTitle').textContent")) === '编辑内容');
  await setRichHTML('<div>评论也支持富文本。</div>');
  await applyRichWeight(700);
  await saveRich();
  const dynCmt = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='b_dynamic';});
    var n = p.nodes.filter(function(x){return x.type==='biliDynamicCard';})[0];
    return { fmt: n.props.commentList[0].contentFormat, html: String(n.props.commentList[0].content || '') };
  })()`);
  check('动态评论条目保存富文本', dynCmt.fmt === 'html' && /font-weight:\s*700/.test(dynCmt.html), dynCmt.html.slice(0, 120));

  await selectCanvasEl('.md-node[data-type="biliDynamicCard"] [data-region="comment"]');
  await sleep(500);
  const dynPanel = await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var panel = root.querySelector('.bl-panel[data-panel="comment"]');
    var txt = panel && panel.querySelector('.bl-row-text');
    return { hidden: panel ? panel.hidden : null, cls: txt ? txt.className : '' };
  })()`);
  check('动态评论面板按富文本渲染', dynPanel && dynPanel.hidden === false && dynPanel.cls.indexOf('is-rich') >= 0, JSON.stringify(dynPanel));

  await evalJS("document.querySelector('#inspector [data-rich-target=\"repostList.0\"]').click(); true");
  await sleep(400);
  await setRichHTML('<div>转发条目也支持富文本。</div>');
  await applyRichWeight(700);
  await saveRich();
  const dynRepost = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='b_dynamic';});
    var n = p.nodes.filter(function(x){return x.type==='biliDynamicCard';})[0];
    return { fmt: n.props.repostList[0].contentFormat, html: String(n.props.repostList[0].content || '') };
  })()`);
  check('动态转发条目保存富文本', dynRepost.fmt === 'html' && /font-weight:\s*700/.test(dynRepost.html), dynRepost.html.slice(0, 120));

  /* ---------- 视频评论区：主评论 + 楼中楼 ---------- */
  await evalJS("document.querySelector('[data-tab=\"b_video\"]').click(); true");
  await sleep(800);
  await selectCanvasEl('.bl-comments .bl-c-text');
  await sleep(500);
  await evalJS("document.querySelector('#inspector [data-rich-target=\"items.0\"]').click(); true");
  await sleep(400);
  check('视频评论打开富文本弹窗', (await evalJS("document.getElementById('rtTitle').textContent")) === '编辑内容');
  await setRichHTML('<div>视频评论也支持富文本。</div>');
  await applyRichWeight(700);
  await saveRich();
  const vCmt = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='b_video';});
    var c = p.nodes.filter(function(x){return x.type==='biliComments';})[0];
    return { fmt: c.props.items[0].contentFormat, html: String(c.props.items[0].content || '') };
  })()`);
  check('视频评论条目保存富文本', vCmt.fmt === 'html' && /font-weight:\s*700/.test(vCmt.html), vCmt.html.slice(0, 120));

  await evalJS("document.querySelector('#inspector [data-rich-target=\"items.0.replies.0\"]').click(); true");
  await sleep(400);
  await setRichHTML('<div>楼中楼也支持富文本。</div>');
  await applyRichWeight(700);
  await saveRich();
  const vReply = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='b_video';});
    var c = p.nodes.filter(function(x){return x.type==='biliComments';})[0];
    var r = c.props.items[0].replies[0];
    return { isArr: Array.isArray(c.props.items[0].replies), fmt: r && r.contentFormat, html: r ? String(r.content || '') : '' };
  })()`);
  check('楼中楼升级为结构化数组', vReply.isArr, JSON.stringify(vReply).slice(0, 120));
  check('楼中楼条目保存富文本', vReply.fmt === 'html' && /font-weight:\s*700/.test(vReply.html), vReply.html.slice(0, 120));

  await selectCanvasEl('.bl-comments [data-region="replies.0"]');
  await sleep(500);
  const vReplyPanel = await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var panel = root.querySelector('.bl-c-replies[data-panel="replies.0"]');
    var txt = panel && panel.querySelector('.bl-c-reply-text');
    return { hidden: panel ? panel.hidden : null, cls: txt ? txt.className : '' };
  })()`);
  check('楼中楼按富文本渲染', vReplyPanel && vReplyPanel.hidden === false && vReplyPanel.cls.indexOf('is-rich') >= 0, JSON.stringify(vReplyPanel));

  const replyActPanel = await evalJS(`(function(){
    var sel = document.querySelector('#inspector [data-act-field="panel"]');
    if (!sel) return null;
    return { value: sel.value, options: Array.prototype.map.call(sel.options, function(o){ return o.value; }) };
  })()`);
  check('编辑器里楼中楼动作指向这条评论', replyActPanel && replyActPanel.value === 'replies.0' && replyActPanel.options.length === 1 && replyActPanel.options[0] === 'replies.0', JSON.stringify(replyActPanel));

  /* ---------- 标签栏搜索动作与旧工程升级 ---------- */
  const tabActs = await evalJS(`(function(){
    var s = MD.Store.get();
    var out = {};
    ['b_space', 'b_dynamic'].forEach(function(id){
      var p = s.pages.find(function(x){return x.id===id;});
      var t = p && p.nodes.filter(function(n){return n.type==='biliSpaceTabs';})[0];
      out[id] = t && t.regionActions.search ? t.regionActions.search[0] : null;
    });
    return out;
  })()`);
  check('两个页面的标签栏都配好动态搜索', tabActs.b_space && tabActs.b_space.type === 'dynsearch' && tabActs.b_space.page === 'b_dynamic' && tabActs.b_dynamic && tabActs.b_dynamic.type === 'dynsearch', JSON.stringify(tabActs));

  const upgraded = await evalJS(`(function(){
    var s = JSON.parse(JSON.stringify(MD.Store.get()));
    var tabs = null, cmts = null;
    s.pages.forEach(function(p){
      p.nodes.forEach(function(n){
        if (!tabs && n.type === 'biliSpaceTabs') tabs = n;
        if (!cmts && n.type === 'biliComments') cmts = n;
      });
    });
    delete tabs.regionActions.search;
    delete tabs.props.search;
    cmts.props.items[0].replies = '甲：旧回复一\\n乙：旧回复二';
    var changed = MD.Store.upgradeBiliFeatures(s);
    return {
      changed: changed,
      act: tabs.regionActions.search && tabs.regionActions.search[0],
      label: tabs.props.search,
      replies: cmts.props.items[0].replies
    };
  })()`);
  check('旧工程升级：补标签栏搜索动作', upgraded.changed > 0 && upgraded.act && upgraded.act.type === 'dynsearch' && upgraded.act.page === 'b_dynamic', JSON.stringify(upgraded.act));
  check('旧工程升级：楼中楼文本升级为数组', Array.isArray(upgraded.replies) && upgraded.replies.length === 2 && upgraded.replies[0].name === '甲', JSON.stringify(upgraded.replies));

  /* ---------- 试玩：标签栏搜索动态（过滤 + 清空 + 无命中） ---------- */
  await evalJS("document.querySelector('[data-tab=\"b_dynamic\"]').click(); true");
  await sleep(700);
  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1400);
  await pvClick('.bl-tab-search');
  await sleep(500);
  check('标签栏搜索框打开动态搜索', await pvHas('#md-search-overlay'));
  await evalJS(`(function(){var d=document.getElementById('pvFrame').contentDocument;var i=d.getElementById('md-search-input');i.value='录音室';d.querySelector('[data-go]').click();return true;})()`);
  await sleep(900);
  const searchHit = await evalJS(`(function(){
    var d = document.getElementById('pvFrame').contentDocument;
    var els = d.querySelectorAll('.md-node[data-type="biliDynamicCard"]');
    var ts = d.querySelectorAll('.md-toast');
    return { cards: els.length, hidden: Array.prototype.map.call(els, function(e){return e.hidden;}), toast: ts.length ? ts[ts.length-1].textContent : '' };
  })()`);
  check('动态搜索只显示命中的动态', searchHit.cards === 2 && searchHit.hidden[0] === false && searchHit.hidden[1] === true, JSON.stringify(searchHit));
  check('动态搜索提示命中条数', searchHit.toast.indexOf('找到 1 条动态') >= 0, searchHit.toast);

  await pvClick('.bl-tab-search');
  await sleep(500);
  await evalJS(`(function(){var d=document.getElementById('pvFrame').contentDocument;d.querySelector('[data-all]').click();return true;})()`);
  await sleep(800);
  const searchAll = await evalJS(`(function(){
    var d = document.getElementById('pvFrame').contentDocument;
    var els = d.querySelectorAll('.md-node[data-type="biliDynamicCard"]');
    var ts = d.querySelectorAll('.md-toast');
    return { hidden: Array.prototype.map.call(els, function(e){return e.hidden;}), toast: ts.length ? ts[ts.length-1].textContent : '' };
  })()`);
  check('动态搜索清空后恢复全部', searchAll.hidden.every(function(h){return h === false;}), JSON.stringify(searchAll.hidden));

  await pvClick('.bl-tab-search');
  await sleep(500);
  await evalJS(`(function(){var d=document.getElementById('pvFrame').contentDocument;var i=d.getElementById('md-search-input');i.value='不存在的词';d.querySelector('[data-go]').click();return true;})()`);
  await sleep(800);
  const searchNone = await evalJS(`(function(){
    var d = document.getElementById('pvFrame').contentDocument;
    var els = d.querySelectorAll('.md-node[data-type="biliDynamicCard"]');
    var ts = d.querySelectorAll('.md-toast');
    return { hidden: Array.prototype.map.call(els, function(e){return e.hidden;}), toast: ts.length ? ts[ts.length-1].textContent : '' };
  })()`);
  check('动态搜索无命中时恢复全部并提示', searchNone.hidden.every(function(h){return h === false;}) && searchNone.toast.indexOf('没有找到匹配的动态') >= 0, JSON.stringify(searchNone));
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);

  /* ---------- 论坛分区：页面 / 组件 / 登录门禁 / 筛选 / 字重 ---------- */
  await evalJS("document.querySelector('[data-section=\"forum\"]').click(); true");
  await sleep(900);
  const fInfo = await evalJS(`(function(){
    var s = MD.Store.get();
    var pages = s.pages.filter(function(p){return p.section==='forum';});
    return {
      tabs: document.querySelectorAll('[data-tab]').length,
      ids: pages.map(function(p){return p.id;}),
      total: s.pages.length
    };
  })()`);
  check('论坛分区含 5 个默认页', fInfo.tabs === 5 && fInfo.ids.join(',') === 'f_home,f_latest,f_thread_a,f_thread_b,f_notice', JSON.stringify(fInfo));

  const fPal = await evalJS(`(function(){
    var keys = Array.prototype.map.call(document.querySelectorAll('[data-pal]'), function(e){return e.getAttribute('data-pal');});
    return {
      total: keys.length,
      header: keys.indexOf('forumHeader') >= 0,
      floor: keys.indexOf('forumFloor') >= 0,
      list: keys.indexOf('forumTopicList') >= 0,
      reply: keys.indexOf('forumReplyBox') >= 0
    };
  })()`);
  check('论坛 11 个专属组件进入组件库', fPal.header && fPal.floor && fPal.list && fPal.reply && fPal.total >= 11, JSON.stringify(fPal));

  const fHome = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='f_home';});
    var h = p.nodes.find(function(n){return n.type==='forumHeader';});
    return {
      nodes: p.nodes.length,
      account: h.props.account,
      password: h.props.password,
      login: h.regionActions.login && h.regionActions.login[0].type,
      notice: p.nodes.some(function(n){return n.type==='forumNotice';})
    };
  })()`);
  check('论坛首页 5 个组件、账号密码已配置', fHome.nodes === 5 && fHome.account === '20160529' && fHome.password === 'moyan0529' && fHome.login === 'forumlogin' && fHome.notice, JSON.stringify(fHome));

  await evalJS("document.querySelector('[data-tab=\"f_home\"]').click(); true");
  await sleep(600);
  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1500);
  check('论坛未登录显示门禁', await pvHas('#md-forum-gate'));
  const gateState = await pvEval("return { title: d.title, hidden: d.querySelectorAll('.md-node[hidden]').length };");
  check('论坛未登录时帖子被隐藏', gateState.title === '论坛首页' && gateState.hidden >= 4, JSON.stringify(gateState));

  await pvEval("d.querySelector('.fm-user').value='bad'; d.querySelector('.fm-pass').value='bad'; d.querySelector('.fm-header [data-region=\"login\"]').click(); return true;");
  await sleep(450);
  const badToast = await pvEval("var ts=d.querySelectorAll('.md-toast'); return ts.length ? ts[ts.length-1].textContent : '';");
  const stillGate = await pvHas('#md-forum-gate');
  check('错误账号密码提示且保持锁定', badToast.indexOf('不正确') >= 0 && stillGate, badToast);

  await pvEval("d.querySelector('.fm-user').value='20160529'; d.querySelector('.fm-pass').value='moyan0529'; d.querySelector('.fm-header [data-region=\"login\"]').click(); return true;");
  await sleep(900);
  const unlocked = await pvEval("return { gate: !!d.getElementById('md-forum-gate'), hidden: d.querySelectorAll('.md-node[hidden]').length };");
  check('正确登录后解锁论坛', !unlocked.gate && unlocked.hidden === 0, JSON.stringify(unlocked));

  await pvClick('[data-region="board.0"]');
  await sleep(800);
  check('论坛分区「最新发帖」进入列表页', (await pvTitle()) === '最新发帖');

  const filterTwo = await pvEval("var s=d.querySelector('.fm-filter-select'); s.value='二手'; s.dispatchEvent(new Event('change',{bubbles:true})); return Array.prototype.filter.call(d.querySelectorAll('.fm-topic'), function(r){return getComputedStyle(r).display !== 'none';}).length;");
  check('全部主题筛选：二手 2 条', filterTwo === 2, 'visible=' + filterTwo);

  const hotSort = await pvEval("d.querySelector('[data-fm-sort=\"hot\"]').click(); var rows=Array.prototype.filter.call(d.querySelectorAll('.fm-topic'), function(r){return getComputedStyle(r).display !== 'none';}); return { title: rows[0].querySelector('.fm-topic-title b').textContent, replies: rows[0].getAttribute('data-replies') };");
  check('热门排序按回复数重排', hotSort.replies === '8', JSON.stringify(hotSort));

  const allHot = await pvEval("var s=d.querySelector('.fm-filter-select'); s.value=''; s.dispatchEvent(new Event('change',{bubbles:true})); d.querySelector('[data-fm-sort=\"hot\"]').click(); var rows=Array.prototype.slice.call(d.querySelectorAll('.fm-topic')); var vis=Array.prototype.filter.call(rows, function(r){return getComputedStyle(r).display !== 'none';}); return { first: vis[0].getAttribute('data-replies'), visible: vis.length };");
  check('清空筛选后热门第一为 33 回复', allHot.first === '33' && allHot.visible === 10, JSON.stringify(allHot));

  await pvClick('[data-region="topic.0"]');
  await sleep(800);
  check('点帖子标题进入帖子页', (await pvTitle()) === '帖子 · 打群架口号');
  const fThread = await pvEval("return { floors: d.querySelectorAll('.fm-floor').length, host: d.querySelector('.fm-host-badge') ? d.querySelector('.fm-host-badge').textContent : '', title: d.querySelector('.fm-thread-title').textContent };");
  check('帖子页 3 层、1 楼为楼主', fThread.floors === 3 && fThread.host === '楼主' && fThread.title.indexOf('打群架') >= 0, JSON.stringify(fThread));

  await pvClick('[data-region="back"]');
  await sleep(700);
  check('帖子页返回列表', (await pvTitle()) === '最新发帖');

  await pvClick('[data-region="topic.9"]');
  await sleep(800);
  const noticeInfo = await pvEval("return { title: d.title, text: d.querySelector('.fm-floor-text').textContent };");
  check('停站公告页与公告正文', noticeInfo.title === '停站公告' && noticeInfo.text.indexOf('维护成本') >= 0 && noticeInfo.text.indexOf('可正常浏览') >= 0, JSON.stringify(noticeInfo).slice(0, 120));
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);

  /* 标题 / 正文字重 */
  await evalJS("document.querySelector('[data-tab=\"f_latest\"]').click(); true");
  await sleep(700);
  await selectCanvasEl('.fm-topic');
  await sleep(500);
  await setInspectorSelect('#inspector [data-path="items.0.weight"]', '700');
  await sleep(700);
  const titleWeight = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='f_latest';});
    var n = p.nodes.find(function(x){return x.type==='forumTopicList';});
    var b = document.getElementById('stage').__md.root.querySelector('.fm-topic-title b');
    return { prop: n.props.items[0].weight, fw: b ? getComputedStyle(b).fontWeight : '' };
  })()`);
  check('最新发帖标题字重可改', titleWeight.prop === '700' && titleWeight.fw === '700', JSON.stringify(titleWeight));

  await evalJS("document.querySelector('[data-tab=\"f_home\"]').click(); true");
  await sleep(700);
  await selectCanvasEl('.fm-link-row');
  await sleep(500);
  await setInspectorSelect('#inspector [data-path="items.0.weight"]', '700');
  await sleep(700);
  const homeWeight = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='f_home';});
    var n = p.nodes.find(function(x){return x.type==='forumTopicLinks';});
    var b = document.getElementById('stage').__md.root.querySelector('.fm-link-row b');
    return { prop: n.props.items[0].weight, fw: b ? getComputedStyle(b).fontWeight : '' };
  })()`);
  check('主页帖子标题字重可改', homeWeight.prop === '700' && homeWeight.fw === '700', JSON.stringify(homeWeight));

  await evalJS("document.querySelector('[data-tab=\"f_thread_a\"]').click(); true");
  await sleep(700);
  await selectCanvasEl('.fm-floor');
  await sleep(500);
  await setInspectorSelect('#inspector [data-path="weight"]', '700');
  await sleep(700);
  const bodyWeight = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='f_thread_a';});
    var n = p.nodes.find(function(x){return x.type==='forumFloor';});
    var t = document.getElementById('stage').__md.root.querySelector('.fm-floor-text');
    return { prop: n.props.weight, fw: t ? getComputedStyle(t).fontWeight : '' };
  })()`);
  check('帖子页正文字重可改', bodyWeight.prop === '700' && bodyWeight.fw === '700', JSON.stringify(bodyWeight));

  const fSeed = await evalJS(`(function(){
    var fake = { version: 4, width: 1000, sections: MD.defaultSections(), activeSection: 'weijie', activePage: 'p1', demoSeed: 2,
      pages: [{ id: 'p1', section: 'weijie', name: '首页', nodes: [] }] };
    var n = MD.Store.seedForumPages(fake);
    var again = MD.Store.seedForumPages(fake);
    return { added: n, again: again, pages: fake.pages.length, home: fake.pages.some(function(p){return p.id==='f_home';}), notice: fake.pages.some(function(p){return p.id==='f_notice';}) };
  })()`);
  check('旧工程自动补齐论坛页且只补一次', fSeed.added === 5 && fSeed.again === 0 && fSeed.home && fSeed.notice, JSON.stringify(fSeed));

  const fExport = await evalJS("MD.Exporter.buildGameHTML(MD.Store.get(), 'f_home')");
  check('导出含论坛页、门禁与筛选控件', fExport.indexOf('f_latest') >= 0 && fExport.indexOf('forumlogin') >= 0 && fExport.indexOf('"forum"') >= 0 && fExport.indexOf('fm-filter-select') >= 0);
  check('导出含论坛样式', fExport.indexOf('.fm-header{') >= 0 && fExport.indexOf('.md-forum-gate{') >= 0);
  const fPath = path.join(__dirname, 'st-forum.html');
  fs.writeFileSync(fPath, fExport);

  /* ---------- 论坛修复：组件库通栏 / 旧工程修复 / 帖子编辑定位 ---------- */
  await evalJS("document.querySelector('[data-tab-add]').click(); true");
  await sleep(800);
  const probePageId = await evalJS("MD.Store.get().pages[MD.Store.get().pages.length - 1].id");
  await evalJS("document.querySelector('[data-pal=\"forumHeader\"]').click(); true");
  await sleep(800);
  const fullHeader = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='${probePageId}';});
    var n = p && p.nodes.filter(function(x){return x.type==='forumHeader';})[0];
    return n ? { x: n.x, y: n.y, w: n.w } : null;
  })()`);
  check('组件库新增论坛顶栏自动通栏', fullHeader && fullHeader.x === 0 && fullHeader.y === 0 && fullHeader.w === 1000, JSON.stringify(fullHeader));

  await evalJS("document.getElementById('stage').__md.root.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:9,pointerType:'mouse'})); true");
  await sleep(300);
  await evalJS(`(function(){
    window.confirm = function(){ return true; };
    var m = document.querySelector('[data-page-menu="${probePageId}"]');
    if (!m) return false;
    m.click();
    var d = document.querySelector('.page-menu [data-menu-del]');
    if (!d) return false;
    d.click();
    return true;
  })()`);
  await sleep(500);

  const repaired = await evalJS(`(function(){
    var fake = { version: 4, width: 1000, pages: [{ id: 'x', section: 'forum', nodes: [
      { id: 'h', type: 'forumHeader', x: 140, y: 80, w: 600, props: {}, actions: [], regionActions: {} }
    ] }] };
    var n = MD.Store.repairFullWidthBlocks(fake);
    var h = fake.pages[0].nodes[0];
    return { n: n, x: h.x, y: h.y, w: h.w };
  })()`);
  check('旧工程 600 宽论坛顶栏自动修复', repaired.n === 1 && repaired.x === 0 && repaired.y === 0 && repaired.w === 1000, JSON.stringify(repaired));

  await evalJS("document.querySelector('[data-tab=\"f_latest\"]').click(); true");
  await sleep(700);
  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var row = root.querySelector('.fm-topic[data-order="0"]');
    var r = row.getBoundingClientRect();
    row.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerId: 33, pointerType: 'mouse', clientX: r.left + 10, clientY: r.top + 10, screenX: r.left + 10, screenY: r.top + 10 }));
    return true;
  })()`);
  await sleep(600);
  const topicEdit = await evalJS(`(function(){
    var host = document.getElementById('inspector');
    var item = host.querySelector('.list-item[data-item-index="0"]');
    var r = item ? item.getBoundingClientRect() : null;
    var hr = host.getBoundingClientRect();
    return {
      focus: item ? item.classList.contains('focus') : false,
      inView: r ? r.top >= hr.top - 1 && r.top <= hr.bottom - 40 : false,
      link: !!host.querySelector('[data-path="items.0.link"]'),
      target: !!host.querySelector('[data-path="items.0.targetPage"]')
    };
  })()`);
  check('选中帖子行定位到该帖编辑栏', topicEdit.focus && topicEdit.inView && topicEdit.link && topicEdit.target, JSON.stringify(topicEdit));

  const fieldOrder = await evalJS(`(function(){
    var paths = Array.prototype.map.call(document.querySelectorAll('#inspector [data-path^="items.0."]'), function(el){return el.getAttribute('data-path');});
    return { pages: paths.indexOf('items.0.pages'), link: paths.indexOf('items.0.link'), target: paths.indexOf('items.0.targetPage') };
  })()`);
  check('可跳转 / 跳转到 位于页码之后', fieldOrder.pages >= 0 && fieldOrder.link === fieldOrder.pages + 1 && fieldOrder.target === fieldOrder.link + 1, JSON.stringify(fieldOrder));

  const itemLink0 = await evalJS(`(function(){
    var s = MD.Store.get(); var p = s.pages.find(function(x){return x.id==='f_latest';});
    var n = p.nodes.find(function(x){return x.type==='forumTopicList';});
    return { link: n.props.items[0].link, target: n.props.items[0].targetPage, act: n.regionActions['topic.0'] && n.regionActions['topic.0'][0] };
  })()`);
  check('旧工程回填可跳转字段', itemLink0.link === true && itemLink0.target === 'f_thread_a' && itemLink0.act && itemLink0.act.page === 'f_thread_a', JSON.stringify(itemLink0));

  await evalJS(`(function(){
    var el = document.querySelector('#inspector [data-path="items.0.link"]');
    el.checked = false; el.dispatchEvent(new Event('change', { bubbles: true })); return true;
  })()`);
  await sleep(500);
  const unlinked = await evalJS(`(function(){
    var s = MD.Store.get(); var p = s.pages.find(function(x){return x.id==='f_latest';});
    var n = p.nodes.find(function(x){return x.type==='forumTopicList';});
    return { act: n.regionActions['topic.0'] || null };
  })()`);
  check('取消可跳转自动移除动作', unlinked.act === null, JSON.stringify(unlinked));

  await evalJS(`(function(){
    var el = document.querySelector('#inspector [data-path="items.0.link"]');
    el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); return true;
  })()`);
  await sleep(500);
  await setInspectorSelect('#inspector [data-path="items.0.targetPage"]', 'f_thread_b');
  await sleep(500);
  const relinked = await evalJS(`(function(){
    var s = MD.Store.get(); var p = s.pages.find(function(x){return x.id==='f_latest';});
    var n = p.nodes.find(function(x){return x.type==='forumTopicList';});
    return { link: n.props.items[0].link, target: n.props.items[0].targetPage, act: n.regionActions['topic.0'] && n.regionActions['topic.0'][0] };
  })()`);
  check('勾选可跳转并选页面自动写动作', relinked.link === true && relinked.target === 'f_thread_b' && relinked.act && relinked.act.page === 'f_thread_b', JSON.stringify(relinked));

  /* ---------- OO 分区 ---------- */
  await evalJS("document.querySelector('[data-section=\"oo\"]').click(); true");
  await sleep(800);
  const ooInfo = await evalJS(`(function(){
    var s = MD.Store.get();
    var pages = s.pages.filter(function(p){return p.section==='oo';});
    var keys = Array.prototype.map.call(document.querySelectorAll('[data-pal]'), function(e){return e.getAttribute('data-pal');});
    return {
      tabs: document.querySelectorAll('[data-tab]').length,
      ids: pages.map(function(p){return p.id;}),
      pal: { login: keys.indexOf('ooLogin') >= 0, chat: keys.indexOf('ooChat') >= 0, bar: keys.indexOf('ooTitlebar') >= 0, contacts: keys.indexOf('ooContacts') >= 0,
             groupList: keys.indexOf('ooGroupList') >= 0, groupChat: keys.indexOf('ooGroupChat') >= 0, groupMembers: keys.indexOf('ooGroupMembers') >= 0 }
    };
  })()`);
  check('OO 分区含登录、主界面与 3 个群聊页', ooInfo.ids.indexOf('o_login') >= 0 && ooInfo.ids.indexOf('o_main') >= 0 && ooInfo.ids.indexOf('o_group') >= 0 && ooInfo.ids.indexOf('o_group_club') >= 0 && ooInfo.ids.indexOf('o_groups') < 0, JSON.stringify(ooInfo.ids));
  check('OO 6 个专属组件进入组件库', ooInfo.pal.login && ooInfo.pal.chat && ooInfo.pal.bar && ooInfo.pal.contacts && ooInfo.pal.groupChat && ooInfo.pal.groupMembers && !ooInfo.pal.groupList, JSON.stringify(ooInfo.pal));

  const ooLogin = await evalJS(`(function(){
    var s = MD.Store.get(); var p = s.pages.find(function(x){return x.id==='o_login';});
    var n = p.nodes.find(function(x){return x.type==='ooLogin';});
    return { nodes: p.nodes.length, account: n.props.account, password: n.props.password, act: n.regionActions.login && n.regionActions.login[0] };
  })()`);
  check('OO 登录页账号与本页动作已配置', ooLogin.nodes === 1 && ooLogin.account === '3302253187' && ooLogin.password === '20030801dwtgqxzywl' && ooLogin.act && ooLogin.act.type === 'oologin' && ooLogin.act.page === 'o_main', JSON.stringify(ooLogin));

  await evalJS("document.querySelector('[data-tab=\"o_login\"]').click(); true");
  await sleep(600);
  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1400);
  check('OO 登录页可预览', (await pvTitle()) === 'OO 登录');
  await pvEval("d.querySelector('.oo-user').value='bad'; d.querySelector('.oo-pass').value='bad'; d.querySelector('[data-region=\"login\"]').click(); return true;");
  await sleep(450);
  const ooBad = await pvEval("var ts=d.querySelectorAll('.md-toast'); return { toast: ts.length ? ts[ts.length-1].textContent : '', title: d.title };");
  check('OO 错误账号密码提示、停留登录页', ooBad.toast.indexOf('不正确') >= 0 && ooBad.title === 'OO 登录', JSON.stringify(ooBad));

  await pvEval("d.querySelector('.oo-user').value='3302253187'; d.querySelector('.oo-pass').value='20030801dwtgqxzywl'; d.querySelector('[data-region=\"login\"]').click(); return true;");
  await sleep(900);
  check('OO 正确登录进入主界面', (await pvTitle()) === 'OO 主界面');
  const ooUserTarget = await pvEval("var el=d.querySelector('.oo-tb-user span'); return el ? el.textContent : '';");
  check('OO 登录目标账号后显示目标昵称', ooUserTarget === '牧星者', ooUserTarget);
  const ooMain = await pvEval("return { bar: !!d.querySelector('.oo-titlebar'), chat: !!d.querySelector('.oo-chat'), contacts: !!d.querySelector('.oo-contacts'), history: d.querySelector('.oo-history') ? d.querySelector('.oo-history').hidden : null };");
  check('OO 主界面三栏齐全、历史弹层默认收起', ooMain.bar && ooMain.chat && ooMain.contacts && ooMain.history === true, JSON.stringify(ooMain));

  await pvClick('[data-region="history"]');
  await sleep(500);
  check('点时钟展开历史消息', (await pvEval("return d.querySelector('.oo-history').hidden;")) === false);
  const ooFilter = await pvEval("var s=d.querySelector('.oo-date-select'); s.value='2026/11/15'; s.dispatchEvent(new Event('change',{bubbles:true})); return Array.prototype.filter.call(d.querySelectorAll('.oo-day'), function(x){return getComputedStyle(x).display !== 'none';}).length;");
  check('历史消息按日期过滤', ooFilter === 1, 'visible=' + ooFilter);
  const ooAll = await pvEval("var s=d.querySelector('.oo-date-select'); s.value=''; s.dispatchEvent(new Event('change',{bubbles:true})); return Array.prototype.filter.call(d.querySelectorAll('.oo-day'), function(x){return getComputedStyle(x).display !== 'none';}).length;");
  check('历史消息恢复全部日期', ooAll === 2, 'visible=' + ooAll);
  await pvClick('[data-region="historyClose"]');
  await sleep(450);
  check('关闭历史消息弹层', (await pvEval("return d.querySelector('.oo-history').hidden;")) === true);
  await pvClick('[data-region="send"]');
  await sleep(350);
  const ooSend = await pvEval("var ts=d.querySelectorAll('.md-toast'); return ts.length ? ts[ts.length-1].textContent : '';");
  check('OO 发送按钮提示', ooSend.indexOf('已发送') >= 0, ooSend);

  await pvClick('[data-region="logout"]');
  await sleep(700);
  check('OO 退出登录回到登录页', (await pvTitle()) === 'OO 登录');
  await pvClick('[data-region="switch"]');
  await sleep(400);
  check('OO 切换账号面板展开', (await pvEval("return !d.querySelector('.oo-accounts').hidden;")) === true);
  await pvClick('[data-region="useInitial"]');
  await sleep(800);
  const ooInitialUser = await pvEval("var el=d.querySelector('.oo-tb-user span'); return el ? el.textContent : '';");
  check('OO 一键回到初始账号', (await pvTitle()) === 'OO 主界面' && ooInitialUser === '枯鹃野鹤。', ooInitialUser);
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);

  await evalJS("document.querySelector('[data-tab=\"o_main\"]').click(); true");
  await sleep(500);
  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1300);
  const ooBootPreview = await pvEval("var u=d.querySelector('.oo-tb-user span'); return { title: d.title, user: u ? u.textContent : '' };");
  check('试玩 OO 主界面直接以初始账号进入', ooBootPreview.title === 'OO 主界面' && ooBootPreview.user === '枯鹃野鹤。', JSON.stringify(ooBootPreview));
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);

  const ooSeed = await evalJS(`(function(){
    var fake = { version: 4, width: 1000, sections: MD.defaultSections(), demoSeed: 2, forumSeed: 1, pages: [{ id: 'p1', section: 'weijie', name: '首页', nodes: [] }] };
    var n = MD.Store.seedOOPages(fake);
    var again = MD.Store.seedOOPages(fake);
    return { added: n, again: again, login: fake.pages.some(function(p){return p.id==='o_login';}), main: fake.pages.some(function(p){return p.id==='o_main';}) };
  })()`);
  check('旧工程自动补齐 OO 页且只补一次', ooSeed.added === 2 && ooSeed.again === 0 && ooSeed.login && ooSeed.main, JSON.stringify(ooSeed));

  const ooExport = await evalJS("MD.Exporter.buildGameHTML(MD.Store.get(), 'o_main')");
  check('导出含 OO 登录与账号切换', ooExport.indexOf('oologin') >= 0 && ooExport.indexOf('oo-accounts') >= 0 && ooExport.indexOf('oo-date-select') >= 0);
  check('导出含 OO 群聊页与群成员', ooExport.indexOf('oo-gchat') >= 0 && ooExport.indexOf('o_group_class') >= 0 && ooExport.indexOf('o_group_club') >= 0 && ooExport.indexOf('oo-glist') < 0);
  const oPath = path.join(__dirname, 'st-oo.html');
  fs.writeFileSync(oPath, ooExport);

﻿  /* ---------- OO 群聊：群在联系人栏 ---------- */
  await evalJS("document.querySelector('[data-tab=\"o_main\"]').click(); true");
  await sleep(700);
  const gList = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='o_main';});
    var c = p.nodes.find(function(x){return x.type==='ooContacts';});
    var names = c.props.items.map(function(it){return it.name;});
    var acts = c.regionActions || {};
    var map = {};
    c.props.items.forEach(function(it, i){
      var a = acts['conv.' + i];
      map[it.name] = a && a[0] && a[0].page;
    });
    return {
      pages: s.pages.filter(function(x){return x.section==='oo';}).map(function(x){return x.id;}).join(','),
      names: names.join('|'),
      map: map,
      conv1: acts['conv.1'] && acts['conv.1'][0].page,
      conv2: acts['conv.2'] && acts['conv.2'][0].page,
      conv3: acts['conv.3'] && acts['conv.3'][0].page,
      groupPage: !!s.pages.find(function(x){return x.id==='o_groups';}),
      pal: !!document.querySelector('[data-pal="ooGroupList"]')
    };
  })()`);
  check('OO 群不再单独列页面、群列表组件已移除', gList.pages.indexOf('o_groups') < 0 && gList.pages.indexOf('o_group') >= 0 && gList.pages.indexOf('o_group_club') >= 0 && !gList.groupPage && !gList.pal, JSON.stringify(gList));
  check('联系人栏含 3 个群会话并各自指向群聊页', ['捕梦网筹备组', '高三（3）班 · 毕业前夜', '南城大学 · 动画社'].every(function (n) { return gList.names.indexOf(n) >= 0; }) && gList.map['捕梦网筹备组'] === 'o_group' && gList.map['高三（3）班 · 毕业前夜'] === 'o_group_class' && gList.map['南城大学 · 动画社'] === 'o_group_club', JSON.stringify(gList));

  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1400);
  check('OO 主界面可预览', (await pvTitle()) === 'OO 主界面');
  const align = await pvEval("var chat=d.querySelector('.oo-chat');var ct=d.querySelector('.oo-contacts');var area=d.querySelector('.oo-msg-area');var cs=getComputedStyle(area);return { chat: chat.offsetHeight, contacts: ct.offsetHeight, overflow: cs.overflowY, scroll: area.scrollHeight > area.clientHeight };");
  check('单聊高度与右侧联系人栏对齐', align.chat === align.contacts && align.chat === 660 && align.overflow === 'auto', JSON.stringify(align));

  await pvEval("var cs=d.querySelectorAll('.oo-contacts .oo-conv');for(var i=0;i<cs.length;i++){var b=cs[i].querySelector('.oo-conv-body b');if(b&&b.textContent.trim()==='捕梦网筹备组'){cs[i].click();return true;}}return false;");
  await sleep(900);
  check('联系人栏点群进入群聊页', (await pvTitle()) === '群聊 · 捕梦网筹备组');
  const gChat = await pvEval("return { name: d.querySelector('.oo-gchat-title b').textContent, members: d.querySelectorAll('.oo-gm-row').length, announceHidden: (d.querySelector('.oo-gannounce')||{}).hidden, msgs: d.querySelectorAll('.oo-msg').length };");
  check('群聊页：群名 / 成员栏 / 公告默认收起', gChat.name === '捕梦网筹备组' && gChat.members === 8 && gChat.announceHidden === true && gChat.msgs === 8, JSON.stringify(gChat));
  const gAlign = await pvEval("var chat=d.querySelector('.oo-chat');var ct=d.querySelector('.oo-contacts');var mem=d.querySelector('.oo-group-members');var wrap=mem&&mem.closest('.md-node');var area=d.querySelector('.oo-msg-area');var cs=getComputedStyle(area);return { chat: chat&&chat.offsetHeight, contacts: ct&&ct.offsetHeight, memHidden: wrap?wrap.hidden:null, overflow: cs.overflowY, scroll: area.scrollHeight > area.clientHeight };");
  check('群聊与联系人栏等高 660、成员抽屉默认收起、消息区内部滚动', gAlign.chat === 660 && gAlign.contacts === 660 && gAlign.memHidden === true && gAlign.overflow === 'auto' && gAlign.scroll === true, JSON.stringify(gAlign));

  await pvClick('[data-region="announce"]');
  await sleep(400);
  check('点群公告展开群公告', (await pvEval("return d.querySelector('.oo-gannounce').hidden;")) === false);

  await pvClick('[data-region="history"]');
  await sleep(500);
  check('群聊历史消息弹层默认收起后展开', (await pvEval("return d.querySelector('.oo-history').hidden;")) === false);
  const gFilter = await pvEval("var s=d.querySelector('.oo-date-select'); s.value='2026/11/14'; s.dispatchEvent(new Event('change',{bubbles:true})); return d.querySelectorAll('.oo-day:not([hidden])').length;");
  check('群历史按日期过滤', gFilter === 1, 'visible=' + gFilter);
  await pvClick('[data-region="historyClose"]');
  await sleep(300);

  await pvClick('[data-region="members"]');
  await sleep(500);
  await pvClick('[data-region="member.0"]');
  await sleep(350);
  const gToast = await pvEval("var ts=d.querySelectorAll('.md-toast'); return ts.length ? ts[ts.length-1].textContent : '';");
  check('点群成员提示 @昵称', gToast.indexOf('@牧星者') >= 0, gToast);

  await pvClick('[data-region="send"]');
  await sleep(300);
  const gSend = await pvEval("var ts=d.querySelectorAll('.md-toast'); return ts.length ? ts[ts.length-1].textContent : '';");
  check('群聊发送提示', gSend.indexOf('已发送') >= 0, gSend);

  const noHome = await pvEval("return { nav: !!d.querySelector('.oo-tb-nav'), home: !!d.querySelector('.oo-gchat [data-region=\"home\"]') };");
  check('群聊页没有「消息」按钮', noHome.nav === false && noHome.home === false, JSON.stringify(noHome));
  await pvEval("var cs=d.querySelectorAll('.oo-contacts .oo-conv');for(var i=0;i<cs.length;i++){var b=cs[i].querySelector('.oo-conv-body b');if(b&&b.textContent.trim()==='牧星者'){cs[i].click();return true;}}return false;");
  await sleep(900);
  check('点联系人「牧星者」回主界面', (await pvTitle()) === 'OO 主界面');
  await pvEval("var cs=d.querySelectorAll('.oo-contacts .oo-conv');for(var i=0;i<cs.length;i++){var b=cs[i].querySelector('.oo-conv-body b');if(b&&b.textContent.indexOf('动画社')>=0){cs[i].click();return true;}}return false;");
  await sleep(900);
  const g3 = await pvEval("return { title: d.title, name: d.querySelector('.oo-gchat-title b').textContent, members: d.querySelectorAll('.oo-gm-row').length };");
  check('动画社群聊页可进入', g3.title === '群聊 · 动画社' && g3.name === '南城大学 · 动画社' && g3.members === 7, JSON.stringify(g3));
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);

  const ooGroupSeed = await evalJS(`(function(){
    var fake = { version: 4, width: 1000, sections: MD.defaultSections(), demoSeed: 2, forumSeed: 1, ooSeed: 1, ooGroupSeed: 1, pages: [
      { id: 'o_groups', section: 'oo', name: 'OO 群消息', nodes: [
        { id: 'g1', type: 'ooTitlebar', props: {}, regionActions: {} },
        { id: 'g2', type: 'ooGroupList', props: { items: [] }, regionActions: {} },
        { id: 'g3', type: 'ooContacts', props: { items: [] }, regionActions: {} }
      ] },
      { id: 'o_main', section: 'oo', name: 'OO 主界面', nodes: [
        { id: 't1', type: 'ooTitlebar', props: {}, regionActions: { groups: [{ type: 'goto', page: 'o_groups' }] } },
        { id: 'c1', type: 'ooContacts', props: { items: [{ name: '牧星者' }] }, regionActions: { 'conv.0': [{ type: 'toast', text: 'x' }] } }
      ] }
    ] };
    var n = MD.Store.seedOOGroupPages(fake);
    var again = MD.Store.seedOOGroupPages(fake);
    var main = fake.pages.find(function(p){return p.id==='o_main';});
    var bar = main.nodes.find(function(x){return x.type==='ooTitlebar';});
    var contacts = main.nodes.find(function(x){return x.type==='ooContacts';});
    var group = fake.pages.find(function(p){return p.id==='o_group';});
    var gbar = group && group.nodes.find(function(x){return x.type==='ooTitlebar';});
    return { pages: fake.pages.length, again: again, removedGroups: !fake.pages.some(function(p){return p.id==='o_groups';}),
      groupHome: gbar && gbar.regionActions.home ? gbar.regionActions.home[0].page : '',
      groupHomeText: (gbar && gbar.props && gbar.props.homeText) || '',
      oldAction: bar.regionActions.groups ? 'yes' : 'no',
      conv: contacts.props.items.length,
      conv1: contacts.regionActions['conv.1'] && contacts.regionActions['conv.1'][0].page };
  })()`);
  check('旧工程群升级：删群消息页 / 群聊页去掉「消息」/ 联系人栏补群', ooGroupSeed.pages === 4 && ooGroupSeed.again === 0 && ooGroupSeed.removedGroups && ooGroupSeed.groupHome === '' && ooGroupSeed.groupHomeText === '' && ooGroupSeed.oldAction === 'no' && ooGroupSeed.conv === 4 && ooGroupSeed.conv1 === 'o_group', JSON.stringify(ooGroupSeed));

  /* ---------- OO 群聊页：聊窗 + 联系人（与单聊同宽）+ 可折叠成员抽屉 ---------- */
  const ooLayout = await evalJS(`(function(){
    var out = { seed: MD.Store.get().ooGroupSeed, pages: {} };
    ['o_group','o_group_class','o_group_club'].forEach(function(id){
      var p = MD.Store.get().pages.find(function(x){return x.id===id;});
      var t = {};
      (p.nodes||[]).forEach(function(n){ t[n.type] = { x: n.x, w: n.w, home: (n.props||{}).homeText || '', homeAct: !!(n.regionActions||{}).home }; });
      out.pages[id] = t;
    });
    var main = MD.Store.get().pages.find(function(x){return x.id==='o_main';});
    out.main = (main.nodes||[]).map(function(n){ return n.type; });
    return out;
  })()`);
  const layOk = ['o_group', 'o_group_class', 'o_group_club'].every(function (id) {
    const t = ooLayout.pages[id] || {};
    return !!t.ooTitlebar && t.ooTitlebar.home === '' && t.ooTitlebar.homeAct === false &&
      !!t.ooGroupChat && t.ooGroupChat.w === 620 &&
      !!t.ooGroupMembers && t.ooGroupMembers.x === 380 && t.ooGroupMembers.w === 240 &&
      !!t.ooContacts && t.ooContacts.x === 620 && t.ooContacts.w === 380;
  });
  check('群聊页：聊窗 620 + 联系人 380（与单聊同宽）+ 成员抽屉 240，且顶栏无「消息」', layOk && ooLayout.seed === 5, JSON.stringify(ooLayout));
  check('单聊页仍是两栏（聊窗 + 联系人，无成员栏）', ooLayout.main.indexOf('ooGroupMembers') < 0 && ooLayout.main.indexOf('ooContacts') >= 0, JSON.stringify(ooLayout.main));

  const ooContactsSame = await evalJS(`(function(){
    var s = MD.Store.get();
    var main = s.pages.find(function(p){return p.id==='o_main';});
    var mc = (main.nodes||[]).find(function(n){return n.type==='ooContacts';});
    var g = s.pages.find(function(p){return p.id==='o_group';});
    var gc = (g.nodes||[]).find(function(n){return n.type==='ooContacts';});
    return { same: JSON.stringify(mc.props.items) === JSON.stringify(gc.props.items),
      first: (mc.props.items[0] || {}).name, count: mc.props.items.length };
  })()`);
  check('两页联系人栏内容一致（顺序由 ↑↓ 决定，不再自动按时间排）', ooContactsSame.same && ooContactsSame.count >= 4, JSON.stringify(ooContactsSame));

  const ooConvActs = await evalJS(`(function(){
    var p = MD.Store.get().pages.find(function(x){return x.id==='o_group';});
    var c = (p.nodes||[]).find(function(n){return n.type==='ooContacts';});
    var a = (c && c.regionActions) || {};
    var map = {};
    (c.props.items || []).forEach(function(it, i){
      var act = a['conv.' + i];
      map[it.name] = act && act[0] && act[0].page;
    });
    return { first: (c.props.items[0] || {}).name, map: map };
  })()`);
  check('群页联系人：点群跳对应群页、点牧星者回单聊', ooConvActs.map['捕梦网筹备组'] === 'o_group' && ooConvActs.map['高三（3）班 · 毕业前夜'] === 'o_group_class' && ooConvActs.map['南城大学 · 动画社'] === 'o_group_club' && ooConvActs.map['牧星者'] === 'o_main', JSON.stringify(ooConvActs));

  const ooSeedV4 = await evalJS(`(function(){
    var fake = { version: 4, width: 1000, sections: MD.defaultSections(), demoSeed: 2, forumSeed: 1, ooSeed: 1, ooGroupSeed: 3, pages: [
      { id: 'o_group', section: 'oo', name: '群聊 · 捕梦网筹备组', nodes: [
        { id: 'a', type: 'ooTitlebar', props: { homeText: '消息' }, regionActions: { home: [{ type:'goto', page:'o_main' }] } },
        { id: 'b', type: 'ooGroupChat', props: {}, regionActions: {} },
        { id: 'c', type: 'ooGroupMembers', props: {}, regionActions: {} }
      ] }
    ] };
    var n = MD.Store.seedOOGroupPages(fake);
    var again = MD.Store.seedOOGroupPages(fake);
    var p = fake.pages.find(function(x){return x.id==='o_group';});
    var c = (p.nodes||[]).find(function(x){return x.type==='ooContacts';});
    var m = (p.nodes||[]).find(function(x){return x.type==='ooGroupMembers';});
    var chat = (p.nodes||[]).find(function(x){return x.type==='ooGroupChat';});
    var bar = (p.nodes||[]).find(function(x){return x.type==='ooTitlebar';});
    return { n: n, again: again, seed: fake.ooGroupSeed, contacts: !!c, cx: c && c.x, cw: c && c.w,
      mx: m && m.x, mw: m && m.w, chatW: chat && chat.w,
      membersAct: !!(chat && chat.regionActions && chat.regionActions.members),
      home: (bar.props || {}).homeText || '', homeAct: !!(bar.regionActions || {}).home };
  })()`);
  check('旧工程群页升级 v5：补联系人 + 补成员动作 + 删「消息」+ 重排', ooSeedV4.contacts && ooSeedV4.cx === 620 && ooSeedV4.cw === 380 && ooSeedV4.mx === 380 && ooSeedV4.mw === 240 && ooSeedV4.chatW === 620 && ooSeedV4.membersAct === true && ooSeedV4.home === '' && ooSeedV4.homeAct === false && ooSeedV4.again === 0 && ooSeedV4.seed === 5, JSON.stringify(ooSeedV4));

  await evalJS("document.querySelector('[data-tab=\"o_group\"]').click(); true");
  await sleep(600);
  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1400);
  const ooPv = await pvEval("var chat=d.querySelector('.oo-gchat');var con=d.querySelector('.oo-contacts');var mem=d.querySelector('.oo-group-members');var wrap=mem&&mem.closest('.md-node');var nav=d.querySelector('.oo-tb-nav');return { chat: chat&&chat.offsetHeight, con: con&&con.offsetHeight, memHidden: wrap?wrap.hidden:null, nav: !!nav, title: d.title };");
  check('试玩：聊窗与联系人等高 660、成员抽屉默认收起、无「消息」按钮', ooPv.chat === 660 && ooPv.con === 660 && ooPv.memHidden === true && ooPv.nav === false && ooPv.title === '群聊 · 捕梦网筹备组', JSON.stringify(ooPv));
  await pvClick('.oo-gchat [data-region="members"]');
  await sleep(700);
  const ooPvOpen = await pvEval("var mem=d.querySelector('.oo-group-members');var wrap=mem&&mem.closest('.md-node');return { hidden: wrap?wrap.hidden:null, h: mem&&mem.offsetHeight, rows: d.querySelectorAll('.oo-gm-row').length };");
  check('点「群成员」展开抽屉并显示成员', ooPvOpen.hidden === false && ooPvOpen.h === 660 && ooPvOpen.rows > 0, JSON.stringify(ooPvOpen));
  await pvClick('.oo-gchat .oo-msg-area');
  await sleep(600);
  const ooPvBlank = await pvEval("var mem=d.querySelector('.oo-group-members');var wrap=mem&&mem.closest('.md-node');return { hidden: wrap?wrap.hidden:null };");
  check('点群聊空白处收起成员抽屉', ooPvBlank.hidden === true, JSON.stringify(ooPvBlank));
  await pvClick('.oo-gchat [data-region="members"]');
  await sleep(600);
  await pvClick('.oo-gchat [data-region="members"]');
  await sleep(600);
  const ooPvClose = await pvEval("var mem=d.querySelector('.oo-group-members');var wrap=mem&&mem.closest('.md-node');return { hidden: wrap?wrap.hidden:null };");
  check('👥 动作可反复切换（逻辑层；抽屉盖住图标时用空白处收起）', ooPvClose.hidden === true, JSON.stringify(ooPvClose));
  await sleep(600);
  const ooPvTitleBefore = await pvTitle();
  const ooPvSwitch = await pvEval("var cs=d.querySelectorAll('.oo-contacts .oo-conv');for(var i=0;i<cs.length;i++){var b=cs[i].querySelector('.oo-conv-body b');if(b&&b.textContent.indexOf('高三')>=0){cs[i].click();return true;}}return false;");
  await sleep(900);
  const ooPvSwitched = await pvEval("var t=d.querySelector('.oo-gchat-title b');var m=d.querySelector('.oo-gm-card b');return { chat: t?t.textContent:'', member: m?m.textContent:'' };");
  check('试玩：群页点联系人里的群原地切换', ooPvSwitch === true && ooPvSwitched.chat === '高三（3）班 · 毕业前夜' && ooPvSwitched.member === '高三（3）班 · 毕业前夜' && (await pvTitle()) === ooPvTitleBefore, JSON.stringify({ clicked: ooPvSwitch, before: ooPvTitleBefore, after: await pvTitle(), chat: ooPvSwitched.chat, member: ooPvSwitched.member }));
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);

  /* ---------- 学校官网分区 ---------- */
  await evalJS("document.querySelector('[data-section=\"official\"]').click(); true");
  await sleep(800);
  const offInfo = await evalJS(`(function(){
    var s = MD.Store.get();
    var pages = s.pages.filter(function(p){return p.section==='official';});
    var keys = Array.prototype.map.call(document.querySelectorAll('[data-pal]'), function(e){return e.getAttribute('data-pal');});
    return {
      tabs: document.querySelectorAll('[data-tab]').length,
      ids: pages.map(function(p){return p.id;}),
      pal: { header: keys.indexOf('musicHeader') >= 0, hero: keys.indexOf('musicHero') >= 0, tabs: keys.indexOf('musicTabs') >= 0, timeline: keys.indexOf('musicTimeline') >= 0, attach: keys.indexOf('musicAttachments') >= 0 }
    };
  })()`);
  check('官网分区含 9 个页面', offInfo.tabs === 9 && offInfo.ids.indexOf('o_school') >= 0 && offInfo.ids.indexOf('m_404') >= 0, JSON.stringify(offInfo.ids));
  check('官网 6 个专属组件进入组件库', offInfo.pal.header && offInfo.pal.hero && offInfo.pal.tabs && offInfo.pal.timeline && offInfo.pal.attach, JSON.stringify(offInfo.pal));

  const offHome = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.find(function(x){return x.id==='o_school';});
    var types = p.nodes.map(function(n){return n.type;});
    var h = p.nodes.find(function(n){return n.type==='musicHeader';});
    return {
      name: p.name,
      types: types.join(','),
      nav: h.regionActions.about && h.regionActions.about[0].page,
      back: h.regionActions.back && h.regionActions.back[0].page,
      slides: p.nodes.find(function(n){return n.type==='musicHero';}).props.slides.length
    };
  })()`);
  check('官网主页顶栏/轮播/导航动作齐全', offHome.name === '南城大学 · 音乐学院' && offHome.types.indexOf('musicHeader') >= 0 && offHome.types.indexOf('musicHero') >= 0 && offHome.nav === 'm_about' && offHome.back === 'b_space' && offHome.slides === 5, JSON.stringify(offHome));

  await evalJS("document.querySelector('[data-tab=\"o_school\"]').click(); true");
  await sleep(600);
  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1400);
  check('官网主页可预览', (await pvTitle()) === '南城大学 · 音乐学院');
  const slide1 = await pvEval("var el=d.querySelector('.mc-slide.on .mc-slide-cap');return el?el.textContent:'';");
  await pvClick('[data-mc-next]');
  await sleep(400);
  const slide2 = await pvEval("var el=d.querySelector('.mc-slide.on .mc-slide-cap');return el?el.textContent:'';");
  check('官网轮播左右箭头可切换', slide1 === '南城大学音乐学院' && slide2 === '音乐厅 · 新年音乐会', slide1 + ' -> ' + slide2);

  await pvClick('[data-region="about"]');
  await sleep(800);
  check('官网导航进入学校概况', (await pvTitle()) === '学校概况');
  await pvClick('[data-mc-tab="1"]');
  await sleep(400);
  const aboutPanel = await pvEval("var p=d.querySelector('.mc-panel:not([hidden])');return p?p.querySelector('h3').textContent:'';");
  check('学校概况页签切换内容', aboutPanel === '现任领导', aboutPanel);

  await pvClick('[data-region="practice"]');
  await sleep(800);
  check('官网导航进入艺术实践', (await pvTitle()) === '艺术实践');
  await pvClick('[data-region="card.0"]');
  await sleep(800);
  const contestInfo = await pvEval("return { title: d.title, rows: d.querySelectorAll('.mc-table tbody tr').length };");
  check('艺术实践线索卡进入比赛页', contestInfo.title === '创作者比赛 · 2026' && contestInfo.rows === 3, JSON.stringify(contestInfo));

  await pvClick('[data-region="home"]');
  await sleep(700);
  await pvClick('[data-region="practice"]');
  await sleep(700);
  await pvClick('[data-region="card.1"]');
  await sleep(800);
  check('非线索卡进入 404', (await pvTitle()) === '页面不存在');
  await pvClick('[data-region="button"]');
  await sleep(700);
  check('404 返回官网首页', (await pvTitle()) === '南城大学 · 音乐学院');
  await pvClick('[data-region="back"]');
  await sleep(800);
  check('官网返回噼哩空间', (await pvTitle()) === '个人主页 · 林晚');
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);

  const offSeed = await evalJS(`(function(){
    var fake = { version: 4, width: 1000, sections: MD.defaultSections(), demoSeed: 2, forumSeed: 1, ooSeed: 1,
      pages: [{ id: 'o_school', section: 'official', name: '南城大学官网', nodes: [{ id: 't', type: 'text', props: { content: '旧占位' } }] }] };
    var n = MD.Store.seedOfficialPages(fake);
    var again = MD.Store.seedOfficialPages(fake);
    var home = fake.pages.find(function(p){return p.id==='o_school';});
    return { added: n, again: again, pages: fake.pages.length, music: home.nodes.some(function(x){return x.type==='musicHeader';}), contest: fake.pages.some(function(p){return p.id==='m_contest_2026';}) };
  })()`);
  check('旧工程官网占位页升级且补齐 9 页', offSeed.added === 9 && offSeed.again === 0 && offSeed.pages === 9 && offSeed.music && offSeed.contest, JSON.stringify(offSeed));

  /* ---------- 噼哩空间头 / 空间标签栏：动态页、合集页 + 同账号同步 ---------- */
  await evalJS("document.querySelector('[data-section=\"bili\"]').click(); true");
  await sleep(400);
  await evalJS("document.querySelector('[data-tab=\"b_dynamic\"]').click(); true");
  await sleep(500);
  const biliChrome = await evalJS(`(function(){
    var s = MD.Store.get();
    function page(id){ return s.pages.filter(function(x){ return x.id === id; })[0]; }
    function types(id){ var p = page(id); return p ? p.nodes.map(function(n){ return n.type; }) : []; }
    function get(id, type){ var p = page(id); return p ? p.nodes.filter(function(n){ return n.type === type; })[0] : null; }
    var sp = get('b_space','biliSpaceTabs'), dy = get('b_dynamic','biliSpaceTabs'), co = get('b_collection','biliSpaceTabs');
    var banner = get('b_space','biliSpaceBanner');
    return {
      dyn: types('b_dynamic'), col: types('b_collection'),
      active: [sp && sp.props.active, dy && dy.props.active, co && co.props.active],
      bannerId: banner ? banner.id : ''
    };
  })()`);
  check('动态页：顶栏 → 空间头 → 标签栏', biliChrome.dyn[0] === 'biliHeader' && biliChrome.dyn[1] === 'biliSpaceBanner' && biliChrome.dyn[2] === 'biliSpaceTabs', biliChrome.dyn.slice(0, 3).join(','));
  check('合集页：顶栏 → 空间头 → 标签栏', biliChrome.col[0] === 'biliHeader' && biliChrome.col[1] === 'biliSpaceBanner' && biliChrome.col[2] === 'biliSpaceTabs', biliChrome.col.slice(0, 3).join(','));
  check('三页标签栏各自高亮', JSON.stringify(biliChrome.active) === JSON.stringify(['主页', '动态', '合集和系列']), JSON.stringify(biliChrome.active));

  await evalJS("document.querySelector('[data-tab=\"b_space\"]').click(); true");
  await sleep(500);
  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var el = root.querySelector('.md-node[data-node-id="${biliChrome.bannerId}"]');
    if (!el) return false;
    var r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 43, pointerType: 'mouse',
      clientX: r.left + 30, clientY: r.top + 30, screenX: r.left + 30, screenY: r.top + 30
    }));
    return true;
  })()`);
  await sleep(300);
  const bannerField = await evalJS("!!document.querySelector('#inspector [data-path=\"name\"]')");
  check('选中空间头后属性面板出现昵称字段', bannerField === true);
  await evalJS(`(function(){
    var i = document.querySelector('#inspector [data-path="name"]');
    if (!i) return false;
    i.focus();
    i.value = '同步测试·林晚';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(500);
  const biliSync = await evalJS(`(function(){
    var s = MD.Store.get();
    function get(id){ var p = s.pages.filter(function(x){ return x.id === id; })[0]; var b = p && p.nodes.filter(function(n){ return n.type === 'biliSpaceBanner'; })[0]; return b ? b.props.name : null; }
    function tab(id){ var p = s.pages.filter(function(x){ return x.id === id; })[0]; var n = p && p.nodes.filter(function(x){ return x.type === 'biliSpaceTabs'; })[0]; return n ? n.props.active : null; }
    return { space: get('b_space'), dyn: get('b_dynamic'), col: get('b_collection'), dynActive: tab('b_dynamic'), colActive: tab('b_collection') };
  })()`);
  check('改个人主页空间头昵称 → 动态页/合集页同步', biliSync.space === '同步测试·林晚' && biliSync.dyn === '同步测试·林晚' && biliSync.col === '同步测试·林晚', JSON.stringify(biliSync));
  check('同步不改各页标签栏高亮', biliSync.dynActive === '动态' && biliSync.colActive === '合集和系列', biliSync.dynActive + '/' + biliSync.colActive);
  await evalJS(`(function(){
    var i = document.querySelector('#inspector [data-path="name"]');
    if (!i) return false;
    i.value = '林晚';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(400);

  /* ---------- 空间侧栏：账号标识 / 同账号同步 ---------- */
  const sideInfo = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.filter(function(x){ return x.id === 'b_space'; })[0];
    var n = p && p.nodes.filter(function(x){ return x.type === 'biliSpaceSidebar'; })[0];
    var def = MD.COMPONENTS.biliSpaceSidebar;
    var hasField = (def.fields || []).some(function(f){ return f.key === 'space'; });
    return { space: n && n.props.space, hasField: hasField, id: n && n.id };
  })()`);
  check('空间侧栏默认带账号标识字段', sideInfo.space === 'linwan' && sideInfo.hasField === true, JSON.stringify(sideInfo));

  const sideSync = await evalJS(`(function(){
    var s = { pages: [
      { id: 'sx1', section: 'bili', nodes: [{ id: 's1', type: 'biliSpaceSidebar', props: { space: 'linwan', uid: '111', school: 'A' } }] },
      { id: 'sx2', section: 'bili', nodes: [{ id: 's2', type: 'biliSpaceSidebar', props: { space: 'linwan', uid: '222', school: 'B' } }] },
      { id: 'sx3', section: 'bili', nodes: [{ id: 's3', type: 'biliSpaceSidebar', props: { space: 'other', uid: '333', school: 'C' } }] }
    ] };
    s.pages[0].nodes[0].props.uid = '999';
    var changed = MD.Store.syncBiliChrome(s, s.pages[0].nodes[0]);
    return { changed: changed, same: s.pages[1].nodes[0].props.uid, other: s.pages[2].nodes[0].props.uid };
  })()`);
  check('侧栏同账号同步、不同账号不串', sideSync.changed === 1 && sideSync.same === '999' && sideSync.other === '333', JSON.stringify(sideSync));

  await evalJS(`(function(){
    var s = MD.Store.get();
    var sp = s.pages.filter(function(x){ return x.id === 'b_space'; })[0];
    var dyn = s.pages.filter(function(x){ return x.id === 'b_dynamic'; })[0];
    var src = sp.nodes.filter(function(x){ return x.type === 'biliSpaceSidebar'; })[0];
    var clone = JSON.parse(JSON.stringify(src));
    clone.id = 'n_test_side';
    clone.x = 760;
    clone.y = 330;
    clone.w = 220;
    clone.props.uid = '000';
    dyn.nodes.push(clone);
    MD.Store.saveNow();
    return true;
  })()`);
  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var el = root.querySelector('.md-node[data-node-id="${sideInfo.id}"]');
    if (!el) return false;
    var r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 44, pointerType: 'mouse',
      clientX: r.left + 10, clientY: r.top + 10, screenX: r.left + 10, screenY: r.top + 10
    }));
    return true;
  })()`);
  await sleep(300);
  await evalJS(`(function(){
    var i = document.querySelector('#inspector [data-path="uid"]');
    if (!i) return false;
    i.focus();
    i.value = '20261208';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(500);
  const sideHook = await evalJS(`(function(){
    var s = MD.Store.get();
    var dyn = s.pages.filter(function(x){ return x.id === 'b_dynamic'; })[0];
    var n = dyn.nodes.filter(function(x){ return x.id === 'n_test_side'; })[0];
    return { uid: n && n.props.uid, space: n && n.props.space };
  })()`);
  check('编辑器改侧栏 UID → 同账号侧栏同步', sideHook.uid === '20261208', JSON.stringify(sideHook));
  await evalJS(`(function(){
    var s = MD.Store.get();
    var dyn = s.pages.filter(function(x){ return x.id === 'b_dynamic'; })[0];
    dyn.nodes = dyn.nodes.filter(function(x){ return x.id !== 'n_test_side'; });
    var sp = s.pages.filter(function(x){ return x.id === 'b_space'; })[0];
    var src = sp.nodes.filter(function(x){ return x.id === '${sideInfo.id}'; })[0];
    if (src) src.props.uid = '174384877';
    MD.Store.saveNow();
    return true;
  })()`);

  /* ---------- 页面复制 / 重命名：标签栏右键 + 侧栏 ⋯ ---------- */
  /* 上面噼哩测试把分区切到了 bili；标签栏只显示当前分区，先切回微界再点 p1 */
  await evalJS("document.querySelector('[data-section=\"weijie\"]').click(); true");
  await sleep(400);
  await evalJS("document.querySelector('[data-tab=\"p1\"]').click(); true");
  await sleep(400);
  const copyMenuOpen = await evalJS(`(function(){
    var b = document.querySelector('[data-page-menu="p1"]');
    if (!b) return false;
    b.click();
    return !!document.querySelector('.page-menu');
  })()`);
  check('侧栏 ⋯ 打开页面菜单', copyMenuOpen === true);
  await evalJS("(function(){ var b = document.querySelector('.page-menu [data-menu-copy]'); if (!b) return false; b.click(); return true; })()");
  await sleep(700);
  const copyInfo = await evalJS(`(function(){
    var s = MD.Store.get();
    var src = s.pages.filter(function(p){ return p.id === 'p1'; })[0];
    var idx = s.pages.indexOf(src);
    var dup = s.pages[idx + 1];
    if (!dup) return null;
    var same = 0;
    dup.nodes.forEach(function(n){ if (src.nodes.some(function(m){ return m.id === n.id; })) same++; });
    return { dupId: dup.id, dupName: dup.name, sameIds: same, active: s.activePage };
  })() || { dupId: '', dupName: '', sameIds: -1, active: '' }`);
  check('侧栏复制页面：紧跟源页、名称带副本', !!copyInfo && copyInfo.dupName.indexOf('副本') >= 0, JSON.stringify(copyInfo));
  check('复制页面：节点 id 全部重生成', !!copyInfo && copyInfo.sameIds === 0, copyInfo ? 'same=' + copyInfo.sameIds : 'missing');
  check('复制后自动切到副本', !!copyInfo && copyInfo.active === copyInfo.dupId, JSON.stringify(copyInfo));

  await evalJS("(function(){ window.__oldPrompt = window.prompt; window.prompt = function(){ return '菜单改名'; }; return true; })()");
  await evalJS(`(function(){ var b = document.querySelector('[data-page-menu="${copyInfo.dupId}"]'); if (!b) return false; b.click(); return true; })()`);
  await sleep(250);
  await evalJS("(function(){ var b = document.querySelector('.page-menu [data-menu-rename]'); if (!b) return false; b.click(); return true; })()");
  await sleep(400);
  const menuRenamed = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.filter(function(x){ return x.id === '${copyInfo.dupId}'; })[0];
    var tab = document.querySelector('[data-tab="${copyInfo.dupId}"]');
    return { name: p ? p.name : null, tab: tab ? String(tab.textContent).trim() : '' };
  })()`);
  check('侧栏菜单改名 → 标签栏同步', menuRenamed.name === '菜单改名' && menuRenamed.tab === '菜单改名', JSON.stringify(menuRenamed));
  await evalJS("(function(){ window.prompt = window.__oldPrompt; return true; })()");

  const detailSrc = await evalJS(`(function(){
    var s = MD.Store.get();
    var dp = s.pages.filter(function(p){ return p.id.indexOf('d_') === 0; })[0];
    if (!dp) return null;
    var ref = '';
    dp.nodes.forEach(function(n){ if (n.detailRef) ref = n.refId; });
    var post = null;
    s.pages.forEach(function(p){ p.nodes.forEach(function(n){ if (n.id === ref) post = n; }); });
    return { id: dp.id, ref: ref, detailTo: post && post.regionActions && post.regionActions.detail ? post.regionActions.detail[0].page : '' };
  })() || { id: '', ref: '', detailTo: '' }`);
  await evalJS(`(function(){ var b = document.querySelector('[data-page-menu="${detailSrc.id}"]'); if (!b) return false; b.click(); return true; })()`);
  await sleep(250);
  await evalJS("(function(){ var b = document.querySelector('.page-menu [data-menu-copy]'); if (!b) return false; b.click(); return true; })()");
  await sleep(700);
  const detailCopy = await evalJS(`(function(){
    var s = MD.Store.get();
    var src = s.pages.filter(function(p){ return p.id === '${detailSrc.id}'; })[0];
    var idx = s.pages.indexOf(src);
    var dup = idx >= 0 ? s.pages[idx + 1] : null;
    var hasRef = dup ? dup.nodes.some(function(n){ return !!n.detailRef; }) : true;
    var post = null;
    s.pages.forEach(function(p){ p.nodes.forEach(function(n){ if (n.id === '${detailSrc.ref}') post = n; }); });
    return {
      dupId: dup ? dup.id : '', hasRef: hasRef,
      detailTo: post && post.regionActions && post.regionActions.detail ? post.regionActions.detail[0].page : '',
      keeps: s.pages.some(function(p){ return p.id === '${detailSrc.id}'; })
    };
  })()`);
  check('复制详情页转成独立普通页（无 detailRef）', detailCopy.dupId.indexOf('p_') === 0 && detailCopy.hasRef === false, JSON.stringify(detailCopy));
  check('原详情页与源帖子关联不变', detailCopy.keeps && detailCopy.detailTo === detailSrc.id, JSON.stringify(detailCopy));

  await evalJS(`(function(){
    window.confirm = function(){ return true; };
    ['${copyInfo.dupId}', '${detailCopy.dupId}'].forEach(function(id){
      var b = document.querySelector('[data-page-menu="' + id + '"]');
      if (b) b.click();
      var d = document.querySelector('.page-menu [data-menu-del]');
      if (d) d.click();
    });
    return true;
  })()`);
  await sleep(500);

  /* ---------- OO 主控账号名同步 / 历史消息面板 ---------- */
  const ooAccName = await evalJS(`(function(){
    var s = JSON.parse(JSON.stringify(MD.Store.get()));
    var main = s.pages.filter(function(p){ return p.id === 'o_main'; })[0];
    var tb = main.nodes.filter(function(n){ return n.type === 'ooTitlebar'; })[0];
    tb.props.user = 'CastleHolder';
    MD.Store.syncOOAccountName(s, tb, 'user', 'CastleHolder');
    var login = null, meNames = [];
    s.pages.forEach(function(p){ (p.nodes || []).forEach(function(n){
      if (n.type === 'ooLogin') login = n;
      if (n.type === 'ooContacts') meNames.push(n.props.meName);
    }); });
    return { initialName: login ? login.props.initialName : '', me: meNames, all: meNames.every(function(x){ return x === 'CastleHolder'; }) };
  })()`);
  check('改标题栏当前用户 → 登录页与联系人栏同步', ooAccName.initialName === 'CastleHolder' && ooAccName.all, JSON.stringify(ooAccName));

  const ooAccExport = await evalJS(`(function(){
    var s = JSON.parse(JSON.stringify(MD.Store.get()));
    var main = s.pages.filter(function(p){ return p.id === 'o_main'; })[0];
    var tb = main.nodes.filter(function(n){ return n.type === 'ooTitlebar'; })[0];
    tb.props.user = 'CastleHolder';
    MD.Store.syncOOAccountName(s, tb, 'user', 'CastleHolder');
    var html = MD.Exporter.buildGameHTML(s, 'o_main');
    var m = /"initialName":"([^"]*)"/.exec(html);
    return { initial: m ? m[1] : '' };
  })()`);
  check('导出里初始账号名取自定义后的名字', ooAccExport.initial === 'CastleHolder', JSON.stringify(ooAccExport));

  const ooFixActs = await evalJS(`(function(){
    var fake = { version: 4, width: 1000, sections: MD.defaultSections(), pages: [
      { id: 'o_main', section: 'oo', name: 'OO 主界面', nodes: [
        { id: 'c1', type: 'ooChat', props: {}, regionActions: {} }
      ] }
    ] };
    var n = MD.Store.ensureOOActions(fake);
    var again = MD.Store.ensureOOActions(fake);
    var c = fake.pages[0].nodes[0];
    return { n: n, again: again, history: JSON.stringify((c.regionActions || {}).history || []) };
  })()`);
  check('旧工程聊天窗补齐历史消息动作且只补一次', ooFixActs.n >= 1 && ooFixActs.again === 0 && ooFixActs.history.indexOf('history') >= 0, JSON.stringify(ooFixActs));

  await evalJS("document.querySelector('[data-section=\"oo\"]').click(); true");
  await sleep(300);
  await evalJS("document.querySelector('[data-tab=\"o_main\"]').click(); true");
  await sleep(500);
  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1300);
  const ooHist0 = await pvEval("var h=d.querySelector('.oo-history');return { exists: !!h, hidden: h ? h.hidden : null };");
  check('试玩 OO 主界面存在历史消息面板', ooHist0.exists === true && ooHist0.hidden === true, JSON.stringify(ooHist0));
  await pvClick('.oo-clock');
  await sleep(500);
  const ooHist1 = await pvEval("var h=d.querySelector('.oo-history');return { hidden: h ? h.hidden : null, days: d.querySelectorAll('.oo-day').length };");
  check('点消息记录图标展开历史面板', ooHist1.hidden === false, JSON.stringify(ooHist1));
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);

  /* ---------- 画布拾取：把任意元素变成可点区域 ---------- */
  await evalJS("document.querySelector('[data-tab=\"o_main\"]').click(); true");
  await sleep(500);
  const ooChatId = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.filter(function(x){ return x.id === 'o_main'; })[0];
    var n = p && p.nodes.filter(function(x){ return x.type === 'ooChat'; })[0];
    return n ? n.id : '';
  })()`);
  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var el = root.querySelector('.md-node[data-node-id="${ooChatId}"]');
    if (!el) return false;
    var r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 46, pointerType: 'mouse',
      clientX: r.left + 20, clientY: r.top + 20, screenX: r.left + 20, screenY: r.top + 20
    }));
    return true;
  })()`);
  await sleep(300);
  check('组件面板里有「拾取元素」按钮', (await evalJS("!!document.querySelector('#inspector [data-region-pick]')")) === true);
  await evalJS("(function(){ var b = document.querySelector('#inspector [data-region-pick]'); if (!b) return false; b.click(); return true; })()");
  await sleep(200);
  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var el = root.querySelectorAll('.oo-bubble')[1];
    if (!el) return false;
    el.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 47, pointerType: 'mouse', clientX: 5, clientY: 5
    }));
    return true;
  })()`);
  await sleep(500);
  const pickInfo = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.filter(function(x){ return x.id === 'o_main'; })[0];
    var c = p.nodes.filter(function(n){ return n.type === 'ooChat'; })[0];
    var regs = c.customRegions || [];
    var root = document.getElementById('stage').__md.root;
    return {
      count: regs.length,
      key: regs[0] ? regs[0].key : '',
      path: regs[0] ? regs[0].path : null,
      injected: !!root.querySelector('[data-region^="pick_"]'),
      cards: document.querySelectorAll('#inspector [data-region-del]').length
    };
  })()`);
  check('拾取后生成自定义区域并注入画布', pickInfo.count === 1 && pickInfo.key.indexOf('pick_') === 0 && pickInfo.injected === true, JSON.stringify(pickInfo));
  check('自定义区域出现在交互面板里', pickInfo.cards >= 1, JSON.stringify(pickInfo));

  const pickExport = await evalJS(`(function(){
    var html = MD.Exporter.buildGameHTML(MD.Store.get(), 'o_main');
    /* 页面 HTML 是 JSON 字符串，属性引号被转义成 \\" */
    var bs = String.fromCharCode(92);
    return html.indexOf('data-region=' + bs + '"pick_') >= 0;
  })()`);
  check('自定义区域写进导出文件', pickExport === true);

  const pickKey = pickInfo.key;
  await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.filter(function(x){ return x.id === 'o_main'; })[0];
    var c = p.nodes.filter(function(n){ return n.type === 'ooChat'; })[0];
    c.regionActions = c.regionActions || {};
    c.regionActions[${JSON.stringify(pickKey)}] = [{ type: 'toast', text: '点了自定义区域' }];
    MD.Store.saveNow();
    return true;
  })()`);
  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1300);
  const pickHit = await evalJS(`(function(){
    var d = document.getElementById('pvFrame').contentDocument;
    var el = d.querySelector('[data-region^="pick_"]');
    if (!el) return { clicked: false };
    el.click();
    var ts = d.querySelectorAll('#md-toast-host .md-toast');
    return { clicked: true, toast: ts.length ? ts[ts.length - 1].textContent : '' };
  })()`);
  check('试玩里点拾取到的元素触发动作', pickHit.clicked && pickHit.toast === '点了自定义区域', JSON.stringify(pickHit));
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);

  const pickFallback = await evalJS(`(function(){
    var node = {
      id: 'n_fb', type: 'ooChat', x: 0, y: 0, w: 620,
      props: { items: [{ kind: 'text', text: '独一无二的文字' }] },
      regionActions: {},
      customRegions: [{ key: 'pick_fb', label: '自定义 · 测试', path: [9, 9, 9], hint: { tag: 'DIV', cls: 'oo-bubble', text: '独一无二' } }]
    };
    var html = MD.renderNode(node);
    return { injected: html.indexOf('data-region="pick_fb"') >= 0, path: JSON.stringify(node.customRegions[0].path), broken: !!node.customRegions[0]._broken };
  })()`);
  check('路径失效时按标签+文字兜底并回写', pickFallback.injected === true && pickFallback.broken === false, JSON.stringify(pickFallback));

  const pickDel = await evalJS(`(function(){
    var b = document.querySelector('#inspector [data-region-del]');
    if (!b) return { clicked: false };
    b.click();
    var s = MD.Store.get();
    var p = s.pages.filter(function(x){ return x.id === 'o_main'; })[0];
    var c = p.nodes.filter(function(n){ return n.type === 'ooChat'; })[0];
    return {
      clicked: true,
      regs: (c.customRegions || []).length,
      pickActs: Object.keys(c.regionActions || {}).filter(function(k){ return k.indexOf('pick_') === 0; }).length
    };
  })()`);
  check('删除自定义区域会同时清掉动作', pickDel.clicked && pickDel.regs === 0 && pickDel.pickActs === 0, JSON.stringify(pickDel));

  /* ---------- OO 消息富文本：颜色 / 字重 ---------- */
  const ooRich = await evalJS(`(function(){
    var s = JSON.parse(JSON.stringify(MD.Store.get()));
    var p = s.pages.filter(function(x){ return x.id === 'o_main'; })[0];
    var c = p.nodes.filter(function(n){ return n.type === 'ooChat'; })[0];
    c.props.items[2].text = '<span style="color:#ff0000;font-weight:700">红色消息</span>';
    c.props.items[2].textFormat = 'html';
    var html = MD.renderPage(p);
    var plain = MD.renderNode({ id: 'x', type: 'ooChat', x: 0, y: 0, w: 620, props: { items: [{ kind: 'text', text: '纯文本\\n换行' }] }, regionActions: {} });
    return {
      rich: html.indexOf('oo-bubble is-rich') >= 0,
      color: html.indexOf('color:#ff0000') >= 0,
      weight: html.indexOf('font-weight:700') >= 0,
      plainBr: plain.indexOf('<br>') >= 0
    };
  })()`);
  check('OO 消息支持颜色与字重', ooRich.rich && ooRich.color && ooRich.weight, JSON.stringify(ooRich));
  check('OO 消息纯文本仍按换行渲染', ooRich.plainBr === true, JSON.stringify(ooRich));

  /* ---------- OO 未读角标：点开会话即消 ---------- */
  await evalJS("document.querySelector('[data-section=\"oo\"]').click(); true");
  await sleep(400);
  await evalJS("document.querySelector('[data-tab=\"o_main\"]').click(); true");
  await sleep(600);
  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1300);
  const ooBadge0 = await pvEval(`var cs=d.querySelectorAll('.oo-conv');var out={};for(var i=0;i<cs.length;i++){var b=cs[i].querySelector('.oo-conv-body b');var i2=cs[i].querySelector('.oo-conv-meta i');if(b)out[String(b.textContent).trim()]=i2?String(i2.textContent):null;}return out;`);
  check('OO 联系人角标初始存在', ooBadge0['捕梦网筹备组'] === '12' && ooBadge0['牧星者'] === '51', JSON.stringify(ooBadge0));
  const ooClickedGroup = await evalJS(`(function(){
    var dt = document.getElementById('pvFrame').contentDocument;
    var cs = dt.querySelectorAll('.oo-conv');
    for (var i = 0; i < cs.length; i++) {
      var b = cs[i].querySelector('.oo-conv-body b');
      if (b && String(b.textContent).trim() === '捕梦网筹备组') { cs[i].click(); return true; }
    }
    return false;
  })()`);
  await sleep(1000);
  const ooBadge1 = await pvEval(`var cs=d.querySelectorAll('.oo-conv');var out={};for(var i=0;i<cs.length;i++){var b=cs[i].querySelector('.oo-conv-body b');var i2=cs[i].querySelector('.oo-conv-meta i');if(b)out[String(b.textContent).trim()]=i2?String(i2.textContent):null;}return { title: d.title, badges: out };`);
  check('进入群聊后该会话角标消失', ooClickedGroup && ooBadge1.title.indexOf('群聊') === 0 && ooBadge1.badges['捕梦网筹备组'] === null, JSON.stringify(ooBadge1));
  const ooClickedBack = await evalJS(`(function(){
    var dt = document.getElementById('pvFrame').contentDocument;
    var cs = dt.querySelectorAll('.oo-conv');
    for (var i = 0; i < cs.length; i++) {
      var b = cs[i].querySelector('.oo-conv-body b');
      if (b && String(b.textContent).trim() === '牧星者') { cs[i].click(); return true; }
    }
    return false;
  })()`);
  await sleep(900);
  const ooBadge2 = await pvEval(`var cs=d.querySelectorAll('.oo-conv');var out={};for(var i=0;i<cs.length;i++){var b=cs[i].querySelector('.oo-conv-body b');var i2=cs[i].querySelector('.oo-conv-meta i');if(b)out[String(b.textContent).trim()]=i2?String(i2.textContent):null;}return { title: d.title, badges: out };`);
  check('回主界面后已读角标不再出现', ooClickedBack && ooBadge2.title === 'OO 主界面' && ooBadge2.badges['捕梦网筹备组'] === null, JSON.stringify(ooBadge2));
  check('点「牧星者」会话角标立即消失', ooBadge2.badges['牧星者'] === null, JSON.stringify(ooBadge2.badges));
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);

  /* ---------- OO 联系人栏：按账号同步 / 新增置顶 / ↑↓ 调序 ---------- */
  await evalJS("document.querySelector('[data-section=\"oo\"]').click(); true");
  await sleep(400);
  await evalJS("document.querySelector('[data-tab=\"o_group\"]').click(); true");
  await sleep(600);
  const ooNodeId = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.filter(function(x){ return x.id === 'o_group'; })[0];
    var n = p && p.nodes.filter(function(x){ return x.type === 'ooContacts'; })[0];
    return n ? n.id : '';
  })()`);
  await evalJS(`(function(){
    var root = document.getElementById('stage').__md.root;
    var el = root.querySelector('.md-node[data-node-id="${ooNodeId}"]');
    if (!el) return false;
    var r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 44, pointerType: 'mouse',
      clientX: r.left + 40, clientY: r.top + 60, screenX: r.left + 40, screenY: r.top + 60
    }));
    return true;
  })()`);
  await sleep(300);
  check('选中联系人栏后出现会话列表编辑', (await evalJS("!!document.querySelector('[data-list-add=\"items\"]')")) === true);

  const typing = await evalJS(`(function(){
    var i = document.querySelector('#inspector [data-path="meName"]');
    if (!i) return null;
    function type(v){
      i.value = v;
      i.dispatchEvent(new Event('input', { bubbles: true }));
      var a = document.activeElement;
      return { focused: a === i, keepPath: !!(a && a.getAttribute && a.getAttribute('data-path') === 'meName') };
    }
    i.focus();
    var r1 = type('枯');
    var r2 = type('枯鹃');
    var s = MD.Store.get();
    var p = s.pages.filter(function(x){ return x.id === 'o_group'; })[0];
    var c = p && p.nodes.filter(function(n){ return n.type === 'ooContacts'; })[0];
    return { r1: r1, r2: r2, value: c ? c.props.meName : '' };
  })()`);
  check('属性面板连续输入不丢焦点（可整段输入）', !!typing && typing.r1.keepPath && typing.r2.keepPath && typing.value === '枯鹃', JSON.stringify(typing));
  await evalJS(`(function(){
    var i = document.querySelector('#inspector [data-path="meName"]');
    if (!i) return false;
    i.value = '枯鹃野鹤。';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(300);

  await evalJS("(function(){ var b = document.querySelector('[data-list-add=\"items\"]'); if (!b) return false; b.click(); return true; })()");
  await sleep(600);
  const ooAdded = await evalJS(`(function(){
    var s = MD.Store.get();
    function first(id){ var p = s.pages.filter(function(x){ return x.id === id; })[0]; var n = p && p.nodes.filter(function(x){ return x.type === 'ooContacts'; })[0]; return n ? n.props.items[0] : null; }
    var root = document.getElementById('stage').__md.root;
    return { g: (first('o_group') || {}).name, m: (first('o_main') || {}).name, c: (first('o_group_class') || {}).name, canvas: root.querySelectorAll('.oo-conv').length };
  })()`);
  check('新增会话置顶并同步同账号各页', ooAdded.g === '新会话' && ooAdded.m === '新会话' && ooAdded.c === '新会话', JSON.stringify(ooAdded));
  check('新增会话立刻出现在画布', ooAdded.canvas >= 7, 'conv=' + ooAdded.canvas);

  await evalJS("(function(){ var b = document.querySelector('[data-list-down=\"items.0\"]'); if (!b) return false; b.click(); return true; })()");
  await sleep(600);
  const ooMoved = await evalJS(`(function(){
    var s = MD.Store.get();
    function names(id){ var p = s.pages.filter(function(x){ return x.id === id; })[0]; var n = p && p.nodes.filter(function(x){ return x.type === 'ooContacts'; })[0]; return n ? n.props.items.map(function(i){ return i.name; }) : []; }
    return { g: names('o_group'), m: names('o_main') };
  })()`);
  check('↑↓ 调整会话顺序并同步同账号', ooMoved.g[0] === '牧星者' && ooMoved.m[0] === '牧星者', JSON.stringify(ooMoved.g.slice(0, 3)));

  const ooAcc = await evalJS(`(function(){
    var s = JSON.parse(JSON.stringify(MD.Store.get()));
    var main = s.pages.filter(function(p){ return p.id === 'o_main'; })[0];
    var mc = main.nodes.filter(function(n){ return n.type === 'ooContacts'; })[0];
    var other = JSON.parse(JSON.stringify(main));
    other.id = 'o_acc2'; other.name = 'OO 账号2';
    var oc = other.nodes.filter(function(n){ return n.type === 'ooContacts'; })[0];
    oc.props.account = 'acc2';
    oc.props.items = [{ name: '另一账号会话', preview: '不动', time: '昨天', badge: '9' }];
    s.pages.push(other);
    mc.props.items[0].preview = '账号同步测试';
    MD.Store.syncOOContactsFrom(s, mc);
    var g = s.pages.filter(function(p){ return p.id === 'o_group'; })[0];
    var gc = g.nodes.filter(function(n){ return n.type === 'ooContacts'; })[0];
    return { group: gc.props.items[0].preview, otherNames: oc.props.items.map(function(i){ return i.name; }), otherBadge: oc.props.items[0].badge };
  })()`);
  check('同账号联系人改动同步到同账号其他页', ooAcc.group === '账号同步测试', JSON.stringify(ooAcc));
  check('不同账号的联系人栏不受影响', ooAcc.otherNames.length === 1 && ooAcc.otherNames[0] === '另一账号会话' && ooAcc.otherBadge === '9', JSON.stringify(ooAcc));

  await evalJS("(function(){ var b = document.querySelector('[data-list-del=\"items.1\"]'); if (!b) return false; b.click(); return true; })()");
  await sleep(500);

  const offExport = await evalJS("MD.Exporter.buildGameHTML(MD.Store.get(), 'o_school')");
  check('导出含官网页、轮播与时间线', offExport.indexOf('musicHeader') >= 0 && offExport.indexOf('m_contest_2026') >= 0 && offExport.indexOf('mc-hero') >= 0 && offExport.indexOf('mc-timeline') >= 0);

  const bExport = await evalJS("MD.Exporter.buildGameHTML(MD.Store.get(), 'b_space')");
  const bPath = path.join(__dirname, 'st-bili.html');
  fs.writeFileSync(bPath, bExport);
  check('导出包含噼哩页面与官网占位', bExport.indexOf('b_video') >= 0 && bExport.indexOf('南城大学') >= 0);
  check('导出含动态搜索动作与动态索引', bExport.indexOf('dynsearch') >= 0 && bExport.indexOf('"dyn"') >= 0);
  check('导出保留动态/视频评论富文本', bExport.indexOf('bl-dyn-text is-rich') >= 0 && bExport.indexOf('bl-c-text is-rich') >= 0, '');
  check('导出合集网格为三列', bExport.indexOf('.bl-col-grid{display:grid;grid-template-columns:repeat(3,1fr)') >= 0);
  await send('Page.navigate', { url: pathToFileURL(bPath).href });
  await sleep(1600);
  await evalJS("(function(){var el=document.querySelector('[data-region=\"school\"]');if(el)el.click();return true;})()");
  await sleep(900);
  check('导出中跨分区到官网', (await evalJS("document.title")) === '南城大学 · 音乐学院', await evalJS("document.title"));
  try { fs.unlinkSync(bPath); } catch (e) {}

  /* ---------- 论坛独立导出：门禁 / 登录 ---------- */
  await send('Page.navigate', { url: pathToFileURL(fPath).href });
  await sleep(1600);
  await evalJS("try{sessionStorage.removeItem('mdforum');}catch(e){}; location.reload(); true");
  await sleep(1600);
  check('导出文件未登录显示门禁', await evalJS("!!document.getElementById('md-forum-gate')"));
  await evalJS("(function(){var u=document.querySelector('.fm-user');var p=document.querySelector('.fm-pass');u.value='20160529';p.value='moyan0529';document.querySelector('.fm-header [data-region=\"login\"]').click();return true;})()");
  await sleep(900);
  check('导出文件登录后解锁', await evalJS("!document.getElementById('md-forum-gate') && document.querySelectorAll('.md-node[hidden]').length === 0"));
  try { fs.unlinkSync(fPath); } catch (e) {}

  /* ---------- OO 独立导出：初始账号已登录 → 退出 → 切换账号 ---------- */
  await send('Page.navigate', { url: pathToFileURL(oPath).href });
  await sleep(1600);
  await evalJS("try{sessionStorage.removeItem('mdoo');}catch(e){}; location.reload(); true");
  await sleep(1600);
  const ooBoot = await evalJS("(function(){var u=document.querySelector('.oo-tb-user span');return { title: document.title, gate: !!document.getElementById('md-oo-gate'), user: u ? u.textContent : '' };})()");
  check('OO 导出默认已登录初始账号', ooBoot.title === 'OO 主界面' && !ooBoot.gate && ooBoot.user === '枯鹃野鹤。', JSON.stringify(ooBoot));
  await evalJS("document.querySelector('[data-region=\"logout\"]').click(); true");
  await sleep(800);
  check('OO 退出登录回到登录页', (await evalJS("document.title")) === 'OO 登录');
  await evalJS("document.querySelector('[data-region=\"switch\"]').click(); true");
  await sleep(400);
  check('OO 账号切换面板可展开', (await evalJS("!document.querySelector('.oo-accounts').hidden")));
  await evalJS("document.querySelector('[data-region=\"useInitial\"]').click(); true");
  await sleep(800);
  const ooBack = await evalJS("(function(){var u=document.querySelector('.oo-tb-user span');return { title: document.title, user: u ? u.textContent : '' };})()");
  check('OO 切换回初始账号无需密码', ooBack.title === 'OO 主界面' && ooBack.user === '枯鹃野鹤。', JSON.stringify(ooBack));

  await evalJS("(function(){var cs=document.querySelectorAll('.oo-contacts .oo-conv');for(var i=0;i<cs.length;i++){var b=cs[i].querySelector('.oo-conv-body b');if(b&&b.textContent.indexOf('高三')>=0){cs[i].click();return true;}}return false;})()");
  await sleep(900);
  const ooGroupExport = await evalJS("(function(){var n=document.querySelector('.oo-gchat-title b');var h=document.querySelector('.oo-gannounce');return { title: document.title, name: n ? n.textContent : '', announceHidden: h ? h.hidden : null };})()");
  check('OO 导出里联系人栏点群进群聊', ooGroupExport.title === '群聊 · 高三（3）班' && ooGroupExport.name === '高三（3）班 · 毕业前夜' && ooGroupExport.announceHidden === true, JSON.stringify(ooGroupExport));
  await evalJS("document.querySelector('.oo-gchat [data-region=\"announce\"]').click(); true");
  await sleep(500);
  check('OO 导出里群公告可展开', (await evalJS("document.querySelector('.oo-gannounce').hidden")) === false);
  const noHomeExp = await evalJS("(function(){return { nav: !!document.querySelector('.oo-tb-nav'), home: !!document.querySelector('.oo-gchat [data-region=\"home\"]') };})()");
  check('OO 导出里群聊页没有「消息」按钮', noHomeExp.nav === false && noHomeExp.home === false, JSON.stringify(noHomeExp));
  await evalJS("(function(){var cs=document.querySelectorAll('.oo-contacts .oo-conv');for(var i=0;i<cs.length;i++){var b=cs[i].querySelector('.oo-conv-body b');if(b&&b.textContent.trim()==='牧星者'){cs[i].click();return true;}}return false;})()");
  await sleep(800);
  check('OO 导出里点联系人「牧星者」回主界面', (await evalJS("document.title")) === 'OO 主界面');

  /* ---------- OO 群：原地切换 + 历史搜索（2026-12-08） ---------- */
  await evalJS("(function(){var cs=document.querySelectorAll('.oo-contacts .oo-conv');for(var i=0;i<cs.length;i++){var b=cs[i].querySelector('.oo-conv-body b');if(b&&b.textContent.trim()==='高三（3）班 · 毕业前夜'){cs[i].click();return true;}}return false;})()");
  await sleep(900);
  const beforeSwitch = await evalJS("(function(){return { title: document.title, url: location.href };})()");
  await evalJS("(function(){var cs=document.querySelectorAll('.oo-contacts .oo-conv');for(var i=0;i<cs.length;i++){var b=cs[i].querySelector('.oo-conv-body b');if(b&&b.textContent.trim()==='南城大学 · 动画社'){cs[i].click();return true;}}return false;})()");
  await sleep(800);
  const afterSwitch = await evalJS("(function(){var c=document.querySelector('.oo-gchat-title b');var m=document.querySelector('.oo-gm-card b');return { title: document.title, url: location.href, chat: c ? c.textContent : '', member: m ? m.textContent : '' };})()");
  check('群间切换：聊天/成员原地换、页面不跳', afterSwitch.title === beforeSwitch.title && afterSwitch.url === beforeSwitch.url && afterSwitch.chat === '南城大学 · 动画社' && afterSwitch.member === '南城大学 · 动画社', JSON.stringify(afterSwitch));
  await evalJS("(function(){var cs=document.querySelectorAll('.oo-contacts .oo-conv');for(var i=0;i<cs.length;i++){var b=cs[i].querySelector('.oo-conv-body b');if(b&&b.textContent.trim()==='捕梦网筹备组'){cs[i].click();return true;}}return false;})()");
  await sleep(800);
  const backGroup = await evalJS("(function(){var c=document.querySelector('.oo-gchat-title b');return { title: document.title, chat: c ? c.textContent : '' };})()");
  check('群间切换：可切回原群', backGroup.chat === '捕梦网筹备组' && backGroup.title === beforeSwitch.title, JSON.stringify(backGroup));

  await evalJS("document.querySelector('.oo-gchat [data-region=\"history\"]').click(); true");
  await sleep(400);
  const histBase = await evalJS("(function(){var p=document.querySelector('.oo-history');var msgs=p.querySelectorAll('.oo-h-msg');var vis=0;for(var i=0;i<msgs.length;i++){if(!msgs[i].hidden)vis++;}return { panel: !p.hidden, vis: vis, input: !!p.querySelector('.oo-h-search-input'), empty: p.querySelector('.oo-h-empty') ? p.querySelector('.oo-h-empty').hidden : null };})()");
  check('群历史：搜索框是真输入框、面板可打开', histBase.panel === true && histBase.input === true && histBase.vis > 0, JSON.stringify(histBase));
  await evalJS("(function(){var i=document.querySelector('.oo-history .oo-h-search-input');if(!i)return false;i.value='海报';i.dispatchEvent(new Event('input',{bubbles:true}));return true;})()");
  await sleep(400);
  const histHit = await evalJS("(function(){var p=document.querySelector('.oo-history');var msgs=p.querySelectorAll('.oo-h-msg');var vis=0,hit=0;for(var i=0;i<msgs.length;i++){if(!msgs[i].hidden){vis++;if(msgs[i].textContent.indexOf('海报')>=0)hit++;}}var e=p.querySelector('.oo-h-empty');return { vis: vis, hit: hit, emptyHidden: e ? e.hidden : null };})()");
  check('群历史：关键词过滤命中', histHit.vis > 0 && histHit.hit === histHit.vis, JSON.stringify(histHit));
  await evalJS("(function(){var i=document.querySelector('.oo-history .oo-h-search-input');if(!i)return false;i.value='不存在的关键词xyz';i.dispatchEvent(new Event('input',{bubbles:true}));return true;})()");
  await sleep(400);
  const histEmpty = await evalJS("(function(){var p=document.querySelector('.oo-history');var msgs=p.querySelectorAll('.oo-h-msg');var vis=0;for(var i=0;i<msgs.length;i++){if(!msgs[i].hidden)vis++;}var e=p.querySelector('.oo-h-empty');return { vis: vis, emptyHidden: e ? e.hidden : null };})()");
  check('群历史：无命中显示空状态', histEmpty.vis === 0 && histEmpty.emptyHidden === false, JSON.stringify(histEmpty));

  /* ---------- 导出：单页 / 批量 / 对话框（2026-12-08） ---------- */
  /* 前面的测试最后停在导出文件，先回编辑器 */
  await send('Page.navigate', { url: pathToFileURL(path.join(ROOT, 'index.html')).href });
  await sleep(1800);
  const expApi = await evalJS(`(function(){
    var E = MD.Exporter;
    var st = MD.Store.get();
    var page = st.pages[0].id;
    var single = E.buildPageHTML(st, page);
    var plan = E.buildBatchPlan(st, [st.pages[0].id, st.pages[1].id]);
    var f0 = plan.files[0];
    return {
      api: typeof E.buildPageHTML === 'function' && typeof E.buildBatchPlan === 'function' && typeof E.writeBatch === 'function',
      singleOk: single.pages.length >= 1 && single.html.indexOf('"start":"' + page + '"') >= 0 && single.html.indexOf('data-node-id') >= 0,
      files: plan.files.length,
      names: plan.files.map(function(f){return f.file;}),
      unique: (plan.files[0].file !== plan.files[1].file),
      manifest: plan.manifest.pages.length === 2 && plan.manifest.formatVersion === 2 && plan.manifest.mode === 'batch',
      ownPages: f0.html.indexOf('"pages":{"' + st.pages[0].id + '":') >= 0,
      link: f0.html.indexOf(encodeURIComponent(plan.files[1].file)) >= 0,
      noOtherPage: f0.html.indexOf('"pages":{"' + st.pages[1].id + '":') < 0
    };
  })()`);
  check('导出 API：单页 / 批量 / 写入都存在', expApi.api === true, JSON.stringify(expApi));
  check('单页导出：含起点页与可达闭包', expApi.singleOk === true, JSON.stringify(expApi));
  check('批量导出：每页一个文件且文件名唯一', expApi.files === 2 && expApi.unique === true, JSON.stringify(expApi.names));
  check('批量导出：manifest 记录格式版本与页面', expApi.manifest === true, JSON.stringify(expApi));
  check('批量导出：单文件只含自己的页面', expApi.ownPages === true && expApi.noOtherPage === true, JSON.stringify(expApi));
  check('批量导出：跳转链接指向同目录文件', expApi.link === true, JSON.stringify(expApi));

  const ooGroupData = await evalJS(`(function(){
    var s = MD.Store.get();
    function act(id, key){
      var p = s.pages.filter(function (x) { return x.id === id; })[0];
      var c = p && p.nodes.filter(function (n) { return n.type === 'ooContacts'; })[0];
      var a = c && c.regionActions && c.regionActions[key];
      return a && a[0] ? a[0].type : '';
    }
    var html = MD.Exporter.buildGameHTML(s, 'o_main');
    var single = MD.Exporter.buildPageHTML(s, 'o_group');
    return {
      group: act('o_group', 'conv.2'),
      main: act('o_main', 'conv.2'),
      hasGroups: html.indexOf('"ooGroups"') >= 0,
      single: single.pages
    };
  })()`);
  check('群页联系人用 oogroupswitch、主界面仍是 goto', ooGroupData.group === 'oogroupswitch' && ooGroupData.main === 'goto', JSON.stringify(ooGroupData));
  check('导出 payload 含 ooGroups', ooGroupData.hasGroups === true, String(ooGroupData.hasGroups));
  check('单页闭包包含群切换目标', ['o_group', 'o_group_class', 'o_group_club'].every(function (id) { return ooGroupData.single.indexOf(id) >= 0; }), JSON.stringify(ooGroupData.single));

  const fallback = await evalJS(`(function(){
    var old = window.showDirectoryPicker;
    var had = typeof old === 'function';
    try { delete window.showDirectoryPicker; } catch (e) { window.showDirectoryPicker = undefined; }
    return MD.Exporter.writeBatch([{ file: 'x.html', html: '<i>x</i>' }], null).then(function (r) {
      if (had) window.showDirectoryPicker = old;
      return { status: r.status, had: had };
    });
  })()`);
  check('写入不支持时降级为下载（unsupported）', fallback.status === 'unsupported', JSON.stringify(fallback));

  await evalJS("document.getElementById('btnExport').click(); true");
  await sleep(150);
  check('导出按钮弹出三种导出方式', (await evalJS("(function(){var m=document.getElementById('exportMenu');return !!m && !m.hidden;})()")) === true);
  await evalJS("(function(){var it=document.querySelector('#exportMenu [data-exp=\\\"batch\\\"]');if(!it)return false;it.click();return true;})()");
  await sleep(150);
  const dlgBatch = await evalJS(`(function(){
    var d = document.getElementById('exportDlg');
    var rows = document.querySelectorAll('#xdList input[data-page-id]');
    return {
      open: !!d && !d.hidden,
      rows: rows.length,
      checked: document.querySelectorAll('#xdList input[data-page-id]:checked').length,
      total: MD.Store.get().pages.length,
      go: document.getElementById('xdGo').textContent
    };
  })()`);
  check('批量对话框：列出全部页面并默认全选', dlgBatch.open && dlgBatch.rows === dlgBatch.total && dlgBatch.checked === dlgBatch.total, JSON.stringify(dlgBatch));
  check('批量对话框：按钮为「写入 html/」', dlgBatch.go.indexOf('html/') >= 0, dlgBatch.go);
  await evalJS("document.getElementById('xdCancel').click(); true");
  await sleep(100);
  check('导出对话框可关闭', (await evalJS("document.getElementById('exportDlg').hidden")) === true);

  await evalJS("document.getElementById('btnExport').click(); true");
  await sleep(120);
  await evalJS("(function(){var it=document.querySelector('#exportMenu [data-exp=\\\"single\\\"]');if(!it)return false;it.click();return true;})()");
  await sleep(150);
  const dlgSingle = await evalJS(`(function(){
    var r = document.querySelectorAll('#xdList input[data-page-id]');
    var c = document.querySelectorAll('#xdList input[data-page-id]:checked');
    return { radios: r.length, checked: c.length, type: r[0] ? r[0].type : '' };
  })()`);
  check('单页对话框：单选框且默认选中当前页', dlgSingle.type === 'radio' && dlgSingle.checked === 1 && dlgSingle.radios > 0, JSON.stringify(dlgSingle));
  await evalJS("document.getElementById('xdCancel').click(); true");

  /* ---------- 画布拾取：语义锚点（2026-12-08） ---------- */
  const anchorRes = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages[0];
    var post = (p.nodes || []).filter(function (n) { return n.type === 'post' && !n.refId; })[0];
    if (!post || typeof MD.anchorWithin !== 'function') return { ok: false, why: 'no post or helper' };
    function mk(props) {
      var n = JSON.parse(JSON.stringify(post));
      n.props = props;
      n.customRegions = [];
      var box = document.createElement('div');
      box.innerHTML = MD.renderNode(n);
      return box;
    }
    var box = mk(post.props);
    var el = box.querySelector('.wj-post-actions [data-region="comment"]');
    if (!el) return { ok: false, why: 'no comment el' };
    var anchor = MD.anchorWithin(box, el);
    var again = MD.resolveAnchor(box, anchor) === el;
    var props2 = JSON.parse(JSON.stringify(post.props));
    props2.comments = '9999';
    props2.supertopic = '测试超话';
    var box2 = mk(props2);
    var hit = MD.resolveAnchor(box2, anchor);
    return { ok: again && !!hit && hit.getAttribute('data-region') === 'comment', again: again, hit: !!hit };
  })()`);
  check('拾取锚点：评论数 / 超话行变化后仍解析到原按钮', anchorRes.ok === true, JSON.stringify(anchorRes));

  const anchorRepair = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages[0];
    var post = (p.nodes || []).filter(function (n) { return n.type === 'post' && !n.refId; })[0];
    if (!post) return { ok: false };
    post.customRegions = post.customRegions || [];
    var text = String((post.props || {}).content || '').split('\\n')[0].slice(0, 4);
    post.customRegions.push({ key: 'pick_repair', label: '修复测试', path: [], hint: { tag: 'DIV', cls: 'wj-post-body', text: text } });
    var res = MD.repairCustomRegions(s);
    var r = post.customRegions.filter(function (x) { return x.key === 'pick_repair'; })[0];
    var out = { anchor: !!r.anchor, broken: !!r._broken, changed: res.changed };
    post.customRegions = post.customRegions.filter(function (x) { return x.key !== 'pick_repair'; });
    MD.Store.saveNow();
    return out;
  })()`);
  check('老区域（只有 path/hint）修复后补上语义锚点', anchorRepair.anchor === true && anchorRepair.broken === false, JSON.stringify(anchorRepair));

  /* ---------- 转发帖：内嵌原帖（2026-12-09） ---------- */
  const fwData = await evalJS(`(function(){
    var base = { avatar: 'x', name: '转发者', time: '1 小时前 · 来自 微界网页版', content: '转发评论', reposts: '1', comments: '2', likes: '3', verified: false };
    function box(extra){
      var p = Object.assign({}, base, extra);
      var d = document.createElement('div');
      d.innerHTML = MD.renderNode({ id: 'n_fw', type: 'post', x: 0, y: 0, w: 600, props: p });
      return d;
    }
    var off = box({ fwOn: false });
    var text = box({ fwOn: true, fwName: '原作者', fwTime: '昨天', fwContent: '原帖正文', fwMedia: 'none' });
    var img = box({ fwOn: true, fwName: '原作者', fwContent: '原帖正文', fwMedia: 'image', fwImage: 'data:image/png;base64,AA' });
    var vid = box({ fwOn: true, fwName: '原作者', fwContent: '原帖正文', fwMedia: 'video', fwImage: 'data:image/png;base64,AA', fwVideoDuration: '03:21' });
    return {
      off: off.querySelectorAll('.wj-embed').length,
      text: text.querySelectorAll('.wj-embed').length,
      textBody: text.querySelector('.wj-embed-body') ? text.querySelector('.wj-embed-body').textContent : '',
      imgMedia: img.querySelectorAll('.wj-embed-media img').length,
      vidBox: vid.querySelectorAll('.wj-embed-video').length,
      vidPlay: vid.querySelectorAll('.wj-embed-play').length,
      vidDur: vid.querySelector('.wj-embed-dur') ? vid.querySelector('.wj-embed-dur').textContent : '',
      regions: text.querySelectorAll('.wj-embed [data-region], .wj-embed [data-panel]').length,
      more: text.querySelectorAll('.wj-embed .wj-more').length
    };
  })()`);
  check('转发帖：未开启时与旧帖输出一致', fwData.off === 0, JSON.stringify(fwData));
  check('转发帖：开启后显示内嵌原帖作者/正文', fwData.text === 1 && fwData.textBody === '原帖正文', JSON.stringify(fwData));
  check('转发帖：内嵌卡片没有交互区域和详情入口', fwData.regions === 0 && fwData.more === 0, JSON.stringify(fwData));
  check('转发帖：图片媒体渲染', fwData.imgMedia === 1, JSON.stringify(fwData));
  check('转发帖：视频媒体渲染为黑底 + 播放键 + 时长', fwData.vidBox === 1 && fwData.vidPlay === 1 && fwData.vidDur === '03:21', JSON.stringify(fwData));

  const fwDemo = await evalJS(`(function(){
    var s = MD.Store.get();
    var p = s.pages.filter(function(x){ return x.id === 'p1'; })[0];
    var list = p.nodes.filter(function(n){ return n.type === 'post' && n.props && n.props.fwOn; });
    var src = list[0];
    var ref = null;
    s.pages.forEach(function(pg){ (pg.nodes||[]).forEach(function(n){ if (n.refId && src && n.refId === src.id) ref = n; }); });
    return { count: list.length, fwName: src ? src.props.fwName : '', pages: s.pages.length, detailFw: ref ? !!ref.props.fwOn : false, embed: src ? src.props.fwContent : '' };
  })()`);
  check('默认工程含一条转发帖示例', fwDemo.count === 1 && fwDemo.fwName === '林晚', JSON.stringify(fwDemo));
  check('转发帖详情页引用同步内嵌原帖', fwDemo.detailFw === true, JSON.stringify(fwDemo));
  const fwExport = await evalJS("MD.Exporter.buildGameHTML(MD.Store.get(), 'p1')");
  check('导出文件包含转发帖内嵌卡片', fwExport.indexOf('wj-embed') >= 0);

  /* ---------- 搜索三把锁：分区 / 账号 / 登录状态（2026-12-11） ---------- */
  const kwMig = await evalJS(`(function(){
    var fake = { version: 4, width: 1000, sections: MD.defaultSections(), activePage: 'w1', pages: [
      { id: 'w1', section: 'weijie', name: '微界页', nodes: [] },
      { id: 'b1', section: 'bili', name: '空间页', nodes: [] },
      { id: 'f1', section: 'forum', name: '论坛页', nodes: [] }
    ], searchKeywords: [ { keys: ['甲'], page: 'w1' }, { keys: ['乙'], page: 'b1' }, { keys: ['丙'], page: 'f1' } ] };
    var out = MD.migrateProject(fake);
    return out.searchKeywords.map(function (k) { return [k.section, k.account, !!k.loginOnly]; });
  })()`);
  check('搜索关键词迁移：补分区/账号/登录锁，论坛默认要登录', kwMig.length === 3 && kwMig[0][0] === '' && kwMig[0][1] === '' && kwMig[1][0] === '' && kwMig[2][2] === true, JSON.stringify(kwMig));

  await evalJS("var kt=document.querySelector('[data-tab]'); if(kt)kt.click(); true");
  await sleep(500);
  const kwPanel = await evalJS(`(function(){
    return {
      keys: document.querySelectorAll('[data-kw="keys"]').length,
      sections: document.querySelectorAll('[data-kw="section"]').length,
      accounts: document.querySelectorAll('[data-kw="account"]').length,
      logins: document.querySelectorAll('[data-kw="loginOnly"]').length
    };
  })()`);
  check('关键词面板：每行都有分区锁 / 账号锁 / 登录锁控件', kwPanel.keys > 0 && kwPanel.sections === kwPanel.keys && kwPanel.accounts === kwPanel.keys && kwPanel.logins === kwPanel.keys, JSON.stringify(kwPanel));

  const kwBuild = await evalJS(`(function(){
    var src = MD.Store.get();
    function grab(sec, n) {
      var out = [];
      src.pages.forEach(function (p) { if (p.section === sec && out.length < n) out.push(JSON.parse(JSON.stringify(p))); });
      return out;
    }
    var base = grab('weijie', 1)[0];
    function clone(section, account, name, id) {
      var p = JSON.parse(JSON.stringify(base));
      p.id = id; p.name = name; p.section = section; p.account = account || ''; p.url = 'kx/' + id + '.html';
      return p;
    }
    window.__kwFake = {
      version: 4, name: '搜索锁测试', width: src.width, sections: MD.defaultSections(),
      activePage: 'kx1',
      pages: [
        clone('weijie', '', '锁测试0', 'kx0'),
        clone('bili', 'accA', '锁测试1', 'kx1'),
        clone('bili', 'accA', '锁测试2', 'kx2'),
        clone('bili', 'accB', '锁测试3', 'kx3'),
        clone('forum', '', '锁测试4', 'kx4')
      ],
      searchKeywords: [
        { keys: ['同号'], page: 'kx2', label: '同号' },
        { keys: ['异号'], page: 'kx3', label: '异号' },
        { keys: ['微界词'], page: 'kx0', label: '微界词' },
        { keys: ['论坛词'], page: 'kx4', label: '论坛词' }
      ]
    };
    return window.__kwFake.pages.length;
  })()`);
  check('锁测试工程：微界 1 + 噼哩 3 + 论坛 1 页', kwBuild === 5, JSON.stringify(kwBuild));

  /* 用真导出文件 + 点搜索框的方式验运行时（导出运行时是 IIFE，不能直接调函数） */
  async function kwStart(startId) {
    await evalJS(`(function(){
      var f = document.getElementById('kwLockFrame');
      if (!f) {
        f = document.createElement('iframe');
        f.id = 'kwLockFrame';
        f.style.cssText = 'position:fixed;left:-4000px;top:0;width:1000px;height:700px;';
        document.body.appendChild(f);
      }
      /* 清掉上一个用例留下的登录态，保证「未登录」的前提 */
      try { sessionStorage.removeItem('mdforum'); sessionStorage.removeItem('mdweibo'); sessionStorage.removeItem('mdweiboname'); } catch (e) {}
      f.srcdoc = MD.Exporter.buildGameHTML(window.__kwFake, ${JSON.stringify(startId)});
      return true;
    })()`);
    await sleep(1500);
  }

  async function kwSearch(startId, query) {
    await kwStart(startId);
    return evalJS(`(function(){
      var d = document.getElementById('kwLockFrame').contentDocument;
      var hot = d.querySelector('[data-region="search"]');
      if (!hot) return { error: 'no-search-region' };
      hot.click();
      var ov = d.getElementById('md-search-overlay');
      if (!ov) return { error: 'no-overlay' };
      var title = ov.querySelector('h3').textContent;
      ov.querySelector('#md-search-input').value = ${JSON.stringify(query)};
      ov.querySelector('[data-go]').click();
      var msg = ov.querySelector('#md-search-msg');
      return { title: title, msg: msg ? msg.textContent : '', after: d.title, closed: !d.getElementById('md-search-overlay') };
    })()`);
  }

  const kwSame = await kwSearch('kx1', '同号');
  check('搜索框标题带当前分区名', kwSame.title === '搜索噼哩噼哩', JSON.stringify(kwSame));
  check('同账号同分区：命中后跳到目标页', kwSame.after === '锁测试2' && kwSame.closed === true, JSON.stringify(kwSame));

  const kwOtherAcc = await kwSearch('kx1', '异号');
  check('别的账号的内容：不跳转，提示换个账号', kwOtherAcc.after === '锁测试1' && kwOtherAcc.closed === false && kwOtherAcc.msg.indexOf('另一个账号') >= 0, JSON.stringify(kwOtherAcc));

  const kwOtherSec = await kwSearch('kx0', '同号');
  check('别的分区的关键词：不命中，停在原地', kwOtherSec.title === '搜索微界' && kwOtherSec.after === '锁测试0' && kwOtherSec.msg.indexOf('没有找到') >= 0, JSON.stringify(kwOtherSec));

  const kwLogin = await kwSearch('kx4', '论坛词');
  check('论坛词未登录：提示登录后才能搜到', kwLogin.after === '锁测试4' && kwLogin.msg.indexOf('登录') >= 0, JSON.stringify(kwLogin));

  const kwPartial = await kwSearch('kx1', '同');
  check('搜索支持只输入关键词的一部分', kwPartial.after === '锁测试2', JSON.stringify(kwPartial));

  await evalJS("var kf=document.getElementById('kwLockFrame'); if(kf&&kf.parentNode)kf.parentNode.removeChild(kf); delete window.__kwFake; true");

  /* ---------- 评论 / 转发 / 视频评论 / 论坛楼层：每页最多 10 条 ---------- */
  const pgBuild = await evalJS(`(function(){
    function rows(n, prefix, dateMode) {
      var out = [];
      for (var i = 0; i < n; i++) {
        out.push({ avatar:'', name:prefix+(i+1), time:(i+1)+' 分钟前', date:(dateMode?'2026-09-'+String(10+Math.floor(i/24)).padStart(2,'0')+' '+String(8+Math.floor(i/6)).padStart(2,'0')+':'+String((i*7)%60).padStart(2,'0'):'12月5日 03:'+String(i%60).padStart(2,'0')), content:'与音乐主题相关的第 '+(i+1)+' 条内容', contentFormat:'text', likes:String(i), likedBy:'', replies:[] });
      }
      return out;
    }
    var post = MD.makeNode('post', 140, 80, 600);
    post.id = 'pg_post_node';
    post.props.name = '测试作者'; post.props.content = '一首关于音乐与夏天的歌'; post.props.comments = '25'; post.props.reposts = '22'; post.props.commentList = rows(25,'评论者',false); post.props.repostList = rows(22,'转发者',false);
    var dyn = MD.makeNode('biliDynamicCard', 140, 80, 600);
    dyn.id = 'pg_dyn_node'; dyn.props.name = '测试UP'; dyn.props.content = '新歌发布'; dyn.props.image = ''; dyn.props.comments = '25'; dyn.props.reposts = '22'; dyn.props.commentList = rows(25,'动态评论',false); dyn.props.repostList = rows(22,'动态转发',false);
    var vc = MD.makeNode('biliComments', 140, 720, 600);
    vc.id = 'pg_vc_node'; vc.props.count = '25'; vc.props.items = rows(25,'视频评论',true);
    var wide = MD.makeNode('biliComments', 140, 80, 600);
    wide.id = 'pg_wide_node'; wide.props.count = '550'; wide.props.items = rows(550,'长评论',true);
    var forumNodes = [MD.makeNode('forumThreadBar',140,40,600)];
    forumNodes[0].id='pg_bar';
    for (var k=0;k<25;k++) {
      var fl = MD.makeNode('forumFloor',140,120+k*110,600);
      fl.id='pg_floor_'+(k+1); fl.props.no=String(k+1); fl.props.host=false; fl.props.author='楼友'+(k+1); fl.props.time='2026-12-05 '+String(10+Math.floor(k/6)).padStart(2,'0')+':'+String((k*9)%60).padStart(2,'0'); fl.props.text='第 '+(k+1)+' 层论坛回复'; fl.props.avatar=''; fl.props.level='Lv.3';
      forumNodes.push(fl);
    }
    window.__pgFake = { version:4, name:'分页测试', width:1000, sections:MD.defaultSections(), activePage:'pg_post', pages:[
      { id:'pg_post', section:'weijie', name:'分页·微博', nodes:[post] },
      { id:'pg_bili', section:'bili', name:'分页·噼哩', nodes:[dyn,vc] },
      { id:'pg_wide', section:'bili', name:'分页·55页评论', nodes:[wide] },
      { id:'pg_forum', section:'forum', name:'分页·论坛', nodes:forumNodes }
    ], searchKeywords:[] };
    return { post:!!post.id, floors:forumNodes.length-1 };
  })()`);
  check('分页测试工程：25 条评论/转发、视频评论与论坛楼层', pgBuild.post && pgBuild.floors === 25, JSON.stringify(pgBuild));

  async function pgStart(startId) {
    await evalJS(`(function(){
      var f=document.getElementById('pgFrame');
      if(!f){f=document.createElement('iframe');f.id='pgFrame';f.style.cssText='position:fixed;left:-4300px;top:0;width:1180px;height:900px;border:0';document.body.appendChild(f);}
      try{sessionStorage.setItem('mdforum','1');}catch(e){}
      f.srcdoc=MD.Exporter.buildGameHTML(window.__pgFake,${JSON.stringify(startId)});return true;
    })()`);
    await sleep(1500);
  }
  async function pgEval(code) {
    return evalJS(`(function(){var f=document.getElementById('pgFrame');var d=f.contentDocument;${code}})()`);
  }

  await pgStart('pg_post');
  const pgPost0 = await pgEval(`var box=d.querySelector('.wj-post-panel[data-panel="comment"] [data-md-paginated]');if(!box)return {box:false};var gs=Array.from(box.querySelectorAll('[data-md-page-group]'));return {box:true,pages:gs.length,visible:gs.filter(function(g){return !g.hidden;}).length,firstRows:gs[0].querySelectorAll('.wj-comment').length,lastRows:gs[gs.length-1].querySelectorAll('.wj-comment').length,nums:Array.from(box.querySelectorAll('.md-pager-num')).map(function(b){return b.textContent;}),first:!!box.querySelector('[data-md-page-first]'),last:!!box.querySelector('[data-md-page-last]'),ellipsis:!!box.querySelector('.md-pager-ellipsis')};`);
  check('微博评论每页最多10条：25条3页，首页不显示“首页”，数字为1/2/3', pgPost0.box && pgPost0.pages===3 && pgPost0.visible===1 && pgPost0.firstRows===10 && pgPost0.lastRows===5 && pgPost0.nums.join(',')==='1,2,3' && !pgPost0.first && pgPost0.last && !pgPost0.ellipsis, JSON.stringify(pgPost0));
  await pgEval(`d.querySelector('.wj-post-panel[data-panel="comment"] [data-md-page-go="1"]').click();return true;`);
  const pgPost1 = await pgEval(`var box=d.querySelector('.wj-post-panel[data-panel="comment"] [data-md-paginated]');var gs=Array.from(box.querySelectorAll('[data-md-page-group]'));return {visible:gs.findIndex(function(g){return !g.hidden;}),rows:gs.find(function(g){return !g.hidden;}).querySelectorAll('.wj-comment').length,nums:Array.from(box.querySelectorAll('.md-pager-num')).map(function(b){return b.textContent;}),first:!!box.querySelector('[data-md-page-first]'),last:!!box.querySelector('[data-md-page-last]')};`);
  await pgEval(`d.querySelector('.wj-post-panel[data-panel="comment"] [data-md-page-last]').click();return true;`);
  const pgPost2 = await pgEval(`var box=d.querySelector('.wj-post-panel[data-panel="comment"] [data-md-paginated]');var gs=Array.from(box.querySelectorAll('[data-md-page-group]'));return {visible:gs.findIndex(function(g){return !g.hidden;}),rows:gs.find(function(g){return !g.hidden;}).querySelectorAll('.wj-comment').length,nums:Array.from(box.querySelectorAll('.md-pager-num')).map(function(b){return b.textContent;}),first:!!box.querySelector('[data-md-page-first]'),last:!!box.querySelector('[data-md-page-last]')};`);
  check('微博评论点数字到第2页、点尾页到第3页；第一页无首页、末页无尾页', pgPost1.visible===1 && pgPost1.rows===10 && pgPost1.nums.join(',')==='1,2,3' && pgPost1.first && pgPost1.last && pgPost2.visible===2 && pgPost2.rows===5 && pgPost2.nums.join(',')==='1,2,3' && pgPost2.first && !pgPost2.last, JSON.stringify({p1:pgPost1,p2:pgPost2}));
  await pgEval(`d.querySelector('.wj-post-panel[data-panel="comment"] [data-md-page-first]').click();return true;`);
  const pgPostBack = await pgEval(`var box=d.querySelector('.wj-post-panel[data-panel="comment"] [data-md-paginated]');var gs=Array.from(box.querySelectorAll('[data-md-page-group]'));return {visible:gs.findIndex(function(g){return !g.hidden;}),nums:Array.from(box.querySelectorAll('.md-pager-num')).map(function(b){return b.textContent;}),first:!!box.querySelector('[data-md-page-first]')};`);
  check('微博评论点首页直接回第1页', pgPostBack.visible===0 && pgPostBack.nums.join(',')==='1,2,3' && !pgPostBack.first, JSON.stringify(pgPostBack));
  const pgRepost = await pgEval(`var box=d.querySelector('.wj-post-panel[data-panel="repost"] [data-md-paginated]');return {pages:box?box.querySelectorAll('[data-md-page-group]').length:0,first:box?box.querySelector('[data-md-page-group]').querySelectorAll('.wj-comment').length:0,nums:box?Array.from(box.querySelectorAll('.md-pager-num')).map(function(b){return b.textContent;}).join(','):''};`);
  check('微博转发同样分页并复用同一套数字/首页/尾页组件', pgRepost.pages===3 && pgRepost.first===10 && pgRepost.nums==='1,2,3', JSON.stringify(pgRepost));

  await pgStart('pg_bili');
  const pgBili0 = await pgEval(`var boxes=Array.from(d.querySelectorAll('[data-md-paginated]'));var dynBoxes=Array.from(d.querySelectorAll('.bl-dyn [data-md-paginated]'));var vcBox=d.querySelector('.bl-comments [data-md-paginated]');return {boxes:boxes.length,dyn:dynBoxes.length,dynNums:dynBoxes.map(function(b){return Array.from(b.querySelectorAll('.md-pager-num')).map(function(x){return x.textContent;}).join(',');}),dynFirst:dynBoxes.map(function(b){return b.querySelector('[data-md-page-group]').children.length;}),vc:!!vcBox,vcPages:vcBox?vcBox.querySelectorAll('[data-md-page-group]').length:0,vcNums:vcBox?Array.from(vcBox.querySelectorAll('.md-pager-num')).map(function(x){return x.textContent;}).join(','):''};`);
  check('噼哩动态评论/转发与视频评论统一数字分页', pgBili0.boxes===3 && pgBili0.dyn===2 && pgBili0.dynNums.join('|')==='1,2,3|1,2,3' && pgBili0.dynFirst.join('|')==='10|10' && pgBili0.vc && pgBili0.vcPages===3 && pgBili0.vcNums==='1,2,3', JSON.stringify(pgBili0));
  await pgEval(`d.querySelector('.bl-dyn [data-md-paginated] [data-md-page-go="1"]').click();d.querySelector('.bl-comments [data-md-paginated] [data-md-page-go="1"]').click();return true;`);
  const pgBili1 = await pgEval(`var a=d.querySelector('.bl-dyn [data-md-paginated]'),b=d.querySelector('.bl-comments [data-md-paginated]');return {a:Array.from(a.querySelectorAll('.md-pager-num')).map(function(x){return x.textContent;}).join(','),b:Array.from(b.querySelectorAll('.md-pager-num')).map(function(x){return x.textContent;}).join(','),aFirst:!!a.querySelector('[data-md-page-first]'),bFirst:!!b.querySelector('[data-md-page-first]')};`);
  check('噼哩动态与视频评论点击数字2后按居中窗口显示1/2/3', pgBili1.a==='1,2,3' && pgBili1.b==='1,2,3' && pgBili1.aFirst && pgBili1.bFirst, JSON.stringify(pgBili1));

  await pgStart('pg_wide');
  const pgWide0 = await pgEval(`var box=d.querySelector('.bl-comments [data-md-paginated]');var pg=box.querySelector('.md-pager');return {nums:Array.from(pg.querySelectorAll('.md-pager-num')).map(function(x){return x.textContent;}).join(','),active:(pg.querySelector('.md-pager-num.on')||{}).textContent||'',ellipsis:!!pg.querySelector('.md-pager-ellipsis'),first:!!pg.querySelector('[data-md-page-first]'),last:!!pg.querySelector('[data-md-page-last]')};`);
  check('55页评论第1页：显示1/2/3……尾页，第1页无首页', pgWide0.nums==='1,2,3' && pgWide0.active==='1' && pgWide0.ellipsis && !pgWide0.first && pgWide0.last, JSON.stringify(pgWide0));
  await pgEval(`d.querySelector('.bl-comments [data-md-page-go="2"]').click();return true;`);
  await pgEval(`d.querySelector('.bl-comments [data-md-page-go="4"]').click();return true;`);
  const pgWide5 = await pgEval(`var pg=d.querySelector('.bl-comments .md-pager');var on=pg.querySelector('.md-pager-num.on');var other=pg.querySelector('.md-pager-num:not(.on)');var co=d.defaultView.getComputedStyle(on),cn=d.defaultView.getComputedStyle(other);return {nums:Array.from(pg.querySelectorAll('.md-pager-num')).map(function(x){return x.textContent;}).join(','),active:on.textContent,ellipsis:!!pg.querySelector('.md-pager-ellipsis'),first:!!pg.querySelector('[data-md-page-first]'),last:!!pg.querySelector('[data-md-page-last]'),weight:Number(co.fontWeight),colorDiff:co.color!==cn.color,bgDiff:co.backgroundColor!==cn.backgroundColor};`);
  check('第5页窗口显示3/4/5/6/7……首页尾页，当前5加粗且特殊颜色', pgWide5.nums==='3,4,5,6,7' && pgWide5.active==='5' && pgWide5.ellipsis && pgWide5.first && pgWide5.last && pgWide5.weight>=700 && pgWide5.colorDiff && pgWide5.bgDiff, JSON.stringify(pgWide5));

  await pgStart('pg_forum');
  const pgForum0 = await pgEval(`var fs=Array.from(d.querySelectorAll('.md-node[data-type="forumFloor"]'));var pg=d.getElementById('md-forum-pager');return {floors:fs.length,visible:fs.filter(function(x){return !x.hidden;}).length,pager:!!pg,nums:pg?Array.from(pg.querySelectorAll('.md-pager-num')).map(function(x){return x.textContent;}).join(','):'',first:!!(pg&&pg.querySelector('[data-forum-first]')),last:!!(pg&&pg.querySelector('[data-forum-last]')),bar:(d.querySelector('.fm-threadbar [data-edit="pageInfo"]')||{}).textContent||''};`);
  check('论坛25层数字分页：第一页无首页，数字1/2/3', pgForum0.floors===25 && pgForum0.visible===10 && pgForum0.pager && pgForum0.nums==='1,2,3' && !pgForum0.first && pgForum0.last && pgForum0.bar==='1 / 3 页', JSON.stringify(pgForum0));
  await pgEval(`d.querySelector('#md-forum-pager [data-forum-go="1"]').click();return true;`);
  const pgForum1 = await pgEval(`var fs=Array.from(d.querySelectorAll('.md-node[data-type="forumFloor"]'));var pg=d.getElementById('md-forum-pager');return {visible:fs.filter(function(x){return !x.hidden;}).length,first:fs.findIndex(function(x){return !x.hidden;}),nums:Array.from(pg.querySelectorAll('.md-pager-num')).map(function(x){return x.textContent;}).join(','),firstBtn:!!pg.querySelector('[data-forum-first]'),lastBtn:!!pg.querySelector('[data-forum-last]'),bar:d.querySelector('.fm-threadbar [data-edit="pageInfo"]').textContent};`);
  await pgEval(`d.querySelector('.fm-threadbar [data-region="next"]').click();return true;`);
  const pgForum2 = await pgEval(`var fs=Array.from(d.querySelectorAll('.md-node[data-type="forumFloor"]'));var pg=d.getElementById('md-forum-pager');return {visible:fs.filter(function(x){return !x.hidden;}).length,first:fs.findIndex(function(x){return !x.hidden;}),nums:Array.from(pg.querySelectorAll('.md-pager-num')).map(function(x){return x.textContent;}).join(','),firstBtn:!!pg.querySelector('[data-forum-first]'),lastBtn:!!pg.querySelector('[data-forum-last]'),bar:d.querySelector('.fm-threadbar [data-edit="pageInfo"]').textContent};`);
  check('论坛可点数字2或顶部下一页翻到末页；第2页显示1/2/3，末页无尾页', pgForum1.visible===10 && pgForum1.first===10 && pgForum1.nums==='1,2,3' && pgForum1.firstBtn && pgForum1.lastBtn && pgForum1.bar==='2 / 3 页' && pgForum2.visible===5 && pgForum2.first===20 && pgForum2.nums==='1,2,3' && pgForum2.firstBtn && !pgForum2.lastBtn && pgForum2.bar==='3 / 3 页', JSON.stringify({p1:pgForum1,p2:pgForum2}));

  await evalJS("var pgf=document.getElementById('pgFrame');if(pgf&&pgf.parentNode)pgf.parentNode.removeChild(pgf);try{sessionStorage.removeItem('mdforum');}catch(e){}delete window.__pgFake;true");

  /* ---------- 底部应用任务栏（五应用占位 / 解锁 / 末页记忆 / 点击态 / 安全区） ---------- */
  const tbBuild = await evalJS(`(function(){
    function btn(id, label, next) {
      var n = MD.makeNode('button', 80, 90, 220, { label: label, style: 'ghost', align: 'center' });
      n.id = id;
      n.regionActions = { button: [{ type: 'goto', page: next }] };
      return n;
    }
    var wl = MD.makeNode('weiboLogin', 260, 140, 480);
    wl.id = 'tb_wlogin';
    wl.props.account = 'tbuser';
    wl.props.password = 'tbpass';
    wl.props.userName = '测试用户';
    wl.regionActions = { login: [{ type: 'weibologin', page: 'we_second' }] };
    var fh = MD.makeNode('forumHeader', 0, 0, 1000);
    fh.id = 'tb_fhead';
    fh.props.account = '20160529';
    fh.props.password = 'moyan0529';
    fh.regionActions = { login: [{ type: 'forumlogin', page: 'f_home' }] };
    var longText = MD.makeNode('text', 40, 330, 920, {
      content: '任务栏安全区测试：这一段故意写得很长，让页面内容超过一屏，以确认任务栏不会挡住最下方的正文。'.repeat(70)
    });
    longText.id = 'tb_long';
    var we2Next = btn('tb_we2_next', '去官网', 'o_school');
    var fEnd = btn('tb_forum_end', '进入结案', 'ending_truth');
    window.__tbFake = {
      version: 4,
      name: '任务栏隔离测试',
      width: 1000,
      sections: MD.defaultSections(),
      activePage: 'p_start',
      pages: [
        { id: 'p_start', section: 'weijie', name: '开始 · 捕梦网', stage16x9: true, stageTheme: 'start', nodes: [btn('tb_start', '开始调查', 'p_tcnr7h')] },
        { id: 'p_tcnr7h', section: 'oo', name: 'OO · 委托', nodes: [btn('tb_oo_next', '去噼哩', 'b_space')] },
        { id: 'b_space', section: 'bili', name: '噼哩 · 空间', nodes: [btn('tb_b1_next', '去动态', 'b_dynamic')] },
        { id: 'b_dynamic', section: 'bili', name: '噼哩 · 动态', stage16x9: true, stageTheme: 'bili', nodes: [btn('tb_b2_next', '去微界', 'we_linmu')] },
        { id: 'we_linmu', section: 'weijie', name: '微界 · 主页', nodes: [btn('tb_w1_next', '去登录', 'we_login')] },
        { id: 'we_login', section: 'weijie', name: '微界 · 登录', nodes: [wl] },
        { id: 'we_second', section: 'weijie', name: '微界 · 第二页', stage16x9: true, stageTheme: 'weijie', nodes: [longText, we2Next] },
        { id: 'o_school', section: 'official', name: '官网 · 首页', nodes: [btn('tb_o_next', '去论坛', 'f_home')] },
        { id: 'f_home', section: 'forum', name: '论坛 · 首页', nodes: [fh, fEnd] },
        { id: 'ending_truth', section: 'weijie', name: '真相 · 捕梦网', stage16x9: true, stageTheme: 'finale', nodes: [] },
        { id: 'search_xx', section: 'weijie', name: '搜索 · 测试', stage16x9: true, stageTheme: 'search', nodes: [] }
      ],
      searchKeywords: []
    };
    return { pages: window.__tbFake.pages.length, login: !!wl.props.account, forum: !!fh.props.account };
  })()`);
  check('任务栏测试工程含 11 个最小页面与两套登录母本', tbBuild.pages === 11 && tbBuild.login && tbBuild.forum, JSON.stringify(tbBuild));

  async function tbStart(startId) {
    await evalJS(`(function(){
      var f = document.getElementById('tbFrame');
      if (!f) {
        f = document.createElement('iframe');
        f.id = 'tbFrame';
        f.style.cssText = 'position:fixed;left:-4200px;top:0;width:1180px;height:760px;border:0;';
        document.body.appendChild(f);
      }
      try { sessionStorage.removeItem('mdforum'); sessionStorage.removeItem('mdweibo'); sessionStorage.removeItem('mdweiboname'); sessionStorage.removeItem('mdappdock1'); } catch (e) {}
      f.srcdoc = MD.Exporter.buildGameHTML(window.__tbFake, ${JSON.stringify(startId)});
      return true;
    })()`);
    await sleep(1500);
  }
  async function tbEval(code) {
    return evalJS(`(function(){var f=document.getElementById('tbFrame');var d=f.contentDocument;${code}})()`);
  }
  async function tbClick(sel) {
    return tbEval(`var el=d.querySelector(${JSON.stringify(sel)});if(!el)return false;el.click();return true;`);
  }
  async function tbState() {
    return tbEval(`var dock=d.getElementById('md-app-dock');var bs=dock?Array.prototype.slice.call(dock.querySelectorAll('.md-app-btn')):[];var dr=dock?dock.getBoundingClientRect():null;var row=dock&&dock.querySelector('.md-app-row');var cb=dock&&dock.querySelector('.md-app-collapse');var eb=dock&&dock.querySelector('.md-app-expand');return { exists:!!dock, hidden:dock?dock.hidden:null, count:bs.length, order:bs.map(function(b){return b.getAttribute('data-app');}), locked:bs.filter(function(b){return b.classList.contains('is-locked');}).length, active:(dock&&dock.querySelector('.is-active')||{getAttribute:function(){return '';}}).getAttribute('data-app')||'', names:bs.map(function(b){return b.querySelector('.md-app-name').textContent;}), slots:bs.map(function(b){var cs=d.defaultView.getComputedStyle(b.querySelector('.md-app-slot'));return cs.width+'x'+cs.height;}), parent:dock&&dock.parentNode?dock.parentNode.id:'' , inStage:!!(dock&&dock.classList.contains('is-in-stage')), htmlOn:d.documentElement.classList.contains('md-dock-on'), unlockSvg:dock?dock.querySelectorAll('.md-app-slot svg').length:0, lockQ:dock?dock.querySelectorAll('.md-app-lock').length:0, collapsed:!!(dock&&dock.classList.contains('is-collapsed')), rowDisp:row?d.defaultView.getComputedStyle(row).display:'', collapseDisp:cb?d.defaultView.getComputedStyle(cb).display:'', expandDisp:eb?d.defaultView.getComputedStyle(eb).display:'', bottomGap:dr?Math.round(d.defaultView.innerHeight-dr.bottom):null, dockW:dr?Math.round(dr.width):0, dockH:dr?Math.round(dr.height):0 };`);
  }

  await tbStart('p_start');
  const tb0 = await tbState();
  check('任务栏：开始页隐藏，固定 5 个位置且顺序稳定', tb0.exists && tb0.hidden === true && tb0.count === 5 && tb0.order.join(',') === 'oo,bili,weijie,forum,official', JSON.stringify(tb0));
  check('任务栏：未解锁均为灰底问号 + ？？？，五个槽位等大', tb0.locked === 5 && tb0.unlockSvg === 0 && tb0.lockQ === 5 && tb0.names.every(function(x){return x === '？？？';}) && new Set(tb0.slots).size === 1, JSON.stringify({ slots: tb0.slots, names: tb0.names }));

  await tbClick('[data-node-id="tb_start"] [data-region="button"]');
  await sleep(280);
  const tb1 = await tbState();
  check('任务栏：进入 OO 后出现并只解锁 OO，显示原色图标与名称', tb1.hidden === false && tb1.parent === '' && !tb1.inStage && tb1.htmlOn && tb1.active === 'oo' && tb1.unlockSvg === 1 && tb1.lockQ === 4 && tb1.names.join('|') === 'OO|？？？|？？？|？？？|？？？', JSON.stringify(tb1));

  const tbLockedClick = await tbEval(`var b=d.querySelector('.md-app-btn[data-app="bili"]');b.click();return { pressed:b.classList.contains('is-pressed'), toast:(d.querySelector('#md-toast-host .md-toast')||{}).textContent||'', title:d.title, stillLocked:b.classList.contains('is-locked'), icon:b.querySelector('svg')?1:0 };`);
  check('任务栏：点未解锁只飘字“再去别的地方看看吧”，不跳转不误解锁', tbLockedClick.pressed && tbLockedClick.toast === '再去别的地方看看吧' && tbLockedClick.title === 'OO · 委托' && tbLockedClick.stillLocked && tbLockedClick.icon === 0, JSON.stringify(tbLockedClick));

  await tbClick('[data-node-id="tb_oo_next"] [data-region="button"]');
  await sleep(220);
  await tbClick('[data-node-id="tb_b1_next"] [data-region="button"]');
  await sleep(220);
  const tbBiliLast = await tbState();
  check('任务栏：进入 16:9 噼哩动态后仍固定在屏幕层，未随舞台消失', tbBiliLast.active === 'bili' && tbBiliLast.names.join('|') === 'OO|噼哩噼哩|？？？|？？？|？？？' && tbBiliLast.unlockSvg === 2 && tbBiliLast.parent === '' && !tbBiliLast.inStage, JSON.stringify(tbBiliLast));

  const tbPress = await tbEval(`var b=d.querySelector('.md-app-btn[data-app="oo"]');b.click();return { pressed:b.classList.contains('is-pressed'), activeAfter:b.classList.contains('is-active') };`);
  await sleep(280);
  const tbOoBack = await tbState();
  check('任务栏：点已解锁应用有按下变暗类，切回 OO 记忆页', tbPress.pressed && tbPress.activeAfter && tbOoBack.active === 'oo' && (await tbEval("return d.title;")) === 'OO · 委托', JSON.stringify({ press: tbPress, state: tbOoBack }));

  await tbClick('#md-app-dock .md-app-btn[data-app="bili"]');
  await sleep(260);
  check('任务栏：从 OO 再切回噼哩，回到上次所在的动态页而非应用首页', (await tbEval("return d.title;")) === '噼哩 · 动态', await tbEval("return d.title;"));

  await tbClick('[data-node-id="tb_b2_next"] [data-region="button"]');
  await sleep(220);
  await tbClick('[data-node-id="tb_w1_next"] [data-region="button"]');
  await sleep(220);
  const tbWeLogin = await tbEval(`var u=d.querySelector('.wj-user'),p=d.querySelector('.wj-pass');if(!u||!p)return { ok:false };u.value='tbuser';p.value='tbpass';var reg=d.querySelector('[data-node-id="tb_wlogin"] [data-region="login"]');if(!reg)return { ok:false, why:'no-region' };reg.click();return { ok:true, title:d.title, auth:(function(){try{return d.defaultView.sessionStorage.getItem('mdweibo');}catch(e){return 'x';}})() };`);
  await sleep(320);
  const tbStage = await tbState();
  const tbSafe = await tbEval(`var r=d.getElementById('game');var bottom=0;var ns=r.querySelectorAll('.md-node');for(var i=0;i<ns.length;i++){if(!ns[i].hidden)bottom=Math.max(bottom,ns[i].offsetTop+ns[i].offsetHeight);}return { title:d.title, bottom:bottom, minHeight:parseFloat(r.style.minHeight)||0, safe:(parseFloat(r.style.minHeight)||0)-bottom };`);
  check('任务栏：微界登录成功并在 16:9 页保持屏幕底部固定，不触发额外解锁', tbWeLogin.ok && tbWeLogin.auth === '1' && tbStage.active === 'weijie' && !tbStage.inStage && tbStage.parent === '' && tbStage.names.join('|') === 'OO|噼哩噼哩|微界|？？？|？？？', JSON.stringify({ login: tbWeLogin, stage: tbStage }));
  check('任务栏：长内容在底部为悬浮栏额外留出 96px 安全区', tbSafe.title === '微界 · 第二页' && tbSafe.bottom > 562.5 && tbSafe.safe >= 96, JSON.stringify(tbSafe));

  const tbCollapse = await tbEval(`var b=d.querySelector('.md-app-collapse');var r=b.getBoundingClientRect();b.click();var dock=d.getElementById('md-app-dock');var dr=dock.getBoundingClientRect();var eb=dock.querySelector('.md-app-expand');var er=eb.getBoundingClientRect();return { cls:dock.classList.contains('is-collapsed'), row:d.defaultView.getComputedStyle(dock.querySelector('.md-app-row')).display, cb:d.defaultView.getComputedStyle(b).display, eb:d.defaultView.getComputedStyle(eb).display, bottomGap:Math.round(d.defaultView.innerHeight-dr.bottom), expandW:Math.round(er.width), expandH:Math.round(er.height), on:d.documentElement.classList.contains('md-dock-on'), collapsedClass:d.documentElement.classList.contains('md-dock-collapsed') };`);
  check('任务栏：点右上角向下箭头折叠到屏幕最底边，只留下向上箭头', tbCollapse.cls && tbCollapse.row === 'none' && tbCollapse.cb === 'none' && tbCollapse.eb === 'flex' && tbCollapse.bottomGap === 0 && tbCollapse.expandW >= 60 && tbCollapse.expandH >= 30 && !tbCollapse.on && tbCollapse.collapsedClass, JSON.stringify(tbCollapse));

  await tbClick('[data-node-id="tb_we2_next"] [data-region="button"]');
  await sleep(250);
  const tbCollapsedSwitch = await tbState();
  check('任务栏：折叠状态跨普通页面切换保持，只留下底部向上箭头', tbCollapsedSwitch.collapsed && tbCollapsedSwitch.rowDisp === 'none' && tbCollapsedSwitch.expandDisp === 'flex' && tbCollapsedSwitch.bottomGap === 0 && tbCollapsedSwitch.parent === '', JSON.stringify(tbCollapsedSwitch));

  await tbClick('#md-app-dock .md-app-expand');
  await sleep(180);
  const tbExpand = await tbState();
  check('任务栏：点向上箭头恢复完整任务栏，五格与折叠按钮重新可见', !tbExpand.collapsed && tbExpand.rowDisp === 'flex' && tbExpand.collapseDisp === 'flex' && tbExpand.expandDisp === 'none' && tbExpand.parent === '' && tbExpand.unlockSvg === 4, JSON.stringify(tbExpand));

  await tbClick('[data-node-id="tb_o_next"] [data-region="button"]');
  await sleep(260);
  const tbAll = await tbState();
  check('任务栏：官网、论坛依次由正常链接解锁，五个位置显示各自图标与游戏内名称', tbAll.active === 'forum' && tbAll.unlockSvg === 5 && tbAll.lockQ === 0 && tbAll.names.join('|') === 'OO|噼哩噼哩|微界|论坛|官网' && new Set(tbAll.slots).size === 1, JSON.stringify(tbAll));

  const tbForumLogin = await tbEval(`var u=d.querySelector('.fm-user'),p=d.querySelector('.fm-pass');if(!u||!p)return { ok:false, why:'no-inputs' };u.value='20160529';p.value='moyan0529';var reg=d.querySelector('[data-node-id="tb_fhead"] [data-region="login"]');if(!reg)return { ok:false, why:'no-region' };reg.click();return { ok:true };`);
  await sleep(260);
  const tbForumAuth = await tbEval(`try{return d.defaultView.sessionStorage.getItem('mdforum')||'';}catch(e){return 'x';}`);
  check('任务栏测试：论坛登录母本身份验证成功', tbForumLogin.ok && tbForumAuth === '1', JSON.stringify({ login: tbForumLogin, auth: tbForumAuth }));

  await tbClick('#md-app-dock .md-app-btn[data-app="oo"]');
  await sleep(220);
  await tbClick('#md-app-dock .md-app-btn[data-app="bili"]');
  await sleep(220);
  await tbClick('#md-app-dock .md-app-btn[data-app="weijie"]');
  await sleep(260);
  const tbMem = await tbEval(`return { title:d.title, weibo:(function(){try{return d.defaultView.sessionStorage.getItem('mdweibo')||'';}catch(e){return 'x';}})(), forum:(function(){try{return d.defaultView.sessionStorage.getItem('mdforum')||'';}catch(e){return 'x';}})() };`);
  check('任务栏：逐个切应用仍各回上次页，微界与论坛登录态未被清除', tbMem.title === '微界 · 第二页' && tbMem.weibo === '1' && tbMem.forum === '1', JSON.stringify(tbMem));

  await tbClick('#md-app-dock .md-app-btn[data-app="forum"]');
  await sleep(220);
  await tbClick('[data-node-id="tb_forum_end"] [data-region="button"]');
  await sleep(280);
  const tbEnd = await tbState();
  check('任务栏：进入结案页后隐藏，且不覆盖微界上次停留页', tbEnd.hidden === true && !tbEnd.htmlOn && tbEnd.parent === '', JSON.stringify(tbEnd));
  await tbClick('#not-visible'); /* 结案页任务栏不应存在可点击项；下一行验证隐藏状态仍保持 */
  const tbEndStill = await tbState();
  check('任务栏：结案页保持隐藏、不响应任务栏切换', tbEndStill.hidden === true && tbEndStill.htmlOn === false, JSON.stringify(tbEndStill));

  await tbStart('search_xx');
  const tbSearch = await tbState();
  check('任务栏：独立搜索页不算新应用，五格仍全未解锁且固定在屏幕层', tbSearch.hidden === false && tbSearch.locked === 5 && tbSearch.active === '' && !tbSearch.inStage && tbSearch.parent === '', JSON.stringify(tbSearch));

  await evalJS("var tbf=document.getElementById('tbFrame'); if(tbf&&tbf.parentNode)tbf.parentNode.removeChild(tbf); try{sessionStorage.removeItem('mdforum');sessionStorage.removeItem('mdweibo');sessionStorage.removeItem('mdweiboname');sessionStorage.removeItem('mdappdock1');}catch(e){} delete window.__tbFake; true");

  const failed = results.filter((r) => !r.ok);
  console.log('\nRESULT ' + (failed.length ? 'FAIL' : 'OK') + ' total=' + results.length + ' failed=' + failed.length);
  ws.close();
  /* 直接 process.exit 会把管道里未 flush 的输出吞掉，延后一点再退 */
  setTimeout(function () { process.exit(failed.length ? 1 : 0); }, 300);
})().catch((e) => {
  /* 走 stdout，保证被 Tee 抓到；再留时间 flush 后才退出 */
  console.log('SELFTEST ERROR: ' + (e && e.stack ? e.stack : e));
  setTimeout(function () { process.exit(2); }, 300);
});
