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

  /* ---------- 富文本净化 ----------
   * 正文允许的富文本只有：段落 / 换行 / span / 粗体斜体下划线，
   * 样式只放行字重、字号、颜色、对齐、行高。其余标签、属性一律剥离。 */
  const RICH_TAGS = { DIV: 1, P: 1, SPAN: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, BR: 1 };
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
          if (a.name !== 'style') node.removeAttribute(a.name);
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

  function postContentHTML(p) {
    if (p && p.contentFormat === 'html' && p.content) return sanitizeRichHTML(p.content);
    return nl2br(p ? p.content : '');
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
      { key: 'avatar', label: '当前用户头像（个人主页）' },
    ],
    fields: [
      { key: 'logo', label: '站点名', type: 'text' },
      { key: 'nav', label: '导航（空格分隔）', type: 'text' },
      { key: 'active', label: '当前高亮项', type: 'text' },
      { key: 'search', label: '搜索框文案', type: 'text' },
      { key: 'avatar', label: '右侧头像', type: 'image' },
    ],
    defaults: {
      logo: '微界',
      nav: '首页 发现 消息 我',
      active: '首页',
      search: '搜索微界内容',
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
        '<img class="wj-avatar sm" src="' + esc(p.avatar) + '" data-img="avatar" data-region="avatar" alt="">' +
        '</div></header>'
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
        '<img class="wj-avatar" src="' + esc(p.avatar) + '" data-img="avatar" alt="">' +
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
    { key: 'content', label: '内容', type: 'textarea' },
    { key: 'likes', label: '赞', type: 'text' },
  ];
  const POST_ITEM_DEFAULT = { avatar: AV.anon, name: '新用户', time: '刚刚', content: '写点什么……', likes: '0' };

  function postRows(items, base, mode) {
    return (Array.isArray(items) ? items : [])
      .map(function (c, i) {
        const k = base + '.' + i;
        return (
          '<div class="wj-comment">' +
          '<img class="wj-avatar sm" src="' + esc(c.avatar) + '" data-img="' + k + '.avatar" alt="">' +
          '<div class="wj-c-body">' +
          '<div class="wj-c-head"><span class="wj-c-name" data-edit="' + k + '.name">' + esc(c.name) + '</span>' +
          '<span class="wj-c-time" data-edit="' + k + '.time">' + esc(c.time) + '</span></div>' +
          '<div class="wj-c-text" data-edit="' + k + '.content">' + nl2br(c.content) + '</div>' +
          '<div class="wj-c-foot">' + (mode === 'repost' ? '转发 · 赞 ' : '回复 · 赞 ') +
          '<b data-edit="' + k + '.likes">' + esc(c.likes) + '</b></div>' +
          '</div></div>'
        );
      })
      .join('');
  }

  function postPanel(kind, items, mode, hidden) {
    const list = Array.isArray(items) ? items : [];
    const title = kind === 'repost' ? '转发' : '评论';
    return (
      '<section class="wj-post-panel" data-panel="' + kind + '"' + (hidden ? ' hidden' : '') + '>' +
      '<div class="wj-panel-title">' + title + ' <b>' + list.length + '</b></div>' +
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
      if (node && node.props && node.props.image) list.push({ key: 'image', label: '图片（点击放大）' });
      if (node && node.props && node.props.supertopic) list.push({ key: 'supertopic', label: '超话标签' });
      return list;
    },
    fields: [
      { key: 'avatar', label: '头像', type: 'image' },
      { key: 'name', label: '昵称', type: 'text' },
      { key: 'time', label: '时间', type: 'text' },
      { key: 'supertopic', label: '超话名（留空 = 不挂超话）', type: 'text' },
      { key: 'supertopicPage', label: '超话页面（点击跳转）', type: 'page' },
      { key: 'content', label: '正文', type: 'textarea', rich: true },
      { key: 'image', label: '配图', type: 'image' },
      { key: 'reposts', label: '转发数（显示）', type: 'text' },
      { key: 'comments', label: '评论数（显示）', type: 'text' },
      { key: 'likes', label: '点赞数', type: 'text' },
      { key: 'verified', label: '认证标识', type: 'checkbox' },
      { key: 'commentList', label: '评论列表', type: 'list', itemDefaults: POST_ITEM_DEFAULT, itemFields: POST_ITEM_FIELDS },
      { key: 'repostList', label: '转发列表', type: 'list', itemDefaults: POST_ITEM_DEFAULT, itemFields: POST_ITEM_FIELDS },
    ],
    defaults: {
      avatar: AV.lin,
      name: '林晚',
      time: '3 小时前 · 来自 微界网页版',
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
      commentList: [],
      repostList: [],
    },
    render(n) {
      const p = n.props || {};
      const media = p.image
        ? '<div class="wj-post-media" data-region="image" data-lightbox-src="' + esc(p.image) + '"><img src="' + esc(p.image) + '" data-img="image" alt=""></div>'
        : '';
      return (
        '<article class="wj-card wj-post">' +
        '<div class="wj-post-head">' +
        '<img class="wj-avatar" src="' + esc(p.avatar) + '" data-img="avatar" alt="">' +
        '<div class="wj-post-meta">' +
        '<div class="wj-user"><span data-edit="name">' + esc(p.name) + '</span>' +
        (p.verified ? '<span class="wj-v">V</span>' : '') +
        '</div>' +
        '<span class="wj-time" data-edit="time">' + esc(p.time) + '</span>' +
        '</div>' +
        '<span class="wj-more" data-region="detail">···</span>' +
        '</div>' +
        '<div class="wj-post-text">' +
        (p.supertopic
          ? '<div class="wj-supertopic-line"><span class="wj-supertopic" data-region="supertopic">#<span data-edit="supertopic">' + esc(p.supertopic) + '</span>#</span></div>'
          : '') +
        '<div class="wj-post-body' + (p.contentFormat === 'html' ? ' is-rich' : '') + '" data-edit="content">' + postContentHTML(p) + '</div>' +
        '</div>' +
        media +
        '<div class="wj-post-actions">' +
        '<span class="wj-act" data-region="repost">' + I.repost + '<span data-edit="reposts">' + esc(p.reposts) + '</span></span>' +
        '<span class="wj-act" data-region="comment">' + I.comment + '<span data-edit="comments">' + esc(p.comments) + '</span></span>' +
        '<span class="wj-act">' + I.like + '<span data-edit="likes">' + esc(p.likes) + '</span></span>' +
        '</div>' +
        postPanel('repost', p.repostList, 'repost', n.openPanel !== 'repost') +
        postPanel('comment', p.commentList, 'comment', n.openPanel !== 'comment') +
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
      const rows = items
        .map((c, i) => {
          const k = 'items.' + i;
          return (
            '<div class="wj-comment">' +
            '<img class="wj-avatar sm" src="' + esc(c.avatar) + '" data-img="' + k + '.avatar" alt="">' +
            '<div class="wj-c-body">' +
            '<div class="wj-c-head"><span class="wj-c-name" data-edit="' + k + '.name">' + esc(c.name) + '</span>' +
            '<span class="wj-c-time" data-edit="' + k + '.time">' + esc(c.time) + '</span></div>' +
            '<div class="wj-c-text" data-edit="' + k + '.content">' + nl2br(c.content) + '</div>' +
            '<div class="wj-c-foot">' + (p.mode === 'repost' ? '转发 · 赞 ' : '回复 · 赞 ') + '<b data-edit="' + k + '.likes">' + esc(c.likes) + '</b></div>' +
            '</div></div>'
          );
        })
        .join('');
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
    ],
    defaults: {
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
      return '<div class="wj-text" data-edit="content" style="' + style + '">' + nl2br(p.content) + '</div>';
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
      const cls = p.style === 'ghost' ? 'ghost' : p.style === 'link' ? 'link' : 'primary';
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
    regions: [{ key: 'searchMine', label: '搜索我的微博' }],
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
        '<img class="wj-avatar wj-profile-avatar" src="' + esc(p.avatar) + '" data-img="avatar" alt="">' +
        '<div class="wj-profile-name"><span data-edit="name">' + esc(p.name) + '</span>' +
        (p.verified ? '<span class="wj-v">V</span>' : '') +
        '</div>' +
        '<p class="wj-profile-bio" data-edit="bio">' + nl2br(p.bio) + '</p>' +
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
            '<img class="wj-avatar sm" src="' + esc(it.avatar) + '" alt="">' +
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
        '<div class="wj-topic-kicker">微界热搜</div>' +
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

  /* ---------------- 渲染与工具 ---------------- */
  MD.COMPONENTS = registry;
  MD.GROUPS = [
    {
      name: '微界',
      types: ['header', 'sideNav', 'composer', 'feedTabs', 'post', 'comments', 'trending', 'profileHeader', 'peopleCard', 'topicHeader', 'supertopicHeader'],
    },
    { name: '通用', types: ['text', 'image', 'button'] },
    { name: '解谜', types: ['hotspot'] },
  ];
  MD.esc = esc;
  MD.nl2br = nl2br;
  MD.avatar = avatar;
  MD.cover = cover;

  MD.computeFlow = function (page) {
    const groups = new Map();
    const header = [];
    (page.nodes || []).forEach(function (n) {
      if (n.type === 'header') {
        header.push(n.id);
        return;
      }
      const key = Math.round(n.x / 10) + '|' + Math.round(n.w / 10);
      if (!groups.has(key)) groups.set(key, { start: n.y, gap: 16, ids: [] });
      const g = groups.get(key);
      g.ids.push(n.id);
      if (n.y < g.start) g.start = n.y;
    });
    const flow = [];
    if (header.length) flow.push({ start: 0, gap: 0, ids: header });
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
        }
      });
    });
  };

  MD.renderNode = function (node) {
    const d = registry[node.type];
    if (!d) return '';
    const label = node.type === 'hotspot' ? ' data-label="' + esc((node.props || {}).label || '热点') + '"' : '';
    const h = node.h ? 'height:' + num(node.h, 0) + 'px;' : '';
    return (
      '<div class="md-node" data-node-id="' + esc(node.id) + '" data-type="' + esc(node.type) + '"' + label +
      ' style="left:' + num(node.x, 0) + 'px;top:' + num(node.y, 0) + 'px;width:' + num(node.w, 200) + 'px;' + h + '">' +
      d.render(node) +
      '</div>'
    );
  };

  /* ---------- 超话页自动绑定 ----------
   * 绑定依据：帖子 props.supertopicPage 指向的页面。
   * 该页面会为每张“挂了本页超话”的源帖子维护一张引用卡片（autoSupertopic）。
   * 只增量维护自动卡片；页面里手动放的组件不动。返回变更条数。 */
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
    return changed;
  };

  MD.sanitizeRichHTML = sanitizeRichHTML;
  MD.postContentHTML = postContentHTML;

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
