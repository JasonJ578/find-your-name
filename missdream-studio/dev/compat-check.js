/* 网页工坊 · 导出兼容基线检查（不依赖 Chrome，Node 直接跑）
 *
 * 用途：落实「上线保护约定」——改了代码后，确认已经导出的网页没有发生非预期变化。
 *
 * 注意：导出里的详情页 id、节点 id 都是随机的（d_n_xxxxx / 随机后缀），
 * 所以指纹必须忽略 id，只比语义结构：
 *   页面名 + 分区 + 有序节点类型 + 区域 key 集合 + 去 id 后的内容 hash
 *
 * 用法：
 *   node dev/compat-check.js           对比当前 示例导出-微界.html 与 dev/baseline/baseline.json
 *   node dev/compat-check.js --update  用当前样例重建基线（只有确认是有意改动时才用）
 *
 * 退出码：0 通过；1 有差异 / 有失效项。
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const SAMPLE = path.join(ROOT, '示例导出-微界.html');
const BASELINE = path.join(__dirname, 'baseline', 'baseline.json');
const UPDATE = process.argv.indexOf('--update') >= 0;

const RUNTIME_MARKERS = [
  'function show(',
  'function run(',
  'function markHot(',
  'function forumGate(',
  'function forumLogin(',
  'function ooLogin(',
  'function ooLogout(',
  'function weiboLogin(',
  'function weiboLogout(',
  'function openSearch(',
  'function openDynSearch(',
  'function openLightbox(',
  'function togglePanel(',
];

function djb2(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}

function extractPayload(html) {
  const startMark = '(function(){var D=';
  const i = html.indexOf(startMark);
  if (i < 0) throw new Error('样例里找不到运行时起点 (function(){var D=');
  const rest = html.slice(i + startMark.length);
  const marks = [';var SS=', ';var root='];
  let end = -1;
  for (const m of marks) {
    const k = rest.indexOf(m);
    if (k >= 0 && (end < 0 || k < end)) end = k;
  }
  if (end < 0) throw new Error('样例里找不到 payload 结束标记');
  return rest.slice(0, end);
}

function normHash(html) {
  /* 去掉随机 id 与自定义区域 key，只留稳定内容 */
  const s = String(html || '')
    .replace(/data-node-id="[^"]*"/g, 'data-node-id=""')
    .replace(/data-region="pick_[^"]*"/g, '');
  return djb2(s);
}

