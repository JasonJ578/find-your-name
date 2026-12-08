/* 网页工坊 · 导出兼容基线检查（不依赖 Chrome，Node 直接跑）
 *
 * 用途：落实「上线保护约定」——改了代码后，确认已经导出的网页没有发生非预期变化。
 *
 * 用法：
 *   node dev/compat-check.js           对比当前 示例导出-微界.html 与 dev/baseline/baseline.json
 *   node dev/compat-check.js --update  用当前样例重建基线（只有确认是有意改动时才用）
 *
 * 检查内容：
 *   1. 样例仍能解析出导出 payload（结构没坏）
 *   2. 自包含：没有引用外部 http(s) 资源
 *   3. 页面清单（id / 名称）与基线一致
 *   4. 每页节点（id / 类型）与基线一致
 *   5. 每页交互区域的 key 与基线一致
 *   6. 基线里记录的运行时常量函数仍存在
 *
 * 不一致时退出码 1，并列出差异。有意改动请更新基线并在 docs/变更记录.md 写明原因。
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
  return { payload: JSON.parse(rest.slice(0, end)), raw: rest.slice(0, end) };
}

function nodesOfHtml(html) {
  const out = [];
  const re = /class="md-node" data-node-id="([^"]*)" data-type="([^"]*)"/g;
  let m;
  while ((m = re.exec(html))) out.push([m[1], m[2]]);
  return out;
}

function signature(payload) {
  const pages = Object.keys(payload.pages).map(function (id) {
    const p = payload.pages[id];
    const regions = {};
    Object.keys(payload.regions || {}).forEach(function (nid) {
      if (payload.regions[nid] && Object.keys(payload.regions[nid]).length) regions[nid] = Object.keys(payload.regions[nid]).sort();
    });
    return {
      id: id,
      name: p.name,
      section: p.section || '',
      hash: djb2(p.html || ''),
      nodes: nodesOfHtml(p.html || ''),
      regions: regions,
    };
  }).sort(function (a, b) { return a.id < b.id ? -1 : 1; });
  return { pages: pages, v: payload.v || 1, mode: payload.mode || 'game' };
}

function compare(cur, base) {
  const problems = [];
  const curIds = cur.pages.map(function (p) { return p.id; });
  const baseIds = base.pages.map(function (p) { return p.id; });
  if (curIds.join(',') !== baseIds.join(',')) {
    problems.push('页面清单不一致：基线 [' + baseIds.join(', ') + '] / 当前 [' + curIds.join(', ') + ']');
    return problems;
  }
  cur.pages.forEach(function (cp, i) {
    const bp = base.pages[i];
    if (cp.name !== bp.name) problems.push(cp.id + ' 页面名变化：' + bp.name + ' → ' + cp.name);
    if (cp.section !== bp.section) problems.push(cp.id + ' 分区变化：' + bp.section + ' → ' + cp.section);
    if (cp.nodes.length !== bp.nodes.length) {
      problems.push(cp.id + ' 节点数变化：' + bp.nodes.length + ' → ' + cp.nodes.length);
    } else {
      cp.nodes.forEach(function (n, j) {
        if (n[0] !== bp.nodes[j][0] || n[1] !== bp.nodes[j][1]) {
          problems.push(cp.id + ' 第 ' + (j + 1) + ' 个节点变化：' + bp.nodes[j].join('/') + ' → ' + n.join('/'));
        }
      });
    }
    const curRegions = Object.keys(cp.regions).sort().join(',');
    const baseRegions = Object.keys(bp.regions).sort().join(',');
    if (curRegions !== baseRegions) problems.push(cp.id + ' 区域节点变化：' + baseRegions + ' → ' + curRegions);
    Object.keys(bp.regions).forEach(function (nid) {
      const a = bp.regions[nid].join(',');
      const b = (cp.regions[nid] || []).join(',');
      if (a !== b) problems.push(cp.id + ' / ' + nid + ' 区域 key 变化：' + a + ' → ' + b);
    });
  });
  return problems;
}

function main() {
  if (!fs.existsSync(SAMPLE)) {
    console.log('FAIL 找不到样例：' + SAMPLE);
    process.exit(1);
  }
  const html = fs.readFileSync(SAMPLE, 'utf8');
  let payload, raw;
  try {
    const r = extractPayload(html);
    payload = r.payload;
    raw = r.raw;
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
      note: '上线保护基线：页面结构 / 节点 / 区域 key 的指纹。有意改动时用 --update 重建并写变更记录。',
      sample: { file: '示例导出-微界.html', size: size, sha256: sha, payloadBytes: raw.length },
      formatVersion: cur.v,
      runtime: RUNTIME_MARKERS,
      pages: cur.pages,
    };
    fs.writeFileSync(BASELINE, JSON.stringify(base, null, 2) + '\n', 'utf8');
    console.log('OK 已重建基线：' + path.relative(ROOT, BASELINE));
    console.log('   页面 ' + cur.pages.length + ' 个，节点 ' + cur.pages.reduce(function (n, p) { return n + p.nodes.length; }, 0) + ' 个，样例 ' + size + ' 字节');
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
    if (sha === base.sample.sha256) {
      console.log('PASS 样例与基线完全一致（sha256 ' + sha.slice(0, 12) + '…）');
    } else {
      console.log('INFO 样例文件已变化（' + base.sample.size + ' → ' + size + ' 字节，sha256 不同），继续比对页面结构…');
    }
  }

  console.log('INFO 页面 ' + cur.pages.length + ' 个，节点 ' + cur.pages.reduce(function (n, p) { return n + p.nodes.length; }, 0) + ' 个');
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
