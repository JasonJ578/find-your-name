/* 只负责拍交付截图：悬停帖子工具、内联评论、个人主页、试玩、导出。 */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const PORT = process.argv[2] || '9236';
const ROOT = path.join(__dirname, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
  const t0 = Date.now();
  while (Date.now() - t0 < 12000) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json();
      const p = list.find((t) => t.type === 'page' && t.url.indexOf('index.html') >= 0);
      if (p) return p;
    } catch (e) {}
    await sleep(300);
  }
  throw new Error('no target');
}

(async () => {
  const t = await target();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    let m;
    try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id); pending.delete(m.id);
      if (m.error) p.reject(new Error(m.error.message)); else p.resolve(m.result);
    }
  });
  const send = (method, params) => new Promise((resolve, reject) => {
    const i = ++id; pending.set(i, { resolve, reject });
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });
  const evalJS = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
    return r.result.value;
  };
  const shot = async (name) => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(__dirname, name), Buffer.from(r.data, 'base64'));
  };
  const wait = async (expr) => {
    const t0 = Date.now();
    while (Date.now() - t0 < 12000) {
      try { if (await evalJS(expr)) return; } catch (e) {}
      await sleep(250);
    }
    throw new Error('timeout');
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await wait("document.querySelectorAll('[data-pal]').length >= 10 && document.getElementById('stage').__md.root.querySelectorAll('.md-node').length > 0");
  await sleep(800);

  await shot('shot-editor.png');

  /* 详情页截图 */
  const detailTab = await evalJS(`(function(){
    var t = Array.prototype.slice.call(document.querySelectorAll('[data-tab]')).filter(function (x) {
      return x.getAttribute('data-tab').indexOf('d_') === 0;
    })[0];
    if (!t) return '';
    t.click();
    return t.textContent;
  })()`);
  await sleep(800);
  await shot('shot-detail.png');
  await evalJS("document.querySelector('[data-tab=\"p1\"]').click(); true");
  await sleep(600);

  /* 滚到第二张帖子，悬停，点评论 */
  await evalJS(`(function(){
    var wb = document.getElementById('workbench');
    var ns = document.getElementById('stage').__md.root.querySelectorAll('.md-node[data-type="post"]');
    var el = ns[1]; if (!el) return false;
    var r = el.getBoundingClientRect(), wr = wb.getBoundingClientRect();
    wb.scrollTop += r.top - wr.top - 40;
    return true;
  })()`);
  await sleep(500);
  const pt = await evalJS(`(function(){
    var ns = document.getElementById('stage').__md.root.querySelectorAll('.md-node[data-type="post"]');
    var el = ns[1]; if (!el) return null;
    var r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + 60 };
  })()`);
  if (pt) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y });
  await sleep(300);
  await shot('shot-post-tools.png');

  await evalJS(`(function(){
    var ns = document.getElementById('stage').__md.root.querySelectorAll('.md-node[data-type="post"]');
    var el = ns[1] && ns[1].querySelector('[data-region="comment"]');
    if (!el) return false;
    var r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 31, pointerType: 'mouse',
      clientX: r.left + 10, clientY: r.top + 10, screenX: r.left + 10, screenY: r.top + 10
    }));
    return true;
  })()`);
  await sleep(600);
  await evalJS(`(function(){
    var wb = document.getElementById('workbench');
    var p = document.getElementById('stage').__md.root.querySelectorAll('[data-panel="comment"]')[1];
    if (!p) return false;
    var r = p.getBoundingClientRect(), wr = wb.getBoundingClientRect();
    wb.scrollTop += r.top - wr.top - 80;
    return true;
  })()`);
  await sleep(400);
  await shot('shot-inline.png');

  /* 个人主页 */
  await evalJS("document.querySelector('[data-tab=\"p3\"]').click(); true");
  await sleep(700);
  await evalJS("document.getElementById('workbench').scrollTop = 0; true");
  await sleep(300);
  await shot('shot-profile.png');

  /* 试玩：首页第二张帖子点评论，滚到面板 */
  await evalJS("document.querySelector('[data-tab=\"p1\"]').click(); true");
  await sleep(500);
  await evalJS("document.getElementById('btnPreview').click(); true");
  await sleep(1100);
  await evalJS(`(function(){
    var d = document.getElementById('pvFrame').contentDocument;
    var els = d.querySelectorAll('[data-region="comment"]');
    if (!els[1]) return false;
    els[1].click();
    return true;
  })()`);
  await sleep(500);
  await evalJS(`(function(){
    var d = document.getElementById('pvFrame').contentDocument;
    var ps = d.querySelectorAll('[data-panel="comment"]');
    if (!ps[1]) return false;
    ps[1].scrollIntoView({ block: 'center' });
    return true;
  })()`);
  await sleep(400);
  await shot('shot-preview-panel.png');
  await evalJS("document.getElementById('pvClose').click(); true");
  await sleep(300);

  /* 导出首页 */
  const samplePath = path.join(ROOT, '示例导出-微界.html');
  await send('Page.navigate', { url: pathToFileURL(samplePath).href });
  await sleep(1400);
  await shot('shot-export.png');

  ws.close();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
