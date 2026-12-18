/* 头像池处理工具（本地运行，不联网）
 * 选图片 -> 居中裁成正方形 -> 缩到 256×256 -> 按分区形状套透明蒙版 -> 保存到用户选的文件夹。
 */
(function () {
  'use strict';

  var SIZE = 256;
  var SECTIONS = {
    weijie: { label: '微界', pool: 50, extra: 0, prefix: 'weijie', shape: 'circle', shapeName: '圆形', hue: 18 },
    bili: { label: '噼哩噼哩', pool: 30, extra: 0, prefix: 'bili', shape: 'circle', shapeName: '圆形', hue: 212 },
    oo: { label: 'OO', pool: 30, extra: 0, prefix: 'oo', shape: 'circle', shapeName: '圆形', hue: 198 },
    forum: { label: '论坛', pool: 7, extra: 0, prefix: 'forum', shape: 'rounded', shapeName: '圆角方形', hue: 162, radius: 15 }
  };

  function $(id) { return document.getElementById(id); }
  var els = {
    section: $('section'),
    kind: $('kind'),
    spec: $('spec'),
    files: $('files'),
    fileInfo: $('fileInfo'),
    clearBtn: $('clearBtn'),
    dirBtn: $('dirBtn'),
    dirName: $('dirName'),
    dirHint: $('dirHint'),
    start: $('start'),
    runBtn: $('runBtn'),
    fillBtn: $('fillBtn'),
    status: $('status'),
    log: $('log'),
    preview: $('preview')
  };

  var state = {
    files: [],
    dirHandle: null,
    existingNames: new Set()
  };

  function currentSection() {
    return SECTIONS[els.section.value] || SECTIONS.weijie;
  }
  function currentKind() {
    return els.kind.value === 'extra' ? 'extra' : 'pool';
  }
  function maxCount(section, kind) {
    return kind === 'extra' ? section.extra : section.pool;
  }
  function prefixFor(section, kind) {
    return kind === 'extra' ? section.prefix + '-x-' : section.prefix + '-';
  }
  function pad2(n) {
    var s = String(n);
    return s.length < 2 ? '0' + s : s;
  }
  function fileName(section, kind, index) {
    return prefixFor(section, kind) + pad2(index) + '.png';
  }
  function escapeRegExp(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  function patternFor(section, kind) {
    return new RegExp('^' + escapeRegExp(prefixFor(section, kind)) + '\\d{2,}\\.png$');
  }
  function existingSlots(section, kind) {
    var re = patternFor(section, kind);
    var n = 0;
    state.existingNames.forEach(function (name) { if (re.test(name)) n++; });
    return n;
  }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

  function setStatus(text, cls) {
    if (!els.status) return;
    els.status.textContent = text || '';
    els.status.className = 'status' + (cls ? ' ' + cls : '');
  }
  function logLine(text) {
    if (!els.log) return;
    els.log.textContent += (els.log.textContent ? '\n' : '') + text;
    var lines = els.log.textContent.split('\n');
    if (lines.length > 120) els.log.textContent = lines.slice(-120).join('\n');
  }

  function updateInfo() {
    var s = currentSection();
    var kind = currentKind();
    var max = maxCount(s, kind);
    var existing = state.dirHandle ? existingSlots(s, kind) : existingSlots(s, kind);
    var remain = Math.max(0, max - existing);
    var nameExample = fileName(s, kind, 1);
    var nameLast = fileName(s, kind, max);
    els.spec.innerHTML =
      '<b>' + s.label + ' · ' + (kind === 'extra' ? '机动' : '池子') + '</b>：需要 <b>' + max + '</b> 张；' +
      s.shapeName + '；256×256 PNG（透明底）。<br>' +
      '文件名：<code>' + nameExample + '</code> … <code>' + nameLast + '</code><br>' +
      '当前文件夹已有 <b>' + existing + '</b> 张，还缺 <b>' + remain + '</b> 张。';
    els.dirHint.textContent = state.dirHandle
      ? '已选择文件夹：' + state.dirHandle.name + '。同一个池子分批处理时会自动接着已有序号往后排。'
      : '选好文件夹后会自动查看里面已经有多少张本池图片，并给出建议起始编号。';
    if (!state.files.length) {
      els.fileInfo.textContent = '还没选图片。';
    } else {
      var msg = '已选择 ' + state.files.length + ' 张。';
      if (state.files.length > max) msg += ' 本池只需要 ' + max + ' 张，多出的不会处理（可在“起始编号”里调整）。';
      els.fileInfo.textContent = msg;
    }
  }

  function setStartAuto() {
    var s = currentSection();
    var kind = currentKind();
    var max = maxCount(s, kind);
    var existing = existingSlots(s, kind);
    var next = Math.min(existing + 1, max + 1);
    els.start.value = String(next);
  }

  function clearPreview() {
    els.preview.innerHTML = '';
  }

  function addPreview(canvas, name) {
    var fig = document.createElement('figure');
    fig.className = 'thumb';
    var img = document.createElement('img');
    img.src = canvas.toDataURL('image/png');
    img.alt = name;
    var cap = document.createElement('figcaption');
    cap.textContent = name;
    fig.appendChild(img);
    fig.appendChild(cap);
    els.preview.insertBefore(fig, els.preview.firstChild);
  }

  function roundedRectPath(ctx, x, y, w, h, r) {
    if (typeof ctx.roundRect === 'function') { ctx.roundRect(x, y, w, h, r); return; }
    var rr = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function applyMask(ctx, section) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    if (section.shape === 'circle') {
      ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2, 0, Math.PI * 2);
    } else {
      roundedRectPath(ctx, 0, 0, SIZE, SIZE, section.radius || 15);
    }
    ctx.fill();
    ctx.restore();
  }

  function makeCanvas() {
    var c = document.createElement('canvas');
    c.width = SIZE;
    c.height = SIZE;
    return c;
  }

  function renderAvatar(bitmap, section) {
    var canvas = makeCanvas();
    var ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法创建画布');
    var w = bitmap.width, h = bitmap.height;
    var side = Math.min(w, h);
    var sx = (w - side) / 2, sy = (h - side) / 2;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, SIZE, SIZE);
    applyMask(ctx, section);
    if (bitmap.close) { try { bitmap.close(); } catch (e) {} }
    return canvas;
  }

  function renderPlaceholder(section, slot) {
    var canvas = makeCanvas();
    var ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法创建画布');
    var hue = (section.hue + (slot - 1) * 31) % 360;
    var hue2 = (hue + 32) % 360;
    var g = ctx.createLinearGradient(0, 0, SIZE, SIZE);
    g.addColorStop(0, 'hsl(' + hue + ', 62%, 62%)');
    g.addColorStop(1, 'hsl(' + hue2 + ', 58%, 42%)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SIZE, SIZE);
    // 轻微装饰
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    var seed = slot * 47;
    for (var i = 0; i < 4; i++) {
      var cx = (seed * (i + 3) + i * 73) % SIZE;
      var cy = (seed * (i + 5) + i * 41) % SIZE;
      var r = 24 + ((seed + i * 19) % 48);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // 人形剪影
    ctx.fillStyle = 'rgba(255,255,255,.88)';
    ctx.beginPath();
    ctx.arc(SIZE / 2, 102, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(SIZE / 2, 296, 96, 92, 0, 0, Math.PI * 2);
    ctx.fill();
    applyMask(ctx, section);
    return canvas;
  }

  function canvasToBlob(canvas) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error('生成 PNG 失败'));
      }, 'image/png');
    });
  }

  function downloadBlob(blob, name) {
    var a = document.createElement('a');
    var url = URL.createObjectURL(blob);
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 8000);
  }

  async function saveCanvas(canvas, name) {
    var blob = await canvasToBlob(canvas);
    if (state.dirHandle) {
      var fh = await state.dirHandle.getFileHandle(name, { create: true });
      var w = await fh.createWritable();
      await w.write(blob);
      await w.close();
    } else {
      downloadBlob(blob, name);
      await new Promise(function (resolve) { setTimeout(resolve, 120); });
    }
  }

  async function scanDirectory() {
    state.existingNames = new Set();
    if (!state.dirHandle) return;
    try {
      for await (var entry of state.dirHandle.entries()) {
        var name = entry[0];
        var handle = entry[1];
        if (handle && handle.kind === 'file') state.existingNames.add(name);
      }
    } catch (e) {
      logLine('× 读取文件夹内容失败：' + ((e && e.message) || e));
    }
  }

  async function fileToBitmap(file) {
    if (typeof createImageBitmap !== 'function') throw new Error('当前浏览器不支持图片解码');
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch (e) {
      return await createImageBitmap(file);
    }
  }

  async function pickDirectory() {
    if (typeof window.showDirectoryPicker !== 'function') {
      setStatus('当前浏览器不支持“选择保存文件夹”。请用 Chrome / Edge 打开；处理时会改为逐个下载。', 'err');
      return;
    }
    try {
      state.dirHandle = await window.showDirectoryPicker({ id: 'avatar-pool-output', mode: 'readwrite' });
      els.dirName.textContent = state.dirHandle.name || '已选择';
      await scanDirectory();
      clearPreview();
      setStartAuto();
      updateInfo();
      setStatus('文件夹已选好：' + (state.dirHandle.name || ''));
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      setStatus('选文件夹失败：' + ((e && e.message) || e), 'err');
    }
  }

  async function processFiles() {
    if (!state.files.length) { setStatus('请先选择图片。', 'err'); return; }
    var s = currentSection();
    var kind = currentKind();
    var max = maxCount(s, kind);
    var start = Math.max(1, parseInt(els.start.value, 10) || 1);
    var remainingSlots = Math.max(0, max - (start - 1));
    if (remainingSlots <= 0) {
      setStatus('起始编号已经超过这个池子的上限（' + max + ' 张）。', 'err');
      return;
    }
    var count = Math.min(state.files.length, remainingSlots);
    if (state.files.length > count) {
      var ok = window.confirm('本池在起始编号之后最多还能放 ' + remainingSlots + ' 张，已选 ' + state.files.length + ' 张。只处理前 ' + count + ' 张？');
      if (!ok) return;
    }
    if (!state.dirHandle) {
      var fallbackOk = window.confirm('目前没有选保存文件夹。处理后的图片会逐个下载到浏览器的默认下载文件夹。继续吗？');
      if (!fallbackOk) return;
    }
    var names = [];
    for (var i = 0; i < count; i++) names.push(fileName(s, kind, start + i));
    if (state.dirHandle) {
      var clashes = names.filter(function (n) { return state.existingNames.has(n); });
      if (clashes.length) {
        if (!window.confirm('目标文件夹里有 ' + clashes.length + ' 个同名文件，继续会覆盖。确定吗？')) return;
      }
    }

    els.runBtn.disabled = true;
    els.fillBtn.disabled = true;
    var done = 0, failed = 0;
    for (var j = 0; j < count; j++) {
      var file = state.files[j];
      var target = names[j];
      setStatus('正在处理 ' + (j + 1) + ' / ' + count + '：' + file.name);
      try {
        var bitmap = await fileToBitmap(file);
        var canvas = renderAvatar(bitmap, s);
        await saveCanvas(canvas, target);
        addPreview(canvas, target);
        state.existingNames.add(target);
        done++;
      } catch (e) {
        failed++;
        logLine('× ' + file.name + '：' + ((e && e.message) || e));
      }
    }
    els.runBtn.disabled = false;
    els.fillBtn.disabled = false;
    setStatus('处理完成：成功 ' + done + ' 张' + (failed ? '，失败 ' + failed + ' 张' : '') + '。', failed ? 'err' : 'ok');
    // 放完这一批后，清掉列表，避免重复点击；预览区保留结果。
    state.files = [];
    els.files.value = '';
    setStartAuto();
    updateInfo();
  }

  async function fillPlaceholders() {
    if (!state.dirHandle) {
      setStatus('请先选择一个保存文件夹，再来补齐占位头像。', 'err');
      return;
    }
    var s = currentSection();
    var kind = currentKind();
    var max = maxCount(s, kind);
    await scanDirectory();
    var missing = [];
    for (var i = 1; i <= max; i++) {
      if (!state.existingNames.has(fileName(s, kind, i))) missing.push(i);
    }
    if (!missing.length) {
      setStatus('这个池子已经满额了（' + max + ' 张）。', 'ok');
      updateInfo();
      return;
    }
    var msg = '当前缺少 ' + missing.length + ' 张。要生成 ' + missing.length + ' 张占位头像并保存吗？';
    if (state.files.length) msg += '\n注意：你手里还有 ' + state.files.length + ' 张已选图片没有处理；补齐会先把空位占满。';
    if (!window.confirm(msg)) return;

    els.runBtn.disabled = true;
    els.fillBtn.disabled = true;
    var done = 0, failed = 0;
    for (var k = 0; k < missing.length; k++) {
      var slot = missing[k];
      var target = fileName(s, kind, slot);
      setStatus('正在生成占位头像 ' + (k + 1) + ' / ' + missing.length + '：' + target);
      try {
        var canvas = renderPlaceholder(s, slot);
        await saveCanvas(canvas, target);
        addPreview(canvas, target);
        state.existingNames.add(target);
        done++;
      } catch (e) {
        failed++;
        logLine('× ' + target + '：' + ((e && e.message) || e));
      }
    }
    els.runBtn.disabled = false;
    els.fillBtn.disabled = false;
    setStartAuto();
    updateInfo();
    setStatus('占位头像补齐完成：成功 ' + done + ' 张' + (failed ? '，失败 ' + failed + ' 张' : '') + '。', failed ? 'err' : 'ok');
  }

  function onSetChanged() {
    setStartAuto();
    clearPreview();
    setStatus('');
    updateInfo();
  }

  els.section.addEventListener('change', onSetChanged);
  els.kind.addEventListener('change', onSetChanged);
  els.files.addEventListener('change', function () {
    state.files = Array.from(els.files.files || []);
    clearPreview();
    setStatus('');
    updateInfo();
  });
  els.clearBtn.addEventListener('click', function () {
    state.files = [];
    els.files.value = '';
    updateInfo();
  });
  els.dirBtn.addEventListener('click', pickDirectory);
  els.runBtn.addEventListener('click', processFiles);
  els.fillBtn.addEventListener('click', fillPlaceholders);

  // 初始化
  updateInfo();
})();
