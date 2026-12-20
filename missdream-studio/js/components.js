/* 伪网页工坊 · 组件注册表
 * 每个组件 = 属性 schema + 渲染函数。编辑器和导出共用同一套 render，保证所见即所得。
 */
(function () {
  const MD = (window.MD = window.MD || {});

  const esc = (s) =>
    String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const nl2br = (s) => esc(s).replace(/\n/g, '<br>');
  const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const PAGE_SIZE = 10;

  function pagerHTML(pageIndex, total, forum) {
    var cur = pageIndex + 1;
    var go = forum ? 'data-forum-go' : 'data-md-page-go';
    var first = forum ? 'data-forum-first' : 'data-md-page-first';
    var last = forum ? 'data-forum-last' : 'data-md-page-last';
    var out = '';
    for (var n = Math.max(1, cur - 2); n <= Math.min(total, cur + 2); n++) {
      out += '<button type="button" class="md-pager-num' + (n === cur ? ' on' : '') + '" ' + go + '="' + (n - 1) + '">' + n + '</button>';
    }
    if (cur + 2 < total) out += '<span class="md-pager-ellipsis">……</span>';
    if (cur > 1) out += '<button type="button" class="md-pager-jump" ' + first + '>首页</button>';
    if (cur < total) out += '<button type="button" class="md-pager-jump" ' + last + '>尾页</button>';
    return out;
  }

  /* 把已经渲染好的行按每页 10 条包装；不超过 10 条时保持旧 DOM 结构不变。 */
  function paginateRows(rows) {
    const list = Array.isArray(rows) ? rows : [];
    if (list.length <= PAGE_SIZE) return list.join('');
    const pages = [];
    for (let i = 0; i < list.length; i += PAGE_SIZE) pages.push(list.slice(i, i + PAGE_SIZE));
    return (
      '<div class="md-paginated" data-md-paginated data-page="0" data-pages="' + pages.length + '">' +
        pages.map(function (chunk, i) {
          return '<div class="md-page-group" data-md-page-group="' + i + '"' + (i === 0 ? '' : ' hidden') + '>' + chunk.join('') + '</div>';
        }).join('') +
        '<div class="md-pager" data-md-pager>' + pagerHTML(0, pages.length, false) + '</div>' +
      '</div>'
    );
  }

  /* ---------- 富文本净化 ----------
   * 正文允许的富文本只有：段落 / 换行 / span / 粗体斜体下划线，
   * 样式只放行字重、字号、颜色、对齐、行高。其余标签、属性一律剥离。 */
  const RICH_TAGS = { DIV: 1, P: 1, SPAN: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, BR: 1, A: 1 };
  const RICH_STYLE_OK = {
    'font-weight': (v) => /^(normal|bold|[1-9]00)$/.test(v),
    'font-size': (v) => /^\d{1,2}(\.\d+)?px$/.test(v) && parseFloat(v) >= 10 && parseFloat(v) <= 40,
    color: (v) =>
      /^(#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\))$/i.test(v),
    'text-align': (v) => /^(left|right|center|justify)$/.test(v),
    'line-height': (v) =>
      /^(\d+(\.\d+)?|1?\d(\.\d+)?px)$/.test(v) &&
      (v.endsWith('px') ? parseFloat(v) >= 10 && parseFloat(v) <= 60 : parseFloat(v) >= 1 && parseFloat(v) <= 3),
  };

  function cleanRichStyle(el) {
    const style = el.getAttribute('style') || '';
    const kept = [];
    style.split(';').forEach(function (decl) {
      const i = decl.indexOf(':');
      if (i < 0) return;
      const prop = decl.slice(0, i).trim().toLowerCase();
      const val = decl.slice(i + 1).trim();
      const ok = RICH_STYLE_OK[prop];
      if (ok && ok(val)) kept.push(prop + ':' + val);
    });
    if (kept.length) el.setAttribute('style', kept.join(';'));
    else el.removeAttribute('style');
  }

  function unwrapEl(el) {
    const parent = el.parentNode;
    if (!parent) return;
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    el.remove();
  }

  function sanitizeRichHTML(html) {
    const src = String(html == null ? '' : html);
    if (!src) return '';
    if (typeof DOMParser === 'undefined') return esc(src);
    const doc = new DOMParser().parseFromString('<div id="md-rich-root">' + src + '</div>', 'text/html');
    const root = doc.getElementById('md-rich-root');
    if (!root) return '';
    (function walk(parent) {
      Array.prototype.slice.call(parent.childNodes).forEach(function (node) {
        if (node.nodeType === 3) return;
        if (node.nodeType !== 1) { node.remove(); return; }
        if (!RICH_TAGS[node.tagName]) {
          const grand = node.parentNode;
          unwrapEl(node);
          if (grand) walk(grand);
          return;
        }
        Array.prototype.slice.call(node.attributes).forEach(function (a) {
          if (a.name === 'style') return;
          // 富文本里允许写站内跳转链接：<a data-goto="页面id">…</a>（href 一律丢弃）
          if (node.tagName === 'A') {
            if (a.name === 'data-goto' && /^[A-Za-z0-9_-]{1,40}$/.test(a.value)) return;
            if (a.name === 'data-reward' && a.value) return;
            if (a.name === 'data-reward-page' && /^[A-Za-z0-9_-]{1,40}$/.test(a.value)) return;
          }
          node.removeAttribute(a.name);
        });
        cleanRichStyle(node);
        if (node.tagName === 'SPAN' && !node.getAttribute('style')) {
          const grand = node.parentNode;
          unwrapEl(node);
          if (grand) walk(grand);
          return;
        }
        walk(node);
      });
    })(root);
    return root.innerHTML;
  }

  function richTextHTML(content, fmt) {
    if (fmt === 'html' && content) return sanitizeRichHTML(content);
    return nl2br(content);
  }

  function postContentHTML(p) {
    return postBodyHTML(p ? p.content : '', p ? p.contentFormat : 'text');
  }

  /* @昵称 → 可点区域（data-at 交给运行时跳主页） */
  function withMentions(html) {
    if (!html || html.indexOf('@') < 0) return html;
    return html.replace(/@([\u4e00-\u9fa5A-Za-z0-9_\-\u00b7]{1,24})/g, function (m, name) {
      return '<span class="wj-at" data-at="' + name + '">@' + name + '</span>';
    });
  }

  function postBodyHTML(content, fmt) {
    const html = richTextHTML(content, fmt);
    return fmt === 'html' ? html : withMentions(html);
  }

  /* 把富文本/纯文本统一转成可搜索的纯文字（动态搜索用）。 */
  function plainText(value) {
    const src = String(value == null ? '' : value);
    if (!src) return '';
    if (src.indexOf('<') < 0) return src;
    try {
      const doc = new DOMParser().parseFromString('<div id="md-plain-root">' + sanitizeRichHTML(src) + '</div>', 'text/html');
      const root = doc.getElementById('md-plain-root');
      return root ? root.textContent || '' : '';
    } catch (_) {
      return src.replace(/<[^>]*>/g, '');
    }
  }

  function svgURI(svg) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function avatar(letter, c1, c2) {
    return svgURI(
      '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120">' +
        '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/>' +
        '</linearGradient></defs>' +
        '<rect width="120" height="120" rx="60" fill="url(#g)"/>' +
        '<text x="60" y="77" text-anchor="middle" font-family="system-ui,PingFang SC,Microsoft YaHei,sans-serif" ' +
        'font-size="46" font-weight="700" fill="#ffffff" opacity=".95">' + letter + '</text></svg>'
    );
  }

  function cover(label, c1, c2) {
    return svgURI(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675">' +
        '<defs>' +
        '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/>' +
        '</linearGradient>' +
        '<linearGradient id="v" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset=".45" stop-color="#000000" stop-opacity="0"/>' +
        '<stop offset="1" stop-color="#000000" stop-opacity=".55"/>' +
        '</linearGradient>' +
        '</defs>' +
        '<rect width="1200" height="675" fill="url(#g)"/>' +
        '<circle cx="920" cy="120" r="230" fill="#ffffff" opacity=".07"/>' +
        '<circle cx="250" cy="640" r="320" fill="#000000" opacity=".14"/>' +
        '<g opacity=".16" stroke="#ffffff" stroke-width="2" fill="none">' +
        '<path d="M0 520 L1200 420"/><path d="M0 560 L1200 460"/><path d="M0 600 L1200 500"/>' +
        '<rect x="760" y="120" width="260" height="180" rx="10"/>' +
        '</g>' +
        '<rect width="1200" height="675" fill="url(#v)"/>' +
        '<text x="54" y="610" font-family="system-ui,PingFang SC,Microsoft YaHei,sans-serif" ' +
        'font-size="30" fill="#ffffff" opacity=".72">' + label + '</text></svg>'
    );
  }

  const I = {
    repost:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2.5l3.5 3.5L17 9.5"/><path d="M3 11V9a4 4 0 0 1 4-4h13"/><path d="M7 21.5L3.5 18 7 14.5"/><path d="M21 13v2a4 4 0 0 1-4 4H4"/></svg>',
    comment:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.7 9.7 0 0 1-3.2-.5L3 21l1.7-4.1A8.4 8.4 0 1 1 21 11.5z"/></svg>',
    like:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-9.5A3.9 3.9 0 0 1 12 7a3.9 3.9 0 0 1 7 3.5C19 15.6 12 20 12 20z"/></svg>',
    search:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.4-3.4"/></svg>',
  };

  const ICON = {
    header:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9.5h18M6.5 7.2h2"/></svg>',
    composer:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h7M7 13.5h10M7 17h5"/></svg>',
    post:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="2"/><path d="M13 8h5M13 11h5M7 16h10"/></svg>',
    comments:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 5h11v8H8l-4 3V5z"/><path d="M9 17h10l4 3V9h-3"/></svg>',
    trending:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 19V9M10 19V5M16 19v-6M22 19H2"/></svg>',
    text:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 6h14M12 6v13M8.5 19h7"/></svg>',
    image:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M4 18l5-5 3 3 3-4 5 6"/></svg>',
    button:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="8" width="18" height="8" rx="4"/><path d="M8 12h8"/></svg>',
    hotspot:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
    sideNav:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 8h9M8 12h9M8 16h6"/></svg>',
    feedTabs:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 6h16M4 12h10M4 18h7"/><circle cx="19" cy="17" r="2"/><path d="M21 17v4"/></svg>',
    profile:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2.5"/><path d="M5 18c1-3 3-4 4-4s3 1 4 4"/><path d="M15 9h3M15 12h3"/></svg>',
    people:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6"/><circle cx="18" cy="9" r="2"/><path d="M17 14c2 0 4 1.5 4 5"/></svg>',
    topic:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9 3L7 21M17 3l-2 18M3.5 8.5h17M3 15.5h17"/></svg>',
  };

  const registry = {};
  function def(d) {
    registry[d.type] = d;
  }

  const AV = {
    lin: avatar('林', '#d0ebff', '#74c0fc'),
    zhou: avatar('周', '#d3f9d8', '#69db7c'),
    anon: avatar('匿', '#e5dbff', '#b197fc'),
    night: avatar('夜', '#ffe3e3', '#ff8787'),
    gua: avatar('瓜', '#fff3bf', '#ffd43b'),
  };

  /* 未登录访客头像：灰色人形占位（内置数据 URI，无需额外图片文件） */
  const GUEST_AVATAR =
    'data:image/svg+xml;charset=utf-8,' +
    '%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22120%22%20height%3D%22120%22%3E' +
    '%3Crect%20width%3D%22120%22%20height%3D%22120%22%20rx%3D%2260%22%20fill%3D%22%23eef0f3%22%2F%3E' +
    '%3Ccircle%20cx%3D%2260%22%20cy%3D%2247%22%20r%3D%2219%22%20fill%3D%22%23b9c0cb%22%2F%3E' +
    '%3Cpath%20d%3D%22M24%20106c3-21%2018-31%2036-31s33%2010%2036%2031z%22%20fill%3D%22%23b9c0cb%22%2F%3E%3C%2Fsvg%3E';

  /* ---------------- 微界 · 顶栏 ---------------- */
  def({
    type: 'header',
    sections: ['weijie'],
    name: '顶栏',
    group: '微界',
    width: 1000,
    icon: ICON.header,
    regions: [
      { key: 'logo', label: '微博 Logo（返回主界面）' },
      { key: 'search', label: '搜索框（输入关键词）' },
      { key: 'login', label: '登录按钮（未登录时显示）' },
      { key: 'avatar', label: '当前用户头像（登录后显示，进个人主页）' },
    ],
    fields: [
      { key: 'logo', label: '站点名', type: 'text' },
      { key: 'nav', label: '导航（空格分隔）', type: 'text' },
      { key: 'active', label: '当前高亮项', type: 'text' },
      { key: 'search', label: '搜索框文案', type: 'text' },
      { key: 'loginText', label: '登录按钮文案', type: 'text' },
      { key: 'userName', label: '登录后昵称', type: 'text' },
      { key: 'guestAvatar', label: '未登录访客头像', type: 'image' },
      { key: 'avatar', label: '登录后头像', type: 'image' },
    ],
    defaults: {
      logo: '微界',
      nav: '首页 发现 消息 我',
      active: '首页',
      search: '搜索微界内容',
      loginText: '登录',
      userName: '林晚',
      guestAvatar: GUEST_AVATAR,
      avatar: AV.lin,
    },
    render(n) {
      const p = n.props || {};
      const nav = String(p.nav || '')
        .split(/\s+/)
        .filter(Boolean)
        .map((x) => '<span class="' + (x === p.active ? 'on' : '') + '">' + esc(x) + '</span>')
        .join('');
      return (
        '<header class="wj-header"><div class="wj-header-inner">' +
        '<div class="wj-logo" data-region="logo"><span class="wj-logo-mark">微</span><span data-edit="logo">' + esc(p.logo) + '</span></div>' +
        '<nav class="wj-nav">' + nav + '</nav>' +
        '<div class="wj-search" data-region="search">' + I.search + '<span data-edit="search">' + esc(p.search) + '</span></div>' +
        '<div class="wj-header-user">' +
        '<span class="wj-login" data-region="login" data-weibo-guest><span data-edit="loginText">' + esc(p.loginText) + '</span></span>' +
        '<span class="wj-user-name" data-weibo-user-name><span data-edit="userName">' + esc(p.userName || '未登录') + '</span></span>' +
        '<img class="wj-avatar sm" src="' + esc(p.guestAvatar || GUEST_AVATAR) + '" data-img="avatar" data-region="avatar" data-weibo-avatar data-user-src="' + esc(p.avatar) + '" data-guest-src="' + esc(p.guestAvatar || GUEST_AVATAR) + '" alt="">' +
        '</div>' +
        '</div></header>'
      );
    },
  });

  /* ---------------- 微界 · 登录 ---------------- */
  def({
    type: 'weiboLogin',
    sections: ['weijie'],
    name: '微界登录',
    group: '微界',
    width: 460,
    x: 270,
    y: 110,
    icon: ICON.profile,
    regions: [
      { key: 'login', label: '登录' },
      { key: 'phoneTab', label: '验证码登录（屏蔽）' },
      { key: 'forgot', label: '忘记密码（占位）' },
      { key: 'terms', label: '用户协议' },
      { key: 'privacy', label: '隐私条款' },
      { key: 'back', label: '先逛逛（返回首页）' },
    ],
    fields: [
      { key: 'brand', label: '标识', type: 'text' },
      { key: 'accountTab', label: '账号登录文案', type: 'text' },
      { key: 'phoneTab', label: '验证码登录文案', type: 'text' },
      { key: 'account', label: '账号', type: 'text' },
      { key: 'password', label: '密码', type: 'text' },
      { key: 'userName', label: '登录后显示的昵称', type: 'text' },
      { key: 'accountLabel', label: '账号字段名', type: 'text' },
      { key: 'passwordLabel', label: '密码字段名', type: 'text' },
      { key: 'forgotText', label: '忘记密码文案', type: 'text' },
      { key: 'loginText', label: '登录按钮', type: 'text' },
      { key: 'agreeText', label: '协议说明', type: 'text' },
      { key: 'termsText', label: '用户协议文案', type: 'text' },
      { key: 'privacyText', label: '隐私条款文案', type: 'text' },
      { key: 'backText', label: '先逛逛文案', type: 'text' },
    ],
    defaults: {
      brand: '微界',
      accountTab: '账号登录',
      phoneTab: '验证码登录',
      account: 'linwan',
      password: 'linwan0523',
      userName: '林晚',
      accountLabel: '手机号或邮箱',
      passwordLabel: '密码',
      forgotText: '忘记密码',
      loginText: '登录',
      agreeText: '未注册手机验证后自动登录，注册即代表同意',
      termsText: '《用户协议》',
      privacyText: '《隐私条款》',
      backText: '先逛逛',
    },
    render(n) {
      const p = n.props || {};
      return (
        '<section class="wj-loginpage">' +
        '<div class="wj-login-brandrow"><span class="wj-login-logo">◉</span><b data-edit="brand">' + esc(p.brand) + '</b></div>' +
        '<div class="wj-login-tabs"><span class="on" data-edit="accountTab">' + esc(p.accountTab) + '</span>' +
        '<span class="off" data-region="phoneTab" data-edit="phoneTab">' + esc(p.phoneTab) + '</span></div>' +
        '<label class="wj-login-field"><span data-edit="accountLabel">' + esc(p.accountLabel) + '</span>' +
        '<input class="wj-user" type="text" autocomplete="off"></label>' +
        '<div class="wj-login-field wj-login-pass"><span data-edit="passwordLabel">' + esc(p.passwordLabel) + '</span>' +
        '<div class="wj-pass-row"><input class="wj-pass" type="password" autocomplete="off">' +
        '<button type="button" class="pw-eye" data-pw-eye="wj-pass" aria-label="显示密码" aria-pressed="false"><span class="pw-eye-ico" aria-hidden="true">👁</span><span data-pw-eye-label>显示</span></button></div>' +
        '<em class="wj-login-forgot" data-region="forgot" data-edit="forgotText">' + esc(p.forgotText) + '</em></div>' +
        '<div class="wj-login-btn" data-region="login"><span data-edit="loginText">' + esc(p.loginText) + '</span></div>' +
        '<p class="wj-login-agree"><span data-edit="agreeText">' + esc(p.agreeText) + '</span> ' +
        '<b data-region="terms" data-edit="termsText">' + esc(p.termsText) + '</b>' +
        '<b data-region="privacy" data-edit="privacyText">' + esc(p.privacyText) + '</b></p>' +
        '<span class="wj-login-back" data-region="back"><span data-edit="backText">' + esc(p.backText) + '</span></span>' +
        '</section>'
      );
    },
  });

  /* ---------------- 微界 · 登录提示 ---------------- */
  def({
    type: 'weiboLoginTip',
    sections: ['weijie'],
    name: '微界登录提示',
    group: '微界',
    width: 600,
    x: 140,
    y: 80,
    icon: ICON.profile,
    regions: [{ key: 'login', label: '去登录' }],
    fields: [
      { key: 'text', label: '提示文案', type: 'text' },
      { key: 'note', label: '辅助说明', type: 'text' },
      { key: 'buttonText', label: '按钮文案', type: 'text' },
    ],
    defaults: {
      text: '登录后可查看仅好友 / 粉丝可见的微博',
      note: '未登录时只显示公开微博',
      buttonText: '立即登录',
    },
    render(n) {
      const p = n.props || {};
      return (
        '<section class="wj-login-tip">' +
        '<div class="wj-lt-text"><b data-edit="text">' + esc(p.text) + '</b><span data-edit="note">' + esc(p.note) + '</span></div>' +
        '<span class="wj-lt-btn" data-region="login"><span data-edit="buttonText">' + esc(p.buttonText) + '</span></span>' +
        '</section>'
      );
    },
  });

  /* ---------------- 微界 · 发布框 ---------------- */
  def({
    type: 'composer',
    sections: ['weijie'],
    name: '发布框',
    group: '微界',
    width: 600,
    icon: ICON.composer,
    fields: [
      { key: 'avatar', label: '头像', type: 'image' },
      { key: 'placeholder', label: '占位文案', type: 'text' },
      { key: 'button', label: '按钮文案', type: 'text' },
    ],
    defaults: {
      avatar: AV.lin,
      placeholder: '有什么新鲜事想分享给大家？',
      button: '发布',
    },
    render(n) {
      const p = n.props || {};
      return (
        '<section class="wj-composer">' +
        '<div class="wj-composer-row">' +
        '<img class="wj-avatar" src="' + esc(p.avatar) + '" data-img="avatar" data-user="' + esc(p.name) + '" alt="">' +
        '<div class="wj-composer-main"><div class="wj-composer-fake" data-edit="placeholder">' + esc(p.placeholder) + '</div></div>' +
        '</div>' +
        '<div class="wj-composer-bar"><span>图片</span><span>视频</span><span>表情</span>' +
        '<span class="wj-btn primary"><span data-edit="button">' + esc(p.button) + '</span></span>' +
        '</div></section>'
      );
    },
  });

  /* ---------------- 帖子卡 ---------------- */
  const POST_ITEM_FIELDS = [
    { key: 'avatar', label: '头像', type: 'image' },
    { key: 'name', label: '昵称', type: 'text' },
    { key: 'time', label: '时间', type: 'text' },
    { key: 'content', label: '内容', type: 'textarea', rich: true },
    { key: 'likes', label: '赞', type: 'text' },
    { key: 'likedBy', label: '谁赞过（留空不显示）', type: 'text' },
    {
      key: 'replies', label: '楼中楼（评论的回复）', type: 'list',
      itemDefaults: { name: '回复者', content: '回复内容' },
      itemFields: [
        { key: 'name', label: '昵称', type: 'text' },
        { key: 'content', label: '内容', type: 'textarea', rich: true },
      ],
    },
  ];
  const POST_ITEM_DEFAULT = { avatar: AV.anon, name: '新用户', time: '刚刚', content: '写点什么……', contentFormat: 'text', likes: '0', likedBy: '' };

  /* 微界帖子的可见范围标注（参考微博：仅粉丝可见 / 好友圈 / 仅自己可见） */
  const POST_VIS = {
    fans: { label: '仅粉丝可见', cls: 'fans', icon: '' },
    friends: { label: '好友圈', cls: 'friends', icon: '<span class="wj-vis-ico">◉</span>' },
    self: { label: '仅自己可见', cls: 'self', icon: '' },
  };
  function postVisibilityHTML(p) {
    const v = POST_VIS[(p || {}).visibility];
    if (!v) return '';
    return (
      '<div class="wj-vis wj-vis-' + v.cls + '"><span class="wj-vis-text">' + v.icon + esc(v.label) + '</span>' +
      '<span class="wj-vis-fold">⌄</span></div>'
    );
  }

  /* 转发帖：内嵌原帖卡片（只读、不带区域、不生成详情页）。
     媒体字段：fwMedia = none / image / video；单图用 fwImage，
     以后加多图时给 fwImages 数组即可，渲染已按数组预留。 */
  function postEmbedHTML(p) {
    const images = Array.isArray(p.fwImages) && p.fwImages.length
      ? p.fwImages.filter(Boolean)
      : (p.fwImage ? [p.fwImage] : []);
    let media = '';
    if (p.fwMedia === 'video') {
      const cover = images[0] ? '<img src="' + esc(images[0]) + '" data-img="fwImage" alt="">' : '';
      media = '<div class="wj-embed-media wj-embed-video">' + cover +
        '<span class="wj-embed-play"></span>' +
        (p.fwVideoDuration ? '<span class="wj-embed-dur" data-edit="fwVideoDuration">' + esc(p.fwVideoDuration) + '</span>' : '') +
        '</div>';
    } else if (p.fwMedia === 'image' && images.length) {
      const multi = Array.isArray(p.fwImages) && p.fwImages.length > 1;
      media = '<div class="wj-embed-media' + (multi ? ' is-multi' : '') + '">' +
        images.map(function (src, i) {
          return '<img src="' + esc(src) + '" data-img="' + (multi ? 'fwImages.' + i : 'fwImage') + '" data-lightbox-src="' + esc(src) + '" alt="">';
        }).join('') + '</div>';
    }
    return (
      '<div class="wj-embed">' +
      '<div class="wj-embed-head">' +
      '<img class="wj-avatar sm" src="' + esc(p.fwAvatar || AV.anon) + '" data-img="fwAvatar" alt="">' +
      '<span class="wj-embed-user" data-edit="fwName">' + esc(p.fwName) + '</span>' +
      (p.fwVerified ? '<span class="wj-v">V</span>' : '') +
      '<span class="wj-embed-time" data-edit="fwTime">' + esc(p.fwTime) + '</span>' +
      '</div>' +
      (p.fwSupertopic ? '<div class="wj-embed-topic">#<span data-edit="fwSupertopic">' + esc(p.fwSupertopic) + '</span>#</div>' : '') +
      (p.fwContent ? '<div class="wj-embed-body' + (p.fwContentFormat === 'html' ? ' is-rich' : '') + '" data-edit="fwContent">' + richTextHTML(p.fwContent, p.fwContentFormat) + '</div>' : '') +
      media +
      '</div>'
    );
  }


  function postRows(items, base, mode) {
    const rows = (Array.isArray(items) ? items : [])
      .map(function (c, i) {
        const k = base + '.' + i;
        return (
          '<div class="wj-comment">' +
          '<img class="wj-avatar sm" src="' + esc(c.avatar) + '" data-img="' + k + '.avatar" data-user="' + esc(c.name) + '" alt="">' +
          '<div class="wj-c-body">' +
          '<div class="wj-c-head"><span class="wj-c-name" data-edit="' + k + '.name" data-user="' + esc(c.name) + '">' + esc(c.name) + '</span>' +
          '<span class="wj-c-time" data-edit="' + k + '.time">' + esc(c.time) + '</span></div>' +
          '<div class="wj-c-text' + (c.contentFormat === 'html' ? ' is-rich' : '') + '" data-edit="' + k + '.content">' + postBodyHTML(c.content, c.contentFormat) + '</div>' +
          '<div class="wj-c-foot">' + (c.likedBy ? '<span class="wj-c-liked">' + esc(c.likedBy) + ' 赞过</span>' : '') + (mode === 'repost' ? '转发 · 赞 ' : '回复 · 赞 ') +
          '<b data-edit="' + k + '.likes">' + esc(c.likes) + '</b></div>' +
          '</div></div>'
        );
      });
    return paginateRows(rows);
  }

  function postPanel(kind, items, mode, hidden, displayCount) {
    const list = Array.isArray(items) ? items : [];
    const title = kind === 'repost' ? '转发' : '评论';
    const raw = (displayCount === undefined || displayCount === null) ? '' : String(displayCount).trim();
    /* 只有列表已裁成“前 10 条精选”时，标题才改用帖子上的显示数，并标注热门精选；其他列表保持原显示方式。 */
    const isHot = list.length === 10 && !!raw && raw !== String(list.length);
    const shown = isHot ? raw : String(list.length);
    return (
      '<section class="wj-post-panel" data-panel="' + kind + '"' + (hidden ? ' hidden' : '') + '>' +
      '<div class="wj-panel-title">' + title + ' <b>' + esc(shown) + '</b>' +
      (isHot ? '<span class="wj-panel-hot" title="只展示点赞最高的 10 条">热门精选</span>' : '') +
      '</div>' +
      postRows(list, kind === 'repost' ? 'repostList' : 'commentList', mode) +
      '</section>'
    );
  }

  def({
    type: 'post',
    sections: ['weijie'],
    name: '帖子卡',
    group: '微界',
    width: 600,
    icon: ICON.post,
    regions: function (node) {
      const list = [
        { key: 'detail', label: '详情页' },
        { key: 'repost', label: '转发' },
        { key: 'comment', label: '评论' },
      ];
      if (node && node.detailRef && node.sourcePage) list.push({ key: 'back', label: '返回原帖所在页' });
      if (node && node.props && node.props.image) list.push({ key: 'image', label: '图片（点击放大）' });
      if (node && node.props && node.props.supertopic) list.push({ key: 'supertopic', label: '超话标签' });
      return list;
    },
    fields: [
      { key: 'avatar', label: '头像', type: 'image' },
      { key: 'name', label: '昵称', type: 'text' },
      { key: 'time', label: '时间', type: 'text' },
      {
        key: 'visibility', label: '可见范围', type: 'select', options: [
          { value: 'public', label: '公开（不登录也可见）' },
          { value: 'fans', label: '仅粉丝可见' },
          { value: 'friends', label: '仅好友可见（好友圈）' },
          { value: 'self', label: '仅自己可见' },
        ],
      },
      { key: 'supertopic', label: '超话名（留空 = 不挂超话）', type: 'text' },
      { key: 'supertopicPage', label: '超话页面（点击跳转）', type: 'page' },
      { key: 'content', label: '正文', type: 'textarea', rich: true },
      { key: 'image', label: '配图', type: 'image' },
      { key: 'reposts', label: '转发数（显示）', type: 'text' },
      { key: 'comments', label: '评论数（显示）', type: 'text' },
      { key: 'likes', label: '点赞数', type: 'text' },
      { key: 'verified', label: '认证标识', type: 'checkbox' },
      { key: 'fwOn', label: '显示转发的原帖', type: 'checkbox' },
      { key: 'fwMedia', label: '原帖媒体', type: 'select', dependsOn: 'fwOn', options: [
        { value: 'none', label: '无（纯文字）' },
        { value: 'image', label: '图片' },
        { value: 'video', label: '视频（不可播放）' },
      ] },
      { key: 'fwAvatar', label: '原帖头像', type: 'image', dependsOn: 'fwOn' },
      { key: 'fwName', label: '原帖作者', type: 'text', dependsOn: 'fwOn' },
      { key: 'fwVerified', label: '原帖认证标识', type: 'checkbox', dependsOn: 'fwOn' },
      { key: 'fwTime', label: '原帖时间（含设备）', type: 'text', dependsOn: 'fwOn' },
      { key: 'fwSupertopic', label: '原帖超话（只展示）', type: 'text', dependsOn: 'fwOn' },
      { key: 'fwContent', label: '原帖正文', type: 'textarea', rich: true, dependsOn: 'fwOn' },
      { key: 'fwImage', label: '原帖图片 / 视频封面', type: 'image', dependsOn: function (p) { return p.fwOn && (p.fwMedia === 'image' || p.fwMedia === 'video'); } },
      { key: 'fwVideoDuration', label: '视频时长', type: 'text', dependsOn: function (p) { return p.fwOn && p.fwMedia === 'video'; } },
      { key: 'commentList', label: '评论列表', type: 'list', itemDefaults: POST_ITEM_DEFAULT, itemFields: POST_ITEM_FIELDS },
      { key: 'repostList', label: '转发列表', type: 'list', itemDefaults: POST_ITEM_DEFAULT, itemFields: POST_ITEM_FIELDS },
    ],
    defaults: {
      avatar: AV.lin,
      name: '林晚',
      time: '3 小时前 · 来自 微界网页版',
      visibility: 'public',
      supertopic: '',
      supertopicPage: '',
      contentFormat: 'text',
      content:
        '昨晚 23:40 我还在办公室，整层楼只剩我一个。\n走的时候，消防通道的门是从里面反锁的。\n\n《捕梦网》还差最后一段，明天见。',
      image: cover('图片占位 · 深夜的录音室', '#2b2f45', '#6b4f8a'),
      reposts: '57',
      comments: '486',
      likes: '3284',
      verified: true,
      fwOn: false,
      fwMedia: 'none',
      fwAvatar: AV.anon,
      fwName: '',
      fwVerified: false,
      fwTime: '',
      fwSupertopic: '',
      fwContent: '',
      fwContentFormat: 'text',
      fwImage: '',
      fwVideoDuration: '',
      commentList: [],
      repostList: [],
    },
    render(n) {
      const p = n.props || {};
      const locked = !!(p.visibility && p.visibility !== 'public');
      const media = p.image
        ? '<div class="wj-post-media" data-region="image" data-lightbox-src="' + esc(p.image) + '"><img src="' + esc(p.image) + '" data-img="image" alt=""></div>'
        : '';
      return (
        '<article class="wj-card wj-post">' +
        postVisibilityHTML(p) +
        '<div class="wj-post-head">' +
        '<img class="wj-avatar" src="' + esc(p.avatar) + '" data-img="avatar" data-user="' + esc(p.name) + '" alt="">' +
        '<div class="wj-post-meta">' +
        '<div class="wj-user"><span data-edit="name">' + esc(p.name) + '</span>' +
        (p.verified ? '<span class="wj-v">V</span>' : '') +
        '</div>' +
        '<span class="wj-time" data-edit="time">' + esc(p.time) + '</span>' +
        '</div>' +
        (n.detailRef && n.sourcePage ? '<span class="wj-back" data-region="back" title="返回原帖所在页面">← 返回原帖</span>' : '') +
        '<span class="wj-more" data-region="detail">···</span>' +
        '</div>' +
        '<div class="wj-post-text">' +
        (p.supertopic
          ? '<div class="wj-supertopic-line"><span class="wj-supertopic" data-region="supertopic">#<span data-edit="supertopic">' + esc(p.supertopic) + '</span>#</span></div>'
          : '') +
        '<div class="wj-post-body' + (p.contentFormat === 'html' ? ' is-rich' : '') + '" data-edit="content">' + postContentHTML(p) + '</div>' +
        '</div>' +
        media +
        (p.fwOn ? postEmbedHTML(p) : '') +
        '<div class="wj-post-actions">' +
        '<span class="wj-act' + (locked ? ' wj-act-locked' : '') + '" data-region="repost"' + (locked ? ' title="非公开内容不能转发"' : '') + '>' + I.repost + '<span data-edit="reposts">' + esc(p.reposts) + '</span></span>' +
        '<span class="wj-act" data-region="comment">' + I.comment + '<span data-edit="comments">' + esc(p.comments) + '</span></span>' +
        '<span class="wj-act">' + I.like + '<span data-edit="likes">' + esc(p.likes) + '</span></span>' +
        '</div>' +
        postPanel('repost', p.repostList, 'repost', n.openPanel !== 'repost', p.reposts) +
        postPanel('comment', p.commentList, 'comment', n.openPanel !== 'comment', p.comments) +
        '</article>'
      );
    },
  });

  /* ---------------- 微界 · 评论列表 ---------------- */
  def({
    type: 'comments',
    sections: ['weijie'],
    name: '评论列表',
    group: '微界',
    width: 600,
    icon: ICON.comments,
    fields: [
      { key: 'title', label: '标题', type: 'text' },
      {
        key: 'mode',
        label: '列表类型',
        type: 'select',
        options: [
          { value: 'comment', label: '评论' },
          { value: 'repost', label: '转发' },
        ],
      },
      {
        key: 'items',
        label: '评论',
        type: 'list',
        itemDefaults: { avatar: AV.anon, name: '新用户', time: '刚刚', content: '写点什么……', likes: '0' },
        itemFields: [
          { key: 'avatar', label: '头像', type: 'image' },
          { key: 'name', label: '昵称', type: 'text' },
          { key: 'time', label: '时间', type: 'text' },
          { key: 'content', label: '内容', type: 'textarea' },
          { key: 'likes', label: '赞', type: 'text' },
        ],
      },
    ],
    defaults: {
      title: '评论',
      mode: 'comment',
      items: [
        { avatar: AV.zhou, name: '周叙', time: '2 小时前', content: '23:40？我 23:04 在楼下看见你办公室的灯还亮着。', likes: '128' },
        { avatar: AV.anon, name: '匿名用户', time: '1 小时前', content: '消防通道的门是从里面反锁的，你怎么出去的？', likes: '96' },
        { avatar: AV.night, name: '夜航星', time: '1 小时前', content: '谱子的事有眉目了吗？', likes: '47' },
        { avatar: AV.lin, name: '林晚（作者）', time: '56 分钟前', content: '别问了，我没事。', likes: '892' },
      ],
    },
    render(n) {
      const p = n.props || {};
      const items = Array.isArray(p.items) ? p.items : [];
      const rows = paginateRows(items
        .map((c, i) => {
          const k = 'items.' + i;
          return (
            '<div class="wj-comment">' +
            '<img class="wj-avatar sm" src="' + esc(c.avatar) + '" data-img="' + k + '.avatar" data-user="' + esc(c.name) + '" alt="">' +
            '<div class="wj-c-body">' +
            '<div class="wj-c-head"><span class="wj-c-name" data-edit="' + k + '.name" data-user="' + esc(c.name) + '">' + esc(c.name) + '</span>' +
            '<span class="wj-c-time" data-edit="' + k + '.time">' + esc(c.time) + '</span></div>' +
            '<div class="wj-c-text" data-edit="' + k + '.content">' + nl2br(c.content) + '</div>' +
            '<div class="wj-c-foot">' + (p.mode === 'repost' ? '转发 · 赞 ' : '回复 · 赞 ') + '<b data-edit="' + k + '.likes">' + esc(c.likes) + '</b></div>' +
            '</div></div>'
          );
        }));
      return (
        '<section class="wj-card wj-comments">' +
        '<h2 class="wj-c-title"><span data-edit="title">' + esc(p.title) + '</span><b>' + items.length + '</b></h2>' +
        rows +
        '</section>'
      );
    },
  });

  /* ---------------- 微界 · 热搜榜 ---------------- */
  def({
    type: 'trending',
    sections: ['weijie'],
    name: '热搜榜',
    group: '微界',
    width: 220,
    icon: ICON.trending,
    regions: function (node) {
      const items = (node && node.props && node.props.items) || [];
      return items.map(function (it, i) {
        return { key: 'item.' + i, label: '热搜：' + (it.tag || '未命名') };
      });
    },
    fields: [
      { key: 'title', label: '标题', type: 'text' },
      {
        key: 'items',
        label: '热搜条目',
        type: 'list',
        itemDefaults: { tag: '#新话题#', badge: '', heat: '10.0万' },
        itemFields: [
          { key: 'tag', label: '话题', type: 'text' },
          { key: 'badge', label: '角标（热/新）', type: 'text' },
          { key: 'heat', label: '热度', type: 'text' },
        ],
      },
    ],
    defaults: {
      title: '微界热搜',
      items: [
        { tag: '#捕梦网#', badge: '热', heat: '128.4万' },
        { tag: '#深夜录音室#', badge: '', heat: '86.2万' },
        { tag: '#夜航星新歌#', badge: '', heat: '54.1万' },
        { tag: '#谁在偷谱#', badge: '新', heat: '32.7万' },
        { tag: '#音乐人回应#', badge: '', heat: '21.3万' },
      ],
    },
    render(n) {
      const p = n.props || {};
      const items = Array.isArray(p.items) ? p.items : [];
      const rows = items
        .map((it, i) => {
          const k = 'items.' + i;
          return (
            '<li data-region="item.' + i + '"><span class="wj-t-tag" data-edit="' + k + '.tag">' + esc(it.tag) + '</span>' +
            (it.badge ? '<span class="wj-t-badge" data-edit="' + k + '.badge">' + esc(it.badge) + '</span>' : '') +
            '<span class="wj-t-hot" data-edit="' + k + '.heat">' + esc(it.heat) + '</span></li>'
          );
        })
        .join('');
      return (
        '<aside class="wj-card wj-trending">' +
        '<div class="wj-t-title"><span data-edit="title">' + esc(p.title) + '</span><span>查看更多</span></div>' +
        '<ol class="wj-t-list">' + rows + '</ol>' +
        '</aside>'
      );
    },
  });

  /* ---------------- 通用 · 文本 ---------------- */
  def({
    type: 'text',
    name: '文本',
    group: '通用',
    width: 420,
    icon: ICON.text,
    fields: [
      { key: 'content', label: '内容', type: 'textarea' },
      { key: 'size', label: '字号', type: 'number' },
      { key: 'color', label: '颜色', type: 'color' },
      {
        key: 'weight',
        label: '字重',
        type: 'select',
        options: [
          { value: '400', label: '常规' },
          { value: '600', label: '半粗' },
          { value: '700', label: '加粗' },
        ],
      },
      {
        key: 'align',
        label: '对齐',
        type: 'select',
        options: [
          { value: 'left', label: '左对齐' },
          { value: 'center', label: '居中' },
          { value: 'right', label: '右对齐' },
        ],
      },
      { key: 'lineHeight', label: '行高', type: 'number' },
      { key: 'rich', label: '支持富文本链接', type: 'checkbox' },
    ],
    defaults: {
      rich: false,
      content: '在这里写一段文字。\n双击画布上的文字可以直接改。',
      size: 15,
      color: '#1f2329',
      weight: '400',
      align: 'left',
      lineHeight: 1.7,
    },
    render(n) {
      const p = n.props || {};
      const style =
        'font-size:' + num(p.size, 15) + 'px;' +
        'color:' + esc(p.color || '#1f2329') + ';' +
        'font-weight:' + esc(p.weight || '400') + ';' +
        'text-align:' + esc(p.align || 'left') + ';' +
        'line-height:' + num(p.lineHeight, 1.7) + ';';
      return '<div class="wj-text" data-edit="content" style="' + style + '">' + (p.rich ? richTextHTML(String(p.content == null ? '' : p.content).replace(/\n/g, '<br>'), 'html') : nl2br(p.content)) + '</div>';
    },
  });

  /* ---------------- 通用 · 图片 ---------------- */
  def({
    type: 'image',
    name: '图片',
    group: '通用',
    width: 360,
    icon: ICON.image,
    regions: [{ key: 'image', label: '图片（点击放大）' }],
    fields: [
      { key: 'src', label: '图片', type: 'image' },
      { key: 'caption', label: '说明文字', type: 'text' },
      { key: 'radius', label: '圆角', type: 'number' },
    ],
    defaults: {
      src: cover('图片占位 · 双击换图', '#dfe3ea', '#c3c9d4'),
      caption: '双击图片或拖入文件替换',
      radius: 8,
    },
    render(n) {
      const p = n.props || {};
      const img = p.src
        ? '<img src="' + esc(p.src) + '" data-img="src" data-region="image" data-lightbox-src="' + esc(p.src) + '" style="border-radius:' + num(p.radius, 8) + 'px" alt="">'
        : '<div style="height:160px;display:grid;place-items:center;background:#eef0f3;color:#8a919c;font-size:12px;border-radius:' +
          num(p.radius, 8) + 'px">拖入一张图片</div>';
      const cap = p.caption
        ? '<figcaption data-edit="caption">' + esc(p.caption) + '</figcaption>'
        : '';
      return '<figure class="wj-figure">' + img + cap + '</figure>';
    },
  });

  /* ---------------- 通用 · 按钮 / 链接 ---------------- */
  def({
    type: 'button',
    name: '按钮 / 链接',
    group: '通用',
    width: 160,
    icon: ICON.button,
    regions: [{ key: 'button', label: '按钮' }],
    fields: [
      { key: 'label', label: '文案', type: 'text' },
      {
        key: 'style',
        label: '样式',
        type: 'select',
        options: [
          { value: 'primary', label: '主按钮' },
          { value: 'ghost', label: '描边按钮' },
          { value: 'link', label: '文字链接' },
          { value: 'square', label: '方块按钮（论坛绿）' },
        ],
      },
      {
        key: 'align',
        label: '对齐',
        type: 'select',
        options: [
          { value: 'left', label: '左' },
          { value: 'center', label: '中' },
          { value: 'right', label: '右' },
        ],
      },
    ],
    defaults: { label: '查看详情', style: 'primary', align: 'left' },
    render(n) {
      const p = n.props || {};
      const cls = p.style === 'ghost' ? 'ghost' : p.style === 'link' ? 'link' : p.style === 'square' ? 'square' : 'primary';
      return (
        '<div style="text-align:' + esc(p.align || 'left') + '">' +
        '<span class="wj-btn ' + cls + '" data-region="button"><span data-edit="label">' + esc(p.label) + '</span></span>' +
        '</div>'
      );
    },
  });

  /* ---------------- 解谜 · 隐藏热点 ---------------- */
  def({
    type: 'hotspot',
    name: '隐藏热点',
    group: '解谜',
    width: 220,
    icon: ICON.hotspot,
    fields: [{ key: 'label', label: '标注（仅编辑器可见）', type: 'text' }],
    defaults: { label: '隐藏热点' },
    render() {
      return '<div class="wj-hotspot"></div>';
    },
  });

  /* ---------------- 微界 · 左侧导航 ---------------- */
  def({
    type: 'sideNav',
    sections: ['weijie'],
    name: '左侧导航',
    group: '微界',
    width: 110,
    icon: ICON.sideNav,
    fields: [
      {
        key: 'items',
        label: '导航项',
        type: 'list',
        itemDefaults: { label: '新项目', count: '' },
        itemFields: [
          { key: 'label', label: '文字', type: 'text' },
          { key: 'count', label: '计数', type: 'text' },
        ],
      },
      { key: 'active', label: '高亮项', type: 'text' },
    ],
    defaults: {
      items: [
        { label: '首页', count: '' },
        { label: '全部关注', count: '' },
        { label: '最新微博', count: '' },
        { label: '特别关注', count: '' },
        { label: '好友圈', count: '' },
      ],
      active: '首页',
    },
    render(n) {
      const p = n.props || {};
      const rows = (p.items || [])
        .map(function (it) {
          return (
            '<div class="wj-sidenav-item' + (it.label === p.active ? ' on' : '') + '">' +
            '<span>' + esc(it.label) + '</span>' +
            (it.count ? '<em>' + esc(it.count) + '</em>' : '') +
            '</div>'
          );
        })
        .join('');
      return '<aside class="wj-card wj-sidenav">' + rows + '</aside>';
    },
  });

  /* ---------------- 微界 · 信息流标签 ---------------- */
  def({
    type: 'feedTabs',
    sections: ['weijie'],
    name: '信息流标签',
    group: '微界',
    width: 600,
    icon: ICON.feedTabs,
    fields: [
      { key: 'tabs', label: '标签（用 | 分隔）', type: 'text' },
      { key: 'active', label: '高亮项', type: 'text' },
    ],
    defaults: { tabs: '全部|原创|视频|超话社区|V+微博|同城微博', active: '全部' },
    render(n) {
      const p = n.props || {};
      const tabs = String(p.tabs || '')
        .split('|')
        .filter(Boolean)
        .map(function (t) {
          return '<span class="wj-feedtab' + (t === p.active ? ' on' : '') + '">' + esc(t) + '</span>';
        })
        .join('');
      return '<div class="wj-card wj-feedtabs">' + tabs + '</div>';
    },
  });

  /* ---------------- 微界 · 个人主页头部 ---------------- */
  def({
    type: 'profileHeader',
    sections: ['weijie'],
    name: '个人主页头部',
    group: '微界',
    width: 600,
    icon: ICON.profile,
    regions: [{ key: 'searchMine', label: '搜索我的微博' }, { key: 'logout', label: '退出登录（登录后显示）' }],
    fields: [
      { key: 'cover', label: '封面图', type: 'image' },
      { key: 'avatar', label: '头像', type: 'image' },
      { key: 'name', label: '昵称', type: 'text' },
      { key: 'verified', label: '认证标识', type: 'checkbox' },
      { key: 'bio', label: '简介', type: 'textarea' },
      { key: 'location', label: 'IP 属地', type: 'text' },
      { key: 'followers', label: '粉丝数', type: 'text' },
      { key: 'following', label: '关注数', type: 'text' },
      { key: 'posts', label: '微博数', type: 'text' },
      { key: 'tabs', label: '标签（用 | 分隔）', type: 'text' },
      { key: 'active', label: '高亮标签', type: 'text' },
      { key: 'searchPlaceholder', label: '搜索框文案', type: 'text' },
      { key: 'logoutText', label: '退出登录按钮文案', type: 'text' },
    ],
    defaults: {
      cover: cover('封面 · 海边', '#8fd3f4', '#f6d7b0'),
      avatar: AV.lin,
      name: '林晚',
      verified: true,
      bio: '独立音乐人 · 《捕梦网》制作中',
      location: '广东',
      followers: '65',
      following: '68',
      posts: '3844',
      tabs: '精选|微博|视频|相册',
      active: '微博',
      searchPlaceholder: '搜索我的微博',
    },
    render(n) {
      const p = n.props || {};
      const tabs = String(p.tabs || '')
        .split('|')
        .filter(Boolean)
        .map(function (t) {
          return '<span class="wj-profile-tab' + (t === p.active ? ' on' : '') + '">' + esc(t) + '</span>';
        })
        .join('');
      return (
        '<section class="wj-card wj-profile">' +
        '<div class="wj-profile-cover" style="background-image:url(\'' + esc(p.cover) + '\')"></div>' +
        '<div class="wj-profile-main">' +
        '<div class="wj-profile-tools"><span class="wj-profile-logout" data-region="logout" data-weibo-authed-only><span data-edit="logoutText">' + esc(p.logoutText || '退出登录') + '</span></span></div>' +
        '<img class="wj-avatar wj-profile-avatar" src="' + esc(p.avatar) + '" data-img="avatar" alt="">' +
        '<div class="wj-profile-name"><span data-edit="name">' + esc(p.name) + '</span>' +
        (p.verified ? '<span class="wj-v">V</span>' : '') +
        '</div>' +
        '<p class="wj-profile-bio" data-edit="bio">' + richTextHTML(String(p.bio == null ? '' : p.bio).replace(/\n/g, '<br>'), 'html') + '</p>' +
        '<div class="wj-profile-meta">IP属地：<span data-edit="location">' + esc(p.location) + '</span></div>' +
        '<div class="wj-profile-stats">' +
        '<span><b data-edit="followers">' + esc(p.followers) + '</b> 粉丝</span>' +
        '<span><b data-edit="following">' + esc(p.following) + '</b> 关注</span>' +
        '<span><b data-edit="posts">' + esc(p.posts) + '</b> 微博</span>' +
        '</div>' +
        '<div class="wj-profile-tabs">' +
        '<div class="wj-profile-tablist">' + tabs + '</div>' +
        '<div class="wj-profile-search" data-region="searchMine">' + I.search +
        '<span data-edit="searchPlaceholder">' + esc(p.searchPlaceholder) + '</span></div>' +
        '</div>' +
        '</div></section>'
      );
    },
  });

  /* ---------------- 微界 · 你可能感兴趣的人 ---------------- */
  def({
    type: 'peopleCard',
    sections: ['weijie'],
    name: '感兴趣的人',
    group: '微界',
    width: 220,
    icon: ICON.people,
    fields: [
      { key: 'title', label: '标题', type: 'text' },
      {
        key: 'items',
        label: '推荐用户',
        type: 'list',
        itemDefaults: { avatar: AV.anon, name: '新用户', desc: '这个人很神秘' },
        itemFields: [
          { key: 'avatar', label: '头像', type: 'image' },
          { key: 'name', label: '昵称', type: 'text' },
          { key: 'desc', label: '简介', type: 'text' },
        ],
      },
    ],
    defaults: {
      title: '你可能感兴趣的人',
      items: [
        { avatar: AV.night, name: '夜航星', desc: '独立音乐人' },
        { avatar: AV.zhou, name: '周叙', desc: '摄影博主' },
        { avatar: AV.gua, name: '瓜田速报', desc: '资讯博主' },
      ],
    },
    render(n) {
      const p = n.props || {};
      const rows = (p.items || [])
        .map(function (it) {
          return (
            '<div class="wj-person-row">' +
            '<img class="wj-avatar sm" src="' + esc(it.avatar) + '" data-user="' + esc(it.name) + '" alt="">' +
            '<div class="wj-person-info"><strong>' + esc(it.name) + '</strong><span>' + esc(it.desc) + '</span></div>' +
            '<span class="wj-follow">+关注</span>' +
            '</div>'
          );
        })
        .join('');
      return (
        '<aside class="wj-card wj-people">' +
        '<div class="wj-people-title">' + esc(p.title) + '<span>换一批</span></div>' +
        rows +
        '</aside>'
      );
    },
  });

  /* ---------------- 微界 · 热搜词条头 ---------------- */
  def({
    type: 'topicHeader',
    sections: ['weijie'],
    name: '热搜词条头',
    group: '微界',
    width: 600,
    icon: ICON.topic,
    fields: [
      { key: 'tag', label: '话题', type: 'text' },
      { key: 'heat', label: '热度', type: 'text' },
      { key: 'desc', label: '说明', type: 'textarea' },
    ],
    defaults: {
      tag: '#捕梦网#',
      heat: '128.4万讨论 · 3.2亿阅读',
      desc: '一首没写完的歌，和一场没人预料到的网暴。',
    },
    render(n) {
      const p = n.props || {};
      return (
        '<section class="wj-card wj-topic">' +
        '<div class="wj-topic-kicker">微界词条</div>' +
        '<h2 class="wj-topic-tag" data-edit="tag">' + esc(p.tag) + '</h2>' +
        '<div class="wj-topic-heat" data-edit="heat">' + esc(p.heat) + '</div>' +
        '<p class="wj-topic-desc" data-edit="desc">' + nl2br(p.desc) + '</p>' +
        '</section>'
      );
    },
  });

  /* ---------------- 微界 · 超话头 ---------------- */
  def({
    type: 'supertopicHeader',
    sections: ['weijie'],
    name: '超话头',
    group: '微界',
    width: 600,
    icon: ICON.topic,
    regions: [{ key: 'follow', label: '关注按钮' }],
    fields: [
      { key: 'name', label: '超话名', type: 'text' },
      { key: 'intro', label: '简介', type: 'textarea' },
      { key: 'stats', label: '数据（帖子 / 关注）', type: 'text' },
      { key: 'button', label: '关注按钮文案', type: 'text' },
    ],
    defaults: {
      name: '#捕梦网#',
      intro: '这里收着所有关于《捕梦网》的碎片：没写完的歌、深夜的录音室，和那些不肯散场的讨论。',
      stats: '1.2 万帖子 · 3.4 万关注',
      button: '+ 关注',
    },
    render(n) {
      const p = n.props || {};
      return (
        '<section class="wj-card wj-supertopic-head">' +
        '<div class="wj-st-kicker">微界超话</div>' +
        '<div class="wj-st-main">' +
        '<h2 class="wj-st-name" data-edit="name">' + esc(p.name) + '</h2>' +
        '<span class="wj-st-stats" data-edit="stats">' + esc(p.stats) + '</span>' +
        '<span class="wj-st-follow" data-region="follow"><span data-edit="button">' + esc(p.button) + '</span></span>' +
        '</div>' +
        '<p class="wj-st-intro" data-edit="intro">' + nl2br(p.intro) + '</p>' +
        '</section>'
      );
    },
  });

  /* ================= 噼哩噼哩（bili 分区） ================= */

  const BICON = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l10-6.5z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.4-3.4"/></svg>',
    like: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v10H4V10h3z"/><path d="M7 10l4-7c1.4 0 2 1 1.6 2.4L12 10h6a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 16.8 20H7"/></svg>',
    coin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/><path d="M9 10h6M9 14h6"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7h16v-7"/><path d="M12 3v11M8 7l4-4 4 4"/></svg>',
    danmaku: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="13" rx="2"/><path d="M7 10h4M7 13h6"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 16V5M8 9l4-4 4 4"/><path d="M5 19h14"/></svg>',
  };

  function blRows(items, base) {
    const rows = (Array.isArray(items) ? items : [])
      .map(function (c, i) {
        const k = base + '.' + i;
        const reps = replyList(c.replies);
        return (
          '<div class="bl-row">' +
          '<img class="bl-avatar sm" src="' + esc(c.avatar) + '" data-img="' + k + '.avatar" data-bili-user="' + esc(c.name) + '" alt="">' +
          '<div class="bl-row-body"><div class="bl-row-head"><b data-edit="' + k + '.name" data-bili-user="' + esc(c.name) + '">' + esc(c.name) + '</b>' +
          '<span data-edit="' + k + '.time">' + esc(c.time) + '</span></div>' +
          '<div class="bl-row-text' + (c.contentFormat === 'html' ? ' is-rich' : '') + '" data-edit="' + k + '.content">' + richTextHTML(c.content, c.contentFormat) + '</div>' +
          (reps.length
            ? '<div class="bl-replies">' + reps.map(function (r, j) {
                return '<div class="bl-reply"><b data-edit="' + k + '.replies.' + j + '.name">' + esc(r.name) + '</b>' +
                  '<span data-edit="' + k + '.replies.' + j + '.content">' + richTextHTML(r.content, r.contentFormat) + '</span></div>';
              }).join('') + '</div>'
            : '') +
          '<div class="bl-row-foot">赞 <b data-edit="' + k + '.likes">' + esc(c.likes) + '</b></div></div></div>'
        );
      });
    return paginateRows(rows);
  }

  function blPanel(kind, items, hidden, displayCount) {
    const list = Array.isArray(items) ? items : [];
    const raw = (displayCount === undefined || displayCount === null) ? '' : String(displayCount).trim();
    /* 只有列表裁成前 10 条精选时，标题才改用帖子上的显示数，并标注热门精选；其他列表保持原显示方式。 */
    const isHot = list.length === 10 && !!raw && raw !== String(list.length);
    const shown = isHot ? raw : String(list.length);
    return (
      '<section class="bl-panel" data-panel="' + kind + '"' + (hidden ? ' hidden' : '') + '>' +
      '<div class="bl-panel-title">' + (kind === 'repost' ? '转发' : '评论') + ' <b>' + esc(shown) + '</b>' +
      (isHot ? '<span class="bl-panel-hot" title="只展示点赞最高的 10 条">热门精选</span>' : '') +
      '</div>' +
      blRows(list, kind === 'repost' ? 'repostList' : 'commentList') +
      '</section>'
    );
  }

  /* 楼中楼：新数据是数组；旧数据是「昵称：内容」的文本行，这里统一解析。 */
  function replyList(value) {
    if (Array.isArray(value)) return value;
    return String(value == null ? '' : value)
      .split('\n')
      .filter(Boolean)
      .map(function (line) {
        const parts = String(line).split('：');
        return { name: parts[0] || '', content: parts.slice(1).join('：'), contentFormat: 'text' };
      });
  }

  function replyCountOf(c) {
    return replyList(c.replies).length || Number(c.replyCount || 0);
  }

  /* ---------- 噼哩顶栏 ---------- */
  def({
    type: 'biliHeader',
    name: '噼哩顶栏',
    group: '噼哩噼哩',
    sections: ['bili'],
    width: 1000,
    icon: ICON.header,
    regions: [
      { key: 'logo', label: 'Logo（回空间主页）' },
      { key: 'search', label: '搜索框' },
      { key: 'upload', label: '投稿按钮' },
      { key: 'avatar', label: '头像（登录 / 账号主页）' },
    ],
    fields: [
      { key: 'logo', label: '站点名', type: 'text' },
      { key: 'nav', label: '导航（空格分隔）', type: 'text' },
      { key: 'search', label: '搜索框文案', type: 'text' },
      { key: 'upload', label: '投稿按钮', type: 'text' },
      { key: 'avatar', label: '右侧头像', type: 'image' },
    ],
    defaults: {
      logo: '噼哩噼哩',
      nav: '首页 番剧 直播 游戏中心 会员购 漫画 赛事 下载客户端',
      search: '搜索视频、动态',
      upload: '投稿',
      avatar: AV.lin,
    },
    render(n) {
      const p = n.props || {};
      const nav = String(p.nav || '')
        .split(/\s+/)
        .filter(Boolean)
        .map(function (x) { return '<span class="bl-nav-item">' + esc(x) + '</span>'; })
        .join('');
      return (
        '<header class="bl-header"><div class="bl-header-in">' +
        '<div class="bl-logo" data-region="logo"><span class="bl-logo-mark">噼</span><span data-edit="logo">' + esc(p.logo) + '</span></div>' +
        '<nav class="bl-nav">' + nav + '</nav>' +
        '<div class="bl-search" data-region="search">' + BICON.search + '<span data-edit="search">' + esc(p.search) + '</span></div>' +
        '<div class="bl-tools"><span>大会员</span><span>消息</span><span>动态</span><span>收藏</span><span>历史</span><span>创作中心</span></div>' +
        '<span class="bl-upload" data-region="upload">' + BICON.upload + '<span data-edit="upload">' + esc(p.upload) + '</span></span>' +
        '<img class="bl-avatar sm" src="' + esc(p.avatar) + '" data-img="avatar" data-region="avatar" role="button" aria-label="账号" alt="账号">' +
        '</div></header>'
      );
    },
  });

  /* ---------- 空间头 ---------- */
  def({
    type: 'biliSpaceBanner',
    name: '空间头',
    group: '噼哩噼哩',
    sections: ['bili'],
    width: 1000,
    icon: ICON.profile,
    regions: [
      { key: 'follow', label: '关注按钮' },
      { key: 'message', label: '发消息' },
    ],
    fields: [
      { key: 'cover', label: '横幅图', type: 'image' },
      { key: 'avatar', label: '头像', type: 'image' },
      { key: 'name', label: '昵称', type: 'text' },
      { key: 'level', label: '等级', type: 'text' },
      { key: 'badge', label: '粉丝勋章', type: 'text' },
      { key: 'sign', label: '签名', type: 'textarea' },
      { key: 'space', label: '账号标识（同账号同步）', type: 'text' },
      { key: 'follow', label: '关注按钮', type: 'text' },
      { key: 'message', label: '发消息按钮', type: 'text' },
      { key: 'statFollow', label: '关注数', type: 'text' },
      { key: 'statFans', label: '粉丝数', type: 'text' },
      { key: 'statLikes', label: '获赞数', type: 'text' },
      { key: 'statPlays', label: '播放数', type: 'text' },
    ],
    defaults: {
      cover: cover('空间横幅 · 黄昏的图书馆', '#f6b26b', '#8e7cc3'),
      avatar: AV.lin,
      name: '林晚',
      level: 'LV6',
      badge: '捕梦网粉丝勋章',
      sign: '她说，梦是还没写完的那首歌。\n白天写词，夜里录音；欢迎来《捕梦网》的世界。',
      space: 'linwan',
      follow: '+ 关注',
      message: '发消息',
      statFollow: '180',
      statFans: '2216',
      statLikes: '5.9万',
      statPlays: '45.9万',
    },
    render(n) {
      const p = n.props || {};
      return (
        '<section class="bl-space">' +
        '<div class="bl-space-banner" style="background-image:url(' + esc(p.cover) + ')"></div>' +
        '<div class="bl-space-body">' +
        '<img class="bl-space-avatar" src="' + esc(p.avatar) + '" data-img="avatar" alt="">' +
        '<div class="bl-space-info">' +
        '<div class="bl-space-name"><b data-edit="name">' + esc(p.name) + '</b>' +
        '<span class="bl-level" data-edit="level">' + esc(p.level) + '</span>' +
        '<span class="bl-badge" data-edit="badge">' + esc(p.badge) + '</span></div>' +
        '<div class="bl-space-sign" data-edit="sign">' + nl2br(p.sign) + '</div>' +
        '</div>' +
        '<div class="bl-space-btns">' +
        '<span class="bl-btn-pink" data-region="follow"><span data-edit="follow">' + esc(p.follow) + '</span></span>' +
        '<span class="bl-btn-ghost" data-region="message"><span data-edit="message">' + esc(p.message) + '</span></span>' +
        '</div>' +
        '</div>' +
        '<div class="bl-space-stats"><span>关注 <b data-edit="statFollow">' + esc(p.statFollow) + '</b></span>' +
        '<span>粉丝 <b data-edit="statFans">' + esc(p.statFans) + '</b></span>' +
        '<span>获赞 <b data-edit="statLikes">' + esc(p.statLikes) + '</b></span>' +
        '<span>播放 <b data-edit="statPlays">' + esc(p.statPlays) + '</b></span></div>' +
        '</section>'
      );
    },
  });

  /* ---------- 空间标签栏 ---------- */
  def({
    type: 'biliSpaceTabs',
    name: '空间标签栏',
    group: '噼哩噼哩',
    sections: ['bili'],
    width: 1000,
    icon: ICON.feedTabs,
    regions: [
      { key: 'tab.home', label: '主页' },
      { key: 'tab.dynamic', label: '动态' },
      { key: 'tab.videos', label: '投稿' },
      { key: 'tab.collections', label: '合集和系列' },
      { key: 'tab.favorites', label: '收藏' },
      { key: 'search', label: '搜索框（搜本账号动态）' },
    ],
    fields: [
      { key: 'active', label: '当前高亮', type: 'select', options: [
        { value: '主页', label: '主页' },
        { value: '动态', label: '动态' },
        { value: '投稿', label: '投稿' },
        { value: '合集和系列', label: '合集和系列' },
        { value: '收藏', label: '收藏' },
      ] },
      { key: 'videosCount', label: '投稿数', type: 'text' },
      { key: 'collectionsCount', label: '合集数', type: 'text' },
      { key: 'favoritesCount', label: '收藏数', type: 'text' },
      { key: 'search', label: '搜索框文案', type: 'text' },
      { key: 'space', label: '账号标识（同账号同步）', type: 'text' },
    ],
    defaults: { space: 'linwan', active: '主页', videosCount: '419', collectionsCount: '3', favoritesCount: '3', search: '搜索视频、动态' },
    render(n) {
      const p = n.props || {};
      const tabs = [
        { key: 'tab.home', label: '主页', count: '' },
        { key: 'tab.dynamic', label: '动态', count: '' },
        { key: 'tab.videos', label: '投稿', count: p.videosCount },
        { key: 'tab.collections', label: '合集和系列', count: p.collectionsCount },
        { key: 'tab.favorites', label: '收藏', count: p.favoritesCount },
      ];
      return (
        '<div class="bl-tabs">' + tabs.map(function (t) {
          return '<span class="bl-tab' + (p.active === t.label ? ' on' : '') + '" data-region="' + t.key + '">' +
            esc(t.label) + (t.count ? ' <em>' + esc(t.count) + '</em>' : '') + '</span>';
        }).join('') +
        '<span class="bl-tab-search" data-region="search">' + BICON.search +
        '<span data-edit="search">' + esc(p.search || '搜索视频、动态') + '</span></span></div>'
      );
    },
  });

  /* ---------- 置顶视频 ---------- */
  def({
    type: 'biliPinnedVideo',
    name: '置顶视频',
    group: '噼哩噼哩',
    sections: ['bili'],
    width: 600,
    icon: ICON.image,
    regions: [{ key: 'cover', label: '视频封面（进视频页）' }],
    fields: [
      { key: 'cover', label: '封面', type: 'image' },
      { key: 'duration', label: '时长', type: 'text' },
      { key: 'title', label: '标题', type: 'textarea' },
      { key: 'badge', label: '合作徽标', type: 'text' },
      { key: 'plays', label: '播放', type: 'text' },
      { key: 'danmaku', label: '弹幕', type: 'text' },
      { key: 'date', label: '日期', type: 'text' },
      { key: 'desc', label: '简介', type: 'textarea' },
    ],
    defaults: {
      cover: cover('置顶视频 · 深夜的录音室', '#2b2f45', '#6b4f8a'),
      duration: '03:41',
      title: '林晚原创 / 捕梦网 / “深夜录音室” / 2026 独立音乐创作赛',
      badge: '合作',
      plays: '3.6万',
      danmaku: '39',
      date: '2026年12月1日',
      desc: '不需要特别的机缘，长久的相处便成为某种情愫的沃土。也却也需要特别的机缘，让情愫于一夜间挣破花苞，夺目惊……',
    },
    render(n) {
      const p = n.props || {};
      return (
        '<section class="bl-card bl-pin">' +
        '<div class="bl-pin-cover" data-region="cover"><div class="bl-cover">' +
        '<img src="' + esc(p.cover) + '" data-img="cover" alt="">' +
        '<span class="bl-dur" data-edit="duration">' + esc(p.duration) + '</span>' +
        (p.badge ? '<span class="bl-coop" data-edit="badge">' + esc(p.badge) + '</span>' : '') +
        '</div></div>' +
        '<div class="bl-pin-info">' +
        '<div class="bl-pin-title" data-edit="title">' + esc(p.title) + '</div>' +
        '<div class="bl-pin-desc" data-edit="desc">' + nl2br(p.desc) + '</div>' +
        '<div class="bl-meta"><span>播放 <b data-edit="plays">' + esc(p.plays) + '</b></span>' +
        '<span>弹幕 <b data-edit="danmaku">' + esc(p.danmaku) + '</b></span>' +
        '<span data-edit="date">' + esc(p.date) + '</span></div>' +
        '</div></section>'
      );
    },
  });

  /* ---------- 视频网格 ---------- */
  def({
    type: 'biliVideoGrid',
    name: '视频网格',
    group: '噼哩噼哩',
    sections: ['bili'],
    width: 600,
    icon: ICON.image,
    regions: function (node) {
      const items = (node && node.props && node.props.items) || [];
      return items.map(function (x, i) { return { key: 'video.' + i, label: '视频 ' + (i + 1) + '（进视频页）' }; });
    },
    fields: [
      { key: 'title', label: '标题', type: 'text' },
      { key: 'sub', label: '副标题', type: 'text' },
      {
        key: 'items', label: '视频列表', type: 'list',
        itemDefaults: { cover: cover('视频封面', '#5b6c8f', '#2b2f45'), duration: '03:00', plays: '0', danmaku: '0', title: '视频标题', author: 'UP主', date: '2026年12月1日', badge: '' },
        itemFields: [
          { key: 'cover', label: '封面', type: 'image' },
          { key: 'duration', label: '时长', type: 'text' },
          { key: 'plays', label: '播放', type: 'text' },
          { key: 'danmaku', label: '弹幕', type: 'text' },
          { key: 'title', label: '标题', type: 'textarea' },
          { key: 'author', label: 'UP主', type: 'text' },
          { key: 'date', label: '日期', type: 'text' },
          { key: 'badge', label: '徽标', type: 'text' },
        ],
      },
    ],
    defaults: { title: '视频', sub: '最新发布', items: [] },
    render(n) {
      const p = n.props || {};
      const items = Array.isArray(p.items) ? p.items : [];
      return (
        '<section class="bl-section">' +
        '<div class="bl-section-head"><b data-edit="title">' + esc(p.title) + '</b><span class="bl-section-sub" data-edit="sub">' + esc(p.sub) + '</span></div>' +
        '<div class="bl-grid">' + items.map(function (it, i) {
          return '<div class="bl-vcard">' +
            '<div class="bl-cover" data-region="video.' + i + '">' +
            '<img src="' + esc(it.cover) + '" data-img="items.' + i + '.cover" alt="">' +
            '<span class="bl-dur" data-edit="items.' + i + '.duration">' + esc(it.duration) + '</span>' +
            '<span class="bl-vstat">' + esc(it.plays) + ' · ' + esc(it.danmaku) + '</span>' +
            (it.badge ? '<span class="bl-coop" data-edit="items.' + i + '.badge">' + esc(it.badge) + '</span>' : '') +
            '</div>' +
            '<div class="bl-vtitle" data-edit="items.' + i + '.title">' + esc(it.title) + '</div>' +
            '<div class="bl-vmeta"><span data-edit="items.' + i + '.author">' + esc(it.author) + '</span>' +
            '<span data-edit="items.' + i + '.date">' + esc(it.date) + '</span></div>' +
            '</div>';
        }).join('') + '</div></section>'
      );
    },
  });

  /* ---------- 合集块 ---------- */
  def({
    type: 'biliCollectionBlock',
    name: '合集块',
    group: '噼哩噼哩',
    sections: ['bili'],
    width: 600,
    icon: ICON.image,
    regions: function (node) {
      const items = (node && node.props && node.props.items) || [];
      return [{ key: 'more', label: '查看更多' }, { key: 'playAll', label: '播放全部' }]
        .concat(items.map(function (x, i) { return { key: 'item.' + i, label: '合集视频 ' + (i + 1) }; }));
    },
    fields: [
      { key: 'title', label: '合集名', type: 'text' },
      { key: 'count', label: '数量', type: 'text' },
      { key: 'playAll', label: '播放全部按钮', type: 'text' },
      { key: 'more', label: '查看更多按钮', type: 'text' },
      {
        key: 'items', label: '合集视频', type: 'list',
        itemDefaults: { cover: cover('合集封面', '#8e7cc3', '#2b2f45'), duration: '03:00', title: '视频标题', plays: '0', date: '2026年12月1日' },
        itemFields: [
          { key: 'cover', label: '封面', type: 'image' },
          { key: 'duration', label: '时长', type: 'text' },
          { key: 'title', label: '标题', type: 'textarea' },
          { key: 'plays', label: '播放', type: 'text' },
          { key: 'date', label: '日期', type: 'text' },
        ],
      },
    ],
    defaults: {
      title: '合集 · 捕梦网·幕后', count: '4', playAll: '播放全部', more: '查看更多',
      items: [],
    },
    render(n) {
      const p = n.props || {};
      const items = Array.isArray(p.items) ? p.items : [];
      return (
        '<section class="bl-card bl-collection">' +
        '<div class="bl-col-head"><div><b data-edit="title">' + esc(p.title) + '</b><em>· ' + esc(p.count) + '</em></div>' +
        '<div class="bl-col-btns"><span class="bl-btn-ghost" data-region="playAll" data-edit="playAll">' + esc(p.playAll) + '</span>' +
        '<span class="bl-btn-ghost" data-region="more"><span data-edit="more">' + esc(p.more) + '</span> ›</span></div></div>' +
        '<div class="bl-col-grid">' + items.map(function (it, i) {
          return '<div class="bl-vcard"><div class="bl-cover" data-region="item.' + i + '">' +
            '<img src="' + esc(it.cover) + '" data-img="items.' + i + '.cover" alt="">' +
            '<span class="bl-dur" data-edit="items.' + i + '.duration">' + esc(it.duration) + '</span>' +
            '<span class="bl-vstat">' + esc(it.plays) + '</span></div>' +
            '<div class="bl-vtitle" data-edit="items.' + i + '.title">' + esc(it.title) + '</div>' +
            '<div class="bl-vmeta"><span data-edit="items.' + i + '.date">' + esc(it.date) + '</span></div></div>';
        }).join('') + '</div></section>'
      );
    },
  });

  /* ---------- 空间侧栏 ---------- */
  def({
    type: 'biliSpaceSidebar',
    name: '空间侧栏',
    group: '噼哩噼哩',
    sections: ['bili'],
    width: 220,
    icon: ICON.people,
    regions: [
      { key: 'school', label: '学校（进官网）' },
      { key: 'live', label: 'TA 的直播间' },
    ],
    fields: [
      { key: 'space', label: '账号标识（同账号同步）', type: 'text' },
      { key: 'uid', label: 'UID', type: 'text' },
      { key: 'birthday', label: '生日', type: 'text' },
      { key: 'school', label: '学校', type: 'text' },
      { key: 'noticeTitle', label: '公告标题', type: 'text' },
      { key: 'noticeText', label: '公告内容', type: 'textarea' },
      { key: 'liveTitle', label: '直播间标题', type: 'text' },
      { key: 'liveText', label: '直播间文案', type: 'textarea' },
    ],
    defaults: {
      space: 'linwan',
      uid: '174384877',
      birthday: '06-22',
      school: '南城大学',
      noticeTitle: '公告',
      noticeText: '在役词作，用滚烫笔尖书写文字热量。\n词作授权请私聊，部分作品不开放授权。',
      liveTitle: '直播间',
      liveText: '主播不在，开播的时候会在动态通知你哦。',
    },
    render(n) {
      const p = n.props || {};
      return (
        '<aside class="bl-side">' +
        '<div class="bl-side-card"><div class="bl-side-title">个人资料</div>' +
        '<div class="bl-side-row">UID <span data-edit="uid">' + esc(p.uid) + '</span></div>' +
        '<div class="bl-side-row">生日 <span data-edit="birthday">' + esc(p.birthday) + '</span></div>' +
        (String(p.school || '').trim()
          ? '<div class="bl-side-row">学校 <span class="bl-link" data-region="school" data-edit="school">' + esc(p.school) + '</span></div>'
          : '') +
        '</div>' +
        '<div class="bl-side-card"><div class="bl-side-title" data-edit="noticeTitle">' + esc(p.noticeTitle) + '</div>' +
        '<div class="bl-side-text" data-edit="noticeText">' + nl2br(p.noticeText) + '</div></div>' +
        '<div class="bl-side-card"><div class="bl-side-title" data-edit="liveTitle">' + esc(p.liveTitle) + '</div>' +
        '<div class="bl-side-text" data-edit="liveText">' + nl2br(p.liveText) + '</div>' +
        '<span class="bl-link" data-region="live">前往 TA 的直播间 ›</span></div>' +
        '</aside>'
      );
    },
  });

  /* ---------- 动态筛选 ---------- */
  def({
    type: 'biliFeedFilter',
    name: '动态筛选',
    group: '噼哩噼哩',
    sections: ['bili'],
    width: 110,
    icon: ICON.feedTabs,
    regions: [
      { key: 'all', label: '全部' },
      { key: 'video', label: '视频' },
    ],
    fields: [
      { key: 'active', label: '当前高亮', type: 'select', options: [
        { value: '全部', label: '全部' },
        { value: '视频', label: '视频' },
      ] },
    ],
    defaults: { active: '全部' },
    render(n) {
      const p = n.props || {};
      return (
        '<aside class="bl-filter">' +
        '<span class="bl-filter-item' + (p.active !== '视频' ? ' on' : '') + '" data-region="all">全部</span>' +
        '<span class="bl-filter-item' + (p.active === '视频' ? ' on' : '') + '" data-region="video">视频</span>' +
        '</aside>'
      );
    },
  });

  /* ---------- 动态卡 ---------- */
  def({
    type: 'biliDynamicCard',
    name: '动态卡',
    group: '噼哩噼哩',
    sections: ['bili'],
    width: 600,
    icon: ICON.post,
    regions: [
      { key: 'avatar', label: '头像（进空间）' },
      { key: 'repost', label: '转发' },
      { key: 'comment', label: '评论' },
    ],
    fields: [
      { key: 'avatar', label: '头像', type: 'image' },
      { key: 'name', label: '昵称', type: 'text' },
      { key: 'date', label: '日期', type: 'text' },
      { key: 'pinned', label: '置顶', type: 'checkbox' },
      { key: 'content', label: '正文', type: 'textarea', rich: true },
      { key: 'image', label: '配图', type: 'image' },
      { key: 'reposts', label: '转发数', type: 'text' },
      { key: 'comments', label: '评论数', type: 'text' },
      { key: 'commentList', label: '评论列表', type: 'list', itemDefaults: POST_ITEM_DEFAULT, itemFields: POST_ITEM_FIELDS },
      { key: 'repostList', label: '转发列表', type: 'list', itemDefaults: POST_ITEM_DEFAULT, itemFields: POST_ITEM_FIELDS },
    ],
    defaults: {
      avatar: AV.lin,
      name: '林晚',
      date: '12月1日 23:40',
      pinned: false,
      content: '录音室的灯还亮着。\n《捕梦网》最后一段，今晚一定要把它录完。',
      contentFormat: 'text',
      image: cover('动态配图 · 深夜的录音室', '#2b2f45', '#6b4f8a'),
      reposts: '57',
      comments: '486',
      commentList: [],
      repostList: [],
    },
    render(n) {
      const p = n.props || {};
      return (
        '<article class="bl-card bl-dyn">' +
        '<div class="bl-dyn-head"><img class="bl-avatar" src="' + esc(p.avatar) + '" data-img="avatar" data-region="avatar" data-bili-user="' + esc(p.name) + '" alt="">' +
        '<div class="bl-dyn-meta"><b data-edit="name">' + esc(p.name) + '</b>' +
        (p.pinned ? '<span class="bl-pin-badge">置顶</span>' : '') +
        '<span data-edit="date">' + esc(p.date) + '</span></div></div>' +
        '<div class="bl-dyn-text' + (p.contentFormat === 'html' ? ' is-rich' : '') + '" data-edit="content">' + postBodyHTML(p.content, p.contentFormat) + '</div>' +
        (p.image ? '<div class="bl-dyn-media" data-lightbox-src="' + esc(p.image) + '"><img src="' + esc(p.image) + '" data-img="image" alt=""></div>' : '') +
        '<div class="bl-dyn-actions">' +
        '<span class="bl-act" data-region="repost">转发 <b data-edit="reposts">' + esc(p.reposts) + '</b></span>' +
        '<span class="bl-act" data-region="comment">评论 <b data-edit="comments">' + esc(p.comments) + '</b></span>' +
        '<span class="bl-act">赞</span>' +
        '</div>' +
        blPanel('repost', p.repostList, n.openPanel !== 'repost', p.reposts) +
        blPanel('comment', p.commentList, n.openPanel !== 'comment', p.comments) +
        '</article>'
      );
    },
  });

  /* ---------- 视频信息 ---------- */
  def({
    type: 'biliVideoInfo',
    name: '视频信息',
    group: '噼哩噼哩',
    sections: ['bili'],
    width: 600,
    icon: ICON.text,
    fields: [
      { key: 'title', label: '标题', type: 'textarea' },
      { key: 'plays', label: '播放', type: 'text' },
      { key: 'danmaku', label: '弹幕', type: 'text' },
      { key: 'date', label: '日期', type: 'text' },
      { key: 'note', label: '版权提示', type: 'text' },
    ],
    defaults: {
      title: '林晚原创 / 捕梦网 / “深夜录音室” / 2026 独立音乐创作赛',
      plays: '3.6万',
      danmaku: '39',
      date: '2026-12-01 23:40',
      note: '未经作者授权，禁止转载',
    },
    render(n) {
      const p = n.props || {};
      return (
        '<section class="bl-vinfo">' +
        '<h1 class="bl-vinfo-title" data-edit="title">' + esc(p.title) + '</h1>' +
        '<div class="bl-vinfo-meta"><span>播放 <b data-edit="plays">' + esc(p.plays) + '</b></span>' +
        '<span>弹幕 <b data-edit="danmaku">' + esc(p.danmaku) + '</b></span>' +
        '<span data-edit="date">' + esc(p.date) + '</span>' +
        '<span class="bl-vinfo-note" data-edit="note">' + esc(p.note) + '</span></div>' +
        '</section>'
      );
    },
  });

  /* ---------- 播放器 ---------- */
  def({
    type: 'biliPlayer',
    name: '播放器',
    group: '噼哩噼哩',
    sections: ['bili'],
    width: 600,
    icon: ICON.image,
    regions: [{ key: 'player', label: '播放区域' }],
    fields: [
      { key: 'time', label: '当前时间', type: 'text' },
      { key: 'duration', label: '总时长', type: 'text' },
      { key: 'quality', label: '清晰度', type: 'text' },
      { key: 'hint', label: '播放提示', type: 'text' },
    ],
    defaults: { time: '00:00', duration: '03:41', quality: '1080P 高清', hint: '示例播放器：点击播放区域试试' },
    render(n) {
      const p = n.props || {};
      return (
        '<section class="bl-player" data-region="player">' +
        '<div class="bl-player-stage"><span class="bl-player-btn">' + BICON.play + '</span></div>' +
        '<div class="bl-player-bar">' +
        '<span class="bl-player-play">' + BICON.play + '</span>' +
        '<span data-edit="time">' + esc(p.time) + '</span>' +
        '<span data-edit="duration">' + esc(p.duration) + '</span>' +
        '<span class="bl-player-spacer"></span>' +
        '<span data-edit="quality">' + esc(p.quality) + '</span>' +
        '<span>倍速</span><span>字幕</span><span>设置</span><span>全屏</span>' +
        '</div></section>'
      );
    },
  });

  /* ---------- 点赞投币栏 ---------- */
  def({
    type: 'biliVideoActions',
    name: '点赞投币栏',
    group: '噼哩噼哩',
    sections: ['bili'],
    width: 600,
    icon: ICON.button,
    regions: [
      { key: 'like', label: '点赞' },
      { key: 'coin', label: '投币' },
      { key: 'fav', label: '收藏' },
      { key: 'share', label: '转发' },
    ],
    fields: [
      { key: 'likes', label: '点赞数', type: 'text' },
      { key: 'coins', label: '投币数', type: 'text' },
      { key: 'favorites', label: '收藏数', type: 'text' },
      { key: 'shares', label: '转发数', type: 'text' },
    ],
    defaults: { likes: '2990', coins: '1790', favorites: '2872', shares: '336' },
    render(n) {
      const p = n.props || {};
      const items = [
        { key: 'like', icon: BICON.like, label: '点赞', val: p.likes },
        { key: 'coin', icon: BICON.coin, label: '投币', val: p.coins },
        { key: 'fav', icon: BICON.star, label: '收藏', val: p.favorites },
        { key: 'share', icon: BICON.share, label: '转发', val: p.shares },
      ];
      return (
        '<div class="bl-actions">' + items.map(function (it) {
          return '<span class="bl-action" data-region="' + it.key + '"><span class="bl-action-ico">' + it.icon + '</span>' +
            '<b data-edit="' + (it.key === 'like' ? 'likes' : it.key === 'coin' ? 'coins' : it.key === 'fav' ? 'favorites' : 'shares') + '">' + esc(it.val) + '</b>' +
            '<span>' + it.label + '</span></span>';
        }).join('') + '</div>'
      );
    },
  });

  /* ---------- 弹幕栏 ---------- */
  def({
    type: 'biliDanmakuBar',
    name: '弹幕栏',
    group: '噼哩噼哩',
    sections: ['bili'],
    width: 600,
    icon: ICON.comments,
    regions: [
      { key: 'send', label: '发送弹幕' },
      { key: 'settings', label: '弹幕设置' },
    ],
    fields: [
      { key: 'placeholder', label: '输入占位', type: 'text' },
      { key: 'etiquette', label: '弹幕礼仪', type: 'text' },
      { key: 'send', label: '发送按钮', type: 'text' },
    ],
    defaults: { placeholder: '发个善意的弹幕见证当下', etiquette: '弹幕礼仪', send: '发送' },
    render(n) {
      const p = n.props || {};
      return (
        '<div class="bl-danmaku">' +
        '<span class="bl-dm-ico">' + BICON.danmaku + '</span>' +
        '<span class="bl-dm-input" data-edit="placeholder">' + esc(p.placeholder) + '</span>' +
        '<span class="bl-dm-eti" data-edit="etiquette" data-region="settings">' + esc(p.etiquette) + '</span>' +
        '<span class="bl-dm-send" data-region="send" data-edit="send">' + esc(p.send) + '</span>' +
        '</div>'
      );
    },
  });

  /* ---------- 创作团队 ---------- */
  def({
    type: 'biliCreatorTeam',
    name: '创作团队',
    group: '噼哩噼哩',
    sections: ['bili'],
    width: 220,
    icon: ICON.people,
    regions: function (node) {
      const members = (node && node.props && node.props.members) || [];
      return members.map(function (x, i) { return { key: 'creator.' + i, label: '创作者 ' + (i + 1) + '（进空间）' }; });
    },
    fields: [
      { key: 'title', label: '标题', type: 'text' },
      {
        key: 'members', label: '成员', type: 'list',
        itemDefaults: { avatar: AV.anon, name: '成员', role: '制作' },
        itemFields: [
          { key: 'avatar', label: '头像', type: 'image' },
          { key: 'name', label: '昵称', type: 'text' },
          { key: 'role', label: '分工', type: 'text' },
        ],
      },
    ],
    defaults: { title: '创作团队', members: [] },
    render(n) {
      const p = n.props || {};
      const members = Array.isArray(p.members) ? p.members : [];
      return (
        '<aside class="bl-side-card bl-team">' +
        '<div class="bl-team-head"><span data-edit="title">' + esc(p.title) + '</span><b>' + members.length + '</b> 人</div>' +
        '<div class="bl-team-list">' + members.map(function (m, i) {
          return '<div class="bl-team-item" data-region="creator.' + i + '">' +
            '<img class="bl-avatar sm" src="' + esc(m.avatar) + '" data-img="members.' + i + '.avatar" alt="">' +
            '<b data-edit="members.' + i + '.name">' + esc(m.name) + '</b>' +
            '<span data-edit="members.' + i + '.role">' + esc(m.role) + '</span></div>';
        }).join('') + '</div></aside>'
      );
    },
  });

  /* ---------- 评论区 ---------- */
  def({
    type: 'biliComments',
    name: '评论区',
    group: '噼哩噼哩',
    sections: ['bili'],
    width: 600,
    icon: ICON.comments,
    regions: function (node) {
      const items = (node && node.props && node.props.items) || [];
      const out = [];
      items.forEach(function (c, i) {
        out.push({ key: 'avatar.' + i, label: '评论者 ' + (i + 1) + '（进空间）' });
        if (c.image) out.push({ key: 'image.' + i, label: '评论图 ' + (i + 1) + '（放大）' });
        if (replyCountOf(c) > 0) out.push({ key: 'replies.' + i, label: '楼中楼 ' + (i + 1) + '（展开/收起）' });
      });
      return out;
    },
    fields: [
      { key: 'count', label: '评论数', type: 'text' },
      { key: 'sort', label: '排序', type: 'text' },
      { key: 'placeholder', label: '输入占位', type: 'text' },
      {
        key: 'items', label: '评论列表', type: 'list',
        itemDefaults: { avatar: AV.anon, name: '用户', level: 'LV3', pinned: false, content: '写点评论……', contentFormat: 'text', date: '12月1日', likes: '0', replyCount: '', replies: [], image: '' },
        itemFields: [
          { key: 'avatar', label: '头像', type: 'image' },
          { key: 'name', label: '昵称', type: 'text' },
          { key: 'level', label: '等级', type: 'text' },
          { key: 'pinned', label: '置顶', type: 'checkbox' },
          { key: 'content', label: '内容', type: 'textarea', rich: true },
          { key: 'date', label: '时间', type: 'text' },
          { key: 'likes', label: '赞', type: 'text' },
          { key: 'replyCount', label: '回复数（显示用，留空按楼中楼条数）', type: 'text' },
          {
            key: 'replies', label: '楼中楼', type: 'list',
            itemDefaults: { name: '用户', content: '回复内容', contentFormat: 'text' },
            itemFields: [
              { key: 'name', label: '昵称', type: 'text' },
              { key: 'content', label: '内容', type: 'textarea', rich: true },
            ],
          },
          { key: 'image', label: '评论图', type: 'image' },
        ],
      },
    ],
    defaults: { count: '0', sort: '最热', placeholder: '万水千山总是情，评论两句行不行', items: [] },
    render(n) {
      const p = n.props || {};
      const items = Array.isArray(p.items) ? p.items : [];
      const rawCount = (p.count === undefined || p.count === null) ? '' : String(p.count).trim();
      const isHot = items.length === 10 && !!rawCount && rawCount !== String(items.length);
      return (
        '<section class="bl-comments">' +
        '<div class="bl-c-head"><b>评论 <em data-edit="count">' + esc(p.count) + '</em></b>' +
        (isHot ? '<span class="bl-c-hot" title="只展示点赞最高的 10 条">热门精选</span>' : '') +
        '<span class="bl-c-sort" data-edit="sort">' + esc(p.sort) + '</span></div>' +
        '<div class="bl-c-input" data-edit="placeholder">' + esc(p.placeholder) + '</div>' +
        paginateRows(items.map(function (c, i) {
          const replies = replyList(c.replies);
          const rc = replyCountOf(c);
          return '<div class="bl-comment">' +
            '<img class="bl-avatar sm" src="' + esc(c.avatar) + '" data-img="items.' + i + '.avatar" data-region="avatar.' + i + '" data-bili-user="' + esc(c.name) + '" alt="">' +
            '<div class="bl-c-body">' +
            '<div class="bl-c-meta"><b data-edit="items.' + i + '.name">' + esc(c.name) + '</b>' +
            '<span class="bl-level sm" data-edit="items.' + i + '.level">' + esc(c.level) + '</span>' +
            (c.pinned ? '<span class="bl-pin-badge">置顶</span>' : '') + '</div>' +
            '<div class="bl-c-text' + (c.contentFormat === 'html' ? ' is-rich' : '') + '" data-edit="items.' + i + '.content">' + richTextHTML(c.content, c.contentFormat) + '</div>' +
            (c.image ? '<div class="bl-c-img" data-region="image.' + i + '" data-lightbox-src="' + esc(c.image) + '"><img src="' + esc(c.image) + '" data-img="items.' + i + '.image" alt=""></div>' : '') +
            '<div class="bl-c-foot"><span data-edit="items.' + i + '.date">' + esc(c.date) + '</span>' +
            '<span>赞 <b data-edit="items.' + i + '.likes">' + esc(c.likes) + '</b></span><span>回复</span></div>' +
            (rc > 0
              ? '<span class="bl-c-more" data-region="replies.' + i + '">共 ' + esc(String(rc)) + ' 条回复 点击查看</span>' +
                '<div class="bl-c-replies" data-panel="replies.' + i + '" hidden>' + replies.map(function (r, j) {
                  return '<div class="bl-c-reply"><b data-edit="items.' + i + '.replies.' + j + '.name">' + esc(r.name) + '</b>' +
                    '<span class="bl-c-reply-text' + (r.contentFormat === 'html' ? ' is-rich' : '') + '" data-edit="items.' + i + '.replies.' + j + '.content">' + richTextHTML(r.content, r.contentFormat) + '</span></div>';
                }).join('') + '</div>'
              : '') +
            '</div></div>';
        })) +
        '</section>'
      );
    },
  });

  /* ---------- 接下来播放 ---------- */
  def({
    type: 'biliSideVideos',
    name: '接下来播放',
    group: '噼哩噼哩',
    sections: ['bili'],
    width: 220,
    icon: ICON.image,
    regions: function (node) {
      const items = (node && node.props && node.props.items) || [];
      return items.map(function (x, i) { return { key: 'video.' + i, label: '接下来播放 ' + (i + 1) }; });
    },
    fields: [
      { key: 'title', label: '标题', type: 'text' },
      {
        key: 'items', label: '视频', type: 'list',
        itemDefaults: { cover: cover('视频封面', '#5b6c8f', '#2b2f45'), duration: '03:00', title: '视频标题', author: 'UP主', plays: '0', danmaku: '0' },
        itemFields: [
          { key: 'cover', label: '封面', type: 'image' },
          { key: 'duration', label: '时长', type: 'text' },
          { key: 'title', label: '标题', type: 'textarea' },
          { key: 'author', label: 'UP主', type: 'text' },
          { key: 'plays', label: '播放', type: 'text' },
          { key: 'danmaku', label: '弹幕', type: 'text' },
        ],
      },
    ],
    defaults: { title: '接下来播放', items: [] },
    render(n) {
      const p = n.props || {};
      const items = Array.isArray(p.items) ? p.items : [];
      return (
        '<aside class="bl-side-card bl-sv">' +
        '<div class="bl-side-title" data-edit="title">' + esc(p.title) + '</div>' +
        items.map(function (it, i) {
          return '<div class="bl-sv-item" data-region="video.' + i + '">' +
            '<div class="bl-sv-cover"><img src="' + esc(it.cover) + '" data-img="items.' + i + '.cover" alt="">' +
            '<span class="bl-dur" data-edit="items.' + i + '.duration">' + esc(it.duration) + '</span></div>' +
            '<div class="bl-sv-body"><div class="bl-sv-title" data-edit="items.' + i + '.title">' + esc(it.title) + '</div>' +
            '<div class="bl-vmeta"><span data-edit="items.' + i + '.author">' + esc(it.author) + '</span></div>' +
            '<div class="bl-vmeta"><span>播放 ' + esc(it.plays) + '</span><span>弹幕 ' + esc(it.danmaku) + '</span></div></div></div>';
        }).join('') + '</aside>'
      );
    },
  });

  /* ================= 论坛（forum 分区） ================= */

  const FM_TAG_CLASS = { 新人贴: 'new', 热门: 'hot', 恋爱: 'love', 二手: 'trade', 打听: 'ask' };

  function fmTag(tag) {
    if (!tag) return '';
    return '<span class="fm-tag fm-tag-' + (FM_TAG_CLASS[tag] || 'new') + '">' + esc(tag) + '</span>';
  }

  function fmWeightStyle(w) {
    return Number(w) >= 600 || String(w) === '700' ? ' style="font-weight:700"' : '';
  }

  const WEIGHT_FIELD = {
    key: 'weight', label: '字重', type: 'select', options: [
      { value: '400', label: '常规' },
      { value: '700', label: '加粗' },
    ],
  };
  const WEIGHT_OPTIONS = WEIGHT_FIELD.options;

  /* ---------- 论坛顶栏 ---------- */
  def({
    type: 'forumHeader',
    sections: ['forum'],
    name: '论坛顶栏',
    group: '论坛',
    width: 1000,
    icon: ICON.header,
    regions: [
      { key: 'logo', label: '站名（回论坛首页）' },
      { key: 'login', label: '登录按钮' },
      { key: 'logout', label: '退出登录（登录后显示）' },
      { key: 'register', label: '注册链接' },
    ],
    fields: [
      { key: 'site', label: '站名', type: 'text' },
      { key: 'sub', label: '副标题', type: 'text' },
      { key: 'nav', label: '导航（空格分隔）', type: 'text' },
      { key: 'active', label: '当前高亮项', type: 'text' },
      { key: 'account', label: '登录账号', type: 'text' },
      { key: 'password', label: '登录密码', type: 'text' },
      { key: 'userPlaceholder', label: '账号占位', type: 'text' },
      { key: 'passPlaceholder', label: '密码占位', type: 'text' },
      { key: 'loginText', label: '登录按钮文案', type: 'text' },
      { key: 'registerText', label: '注册链接文案', type: 'text' },
    ],
    defaults: {
      site: '东方中学论坛',
      sub: '东方中学 · 校园论坛',
      nav: '首页 最新发帖 校园杂谈 二手市场 恋爱树洞 打听求助',
      active: '首页',
      account: '20160529',
      password: 'moyan0529',
      userPlaceholder: '用户名/Email',
      passPlaceholder: '密码',
      loginText: '登录',
      registerText: '立即注册',
    },
    render(n) {
      const p = n.props || {};
      const nav = String(p.nav || '')
        .split(/\s+/)
        .filter(Boolean)
        .map(function (x) { return '<span class="fm-nav-item' + (x === p.active ? ' on' : '') + '">' + esc(x) + '</span>'; })
        .join('');
      return (
        '<header class="fm-header">' +
        '<div class="fm-header-top">' +
        '<div class="fm-brand" data-region="logo"><span class="fm-brand-mark">东</span>' +
        '<b data-edit="site">' + esc(p.site) + '</b><em data-edit="sub">' + esc(p.sub) + '</em></div>' +
        '<div class="fm-login" data-forum-guest>' +
        '<span class="fm-login-field"><label>账号</label><input class="fm-user" type="text" autocomplete="off" placeholder="' + esc(p.userPlaceholder) + '"></span>' +
        '<span class="fm-login-field fm-pass-field"><label>密码</label><input class="fm-pass" type="password" autocomplete="off" placeholder="' + esc(p.passPlaceholder) + '">' +
        '<button type="button" class="pw-eye" data-pw-eye="fm-pass" aria-label="显示密码" aria-pressed="false"><span class="pw-eye-ico" aria-hidden="true">👁</span><span data-pw-eye-label>显示</span></button></span>' +
        '<span class="fm-login-btn" data-region="login"><span data-edit="loginText">' + esc(p.loginText) + '</span></span>' +
        '<span class="fm-register" data-region="register" data-edit="registerText">' + esc(p.registerText) + '</span>' +
        '</div>' +
        '<div class="fm-userchip" data-forum-authed hidden><b data-forum-user-name></b>' +
        '<span class="fm-logout" data-region="logout">退出登录</span></div></div>' +
        '</header>'
      );
    },
  });

  /* ---------- 停站公告（图文热点位置） ---------- */
  def({
    type: 'forumNotice',
    sections: ['forum'],
    name: '停站公告',
    group: '论坛',
    width: 600,
    icon: ICON.topic,
    regions: [{ key: 'notice', label: '公告（进公告页）' }],
    fields: [
      { key: 'label', label: '公告标签', type: 'text' },
      { key: 'title', label: '标题', type: 'textarea' },
      { key: 'excerpt', label: '摘要', type: 'textarea' },
      { key: 'date', label: '日期', type: 'text' },
      { key: 'more', label: '详情文案', type: 'text' },
    ],
    defaults: {
      label: '停站公告',
      title: '因论坛维护成本日益上涨，本站即日起停站',
      excerpt: '已发布的帖子登录账号后可正常浏览。感谢大家这些年在这里留下的每一句话。',
      date: '2026-12-03',
      more: '查看详情 ›',
    },
    render(n) {
      const p = n.props || {};
      return (
        '<section class="fm-card fm-notice" data-region="notice">' +
        '<div class="fm-notice-side"><span class="fm-notice-label" data-edit="label">' + esc(p.label) + '</span>' +
        '<span class="fm-notice-date" data-edit="date">' + esc(p.date) + '</span></div>' +
        '<div class="fm-notice-main"><h3 data-edit="title">' + esc(p.title) + '</h3>' +
        '<p data-edit="excerpt">' + nl2br(p.excerpt) + '</p>' +
        '<span class="fm-more" data-edit="more">' + esc(p.more) + '</span></div>' +
        '</section>'
      );
    },
  });

  /* ---------- 论坛分区 ---------- */
  def({
    type: 'forumBoards',
    sections: ['forum'],
    name: '论坛分区',
    group: '论坛',
    width: 600,
    icon: ICON.feedTabs,
    regions: function (node) {
      const items = (node && node.props && node.props.items) || [];
      return items.map(function (x, i) { return { key: 'board.' + i, label: x.name + '（进版块）' }; });
    },
    fields: [
      { key: 'title', label: '标题', type: 'text' },
      {
        key: 'items', label: '版块', type: 'list',
        itemDefaults: { name: '新版块', desc: '版块说明', today: '0' },
        itemFields: [
          { key: 'name', label: '名称', type: 'text' },
          { key: 'desc', label: '说明', type: 'text' },
          { key: 'today', label: '今日帖数', type: 'text' },
        ],
      },
    ],
    defaults: {
      title: '论坛分区',
      items: [
        { name: '最新发帖', desc: '全站新帖按时间排列', today: '128' },
        { name: '校园杂谈', desc: '校园日常与活动', today: '56' },
        { name: '二手市场', desc: '闲置交换，校内面交', today: '32' },
        { name: '恋爱树洞', desc: '匿名倾诉，理性发言', today: '88' },
        { name: '打听求助', desc: '找人问事，互帮互助', today: '41' },
      ],
    },
    render(n) {
      const p = n.props || {};
      const items = Array.isArray(p.items) ? p.items : [];
      return (
        '<section class="fm-card fm-boards">' +
        '<div class="fm-card-title"><span data-edit="title">' + esc(p.title) + '</span><em>共 ' + items.length + ' 个版块</em></div>' +
        '<div class="fm-board-grid">' + items.map(function (b, i) {
          return '<div class="fm-board" data-region="board.' + i + '">' +
            '<span class="fm-board-icon">' + esc(String(b.name || '版').slice(0, 1)) + '</span>' +
            '<div class="fm-board-body"><b data-edit="items.' + i + '.name">' + esc(b.name) + '</b>' +
            '<span data-edit="items.' + i + '.desc">' + esc(b.desc) + '</span></div>' +
            '<span class="fm-board-today">今日 <b data-edit="items.' + i + '.today">' + esc(b.today) + '</b></span></div>';
        }).join('') + '</div></section>'
      );
    },
  });

  /* ---------- 最新主题（首页右栏） ---------- */
  def({
    type: 'forumTopicLinks',
    sections: ['forum'],
    name: '最新主题',
    group: '论坛',
    width: 220,
    icon: ICON.trending,
    regions: function (node) {
      const items = (node && node.props && node.props.items) || [];
      return items.map(function (x, i) { return { key: 'topic.' + i, label: '主题 ' + (i + 1) + '（进帖子）' }; });
    },
    fields: [
      { key: 'title', label: '标题', type: 'text' },
      {
        key: 'items', label: '主题', type: 'list',
        itemDefaults: { title: '新主题', threadTitle: '新主题', tag: '新人贴', weight: '400', author: '匿名用户', time: '刚刚' },
        itemFields: [
          { key: 'title', label: '标题（列表）', type: 'text' },
          { key: 'tag', label: '标签', type: 'select', options: [
            { value: '', label: '无' },
            { value: '新人贴', label: '新人贴' },
            { value: '热门', label: '热门' },
            { value: '恋爱', label: '恋爱' },
            { value: '二手', label: '二手' },
            { value: '打听', label: '打听' },
          ] },
          WEIGHT_FIELD,
          { key: 'author', label: '作者', type: 'text' },
          { key: 'time', label: '时间', type: 'text' },
        ],
      },
    ],
    defaults: {
      title: '最新主题',
      items: [
        { title: '打群架时，你冲在第一个，你觉得喊什么口号最屌爆？', tag: '热门', weight: '400', author: '陈屿', time: '12-03 21:12' },
        { title: '二手吉他转让，九成新，价格可聊', tag: '二手', weight: '400', author: '江野', time: '12-03 20:40' },
        { title: '求助：高二（3）班那个戴眼镜的男生叫什么', tag: '打听', weight: '400', author: '匿名用户', time: '12-03 19:55' },
        { title: '恋爱求助：要不要在毕业前告白', tag: '恋爱', weight: '700', author: '匿名用户', time: '12-03 18:20' },
        { title: '新人报到，请多关照', tag: '新人贴', weight: '400', author: '小满', time: '12-03 17:02' },
      ],
    },
    render(n) {
      const p = n.props || {};
      const items = Array.isArray(p.items) ? p.items : [];
      return (
        '<aside class="fm-card fm-links"><div class="fm-card-title"><span data-edit="title">' + esc(p.title) + '</span><span class="fm-more">更多 ›</span></div>' +
        '<div class="fm-link-list">' + items.map(function (t, i) {
          return '<div class="fm-link-row" data-region="topic.' + i + '">' +
            '<b data-edit="items.' + i + '.title"' + fmWeightStyle(t.weight) + '>' + esc(t.title) + '</b>' +
            '<div class="fm-link-meta">' + fmTag(t.tag) + '<span data-edit="items.' + i + '.author">' + esc(t.author) + '</span>' +
            '<em data-edit="items.' + i + '.time">' + esc(t.time) + '</em></div></div>';
        }).join('') + '</div></aside>'
      );
    },
  });

  /* ---------- 面包屑 ---------- */
  def({
    type: 'forumCrumbs',
    sections: ['forum'],
    name: '面包屑',
    group: '论坛',
    width: 600,
    icon: ICON.sideNav,
    regions: function (node) {
      const items = (node && node.props && node.props.items) || [];
      return items.map(function (x, i) { return { key: 'crumb.' + i, label: x.text + '（跳转）' }; });
    },
    fields: [
      {
        key: 'items', label: '路径', type: 'list',
        itemDefaults: { text: '新路径' },
        itemFields: [{ key: 'text', label: '文字', type: 'text' }],
      },
    ],
    defaults: { items: [{ text: '论坛首页' }, { text: '最新发帖' }] },
    render(n) {
      const p = n.props || {};
      const items = Array.isArray(p.items) ? p.items : [];
      return (
        '<div class="fm-crumbs">' + items.map(function (c, i) {
          return '<span class="fm-crumb" data-region="crumb.' + i + '" data-edit="items.' + i + '.text">' + esc(c.text) + '</span>' +
            (i < items.length - 1 ? '<em>›</em>' : '');
        }).join('') + '</div>'
      );
    },
  });

  /* ---------- 最新发帖列表（工具栏 + 行 + 分页） ---------- */
  def({
    type: 'forumTopicList',
    sections: ['forum'],
    name: '最新发帖列表',
    group: '论坛',
    width: 600,
    icon: ICON.post,
    regions: function (node) {
      const items = (node && node.props && node.props.items) || [];
      return items.map(function (x, i) { return { key: 'topic.' + i, label: '帖子 ' + (i + 1) + '（进帖子页）' }; });
    },
    fields: [
      { key: 'filterLabel', label: '筛选标签', type: 'text' },
      { key: 'sortLatest', label: '最新排序文案', type: 'text' },
      { key: 'sortHot', label: '热门排序文案', type: 'text' },
      { key: 'pageCurrent', label: '当前页', type: 'text' },
      { key: 'pageTotal', label: '总页数', type: 'text' },
      {
        key: 'items', label: '帖子', type: 'list',
        itemDefaults: { title: '新帖子', weight: '400', tag: '新人贴', author: '匿名用户', replies: '0', views: '0', lastAuthor: '匿名用户', lastTime: '刚刚', pages: '', link: false, targetPage: '' },
        itemFields: [
          { key: 'title', label: '标题', type: 'text' },
          WEIGHT_FIELD,
          { key: 'tag', label: '标签', type: 'select', options: [
            { value: '新人贴', label: '新人贴' },
            { value: '热门', label: '热门' },
            { value: '恋爱', label: '恋爱' },
            { value: '二手', label: '二手' },
            { value: '打听', label: '打听' },
          ] },
          { key: 'author', label: '作者', type: 'text' },
          { key: 'replies', label: '回复数', type: 'text' },
          { key: 'views', label: '查看数', type: 'text' },
          { key: 'lastAuthor', label: '最后发表人', type: 'text' },
          { key: 'lastTime', label: '最后发表时间', type: 'text' },
          { key: 'pages', label: '页码（如 2 3，可空）', type: 'text' },
          { key: 'link', label: '可跳转', type: 'checkbox' },
          { key: 'targetPage', label: '跳转到', type: 'page' },
        ],
      },
    ],
    defaults: {
      filterLabel: '全部主题',
      sortLatest: '最新发帖',
      sortHot: '热门',
      pageCurrent: '1',
      pageTotal: '2',
      items: [],
    },
    render(n) {
      const p = n.props || {};
      const items = Array.isArray(p.items) ? p.items : [];
      return (
        '<section class="fm-card fm-topic-list">' +
        '<div class="fm-toolbar">' +
        '<label class="fm-filter"><span>主题</span><select class="fm-filter-select" aria-label="全部主题">' +
        '<option value="">' + esc(p.filterLabel || '全部主题') + '</option>' +
        ['新人贴', '热门', '恋爱', '二手', '打听'].map(function (t) {
          return '<option value="' + t + '">' + t + '</option>';
        }).join('') + '</select></label>' +
        '<div class="fm-sorts"><span class="fm-sort on" data-fm-sort="latest">' + esc(p.sortLatest || '最新发帖') + '</span>' +
        '<span class="fm-sort" data-fm-sort="hot">' + esc(p.sortHot || '热门') + '</span></div>' +
        '</div>' +
        '<div class="fm-topic-head"><span>图标</span><span>标题</span><span>作者</span><span>回复/查看</span><span>最后发表</span></div>' +
        '<div class="fm-topic-rows">' + items.map(function (t, i) {
          const pages = String(t.pages || '').trim();
          return '<div class="fm-topic" data-tag="' + esc(t.tag || '') + '" data-replies="' + Number(t.replies || 0) + '" data-order="' + i + '" data-region="topic.' + i + '">' +
            '<span class="fm-topic-icon">' + esc(String(t.tag || '文').slice(0, 1)) + '</span>' +
            '<span class="fm-topic-title"><b data-edit="items.' + i + '.title"' + fmWeightStyle(t.weight) + '>' + esc(t.title) + '</b>' +
            (t.link ? '<span class="fm-link-mark" title="可跳转">↗</span>' : '') +
            (t.tag ? fmTag(t.tag) : '') + (pages ? '<em class="fm-topic-pages">' + esc(pages) + '</em>' : '') + '</span>' +
            '<span class="fm-topic-author" data-edit="items.' + i + '.author">' + esc(t.author) + '</span>' +
            '<span class="fm-topic-stats"><b data-edit="items.' + i + '.replies">' + esc(t.replies) + '</b><em>/</em><span data-edit="items.' + i + '.views">' + esc(t.views) + '</span></span>' +
            '<span class="fm-topic-last"><b data-edit="items.' + i + '.lastAuthor">' + esc(t.lastAuthor) + '</b><em data-edit="items.' + i + '.lastTime">' + esc(t.lastTime) + '</em></span>' +
            '</div>';
        }).join('') +
        '<div class="fm-topic-empty" hidden>没有符合条件的帖子</div>' +
        '</div>' +
        '<div class="fm-pager"><span class="fm-pager-info">' + esc(p.pageCurrent || '1') + ' / ' + esc(p.pageTotal || '1') + ' 页</span>' +
        '<span class="fm-page">1</span><span class="fm-page">2</span><span class="fm-page next">下一页 ›</span></div>' +
        '</section>'
      );
    },
  });

  /* ---------- 帖子标题 ---------- */
  def({
    type: 'forumThreadTitle',
    sections: ['forum'],
    name: '帖子标题',
    group: '论坛',
    width: 600,
    icon: ICON.text,
    regions: [],
    fields: [
      { key: 'title', label: '标题', type: 'textarea' },
      WEIGHT_FIELD,
      { key: 'meta', label: '作者/时间/查看', type: 'text' },
    ],
    defaults: {
      title: '打群架时，你冲在第一个，你觉得喊什么口号最屌爆？',
      weight: '700',
      meta: '陈屿 发表于 2026-12-03 21:12 · 查看 5777',
    },
    render(n) {
      const p = n.props || {};
      return (
        '<div class="fm-thread-title-wrap">' +
        '<h1 class="fm-thread-title"' + fmWeightStyle(p.weight) + ' data-edit="title">' + esc(p.title) + '</h1>' +
        '<div class="fm-thread-meta" data-edit="meta">' + esc(p.meta) + '</div>' +
        '</div>'
      );
    },
  });

  /* ---------- 帖子工具条 ---------- */
  def({
    type: 'forumThreadBar',
    sections: ['forum'],
    name: '帖子工具条',
    group: '论坛',
    width: 600,
    icon: ICON.feedTabs,
    regions: [
      { key: 'post', label: '发帖' },
      { key: 'back', label: '返回列表' },
      { key: 'next', label: '下一页' },
    ],
    fields: [
      { key: 'postText', label: '发帖文案', type: 'text' },
      { key: 'backText', label: '返回文案', type: 'text' },
      { key: 'nextText', label: '下一页文案', type: 'text' },
      { key: 'pageInfo', label: '页码信息', type: 'text' },
    ],
    defaults: { postText: '发帖', backText: '◀ 返回列表', nextText: '下一页 ▶', pageInfo: '1 / 2 页' },
    render(n) {
      const p = n.props || {};
      return (
        '<div class="fm-threadbar">' +
        '<span class="fm-btn primary" data-region="post"><span data-edit="postText">' + esc(p.postText) + '</span></span>' +
        '<span class="fm-threadbar-right"><span class="fm-btn ghost" data-region="back"><span data-edit="backText">' + esc(p.backText) + '</span></span>' +
        '<span class="fm-pageinfo" data-edit="pageInfo">' + esc(p.pageInfo) + '</span>' +
        '<span class="fm-btn ghost" data-region="next"><span data-edit="nextText">' + esc(p.nextText) + '</span></span></span>' +
        '</div>'
      );
    },
  });

  /* ---------- 楼层 ---------- */
  def({
    type: 'forumFloor',
    sections: ['forum'],
    name: '楼层',
    group: '论坛',
    width: 600,
    icon: ICON.profile,
    regions: [
      { key: 'avatar', label: '头像（进个人资料）' },
      { key: 'reply', label: '回复' },
      { key: 'quote', label: '引用' },
    ],
    fields: [
      { key: 'no', label: '楼层号', type: 'text' },
      { key: 'host', label: '楼主', type: 'checkbox' },
      { key: 'avatar', label: '头像', type: 'image' },
      { key: 'author', label: '昵称', type: 'text' },
      { key: 'level', label: '等级', type: 'text' },
      { key: 'time', label: '时间', type: 'text' },
      { key: 'text', label: '正文', type: 'textarea' },
      WEIGHT_FIELD,
      { key: 'signature', label: '签名', type: 'text' },
      { key: 'quote', label: '引用内容（可空）', type: 'textarea' },
      { key: 'rewardText', label: '点头像/名字弹出的提示（留空不触发）', type: 'text' },
      { key: 'rewardPage', label: '提示按钮跳转到哪一页', type: 'page' },
    ],
    defaults: {
      no: '1', host: true, avatar: AV.lin, author: '陈屿', level: 'Lv.5', time: '2026-12-03 21:12',
      text: '打群架时，你冲在第一个，你觉的喊什么口号最屌爆。转',
      weight: '400', signature: '什么，口号', quote: '',
    },
    render(n) {
      const p = n.props || {};
      return (
        '<article class="fm-floor fm-card">' +
        '<aside class="fm-floor-side"><img class="fm-avatar" src="' + esc(p.avatar) + '" data-img="avatar" data-region="avatar"' + (p.rewardText ? ' data-reward="' + esc(p.rewardText) + '" data-reward-page="' + esc(p.rewardPage || '') + '"' : '') + ' alt="">' +
        '<b data-edit="author"' + (p.rewardText ? ' data-reward="' + esc(p.rewardText) + '" data-reward-page="' + esc(p.rewardPage || '') + '"' : '') + '>' + esc(p.author) + '</b><span class="fm-level" data-edit="level">' + esc(p.level) + '</span>' +
        (p.host ? '<span class="fm-host-badge">楼主</span>' : '') + '</aside>' +
        '<div class="fm-floor-main">' +
        '<div class="fm-floor-head"><span class="fm-floor-no"><em data-edit="no">' + esc(p.no) + '</em>楼</span>' +
        '<span class="fm-floor-time" data-edit="time">' + esc(p.time) + '</span></div>' +
        (p.quote ? '<div class="fm-floor-quote" data-edit="quote">' + nl2br(p.quote) + '</div>' : '') +
        '<div class="fm-floor-text" data-edit="text"' + fmWeightStyle(p.weight) + '>' + nl2br(p.text) + '</div>' +
        '<div class="fm-floor-sign" data-edit="signature">' + esc(p.signature) + '</div>' +
        '<div class="fm-floor-actions"><span data-region="reply">回复</span><span data-region="quote">引用</span></div>' +
        '</div></article>'
      );
    },
  });

  /* ---------- 回复框 ---------- */
  def({
    type: 'forumReplyBox',
    sections: ['forum'],
    name: '回复框',
    group: '论坛',
    width: 600,
    icon: ICON.comments,
    regions: [
      { key: 'submit', label: '发表回复' },
      { key: 'login', label: '登录' },
    ],
    fields: [
      { key: 'placeholder', label: '输入区提示', type: 'text' },
      { key: 'hint', label: '登录提示', type: 'text' },
      { key: 'loginText', label: '登录文案', type: 'text' },
      { key: 'submitText', label: '发表按钮', type: 'text' },
    ],
    defaults: {
      placeholder: '您需要登录后才可以回帖',
      hint: '您需要登录后才可以回帖',
      loginText: '登录',
      submitText: '发表回复',
    },
    render(n) {
      const p = n.props || {};
      return (
        '<section class="fm-card fm-reply">' +
        '<div class="fm-reply-toolbar"><span><b>B</b></span><span><i>A</i></span><span>🖼</span><span>🔗</span><span>❝</span><span>&lt;&gt;</span><span>😊</span><span class="fm-adv">高级模式</span></div>' +
        '<div class="fm-reply-input" data-edit="placeholder">' + esc(p.placeholder) + '</div>' +
        '<div class="fm-reply-foot"><span class="fm-reply-hint"><span data-edit="hint">' + esc(p.hint) + '</span> ' +
        '<b data-region="login" data-edit="loginText">' + esc(p.loginText) + '</b> | 立即注册</span>' +
        '<span class="fm-reply-submit" data-region="submit"><span data-edit="submitText">' + esc(p.submitText) + '</span></span></div>' +
        '</section>'
      );
    },
  });

  /* ---------- 论坛侧栏 ---------- */
  def({
    type: 'forumSide',
    sections: ['forum'],
    name: '论坛侧栏',
    group: '论坛',
    width: 220,
    icon: ICON.people,
    regions: function (node) {
      const items = (node && node.props && node.props.items) || [];
      return items.map(function (x, i) { return { key: 'related.' + i, label: '相关帖子 ' + (i + 1) }; });
    },
    fields: [
      { key: 'modName', label: '版主昵称', type: 'text' },
      { key: 'modNote', label: '版主说明', type: 'text' },
      { key: 'relatedTitle', label: '相关帖子标题', type: 'text' },
      {
        key: 'items', label: '相关帖子', type: 'list',
        itemDefaults: { title: '相关帖子' },
        itemFields: [{ key: 'title', label: '标题', type: 'text' }],
      },
    ],
    defaults: {
      modName: '江野',
      modNote: '版主 · 在线',
      relatedTitle: '相关帖子',
      items: [{ title: '二手吉他转让，九成新，价格可聊' }, { title: '恋爱求助：要不要在毕业前告白' }],
    },
    render(n) {
      const p = n.props || {};
      const items = Array.isArray(p.items) ? p.items : [];
      return (
        '<aside class="fm-side">' +
        (String(p.modName || '').trim()
          ? '<div class="fm-card fm-side-card"><div class="fm-card-title">版主</div>' +
            '<div class="fm-mod"><span class="fm-mod-avatar">江</span><b data-edit="modName">' + esc(p.modName) + '</b><em data-edit="modNote">' + esc(p.modNote) + '</em></div></div>'
          : '') +
        '<div class="fm-card fm-side-card"><div class="fm-card-title"><span data-edit="relatedTitle">' + esc(p.relatedTitle) + '</span></div>' +
        '<div class="fm-link-list">' + items.map(function (t, i) {
          return '<div class="fm-link-row slim" data-region="related.' + i + '"><b data-edit="items.' + i + '.title">' + esc(t.title) + '</b></div>';
        }).join('') + '</div></div></aside>'
      );
    },
  });

  /* ================= OO（oo 分区） ================= */

  /* ---------- OO 登录 ---------- */
  def({
    type: 'ooLogin',
    sections: ['oo'],
    name: 'OO 登录',
    group: 'OO',
    width: 420,
    x: 290,
    icon: ICON.profile,
    regions: [
      { key: 'login', label: '登录' },
      { key: 'phoneTab', label: '手机号登录（置灰）' },
      { key: 'forgot', label: '找回密码（置灰）' },
      { key: 'switch', label: '切换账号' },
      { key: 'useInitial', label: '初始账号一键进入' },
      { key: 'useTarget', label: '选择需要密码的账号' },
      { key: 'accClose', label: '关闭账号面板' },
      { key: 'terms', label: '服务协议' },
      { key: 'privacy', label: '隐私政策' },
    ],
    fields: [
      { key: 'brand', label: '标识', type: 'text' },
      { key: 'account', label: '要破解的账号', type: 'text' },
      { key: 'password', label: '要破解的密码', type: 'text' },
      { key: 'initialName', label: '初始账号显示名', type: 'text' },
      { key: 'targetName', label: '目标账号显示名', type: 'text' },
      { key: 'userPlaceholder', label: '账号占位', type: 'text' },
      { key: 'passPlaceholder', label: '密码占位', type: 'text' },
      { key: 'tabAccount', label: '账号登录文案', type: 'text' },
      { key: 'tabPhone', label: '手机号登录文案', type: 'text' },
      { key: 'forgot', label: '找回密码文案', type: 'text' },
      { key: 'autoLogin', label: '自动登录文案', type: 'text' },
      { key: 'remember', label: '记住密码文案', type: 'text' },
      { key: 'loginText', label: '登录按钮文案', type: 'text' },
      { key: 'agreement', label: '协议勾选文案', type: 'text' },
      { key: 'switchText', label: '切换账号文案', type: 'text' },
      { key: 'accountsTitle', label: '账号面板标题', type: 'text' },
      { key: 'initialLabel', label: '初始账号说明', type: 'text' },
      { key: 'targetLabel', label: '目标账号说明', type: 'text' },
      { key: 'enterText', label: '进入按钮', type: 'text' },
      { key: 'selectText', label: '选择按钮', type: 'text' },
    ],
    defaults: {
      brand: 'OO',
      account: '3302253187',
      password: '20030801dwtgqxzywl',
      initialName: '枯鹃野鹤。',
      targetName: '牧星者',
      userPlaceholder: '请输入OO号/QID/邮箱',
      passPlaceholder: '请输入OO密码',
      tabAccount: '账号登录',
      tabPhone: '手机号登录',
      forgot: '找回密码',
      autoLogin: '自动登录',
      remember: '记住密码',
      loginText: '登录',
      agreement: '已阅读并同意',
      switchText: '切换账号',
      accountsTitle: '选择账号',
      initialLabel: '初始账号 · 已记住',
      targetLabel: '需要密码',
      enterText: '进入',
      selectText: '选择',
    },
    render(n) {
      const p = n.props || {};
      return (
        '<section class="oo-login">' +
        '<div class="oo-login-brand" data-edit="brand">' + esc(p.brand) + '</div>' +
        '<div class="oo-login-tabs"><span class="on" data-edit="tabAccount">' + esc(p.tabAccount) + '</span>' +
        '<span class="off" data-region="phoneTab" data-edit="tabPhone">' + esc(p.tabPhone) + '</span></div>' +
        '<div class="oo-switch-row"><span class="oo-switch" data-region="switch"><span data-edit="switchText">' + esc(p.switchText) + '</span> ›</span></div>' +
        '<div class="oo-field"><span class="oo-field-ico">👤</span><input class="oo-user" type="text" autocomplete="off" placeholder="' + esc(p.userPlaceholder) + '"><span class="oo-field-arrow">▾</span></div>' +
        '<div class="oo-field"><span class="oo-field-ico">🔒</span><input class="oo-pass" type="password" autocomplete="off" placeholder="' + esc(p.passPlaceholder) + '">' +
        '<button type="button" class="pw-eye" data-pw-eye="oo-pass" aria-label="显示密码" aria-pressed="false"><span class="pw-eye-ico" aria-hidden="true">👁</span><span data-pw-eye-label>显示</span></button>' +
        '<span class="oo-forgot off" data-region="forgot" data-edit="forgot">' + esc(p.forgot) + '</span></div>' +
        '<div class="oo-login-opts"><span class="oo-opt off"><i></i><em data-edit="autoLogin">' + esc(p.autoLogin) + '</em></span>' +
        '<span class="oo-opt on"><i>✓</i><em data-edit="remember">' + esc(p.remember) + '</em></span></div>' +
        '<div class="oo-login-btn" data-region="login"><span data-edit="loginText">' + esc(p.loginText) + '</span></div>' +
        '<div class="oo-agree on" role="checkbox" aria-checked="true"><i>✓</i><span data-edit="agreement">' + esc(p.agreement) + '</span> ' +
        '<b data-region="terms">服务协议</b> 和 <b data-region="privacy">隐私政策</b></div>' +
        '<div class="oo-accounts" data-panel="accounts" hidden>' +
        '<div class="oo-acc-head"><b data-edit="accountsTitle">' + esc(p.accountsTitle) + '</b><span data-region="accClose">×</span></div>' +
        '<div class="oo-acc-row" data-region="useInitial"><span class="oo-acc-ava">夜</span>' +
        '<div class="oo-acc-text"><b data-edit="initialName">' + esc(p.initialName) + '</b><em data-edit="initialLabel">' + esc(p.initialLabel) + '</em></div>' +
        '<span class="oo-acc-go" data-edit="enterText">' + esc(p.enterText) + '</span></div>' +
        '<div class="oo-acc-row" data-region="useTarget"><span class="oo-acc-ava blue">33</span>' +
        '<div class="oo-acc-text"><b data-edit="account">' + esc(p.account) + '</b><em data-edit="targetLabel">' + esc(p.targetLabel) + '</em></div>' +
        '<span class="oo-acc-go" data-edit="selectText">' + esc(p.selectText) + '</span></div>' +
        '</div>' +
        '</section>'
      );
    },
  });

  /* ---------- OO 标题栏 ---------- */
  def({
    type: 'ooTitlebar',
    sections: ['oo'],
    name: 'OO 标题栏',
    group: 'OO',
    width: 1000,
    icon: ICON.header,
    regions: [
      { key: 'avatar', label: '当前用户' },
      { key: 'home', label: '回消息（群聊页用）' },
      { key: 'logout', label: '退出登录' },
      { key: 'win.min', label: '最小化' },
      { key: 'win.max', label: '最大化' },
      { key: 'win.close', label: '关闭' },
    ],
    fields: [
      { key: 'brand', label: '标识', type: 'text' },
      { key: 'title', label: '标题', type: 'text' },
      { key: 'user', label: '当前用户', type: 'text' },
      { key: 'status', label: '状态', type: 'text' },
      { key: 'homeText', label: '消息按钮文案（留空隐藏）', type: 'text' },
      { key: 'logoutText', label: '退出文案', type: 'text' },
    ],
    defaults: { brand: 'OO', title: '桌面版', user: '枯鹃野鹤。', status: '在线', homeText: '', logoutText: '退出' },
    render(n) {
      const p = n.props || {};
      return (
        '<header class="oo-titlebar">' +
        '<div class="oo-tb-left">' +
        (String(p.homeText || '').trim()
          ? '<span class="oo-tb-nav oo-tb-home" data-region="home"><span data-edit="homeText">' + esc(p.homeText) + '</span></span>'
          : '') +
        '<span class="oo-tb-mark" data-edit="brand">' + esc(p.brand) + '</span>' +
        '<b data-edit="title">' + esc(p.title) + '</b></div>' +
        '<div class="oo-tb-right"><span class="oo-tb-user" data-region="avatar"><i></i><span data-edit="user">' + esc(p.user) + '</span>' +
        '<em data-edit="status">' + esc(p.status) + '</em></span>' +
        '<span class="oo-tb-logout" data-region="logout"><span data-edit="logoutText">' + esc(p.logoutText) + '</span></span>' +
        '<span class="oo-win-btns"><span data-region="win.min">—</span><span data-region="win.max">□</span><span class="close" data-region="win.close">×</span></span></div>' +
        '</header>'
      );
    },
  });

  /* ---------- OO 聊天窗（含历史消息弹层） ---------- */
  def({
    type: 'ooChat',
    sections: ['oo'],
    name: 'OO 聊天窗',
    group: 'OO',
    width: 620,
    x: 0,
    y: 48,
    icon: ICON.comments,
    regions: [
      { key: 'call', label: '语音通话' },
      { key: 'video', label: '视频通话' },
      { key: 'history', label: '历史消息（展开/收起）' },
      { key: 'historyClose', label: '关闭历史消息' },
      { key: 'more', label: '更多' },
      { key: 'send', label: '发送' },
      { key: 'close', label: '关闭' },
    ],
    fields: [
      { key: 'title', label: '会话对象', type: 'text' },
      { key: 'myAvatar', label: '我的头像', type: 'image' },
      { key: 'friendAvatar', label: '对方头像', type: 'image' },
      { key: 'inputPlaceholder', label: '输入区提示', type: 'text' },
      { key: 'sendText', label: '发送按钮', type: 'text' },
      { key: 'closeText', label: '关闭按钮', type: 'text' },
      { key: 'historyTitle', label: '历史面板标题', type: 'text' },
      { key: 'historySearch', label: '历史搜索占位', type: 'text' },
      { key: 'dateLabel', label: '日期筛选标签', type: 'text' },
      {
        key: 'items', label: '消息', type: 'list',
        itemDefaults: { kind: 'text', side: 'other', name: '牧星者', time: '16:33', text: '写点什么……', image: '', fileName: '', fileMeta: '' },
        itemFields: [
          { key: 'kind', label: '类型', type: 'select', options: [
            { value: 'time', label: '时间分隔' },
            { value: 'text', label: '文字' },
            { value: 'image', label: '图片' },
            { value: 'file', label: '文件' },
          ] },
          { key: 'side', label: '方向', type: 'select', options: [
            { value: 'other', label: '对方' },
            { value: 'me', label: '我' },
          ] },
          { key: 'time', label: '时间', type: 'text' },
          { key: 'text', label: '文字', type: 'textarea', rich: true },
          { key: 'image', label: '图片', type: 'image' },
          { key: 'fileName', label: '文件名', type: 'text' },
          { key: 'fileMeta', label: '文件信息', type: 'text' },
        ],
      },
      {
        key: 'history', label: '历史消息（按日期）', type: 'list',
        itemDefaults: { date: '2026/11/16', items: [] },
        itemFields: [
          { key: 'date', label: '日期', type: 'text' },
          {
            key: 'items', label: '当天消息', type: 'list',
            itemDefaults: { time: '16:33', name: '牧星者', text: '历史消息' },
            itemFields: [
              { key: 'time', label: '时间', type: 'text' },
              { key: 'name', label: '昵称', type: 'text' },
              { key: 'text', label: '内容', type: 'textarea', rich: true },
            ],
          },
        ],
      },
    ],
    defaults: {
      title: '牧星者',
      myAvatar: AV.lin,
      friendAvatar: AV.zhou,
      inputPlaceholder: '按住 Win + Alt，使用语音输入文字',
      sendText: '发送',
      closeText: '关闭',
      historyTitle: '牧星者',
      historySearch: '搜索',
      dateLabel: '发送日期',
      items: [
        { kind: 'time', side: 'other', name: '', time: '2026/11/16 16:33', text: '', image: '', fileName: '', fileMeta: '' },
        { kind: 'image', side: 'me', name: '我', time: '16:33', text: '', image: cover('OO 图片 · 柑橘', '#e8a33d', '#5c8a3a'), fileName: 'IMG20261114212929.jpg', fileMeta: '10.41 MB 已过期' },
        { kind: 'text', side: 'other', name: '牧星者', time: '16:33', text: '理由', image: '', fileName: '', fileMeta: '' },
        { kind: 'text', side: 'other', name: '牧星者', time: '16:33', text: '理由', image: '', fileName: '', fileMeta: '' },
        { kind: 'text', side: 'other', name: '牧星者', time: '16:34', text: '测试', image: '', fileName: '', fileMeta: '' },
      ],
      history: [
        { date: '2026/11/16', items: [
          { time: '16:36', name: '牧星者', text: '测试' },
          { time: '16:33', name: '牧星者', text: '理由' },
          { time: '16:33', name: '牧星者', text: '理由' },
        ] },
        { date: '2026/11/15', items: [
          { time: '03:44', name: '枯鹃野鹤。', text: '柑橘收到了，谢谢。' },
        ] },
      ],
    },
    render(n) {
      const p = n.props || {};
      const items = Array.isArray(p.items) ? p.items : [];
      const history = Array.isArray(p.history) ? p.history : [];
      const dates = history.map(function (g) { return g.date; }).filter(Boolean);
      return (
        '<section class="oo-chat">' +
        '<div class="oo-chat-head"><b data-edit="title">' + esc(p.title) + '</b>' +
        '<div class="oo-chat-tools"><span data-region="call">📞</span><span data-region="video">▣</span>' +
        '<span class="oo-clock" data-region="history" title="消息记录">🕘</span><span data-region="more">⋯</span></div></div>' +
        '<div class="oo-msg-area">' + items.map(function (m, i) {
          const k = 'items.' + i;
          if (m.kind === 'time') return '<div class="oo-time" data-edit="' + k + '.time">' + esc(m.time) + '</div>';
          const ava = m.side === 'me' ? p.myAvatar : p.friendAvatar;
          const body = m.kind === 'image'
            ? '<div class="oo-file"><img class="oo-file-img" src="' + esc(m.image) + '" data-img="' + k + '.image" alt="">' +
              '<b data-edit="' + k + '.fileName">' + esc(m.fileName) + '</b><em data-edit="' + k + '.fileMeta">' + esc(m.fileMeta) + '</em>' +
              '<span class="oo-flash">OO闪传</span></div>'
            : m.kind === 'file'
              ? '<div class="oo-file plain"><span class="oo-file-ico">📄</span><b data-edit="' + k + '.fileName">' + esc(m.fileName) + '</b>' +
                '<em data-edit="' + k + '.fileMeta">' + esc(m.fileMeta) + '</em></div>'
              : '<div class="oo-bubble' + (m.textFormat === 'html' ? ' is-rich' : '') + '" data-edit="' + k + '.text">' + richTextHTML(m.text, m.textFormat) + '</div>';
          return '<div class="oo-msg' + (m.side === 'me' ? ' me' : '') + '">' +
            '<img class="oo-ava" src="' + esc(ava) + '" alt="">' +
            '<div class="oo-msg-body">' + body + '</div></div>';
        }).join('') + '</div>' +
        '<div class="oo-editor"><div class="oo-editor-bar"><span>😊</span><span>✂</span><span>📁</span><span>🖼</span><span>📷</span><span>🎤</span>' +
        '<span class="oo-clock" data-region="history" title="消息记录">🕘</span></div>' +
        '<div class="oo-input" data-edit="inputPlaceholder">' + esc(p.inputPlaceholder) + '</div>' +
        '<div class="oo-send-row"><span class="oo-btn ghost" data-region="close"><span data-edit="closeText">' + esc(p.closeText) + '</span></span>' +
        '<span class="oo-btn primary" data-region="send"><span data-edit="sendText">' + esc(p.sendText) + '</span></span></div></div>' +
        '<div class="oo-history" data-panel="history" hidden>' +
        '<div class="oo-h-head"><b data-edit="historyTitle">' + esc(p.historyTitle) + '</b><span class="oo-h-close" data-region="historyClose">×</span></div>' +
        '<div class="oo-h-tabs"><span class="on">全部</span><span>图片视频</span><span>表情</span><span>文件</span><span>链接</span></div>' +
        '<div class="oo-h-search">🔍 <input class="oo-h-search-input" type="search" placeholder="' + esc(p.historySearch || '搜索群消息') + '"></div>' +
        '<div class="oo-h-filter"><span data-edit="dateLabel">' + esc(p.dateLabel) + '</span>' +
        '<select class="oo-date-select"><option value="">全部日期</option>' +
        dates.map(function (d) { return '<option value="' + esc(d) + '">' + esc(d) + '</option>'; }).join('') + '</select></div>' +
        '<div class="oo-h-days">' + history.map(function (g, gi) {
          return '<div class="oo-day" data-date="' + esc(g.date) + '"><b data-edit="history.' + gi + '.date">' + esc(g.date) + '</b>' +
            (Array.isArray(g.items) ? g.items : []).map(function (h, hi) {
              return '<div class="oo-h-msg"><img class="oo-ava sm" src="' + esc(p.friendAvatar) + '" alt="">' +
                '<div><span data-edit="history.' + gi + '.items.' + hi + '.name">' + esc(h.name) + '</span>' +
                '<em data-edit="history.' + gi + '.items.' + hi + '.time">' + esc(h.time) + '</em>' +
                '<div class="oo-h-text' + (h.textFormat === 'html' ? ' is-rich' : '') + '" data-edit="history.' + gi + '.items.' + hi + '.text">' + richTextHTML(h.text, h.textFormat) + '</div></div></div>';
            }).join('') + '</div>';
        }).join('') + '<div class="oo-h-empty" hidden>没有找到相关消息</div></div></div>' +
        '</section>'
      );
    },
  });

  /* ---------- OO 联系人栏 ---------- */
  def({
    type: 'ooContacts',
    sections: ['oo'],
    name: 'OO 联系人栏',
    group: 'OO',
    width: 380,
    x: 620,
    y: 48,
    icon: ICON.people,
    regions: function (node) {
      const items = (node && node.props && node.props.items) || [];
      return [
        { key: 'me', label: '我的资料' },
        { key: 'search', label: '搜索' },
      ].concat(items.map(function (x, i) { return { key: 'conv.' + i, label: '会话：' + (x.name || '会话 ' + (i + 1)) }; }));
    },
    fields: [
      { key: 'account', label: '账号标识（同账号同步）', type: 'text' },
      { key: 'meName', label: '我的昵称', type: 'text' },
      { key: 'meSign', label: '我的签名', type: 'text' },
      { key: 'meAvatar', label: '我的头像', type: 'image' },
      { key: 'searchPlaceholder', label: '搜索占位', type: 'text' },
      {
        key: 'items', label: '会话列表', type: 'list',
        itemDefaults: { avatar: AV.anon, name: '新会话', preview: '暂无消息', time: '刚刚', badge: '' },
        itemFields: [
          { key: 'avatar', label: '头像', type: 'image' },
          { key: 'name', label: '昵称', type: 'text' },
          { key: 'preview', label: '最后一条', type: 'text' },
          { key: 'time', label: '时间', type: 'text' },
          { key: 'badge', label: '未读角标', type: 'text' },
        ],
      },
    ],
    defaults: {
      account: 'chujuan',
      meName: '枯鹃野鹤。',
      meSign: '无病呻吟是苦口良药 一口饮下',
      meAvatar: AV.night,
      searchPlaceholder: '搜索',
      items: [
        { avatar: AV.zhou, name: '牧星者', preview: '测试', time: '11/16', badge: '51' },
        { avatar: avatar('捕', '#e7f1fd', '#2f80d8'), name: '捕梦网筹备组', preview: '牧星者：分轨 v3 传群文件了', time: '昨天', badge: '12' },
        { avatar: avatar('三', '#fff3bf', '#c08a1e'), name: '高三（3）班 · 毕业前夜', preview: '班长 陈遇：周六晚七点，老地方', time: '11/30', badge: '3' },
        { avatar: avatar('动', '#e5dbff', '#7a5cc4'), name: '南城大学 · 动画社', preview: '社长 沈砚：招新短片还差一组手部镜头', time: '11/28', badge: '' },
        { avatar: AV.lin, name: 'I AM-调-4.1可以做到吗', preview: '枯鹃野鹤。：[动画表情]', time: '01/29', badge: '' },
        { avatar: AV.gua, name: '心九·Sp.新春-除夜有怀…', preview: '【曲】Dizzy_TC3：[动画表情]', time: '2025/11/24', badge: '' },
      ],
    },
    render(n) {
      const p = n.props || {};
      const items = Array.isArray(p.items) ? p.items : [];
      return (
        '<aside class="oo-contacts' + (n.w && n.w < 320 ? ' oo-contacts-narrow' : '') + '">' +
        '<div class="oo-me"><img class="oo-me-ava" src="' + esc(p.meAvatar) + '" data-img="meAvatar" data-region="me" alt="">' +
        '<div class="oo-me-text"><b data-edit="meName">' + esc(p.meName) + '</b><span data-edit="meSign">' + esc(p.meSign) + '</span></div>' +
        '<span class="oo-me-more">⋯</span></div>' +
        '<div class="oo-search" data-region="search">🔍 <span data-edit="searchPlaceholder">' + esc(p.searchPlaceholder) + '</span></div>' +
        '<div class="oo-contact-tabs"><span class="on">消息</span><span>联系人</span><span>收藏</span><span>文件</span></div>' +
        '<div class="oo-convs">' + items.map(function (c, i) {
          return '<div class="oo-conv" data-region="conv.' + i + '">' +
            '<img class="oo-conv-ava" src="' + esc(c.avatar) + '" data-img="items.' + i + '.avatar" alt="">' +
            '<div class="oo-conv-body"><b data-edit="items.' + i + '.name">' + esc(c.name) + '</b>' +
            '<span data-edit="items.' + i + '.preview">' + esc(c.preview) + '</span></div>' +
            '<div class="oo-conv-meta"><em data-edit="items.' + i + '.time">' + esc(c.time) + '</em>' +
            (c.badge ? '<i data-edit="items.' + i + '.badge">' + esc(c.badge) + '</i>' : '') + '</div></div>';
        }).join('') + '</div>' +
        '<div class="oo-cfoot"><span>☰</span></div>' +
        '</aside>'
      );
    },
  });

  /* ---------- OO 群聊窗（含群公告与历史消息） ---------- */
  def({
    type: 'ooGroupChat',
    sections: ['oo'],
    name: 'OO 群聊',
    group: 'OO',
    width: 620,
    x: 0,
    y: 48,
    icon: ICON.comments,
    regions: [
      { key: 'announce', label: '群公告（展开/收起）' },
      { key: 'members', label: '群成员（展开/收起抽屉）' },
      { key: 'history', label: '历史消息（展开/收起）' },
      { key: 'historyClose', label: '关闭历史消息' },
      { key: 'more', label: '更多' },
      { key: 'send', label: '发送' },
      { key: 'close', label: '关闭群聊' },
    ],
    fields: [
      { key: 'title', label: '群名称', type: 'text' },
      { key: 'groupNo', label: '群号', type: 'text' },
      { key: 'memberCount', label: '成员数', type: 'text' },
      { key: 'announce', label: '群公告', type: 'textarea' },
      { key: 'myAvatar', label: '我的头像', type: 'image' },
      { key: 'inputPlaceholder', label: '输入区提示', type: 'text' },
      { key: 'sendText', label: '发送按钮', type: 'text' },
      { key: 'closeText', label: '关闭按钮', type: 'text' },
      { key: 'historyTitle', label: '历史面板标题', type: 'text' },
      { key: 'historySearch', label: '历史搜索占位', type: 'text' },
      { key: 'dateLabel', label: '日期筛选标签', type: 'text' },
      {
        key: 'items', label: '群消息', type: 'list',
        itemDefaults: { kind: 'text', side: 'other', name: '群成员', role: '', time: '16:33', text: '写点什么……', image: '', fileName: '', fileMeta: '' },
        itemFields: [
          { key: 'kind', label: '类型', type: 'select', options: [
            { value: 'time', label: '时间分隔' },
            { value: 'text', label: '文字' },
            { value: 'image', label: '图片' },
            { value: 'file', label: '文件' },
          ] },
          { key: 'side', label: '方向', type: 'select', options: [
            { value: 'other', label: '他人' },
            { value: 'me', label: '我' },
          ] },
          { key: 'name', label: '发言人', type: 'text' },
          { key: 'role', label: '身份标签（群主/管理员）', type: 'text' },
          { key: 'time', label: '时间', type: 'text' },
          { key: 'text', label: '文字', type: 'textarea', rich: true },
          { key: 'image', label: '图片', type: 'image' },
          { key: 'fileName', label: '文件名', type: 'text' },
          { key: 'fileMeta', label: '文件信息', type: 'text' },
        ],
      },
      {
        key: 'history', label: '历史消息（按日期）', type: 'list',
        itemDefaults: { date: '2026/11/16', items: [] },
        itemFields: [
          { key: 'date', label: '日期', type: 'text' },
          {
            key: 'items', label: '当天消息', type: 'list',
            itemDefaults: { time: '16:33', name: '群成员', text: '历史消息' },
            itemFields: [
              { key: 'time', label: '时间', type: 'text' },
              { key: 'name', label: '昵称', type: 'text' },
              { key: 'text', label: '内容', type: 'textarea', rich: true },
            ],
          },
        ],
      },
    ],
    defaults: {
      title: '捕梦网筹备组',
      groupNo: '810293741',
      memberCount: '37',
      announce: '明晚 20:00 排练《捕梦网》副歌，带谱子和水；迟到罚唱一首。',
      myAvatar: AV.night,
      inputPlaceholder: '发送消息，@群成员',
      sendText: '发送',
      closeText: '关闭',
      historyTitle: '捕梦网筹备组 · 消息记录',
      historySearch: '搜索群消息',
      dateLabel: '发送日期',
      items: [
        { kind: 'time', side: 'other', name: '', role: '', time: '2026/11/16 15:40', text: '', image: '', fileName: '', fileMeta: '' },
        { kind: 'file', side: 'other', name: '牧星者', role: '群主', time: '15:41', text: '', image: '', fileName: '捕梦网_分轨_v3.zip', fileMeta: '82.4 MB · 已上传群文件' },
        { kind: 'text', side: 'other', name: '林晚', role: '', time: '15:43', text: '副歌第二遍的人声我重录了，气口改短了一点。', image: '', fileName: '', fileMeta: '' },
        { kind: 'text', side: 'other', name: '咖啡不加糖', role: '管理员', time: '15:45', text: '收到，键盘那条我今晚补。', image: '', fileName: '', fileMeta: '' },
        { kind: 'text', side: 'me', name: '枯鹃野鹤。', role: '', time: '15:47', text: '我明晚带监听过去，顺便把鼓的返送调一下。', image: '', fileName: '', fileMeta: '' },
        { kind: 'text', side: 'other', name: '阿梧', role: '', time: '15:52', text: '海报初稿要不要先看一眼？明天就要定稿了。', image: '', fileName: '', fileMeta: '' },
        { kind: 'image', side: 'other', name: '阿梧', role: '', time: '15:52', text: '', image: cover('群图片 · 海报初稿', '#2b2f45', '#6b4f8a'), fileName: '海报初稿_v2.jpg', fileMeta: '1.8 MB' },
        { kind: 'time', side: 'other', name: '', role: '', time: '2026/11/15 23:10', text: '', image: '', fileName: '', fileMeta: '' },
        { kind: 'text', side: 'other', name: '牧星者', role: '群主', time: '23:10', text: '今天先到这。明天 20:00，老地方，别迟到。', image: '', fileName: '', fileMeta: '' },
        { kind: 'text', side: 'me', name: '枯鹃野鹤。', role: '', time: '23:12', text: '晚安。', image: '', fileName: '', fileMeta: '' },
      ],
      history: [
        { date: '2026/11/16', items: [
          { time: '15:52', name: '阿梧', text: '海报初稿要不要先看一眼？' },
          { time: '15:47', name: '枯鹃野鹤。', text: '我明晚带监听过去。' },
          { time: '15:41', name: '牧星者', text: '分轨 v3 传群文件了。' },
        ] },
        { date: '2026/11/15', items: [
          { time: '23:10', name: '牧星者', text: '明天 20:00，老地方。' },
        ] },
        { date: '2026/11/14', items: [
          { time: '21:05', name: '林晚', text: '主歌的弦乐先按这版走。' },
          { time: '21:02', name: '咖啡不加糖', text: '好，我记一下 BPM。' },
        ] },
      ],
    },
    render(n) {
      const p = n.props || {};
      const items = Array.isArray(p.items) ? p.items : [];
      const history = Array.isArray(p.history) ? p.history : [];
      const dates = history.map(function (g) { return g.date; }).filter(Boolean);
      return (
        '<section class="oo-chat oo-gchat">' +
        '<div class="oo-chat-head"><div class="oo-gchat-title"><b data-edit="title">' + esc(p.title) + '</b>' +
        '<em data-edit="memberCount">' + esc(p.memberCount) + ' 人</em>' +
        '<span class="oo-gchat-no">群号 <span data-edit="groupNo">' + esc(p.groupNo) + '</span></span></div>' +
        '<div class="oo-chat-tools"><span data-region="members" title="群成员">👥</span><span data-region="announce" title="群公告">📢</span>' +
        '<span class="oo-clock" data-region="history" title="消息记录">🕘</span><span data-region="more">⋯</span></div></div>' +
        '<div class="oo-gannounce" data-panel="announce" hidden><b>群公告</b><p data-edit="announce">' + nl2br(p.announce) + '</p></div>' +
        '<div class="oo-msg-area">' + items.map(function (m, i) {
          const k = 'items.' + i;
          if (m.kind === 'time') return '<div class="oo-time" data-edit="' + k + '.time">' + esc(m.time) + '</div>';
          const ava = m.side === 'me' ? p.myAvatar : avatar(String(m.name || '群').slice(0, 1), '#e7f1fd', '#2f80d8');
          const nameLine = '<span class="oo-gname"><span data-edit="' + k + '.name">' + esc(m.name) + '</span>' +
            (m.role ? '<em class="oo-grole" data-edit="' + k + '.role">' + esc(m.role) + '</em>' : '') + '</span>';
          const body = m.kind === 'image'
            ? '<div class="oo-file"><img class="oo-file-img" src="' + esc(m.image) + '" data-img="' + k + '.image" alt="">' +
              '<b data-edit="' + k + '.fileName">' + esc(m.fileName) + '</b><em data-edit="' + k + '.fileMeta">' + esc(m.fileMeta) + '</em></div>'
            : m.kind === 'file'
              ? '<div class="oo-file plain"><span class="oo-file-ico">📄</span><b data-edit="' + k + '.fileName">' + esc(m.fileName) + '</b>' +
                '<em data-edit="' + k + '.fileMeta">' + esc(m.fileMeta) + '</em></div>'
              : '<div class="oo-bubble' + (m.textFormat === 'html' ? ' is-rich' : '') + '" data-edit="' + k + '.text">' + richTextHTML(m.text, m.textFormat) + '</div>';
          return '<div class="oo-msg' + (m.side === 'me' ? ' me' : '') + '">' +
            '<img class="oo-ava" src="' + esc(ava) + '" alt="">' +
            '<div class="oo-msg-body">' + nameLine + body + '</div></div>';
        }).join('') + '</div>' +
        '<div class="oo-editor"><div class="oo-editor-bar"><span>😊</span><span>✂</span><span>📁</span><span>🖼</span><span>📷</span><span>🎤</span>' +
        '<span class="oo-clock" data-region="history" title="消息记录">🕘</span></div>' +
        '<div class="oo-input" data-edit="inputPlaceholder">' + esc(p.inputPlaceholder) + '</div>' +
        '<div class="oo-send-row"><span class="oo-btn ghost" data-region="close"><span data-edit="closeText">' + esc(p.closeText) + '</span></span>' +
        '<span class="oo-btn primary" data-region="send"><span data-edit="sendText">' + esc(p.sendText) + '</span></span></div></div>' +
        '<div class="oo-history" data-panel="history" hidden>' +
        '<div class="oo-h-head"><b data-edit="historyTitle">' + esc(p.historyTitle) + '</b><span class="oo-h-close" data-region="historyClose">×</span></div>' +
        '<div class="oo-h-tabs"><span class="on">全部</span><span>图片视频</span><span>表情</span><span>文件</span><span>链接</span></div>' +
        '<div class="oo-h-search">🔍 <input class="oo-h-search-input" type="search" placeholder="' + esc(p.historySearch || '搜索群消息') + '"></div>' +
        '<div class="oo-h-filter"><span data-edit="dateLabel">' + esc(p.dateLabel) + '</span>' +
        '<select class="oo-date-select"><option value="">全部日期</option>' +
        dates.map(function (d) { return '<option value="' + esc(d) + '">' + esc(d) + '</option>'; }).join('') + '</select></div>' +
        '<div class="oo-h-days">' + history.map(function (g, gi) {
          return '<div class="oo-day" data-date="' + esc(g.date) + '"><b data-edit="history.' + gi + '.date">' + esc(g.date) + '</b>' +
            (Array.isArray(g.items) ? g.items : []).map(function (h, hi) {
              return '<div class="oo-h-msg"><span class="oo-h-ava">' + esc(String(h.name || '群').slice(0, 1)) + '</span>' +
                '<div><span data-edit="history.' + gi + '.items.' + hi + '.name">' + esc(h.name) + '</span>' +
                '<em data-edit="history.' + gi + '.items.' + hi + '.time">' + esc(h.time) + '</em>' +
                '<div class="oo-h-text' + (h.textFormat === 'html' ? ' is-rich' : '') + '" data-edit="history.' + gi + '.items.' + hi + '.text">' + richTextHTML(h.text, h.textFormat) + '</div></div></div>';
            }).join('') + '</div>';
        }).join('') + '<div class="oo-h-empty" hidden>没有找到相关消息</div></div></div>' +
        '</section>'
      );
    },
  });

  /* ---------- OO 群成员栏 ---------- */
  def({
    type: 'ooGroupMembers',
    sections: ['oo'],
    name: 'OO 群成员栏',
    group: 'OO',
    width: 380,
    x: 620,
    y: 48,
    icon: ICON.people,
    regions: function (node) {
      const list = (node && node.props && node.props.members) || [];
      return [{ key: 'all', label: '查看全部成员' }, { key: 'announce', label: '群公告' }].concat(
        list.map(function (m, i) { return { key: 'member.' + i, label: '成员：' + (m.name || '成员 ' + (i + 1)) }; })
      );
    },
    fields: [
      { key: 'groupAvatar', label: '群头像', type: 'image' },
      { key: 'groupName', label: '群名称', type: 'text' },
      { key: 'groupNo', label: '群号', type: 'text' },
      { key: 'count', label: '成员数', type: 'text' },
      { key: 'intro', label: '群简介', type: 'textarea' },
      { key: 'announce', label: '群公告', type: 'textarea' },
      { key: 'allText', label: '全部成员文案', type: 'text' },
      {
        key: 'members', label: '成员列表', type: 'list',
        itemDefaults: { avatar: avatar('员', '#e7f1fd', '#2f80d8'), name: '新成员', role: '', sign: '' },
        itemFields: [
          { key: 'avatar', label: '头像', type: 'image' },
          { key: 'name', label: '昵称', type: 'text' },
          { key: 'role', label: '身份（群主/管理员）', type: 'text' },
          { key: 'sign', label: '签名', type: 'text' },
        ],
      },
    ],
    defaults: {
      groupAvatar: avatar('捕', '#e7f1fd', '#2f80d8'),
      groupName: '捕梦网筹备组',
      groupNo: '810293741',
      count: '37',
      intro: '《捕梦网》制作组内部群：排练、分轨、海报与物料都在这里。',
      announce: '明晚 20:00 排练《捕梦网》副歌，带谱子和水；迟到罚唱一首。',
      allText: '查看全部 37 人',
      members: [
        { avatar: avatar('星', '#d3f9d8', '#4ea35f'), name: '牧星者', role: '群主', sign: '把梦做完再醒' },
        { avatar: AV.lin, name: '林晚', role: '', sign: '谱子还在改' },
        { avatar: avatar('咖', '#fff3bf', '#c08a1e'), name: '咖啡不加糖', role: '管理员', sign: '今天也在补键盘' },
        { avatar: AV.night, name: '枯鹃野鹤。', role: '', sign: '无病呻吟是苦口良药' },
        { avatar: avatar('梧', '#e5dbff', '#7a5cc4'), name: '阿梧', role: '', sign: '海报第一稿' },
        { avatar: avatar('半', '#ffe3e3', '#c0392b'), name: '半夏', role: '', sign: '贝斯手，勿扰' },
        { avatar: avatar('迟', '#e7f1fd', '#2f80d8'), name: '迟到的风', role: '', sign: '鼓组调音中' },
        { avatar: avatar('N', '#edf2f7', '#5c6b7a'), name: '键盘手N', role: '', sign: '弦乐铺底' },
      ],
    },
    render(n) {
      const p = n.props || {};
      const list = Array.isArray(p.members) ? p.members : [];
      return (
        '<aside class="oo-group-members">' +
        '<div class="oo-gm-card"><img class="oo-gm-ava" src="' + esc(p.groupAvatar) + '" data-img="groupAvatar" alt="">' +
        '<b data-edit="groupName">' + esc(p.groupName) + '</b>' +
        '<span>群号 <span data-edit="groupNo">' + esc(p.groupNo) + '</span> · <span data-edit="count">' + esc(p.count) + '</span> 人</span>' +
        '<p data-edit="intro">' + nl2br(p.intro) + '</p></div>' +
        '<div class="oo-gm-sec"><div class="oo-gm-title"><b>群公告</b><span data-region="announce">查看</span></div>' +
        '<p class="oo-gm-announce" data-edit="announce">' + nl2br(p.announce) + '</p></div>' +
        '<div class="oo-gm-sec"><div class="oo-gm-title"><b>群成员</b><span data-region="all"><span data-edit="allText">' + esc(p.allText) + '</span></span></div>' +
        '<div class="oo-gm-rows">' + list.map(function (m, i) {
          return '<div class="oo-gm-row" data-region="member.' + i + '">' +
            '<img src="' + esc(m.avatar) + '" data-img="members.' + i + '.avatar" alt="">' +
            '<div><b data-edit="members.' + i + '.name">' + esc(m.name) + '</b>' +
            '<span data-edit="members.' + i + '.sign">' + esc(m.sign) + '</span></div>' +
            (m.role ? '<em data-edit="members.' + i + '.role">' + esc(m.role) + '</em>' : '') + '</div>';
        }).join('') + '<div class="oo-h-empty" hidden>没有找到相关消息</div></div></div>' +
        '</aside>'
      );
    },
  });

  /* ================= 学校官网（official 分区） ================= */

  const MC_NAV = { 首页: 'home', 学校概况: 'about', 机构设置: 'org', 艺术实践: 'practice' };


  /* ---------- 官网顶栏 ---------- */
  def({
    type: 'musicHeader',
    sections: ['official'],
    name: '官网顶栏',
    group: '官网',
    width: 1000,
    icon: ICON.header,
    regions: [
      { key: 'home', label: '首页' },
      { key: 'about', label: '学校概况' },
      { key: 'org', label: '机构设置' },
      { key: 'practice', label: '艺术实践' },
      { key: 'back', label: '返回噼哩噼哩' },
      { key: 'search', label: '搜索' },
    ],
    fields: [
      { key: 'welcome', label: '顶部欢迎语', type: 'text' },
      { key: 'siteName', label: '学校名', type: 'text' },
      { key: 'sub', label: '学院名', type: 'text' },
      { key: 'nav', label: '导航（空格分隔）', type: 'text' },
      { key: 'active', label: '当前高亮项', type: 'text' },
      { key: 'backText', label: '返回噼哩文案', type: 'text' },
    ],
    defaults: {
      welcome: '欢迎访问南城大学音乐学院',
      siteName: '南城大学',
      sub: '音乐学院',
      nav: '首页 学校概况 机构设置 招生培养 艺术实践 资源服务 学校章程',
      active: '首页',
      backText: '返回噼哩噼哩',
    },
    render(n) {
      const p = n.props || {};
      const nav = String(p.nav || '')
        .split(/\s+/)
        .filter(Boolean)
        .map(function (x) {
          const key = MC_NAV[x];
          return '<span class="mc-nav-item' + (x === p.active ? ' on' : '') + '"' +
            (key ? ' data-region="' + key + '"' : '') + '>' + esc(x) + '</span>';
        })
        .join('');
      return (
        '<header class="mc-header">' +
        '<div class="mc-top"><span class="mc-welcome" data-edit="welcome">' + esc(p.welcome) + '</span>' +
        '<span class="mc-top-right"><span>智慧校园</span><span>校园邮箱</span><span>书记院长信箱</span>' +
        '<b data-region="back" data-edit="backText">' + esc(p.backText) + '</b></span></div>' +
        '<div class="mc-main"><div class="mc-brand" data-region="home"><span class="mc-mark">♫</span>' +
        '<div class="mc-brand-text"><b data-edit="siteName">' + esc(p.siteName) + '</b><em data-edit="sub">' + esc(p.sub) + '</em></div></div>' +
        '<nav class="mc-nav">' + nav + '</nav>' +
        '<span class="mc-search" data-region="search">🔍</span></div>' +
        '</header>'
      );
    },
  });

  /* ---------- 首页轮播 ---------- */
  def({
    type: 'musicHero',
    sections: ['official'],
    name: '首页轮播',
    group: '官网',
    width: 1000,
    icon: ICON.image,
    regions: [],
    fields: [
      {
        key: 'slides', label: '轮播图', type: 'list',
        itemDefaults: { image: cover('校园风光', '#8b1a1a', '#2b2b2b'), caption: '校园风光' },
        itemFields: [
          { key: 'image', label: '图片', type: 'image' },
          { key: 'caption', label: '标题', type: 'text' },
        ],
      },
    ],
    defaults: {
      slides: [
        { image: cover('南城大学 · 音乐学院', '#7a1717', '#3b2a1a'), caption: '南城大学音乐学院' },
        { image: cover('音乐厅 · 新年音乐会', '#5c1d1d', '#a06a2c'), caption: '音乐厅 · 新年音乐会' },
        { image: cover('校园银杏道', '#6b4f1d', '#c39a52'), caption: '校园银杏道' },
        { image: cover('琴房楼', '#2f3c4f', '#7d8ea3'), caption: '琴房楼' },
        { image: cover('图书馆', '#3d2b4f', '#8e7cc3'), caption: '图书馆' },
      ],
    },
    render(n) {
      const p = n.props || {};
      const slides = Array.isArray(p.slides) ? p.slides : [];
      return (
        '<section class="mc-hero" data-mc-hero>' +
        '<div class="mc-slides">' + slides.map(function (s, i) {
          return '<div class="mc-slide' + (i === 0 ? ' on' : '') + '"' +
            (i === 0 ? '' : ' hidden') + '><img src="' + esc(s.image) + '" data-img="slides.' + i + '.image" alt="">' +
            '<span class="mc-slide-cap" data-edit="slides.' + i + '.caption">' + esc(s.caption) + '</span></div>';
        }).join('') + '</div>' +
        '<span class="mc-arrow prev" data-mc-prev>‹</span><span class="mc-arrow next" data-mc-next>›</span>' +
        '<div class="mc-dots">' + slides.map(function (s, i) {
          return '<span class="mc-dot' + (i === 0 ? ' on' : '') + '" data-mc-dot="' + i + '"></span>';
        }).join('') + '</div></section>'
      );
    },
  });

  /* ---------- 页标题 / 面包屑 ---------- */
  def({
    type: 'musicPageTitle',
    sections: ['official'],
    name: '页标题',
    group: '官网',
    width: 900,
    x: 50,
    icon: ICON.text,
    regions: [{ key: 'home', label: '面包屑首页' }],
    fields: [
      { key: 'title', label: '标题', type: 'text' },
      { key: 'parent', label: '上级名称', type: 'text' },
    ],
    defaults: { title: '学校概况', parent: '首页' },
    render(n) {
      const p = n.props || {};
      return (
        '<section class="mc-pagehead"><h1 data-edit="title">' + esc(p.title) + '</h1>' +
        '<div class="mc-crumb"><span data-region="home" data-edit="parent">' + esc(p.parent) + '</span> › ' +
        '<em data-edit="title">' + esc(p.title) + '</em></div></section>'
      );
    },
  });

  /* ---------- 页签内容块 ---------- */
  def({
    type: 'musicTabs',
    sections: ['official'],
    name: '页签内容',
    group: '官网',
    width: 900,
    x: 50,
    icon: ICON.sideNav,
    regions: [],
    fields: [
      { key: 'interactive', label: '页签可切换', type: 'checkbox' },
      { key: 'showPanels', label: '显示内容面板', type: 'checkbox' },
      {
        key: 'tabs', label: '页签', type: 'list',
        itemDefaults: { label: '新页签', title: '标题', text: '填充文本。', image: '' },
        itemFields: [
          { key: 'label', label: '页签名称', type: 'text' },
          { key: 'title', label: '内容标题', type: 'text' },
          { key: 'text', label: '正文', type: 'textarea' },
          { key: 'image', label: '配图', type: 'image' },
        ],
      },
    ],
    defaults: {
      interactive: true,
      showPanels: true,
      tabs: [
        { label: '页签一', title: '标题一', text: '填充文本。', image: '' },
        { label: '页签二', title: '标题二', text: '填充文本。', image: '' },
      ],
    },
    render(n) {
      const p = n.props || {};
      const tabs = Array.isArray(p.tabs) ? p.tabs : [];
      const clickable = p.interactive !== false;
      const showPanels = p.showPanels !== false;
      return (
        '<section class="mc-tabs"><div class="mc-tabbar">' + tabs.map(function (t, i) {
          return '<span class="mc-tab' + (i === 0 ? ' on' : '') + '"' +
            (clickable ? ' data-mc-tab="' + i + '"' : '') + ' data-edit="tabs.' + i + '.label">' + esc(t.label) + '</span>';
        }).join('') + '</div>' +
        (showPanels ? '<div class="mc-panels">' + tabs.map(function (t, i) {
          return '<div class="mc-panel" data-mc-panel="' + i + '"' + (i === 0 ? '' : ' hidden') + '>' +
            '<div class="mc-panel-text"><h3 data-edit="tabs.' + i + '.title">' + esc(t.title) + '</h3>' +
            '<p data-edit="tabs.' + i + '.text">' + nl2br(t.text) + '</p></div>' +
            (t.image ? '<img class="mc-panel-img" src="' + esc(t.image) + '" data-img="tabs.' + i + '.image" alt="">' : '') +
            '</div>';
        }).join('') + '</div>' : '') +
        '</section>'
      );
    },
  });

  /* ---------- 艺术实践时间线 ---------- */
  def({
    type: 'musicTimeline',
    sections: ['official'],
    name: '艺术实践时间线',
    group: '官网',
    width: 900,
    x: 50,
    icon: ICON.feedTabs,
    regions: function (node) {
      const items = (node && node.props && node.props.items) || [];
      return items.map(function (x, i) { return { key: 'card.' + i, label: '卡片 ' + (i + 1) + '（线索/404）' }; });
    },
    fields: [
      {
        key: 'items', label: '时间线卡片', type: 'list',
        itemDefaults: { date: '09-02', year: '2026', title: '新闻标题', excerpt: '摘要文本。', image: cover('新闻图片', '#8b1a1a', '#2b2b2b'), clue: false, targetPage: '' },
        itemFields: [
          { key: 'date', label: '日期（MM-DD）', type: 'text' },
          { key: 'year', label: '年份', type: 'text' },
          { key: 'title', label: '标题', type: 'text' },
          { key: 'excerpt', label: '摘要', type: 'textarea' },
          { key: 'image', label: '图片', type: 'image' },
          { key: 'clue', label: '是否真线索', type: 'checkbox' },
          { key: 'targetPage', label: '线索跳转页', type: 'page' },
        ],
      },
    ],
    defaults: { items: [] },
    render(n) {
      const p = n.props || {};
      const items = Array.isArray(p.items) ? p.items : [];
      return (
        '<section class="mc-timeline">' + items.map(function (it, i) {
          return '<div class="mc-tl-item" data-region="card.' + i + '">' +
            '<div class="mc-tl-date"><b data-edit="items.' + i + '.date">' + esc(it.date) + '</b>' +
            '<span data-edit="items.' + i + '.year">' + esc(it.year) + '</span></div>' +
            '<div class="mc-tl-img"><img src="' + esc(it.image) + '" data-img="items.' + i + '.image" alt=""></div>' +
            '<div class="mc-tl-body"><h4 data-edit="items.' + i + '.title">' + esc(it.title) + '</h4>' +
            '<p data-edit="items.' + i + '.excerpt">' + esc(it.excerpt) + '</p>' +
            (it.clue ? '<span class="mc-tl-clue">线索</span>' : '') + '</div>' +
            '<span class="mc-tl-arrow">↗</span></div>';
        }).join('') + '</section>'
      );
    },
  });

  /* ---------- 比赛附件表 ---------- */
  def({
    type: 'musicAttachments',
    sections: ['official'],
    name: '比赛附件表',
    group: '官网',
    width: 900,
    x: 50,
    icon: ICON.comments,
    regions: [],
    fields: [
      { key: 'year', label: '年份', type: 'text' },
      { key: 'title', label: '标题', type: 'text' },
      { key: 'subtitle', label: '副标题', type: 'text' },
      {
        key: 'items', label: '附件', type: 'list',
        itemDefaults: { name: '附件名称', date: '2026-09-01', note: '' },
        itemFields: [
          { key: 'name', label: '附件名称', type: 'text' },
          { key: 'date', label: '发布日期', type: 'text' },
          { key: 'note', label: '备注', type: 'text' },
        ],
      },
    ],
    defaults: { year: '2026', title: '创作者比赛', subtitle: '附件可在官网下载', items: [] },
    render(n) {
      const p = n.props || {};
      const items = Array.isArray(p.items) ? p.items : [];
      return (
        '<section class="mc-attach"><div class="mc-attach-head"><b data-edit="title">' + esc(p.title) + '</b>' +
        '<em data-edit="year">' + esc(p.year) + '</em><span data-edit="subtitle">' + esc(p.subtitle) + '</span></div>' +
        '<table class="mc-table"><thead><tr><th>序号</th><th>附件名称</th><th>发布日期</th><th>备注</th></tr></thead><tbody>' +
        items.map(function (it, i) {
          return '<tr><td>' + (i + 1) + '</td><td data-edit="items.' + i + '.name">' + esc(it.name) + '</td>' +
            '<td data-edit="items.' + i + '.date">' + esc(it.date) + '</td>' +
            '<td data-edit="items.' + i + '.note">' + esc(it.note) + '</td></tr>';
        }).join('') + '</tbody></table></section>'
      );
    },
  });

  /* ---------------- 渲染与工具 ---------------- */
  MD.COMPONENTS = registry;
  MD.GROUPS = [
    {
      name: '微界',
      types: ['header', 'sideNav', 'composer', 'feedTabs', 'post', 'comments', 'trending', 'profileHeader', 'peopleCard', 'topicHeader', 'supertopicHeader', 'weiboLogin', 'weiboLoginTip'],
    },
    {
      name: '噼哩噼哩',
      types: [
        'biliHeader', 'biliSpaceBanner', 'biliSpaceTabs', 'biliPinnedVideo', 'biliVideoGrid',
        'biliCollectionBlock', 'biliSpaceSidebar', 'biliFeedFilter', 'biliDynamicCard', 'biliVideoInfo',
        'biliPlayer', 'biliVideoActions', 'biliDanmakuBar', 'biliCreatorTeam', 'biliComments', 'biliSideVideos',
      ],
    },
    {
      name: '论坛',
      types: [
        'forumHeader', 'forumNotice', 'forumBoards', 'forumTopicLinks', 'forumCrumbs',
        'forumTopicList', 'forumThreadTitle', 'forumThreadBar', 'forumFloor', 'forumReplyBox', 'forumSide',
      ],
    },
    {
      name: 'OO',
      types: ['ooLogin', 'ooTitlebar', 'ooChat', 'ooContacts', 'ooGroupChat', 'ooGroupMembers'],
    },
    {
      name: '官网',
      types: ['musicHeader', 'musicHero', 'musicPageTitle', 'musicTabs', 'musicTimeline', 'musicAttachments'],
    },
    { name: '通用', types: ['text', 'image', 'button'] },
    { name: '解谜', types: ['hotspot'] },
  ];
  MD.esc = esc;
  MD.nl2br = nl2br;
  MD.avatar = avatar;
  MD.cover = cover;

  MD.computeFlow = function (page, width) {
    const pw = Number(width) || 0;
    const groups = new Map();
    const full = [];
    (page.nodes || []).forEach(function (n) {
      const isFull = n.type === 'header' || (pw && n.w >= pw * 0.95);
      if (isFull) {
        full.push(n.id);
        return;
      }
      const key = Math.round(n.x / 10) + '|' + Math.round(n.w / 10);
      if (!groups.has(key)) groups.set(key, { start: n.y, gap: 16, ids: [] });
      const g = groups.get(key);
      g.ids.push(n.id);
      if (n.y < g.start) g.start = n.y;
    });
    const flow = [];
    if (full.length) flow.push({ start: 0, gap: 0, full: true, ids: full });
    groups.forEach(function (g) {
      flow.push(g);
    });
    return flow;
  };

  MD.syncPostRefs = function (state) {
    const sources = new Map();
    state.pages.forEach(function (p) {
      (p.nodes || []).forEach(function (n) {
        if (n.type === 'post' && !n.refId) sources.set(n.id, n);
      });
    });
    state.pages.forEach(function (p) {
      (p.nodes || []).forEach(function (n) {
        if (n.type === 'post' && n.refId && sources.has(n.refId)) {
          const src = sources.get(n.refId);
          n.props = JSON.parse(JSON.stringify(src.props));
          n.regionActions = JSON.parse(JSON.stringify(src.regionActions || {}));
          n.customRegions = JSON.parse(JSON.stringify(src.customRegions || []));
          /* 详情页的系统动作（返回原帖）不从源帖子复制，按 sourcePage 重建 */
          if (n.detailRef && n.sourcePage) {
            n.regionActions.back = [{ type: 'goto', page: n.sourcePage }];
          }
        }
      });
    });
  };

  /* ---------- 自定义交互区域（画布拾取） ----------
     作者在画布上点中的元素，渲染时按记录的 path 补 data-region；
     路径对不上就用 hint（标签 + 文字前缀）在节点内找唯一匹配，并回写 path。 */
  const MD_DYN_CLASS = { on: 1, 'is-rich': 1, 'is-guest': 1, open: 1, active: 1, 'md-pick-hover': 1, 'page-in': 1, 'md-hot': 1 };

  function mdPickText(el) {
    return String((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
  }

  /* 文字兜底用：去掉空白和数字（评论数/点赞数一变就不该失配） */
  function mdNormText(t) {
    return String(t || '').replace(/\s+/g, '').replace(/[0-9０-９]/g, '');
  }

  function mdClassesOf(el) {
    if (!el.classList) return '';
    const arr = [];
    for (let i = 0; i < el.classList.length; i++) {
      const c = el.classList[i];
      if (!MD_DYN_CLASS[c]) arr.push(c);
    }
    arr.sort();
    return arr.join(' ');
  }

  /* 稳定属性：data-edit / data-img / data-panel 比 class 更能定位到具体元素 */
  function mdKeyOf(el) {
    const names = ['data-edit', 'data-img', 'data-panel'];
    for (let i = 0; i < names.length; i++) {
      if (el.hasAttribute(names[i])) return names[i] + '=' + el.getAttribute(names[i]);
    }
    return '';
  }

  function mdHintMatch(el, hint) {
    if (!hint) return true;
    if (hint.tag && el.tagName !== hint.tag) return false;
    if (hint.cls && el.classList && !el.classList.contains(hint.cls)) return false;
    if (hint.text) {
      const t = mdNormText(el.textContent);
      const want = mdNormText(hint.text);
      if (want && (!t || t.indexOf(want) !== 0)) return false;
    }
    return true;
  }

  function mdElPath(rootEl, path) {
    let cur = rootEl;
    for (let i = 0; i < (path || []).length; i++) {
      const idx = Number(path[i]);
      const kids = cur.children;
      if (!kids || !(idx >= 0) || idx >= kids.length) return null;
      cur = kids[idx];
    }
    return cur && cur !== rootEl ? cur : null;
  }

  function mdFindByHint(rootEl, hint) {
    if (!hint) return null;
    const all = rootEl.querySelectorAll('*');
    let hit = null;
    for (let i = 0; i < all.length; i++) {
      if (!mdHintMatch(all[i], hint)) continue;
      if (hit) return null;
      hit = all[i];
    }
    return hit;
  }

  function mdPathOfLeaf(rootEl, el) {
    const path = [];
    let cur = el;
    while (cur && cur !== rootEl) {
      const parent = cur.parentElement;
      if (!parent) return null;
      path.unshift(Array.prototype.indexOf.call(parent.children, cur));
      cur = parent;
    }
    return cur === rootEl ? path : null;
  }

  /* 语义锚点：从节点根往下的每一步记录 标签 + 稳定 class 集合 + 稳定属性 +
     同签名兄弟里的序号。条件块（超话行 / 图片 / 返回原帖 / 可见性条）增删不影响；
     列表里"同签名兄弟"增删才会影响（已知边界，见 2.6）。 */
  function mdStepMatch(el, step) {
    if (el.tagName.toLowerCase() !== step.t) return false;
    if (mdClassesOf(el) !== step.c) return false;
    const k = mdKeyOf(el);
    if (step.k) return k === step.k;
    return k === '';
  }

  function mdAnchorOf(rootEl, el) {
    if (!rootEl || !el) return null;
    const chain = [];
    let cur = el;
    while (cur && cur !== rootEl) {
      const parent = cur.parentElement;
      if (!parent) return null;
      const step = { t: cur.tagName.toLowerCase(), c: mdClassesOf(cur), k: mdKeyOf(cur), o: 0 };
      let ord = 0;
      let found = false;
      for (let i = 0; i < parent.children.length; i++) {
        const sib = parent.children[i];
        if (sib === cur) { found = true; break; }
        if (mdStepMatch(sib, step)) ord++;
      }
      if (!found) return null;
      step.o = ord;
      chain.unshift(step);
      cur = parent;
    }
    return cur === rootEl ? chain : null;
  }

  function mdResolveAnchor(rootEl, anchor) {
    if (!anchor || !anchor.length) return null;
    let cur = rootEl;
    for (let s = 0; s < anchor.length; s++) {
      const step = anchor[s];
      let ord = 0;
      let hit = null;
      for (let i = 0; i < cur.children.length; i++) {
        const sib = cur.children[i];
        if (!mdStepMatch(sib, step)) continue;
        if (ord === step.o) { hit = sib; break; }
        ord++;
      }
      if (!hit) return null;
      cur = hit;
    }
    return cur !== rootEl ? cur : null;
  }

  function mdApplyCustomRegions(html, regs) {
    if (!regs || !regs.length) return html;
    if (typeof document === 'undefined' || !document.createElement) return html;
    const box = document.createElement('div');
    box.innerHTML = html;
    regs.forEach(function (r) {
      if (!r || !r.key) return;
      let el = r.anchor ? mdResolveAnchor(box, r.anchor) : null;
      if (el && !mdHintMatch(el, r.hint)) el = null;
      if (!el) {
        el = mdElPath(box, r.path);
        if (el && !mdHintMatch(el, r.hint)) el = null;
      }
      if (!el) {
        const found = mdFindByHint(box, r.hint);
        if (found) el = found;
      }
      if (!el) {
        r._broken = true;
        return;
      }
      r._broken = false;
      const anchor = mdAnchorOf(box, el);
      const path = mdPathOfLeaf(box, el);
      if (anchor && JSON.stringify(r.anchor) !== JSON.stringify(anchor)) {
        r.anchor = anchor;
        r._dirty = true;
      }
      if (path && JSON.stringify(r.path) !== JSON.stringify(path)) {
        r.path = path;
        r._dirty = true;
      }
      if (el.hasAttribute('data-region')) {
        const occupied = el.getAttribute('data-region');
        r._conflict = occupied === r.key ? null : occupied;
        return;
      }
      r._conflict = null;
      el.setAttribute('data-region', r.key);
    });
    return box.innerHTML;
  }

  /* 导出 / 试玩 / 保存前跑一遍：解析所有自定义区域，修复 anchor/path，统计失效与冲突 */
  MD.repairCustomRegions = function (state) {
    let changed = 0;
    let broken = 0;
    let conflict = 0;
    if (typeof document === 'undefined' || !document.createElement) return { changed: 0, broken: 0, conflict: 0 };
    (state.pages || []).forEach(function (p) {
      (p.nodes || []).forEach(function (n) {
        if (!n.customRegions || !n.customRegions.length) return;
        const def = registry[n.type];
        if (!def || typeof def.render !== 'function') return;
        const box = document.createElement('div');
        box.innerHTML = def.render(n);
        n.customRegions.forEach(function (r) {
          if (!r || !r.key) return;
          const before = JSON.stringify([r.anchor, r.path, r._broken, r._conflict]);
          let el = r.anchor ? mdResolveAnchor(box, r.anchor) : null;
          if (el && !mdHintMatch(el, r.hint)) el = null;
          if (!el) {
            el = mdElPath(box, r.path);
            if (el && !mdHintMatch(el, r.hint)) el = null;
          }
          if (!el) {
            const found = mdFindByHint(box, r.hint);
            if (found) el = found;
          }
          if (!el) {
            r._broken = true;
          } else {
            r._broken = false;
            const a = mdAnchorOf(box, el);
            const pa = mdPathOfLeaf(box, el);
            if (a) r.anchor = a;
            if (pa) r.path = pa;
            const occupied = el.hasAttribute('data-region') ? el.getAttribute('data-region') : '';
            r._conflict = occupied && occupied !== r.key ? occupied : null;
          }
          if (JSON.stringify([r.anchor, r.path, r._broken, r._conflict]) !== before) changed++;
          if (r._broken) broken++;
          if (r._conflict) conflict++;
        });
        n.customRegions.forEach(function (r) { r._dirty = false; });
      });
    });
    return { changed: changed, broken: broken, conflict: conflict };
  };

  MD.pathWithin = mdPathOfLeaf;
  MD.pickTextOf = mdPickText;
  MD.anchorWithin = mdAnchorOf;
  MD.resolveAnchor = mdResolveAnchor;

  MD.renderNode = function (node) {
    const d = registry[node.type];
    if (!d) return '';
    const label = node.type === 'hotspot' ? ' data-label="' + esc((node.props || {}).label || '热点') + '"' : '';
    const h = node.h ? 'height:' + num(node.h, 0) + 'px;' : '';
    let extra = '';
    if (node.type === 'post' && (node.props || {}).visibility && node.props.visibility !== 'public') {
      extra += ' data-visibility="' + esc(node.props.visibility) + '"';
    }
    if (node.type === 'weiboLoginTip') extra += ' data-weibo-guest';
    let body = d.render(node);
    if (node.customRegions && node.customRegions.length) body = mdApplyCustomRegions(body, node.customRegions);
    return (
      '<div class="md-node" data-node-id="' + esc(node.id) + '" data-type="' + esc(node.type) + '"' + label + extra +
      ' style="left:' + num(node.x, 0) + 'px;top:' + num(node.y, 0) + 'px;width:' + num(node.w, 200) + 'px;' + h + '">' +
      body +
      '</div>'
    );
  };

  /* ---------- 超话页自动绑定 ----------
   * 绑定依据：帖子 props.supertopicPage 指向的页面。
   * 该页面会为每张“挂了本页超话”的源帖子维护一张引用卡片（autoSupertopic）。
   * 只增量维护自动卡片；页面里手动放的组件不动。返回变更条数。 */
  // 帖子 props.time 是给人看的字符串（“2025-02-25 21:40 · 来自 微界网页版”），
  // 这里转成可以比较的大小，用于把超话页的帖子按时间从新到旧排。
  function postTimeKey(s) {
    s = String(s || '');
    let m = s.match(/(\d{4})-(\d{2})-(\d{2})\D+(\d{2}):(\d{2})/);
    if (m) return m[1] + m[2] + m[3] + m[4] + m[5];
    m = s.match(/(\d{2})-(\d{2})\D+(\d{2}):(\d{2})/);
    if (m) return '9999' + m[1] + m[2] + m[3] + m[4];
    return '0000';
  }

  MD.reconcileSupertopicPages = function (state, opts) {
    const onlyPage = opts && opts.pageId;
    const sources = new Map();
    state.pages.forEach(function (p) {
      (p.nodes || []).forEach(function (n) {
        if (n.type === 'post' && !n.refId) sources.set(n.id, { page: p, node: n });
      });
    });
    const desired = new Map();
    sources.forEach(function (rec, id) {
      const props = rec.node.props || {};
      const pageId = props.supertopicPage;
      const name = String(props.supertopic || '').trim();
      if (!pageId || !name) return;
      if (!state.pages.some(function (p) { return p.id === pageId; })) return;
      if (rec.page.id === pageId) return; // 帖子自己就在这页，跳过避免重复
      if (!desired.has(pageId)) desired.set(pageId, new Set());
      desired.get(pageId).add(id);
    });
    let changed = 0;
    state.pages.forEach(function (page) {
      if (onlyPage && page.id !== onlyPage) return;
      // 页面可以关掉「超话自动收集」：page.topicAuto === false 时不再生成自动卡片，
      // 已经存在的自动卡片也一并清掉，这个页面的帖子完全由作者手动摆放。
      if (page.topicAuto === false) {
        const stale = (page.nodes || []).filter(function (n) {
          return n.type === 'post' && n.refId && n.autoSupertopic;
        });
        if (stale.length) {
          page.nodes = (page.nodes || []).filter(function (n) { return !n.autoSupertopic; });
          changed += stale.length;
        }
        return;
      }
      const want = desired.get(page.id) || new Set();
      const before = (page.nodes || []).filter(function (n) {
        return n.type === 'post' && n.refId && n.autoSupertopic;
      });
      // 去掉不再需要的自动卡片 / 源帖子已不存在的卡片
      const keep = before.filter(function (n) {
        return want.has(n.refId) && sources.has(n.refId);
      });
      if (keep.length !== before.length) {
        const keepIds = new Set(keep.map(function (n) { return n.id; }));
        page.nodes = (page.nodes || []).filter(function (n) { return !n.autoSupertopic || keepIds.has(n.id); });
        changed += before.length - keep.length;
      }
      // 已有卡片（含手动引用）直接“收编”，缺的补上
      const have = new Set(
        (page.nodes || [])
          .filter(function (n) { return n.type === 'post' && n.refId && (n.autoSupertopic || !n.detailRef); })
          .map(function (n) { return n.refId; })
      );
      want.forEach(function (id) {
        if (!sources.has(id)) return;
        if (have.has(id)) {
          (page.nodes || []).forEach(function (n) {
            if (n.type === 'post' && n.refId === id && !n.autoSupertopic) {
              n.autoSupertopic = true;
              changed++;
            }
          });
          return;
        }
        const card = MD.makeNode('post', 140, 5000, 600, sources.get(id).node.props, [], {
          refId: id,
          autoSupertopic: true,
          openPanel: '',
        });
        page.nodes.push(card);
        have.add(id);
        changed++;
      });
    });
    // 自动卡片统一收尾：内容跟源帖子保持一致；页面上所有帖子（含手动放的）
    // 一律按发帖时间「新 → 旧」从上往下排。
    state.pages.forEach(function (page) {
      if (onlyPage && page.id !== onlyPage) return;
      if (page.topicAuto === false) return;
      const all = (page.nodes || []).filter(function (n) { return n.type === 'post'; });
      const cards = all.filter(function (n) { return n.refId && n.autoSupertopic; });
      if (!cards.length && !all.some(function (n) { return n.autoSupertopic; })) return;
      cards.forEach(function (c) {
        const src = sources.get(c.refId);
        if (src) c.props = JSON.parse(JSON.stringify(src.node.props));
      });
      all.sort(function (a, b) {
        return postTimeKey(b.props && b.props.time).localeCompare(postTimeKey(a.props && a.props.time));
      });
      all.forEach(function (n, i) { n.y = 260 + i * 400; });
    });
    return changed;
  };

  MD.sanitizeRichHTML = sanitizeRichHTML;
  MD.postContentHTML = postContentHTML;
  MD.richTextHTML = richTextHTML;
  MD.plainText = plainText;

  MD.renderPage = function (page) {
    return (page.nodes || []).map(MD.renderNode).join('');
  };

  MD.getPath = function (obj, path) {
    const parts = String(path).split('.');
    let cur = obj;
    for (let i = 0; i < parts.length; i++) {
      if (cur == null) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  };

  MD.setPath = function (obj, path, value) {
    const parts = String(path).split('.');
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      cur = cur[parts[i]];
      if (cur == null) return;
    }
    cur[parts[parts.length - 1]] = value;
  };

  MD.fieldFor = function (type, path) {
    const d = registry[type];
    if (!d) return null;
    const parts = String(path).split('.');
    let fields = d.fields || [];
    let field = null;
    let i = 0;
    while (i < parts.length) {
      field = fields.find((f) => f.key === parts[i]);
      if (!field) return null;
      i++;
      if (field.type === 'list') {
        if (i >= parts.length) return field;
        i++; // 跳过数组下标
        fields = field.itemFields || [];
        field = null;
      } else {
        break;
      }
    }
    return field;
  };
})();