function pageSig(payload, id) {
  const p = payload.pages[id];
  const ids = [];
  const types = [];
  const re = /data-node-id="([^"]*)" data-type="([^"]*)"/g;
  let m;
  while ((m = re.exec(p.html))) {
    ids.push(m[1]);
    types.push(m[2]);
  }
  const keys = [];
  ids.forEach(function (nid) {
    const r = payload.regions && payload.regions[nid];
    if (!r) return;
    Object.keys(r).forEach(function (k) {
      if (k.indexOf('pick_') !== 0) keys.push(k);
    });
  });
  return {
    name: p.name,
    section: p.section || '',
    types: types,
    keys: keys.sort(),
    hash: normHash(p.html),
  };
}

function signature(payload) {
  const pages = Object.keys(payload.pages).map(function (id) { return pageSig(payload, id); });
  return { v: payload.v || 1, mode: payload.mode || 'game', pages: pages };
}

function pageKey(p) {
  return (p.section || '') + '|' + p.name;
}

function compare(cur, base) {
  const problems = [];
  const bm = {};
  const cm = {};
  base.pages.forEach(function (p) { bm[pageKey(p)] = p; });
  cur.pages.forEach(function (p) { cm[pageKey(p)] = p; });

  Object.keys(cm).forEach(function (k) {
    const c = cm[k];
    const b = bm[k];
    if (!b) {
      problems.push('新增页面：' + c.name + '（' + c.section + '）');
      return;
    }
    if (b.types.join(',') !== c.types.join(',')) {
      problems.push(c.name + ' 节点序列变化：' + b.types.join(',') + ' → ' + c.types.join(','));
    }
    if (b.keys.join(',') !== c.keys.join(',')) {
      problems.push(c.name + ' 区域 key 变化：[' + b.keys.join(',') + '] → [' + c.keys.join(',') + ']');
    }
    if (b.hash !== c.hash) {
      problems.push(c.name + ' 去 id 后内容变化（hash ' + b.hash + ' → ' + c.hash + '）');
    }
  });
  Object.keys(bm).forEach(function (k) {
    if (!cm[k]) problems.push('页面消失：' + bm[k].name + '（' + bm[k].section + '）');
  });
  if (cur.pages.length !== base.pages.length) {
    problems.push('页面数量：基线 ' + base.pages.length + ' / 当前 ' + cur.pages.length);
  }
  return problems;
}

function main() {
  if (!fs.existsSync(SAMPLE)) {
    console.log('FAIL 找不到样例：' + SAMPLE);
    process.exit(1);
  }
  const html = fs.readFileSync(SAMPLE, 'utf8');
  let payload;
  try {
    payload = JSON.parse(extractPayload(html));
  } catch (e) {
    console.log('FAIL 样例结构异常：' + e.message);
    process.exit(1);
  }
  const cur = signature(payload);
  const sha = crypto.createHash('sha256').update(html).digest('hex');
  const size = Buffer.byteLength(html, 'utf8');
  const external = /<(?:script|img|link)\b[^>]*\b(?:src|href)="https?:/i.test(html);
  const runtimeOk = RUNTIME_MARKERS.every(function (m) { return html.indexOf(m) >= 0; });

  if (UPDATE) {
    fs.mkdirSync(path.dirname(BASELINE), { recursive: true });
    const base = {
      frozenAt: new Date().toISOString(),
      schema: 2,
      note: '上线保护基线（忽略随机 id）：页面名 / 分区 / 有序节点类型 / 区域 key / 去 id 内容 hash。有意改动时用 --update 重建并写变更记录。',
      sample: { file: '示例导出-微界.html', size: size, sha256: sha },
      formatVersion: cur.v,
      runtime: RUNTIME_MARKERS,
      pages: cur.pages,
    };
    fs.writeFileSync(BASELINE, JSON.stringify(base, null, 2) + '\n', 'utf8');
    console.log('OK 已重建基线：' + path.relative(ROOT, BASELINE));
    console.log('   页面 ' + cur.pages.length + ' 个，节点 ' + cur.pages.reduce(function (n, p) { return n + p.types.length; }, 0) + ' 个，样例 ' + size + ' 字节');
    process.exit(0);
  }

  const problems = [];
  if (external) problems.push('样例引用了外部 http(s) 资源（应完全自包含）');
  if (!runtimeOk) problems.push('运行时常量函数缺失：' + RUNTIME_MARKERS.filter(function (m) { return html.indexOf(m) < 0; }).join(', '));
  if (!fs.existsSync(BASELINE)) {
    problems.push('还没有基线文件 ' + path.relative(ROOT, BASELINE) + '（首次请用 --update 创建）');
  } else {
    const base = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
    (base.runtime || []).forEach(function (m) {
      if (html.indexOf(m) < 0) problems.push('基线运行时函数已消失：' + m);
    });
    compare(cur, base).forEach(function (p) { problems.push(p); });
    console.log('INFO 样例文件 sha256 ' + sha.slice(0, 12) + '…（随机 id 不同不影响判定）');
  }

  console.log('INFO 页面 ' + cur.pages.length + ' 个，节点 ' + cur.pages.reduce(function (n, p) { return n + p.types.length; }, 0) + ' 个');
  if (problems.length) {
    console.log('\n兼容检查未通过（' + problems.length + ' 项）：');
    problems.forEach(function (p) { console.log('  - ' + p); });
    console.log('\n如果这些变化是有意的：先确认已发布网页仍正常，再运行：');
    console.log('  node dev/compat-check.js --update');
    console.log('并在 docs/变更记录.md 写明原因。');
    process.exit(1);
  }
  console.log('PASS 兼容基线检查通过');
  process.exit(0);
}

main();
