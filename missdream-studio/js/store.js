/* 网页工坊 · 项目状态与持久化 */
(function () {
  const MD = (window.MD = window.MD || {});
  const KEY = 'missdream.studio.project.v4';

  let state = null;
  let saveTimer = null;
  let saveCb = null;
  let persist = true;

  const clone = (o) => JSON.parse(JSON.stringify(o));

  function uid(prefix) {
    return (
      (prefix || 'n') +
      '_' +
      Math.random().toString(36).slice(2, 7) +
      Date.now().toString(36).slice(-4)
    );
  }

  function makeNode(type, x, y, w, props, actions, extra) {
    const def = MD.COMPONENTS[type];
    const node = {
      id: uid('n'),
      type: type,
      x: Math.round(x),
      y: Math.round(y),
      w: Math.round(w || def.width || 300),
      props: Object.assign(clone(def.defaults), clone(props || {})),
      actions: clone(actions || []),
      regionActions: {},
    };
    if (extra) Object.assign(node, clone(extra));
    if (type === 'hotspot' && !node.h) node.h = 56;
    return node;
  }

  function defaultSections() {
    return [
      { id: 'weijie', name: '微界', slug: 'weijie' },
      { id: 'oo', name: 'OO', slug: 'oo' },
      { id: 'bili', name: '噼哩噼哩', slug: 'bili' },
      { id: 'forum', name: '论坛', slug: 'forum' },
      { id: 'official', name: '官网', slug: 'official' },
    ];
  }

  /* 搜索关键词的三把锁（2026-12-11）：分区锁 / 账号锁 / 登录锁。
     旧工程的关键词只有 keys + page；分区与账号留空表示「跟随目标页面」，
     导出时再按目标页面推出来（页面换了分区，关键词跟着走，不会卡在旧分区）。
     账号标识 = 页面里第一个带 space 的组件（噼哩空间侧栏 / 横幅 / 标签栏）。
     论坛未登录时整站是「请先登录后浏览帖子」，所以论坛关键词默认要登录后才算命中。 */
  function pageAccountTag(p) {
    const nodes = (p && p.nodes) || [];
    for (let i = 0; i < nodes.length; i++) {
      const sp = nodes[i] && nodes[i].props ? nodes[i].props.space : '';
      if (sp) return String(sp);
    }
    return '';
  }

  function defaultLoginOnly(section) {
    return section === 'forum';
  }

  function upgradeSearchKeywords(s) {
    if (!s || !Array.isArray(s.pages)) return s;
    if (!Array.isArray(s.searchKeywords)) s.searchKeywords = [];
    const byId = {};
    s.pages.forEach(function (p) {
      byId[p.id] = p;
    });
    s.searchKeywords.forEach(function (k) {
      if (!k || typeof k !== 'object') return;
      const p = byId[k.page];
      const sec = p ? p.section || '' : '';
      if (k.section === undefined || k.section === null) k.section = '';
      if (k.account === undefined || k.account === null) k.account = '';
      if (k.loginOnly === undefined || k.loginOnly === null) k.loginOnly = defaultLoginOnly(k.section || sec);
    });
    return s;
  }

  /* 旧工程迁移：补分区、补 page.section、修正 activePage / activeSection。
     只做增量，不删任何页面。 */
  function migrate(s) {
    if (!s || !Array.isArray(s.pages)) return s;
    if (!Array.isArray(s.sections) || !s.sections.length) s.sections = defaultSections();
    const ids = new Set(s.sections.map(function (x) { return x.id; }));
    s.pages.forEach(function (p) {
      if (!p.section || !ids.has(p.section)) p.section = 'weijie';
    });
    if (!s.activeSection || !ids.has(s.activeSection)) {
      const ap = s.pages.find(function (p) { return p.id === s.activePage; });
      s.activeSection = ap ? ap.section : s.sections[0].id;
    }
    if (!s.pages.some(function (p) { return p.id === s.activePage; })) {
      const first = s.pages.find(function (p) { return p.section === s.activeSection; }) || s.pages[0];
      s.activePage = first ? first.id : '';
    }
    upgradeSearchKeywords(s);
    return s;
  }

  function defaultProject() {
    const AV = {
      lin: MD.avatar('林', '#d0ebff', '#74c0fc'),
      night: MD.avatar('夜', '#ffe3e3', '#ff8787'),
      gua: MD.avatar('瓜', '#fff3bf', '#ffd43b'),
      zhou: MD.avatar('周', '#d3f9d8', '#69db7c'),
      anon: MD.avatar('匿', '#e5dbff', '#b197fc'),
    };
    const studioCover = MD.cover('图片占位 · 深夜的录音室', '#2b2f45', '#6b4f8a');
    const flowerCover = MD.cover('图片占位 · 向日葵', '#3f6b2a', '#e0b53c');
    const beachCover = MD.cover('封面 · 海边', '#8fd3f4', '#f6d7b0');

    const C1 = [
      { avatar: AV.zhou, name: '周叙', time: '2 小时前', content: '23:40？我 23:04 在楼下看见你办公室的灯还亮着。', likes: '128' },
      { avatar: AV.anon, name: '匿名用户', time: '1 小时前', content: '消防通道的门是从里面反锁的，你怎么出去的？', likes: '96' },
      { avatar: AV.night, name: '夜航星', time: '1 小时前', content: '谱子的事有眉目了吗？', likes: '47' },
      { avatar: AV.lin, name: '林晚（作者）', time: '56 分钟前', content: '别问了，我没事。', likes: '892' },
    ];
    const R1 = [
      { avatar: AV.zhou, name: '周叙', time: '2 小时前', content: '23:04 的灯还亮着，这条我转给更多人看。', likes: '128' },
      { avatar: AV.anon, name: '匿名用户', time: '1 小时前', content: '消防通道反锁，细思极恐。', likes: '96' },
      { avatar: AV.night, name: '夜航星', time: '1 小时前', content: '《捕梦网》的谱子……', likes: '47' },
      { avatar: AV.gua, name: '瓜田速报', time: '56 分钟前', content: '已关注，蹲后续。', likes: '892' },
    ];
    const C2 = [
      { avatar: AV.zhou, name: '小满', time: '4 小时前', content: '新鼓组比上一版稳，6/8 那段留着吧。', likes: '36' },
      { avatar: AV.anon, name: '阿遥', time: '3 小时前', content: '想听原版 +1。', likes: '18' },
    ];
    const R2 = [
      { avatar: AV.zhou, name: '周叙', time: '4 小时前', content: '转发支持，等一个原版。', likes: '12' },
      { avatar: AV.anon, name: '匿名用户', time: '3 小时前', content: '蹲。', likes: '6' },
    ];
    const C3 = [
      { avatar: AV.anon, name: '路人', time: '40 分钟前', content: '又是营销号，散了散了。', likes: '22' },
      { avatar: AV.lin, name: '林晚（作者）', time: '20 分钟前', content: '别转了，谢谢。', likes: '301' },
    ];
    const R3 = [
      { avatar: AV.anon, name: '匿名用户', time: '30 分钟前', content: '已举报。', likes: '9' },
    ];
    const C4 = [
      { avatar: AV.zhou, name: '周叙', time: '5 小时前', content: '这组向日葵拍得真好。', likes: '64' },
      { avatar: AV.night, name: '夜航星', time: '4 小时前', content: '夏天快乐。', likes: '31' },
    ];
    const R4 = [
      { avatar: AV.zhou, name: '小满', time: '4 小时前', content: '转发了，夏天快乐。', likes: '12' },
    ];

    function headerActions() {
      return {
        logo: [{ type: 'goto', page: 'p1' }],
        search: [{ type: 'search', scope: 'all' }],
        login: [{ type: 'goto', page: 'w_login' }],
        avatar: [{ type: 'goto', page: 'p3' }],
      };
    }
    function postActions(withImage) {
      const r = {
        repost: [{ type: 'toggle', panel: 'repost' }],
        comment: [{ type: 'toggle', panel: 'comment' }],
      };
      if (withImage) r.image = [{ type: 'lightbox' }];
      return r;
    }

    const p1 = {
      id: 'p1',
      name: '首页',
      url: 'weijie/index.html',
      background: '#f2f3f5',
      nodes: [],
    };
    p1.nodes.push(
      makeNode('header', 0, 0, 1000, { avatar: AV.lin }, [], { regionActions: headerActions() }),
      makeNode('sideNav', 20, 80, 110, { active: '首页' }),
      makeNode('composer', 140, 80, 600, { avatar: AV.lin }),
      makeNode('feedTabs', 140, 216, 600, {}),
      makeNode(
        'post',
        140,
        272,
        600,
        {
          avatar: AV.lin,
          name: '林晚',
          time: '3 小时前 · 来自 微界网页版',
          content:
            '昨晚 23:40 我还在办公室，整层楼只剩我一个。\n走的时候，消防通道的门是从里面反锁的。\n\n《捕梦网》还差最后一段，明天见。',
          image: studioCover,
          reposts: '57',
          comments: '486',
          likes: '3284',
          verified: true,
          commentList: C1,
          repostList: R1,
        },
        [],
        { regionActions: postActions(false) }
      ),
      makeNode(
        'post',
        140,
        832,
        600,
        {
          avatar: AV.night,
          name: '夜航星',
          time: '5 小时前 · 来自 微界网页版',
          content: '重听了林晚昨晚那条，消防通道那句还是起鸡皮疙瘩。',
          image: '',
          reposts: '24',
          comments: '118',
          likes: '912',
          verified: false,
          fwOn: true,
          fwMedia: 'image',
          fwAvatar: AV.lin,
          fwName: '林晚',
          fwVerified: true,
          fwTime: '3 小时前 · 来自 微界网页版',
          fwSupertopic: '捕梦网',
          fwContent: '昨晚 23:40 我还在办公室，整层楼只剩我一个。\n走的时候，消防通道的门是从里面反锁的。\n\n《捕梦网》还差最后一段，明天见。',
          fwContentFormat: 'text',
          fwImage: studioCover,
          fwVideoDuration: '',
          commentList: C2,
          repostList: R2,
        },
        [],
        { regionActions: postActions(false) }
      ),
      makeNode(
        'post',
        140,
        1042,
        600,
        {
          avatar: AV.gua,
          name: '瓜田速报',
          time: '1 小时前 · 来自 微界网页版',
          content: '某音乐人深夜买醉？知情人：新歌疑似抄袭。\n评论区已经吵起来了。',
          image: '',
          reposts: '866',
          comments: '3204',
          likes: '1.2万',
          verified: false,
          commentList: C3,
          repostList: R3,
        },
        [],
        { regionActions: postActions(false) }
      ),
      makeNode('trending', 760, 80, 220, {}, [], {
        regionActions: {
          'item.0': [{ type: 'goto', page: 'p4' }],
          'item.1': [{ type: 'goto', page: 'p4' }],
        },
      }),
      makeNode('text', 140, 1260, 600, {
        content: '微界 · 让每一次发声都被看见',
        size: 12,
        color: '#8a919c',
        weight: '400',
        align: 'center',
        lineHeight: 1.6,
      })
    );

    const p3 = {
      id: 'p3',
      name: '个人主页',
      url: 'weijie/profile-01.html',
      background: '#f2f3f5',
      nodes: [],
    };
    p3.nodes.push(
      makeNode('header', 0, 0, 1000, { avatar: AV.lin, active: '我' }, [], { regionActions: headerActions() }),
      makeNode('sideNav', 20, 80, 110, {
        items: [
          { label: '我的主页', count: '' },
          { label: '我的关注', count: '' },
          { label: '我的粉丝', count: '' },
          { label: '我的经常访问', count: '' },
          { label: '我的收藏', count: '' },
          { label: '我的赞', count: '' },
        ],
        active: '我的主页',
      }),
      makeNode('profileHeader', 140, 80, 600, {
        cover: beachCover,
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
      }, [], { regionActions: { searchMine: [{ type: 'search', scope: 'mine' }] } }),
      makeNode('weiboLoginTip', 140, 80, 600, {}, [], {
        regionActions: { login: [{ type: 'goto', page: 'w_login' }] },
      }),
      makeNode(
        'post',
        140,
        500,
        600,
        {
          avatar: AV.lin,
          name: '林晚',
          time: '昨天 19:18 · 来自 微界轻享版',
          content: '楼下的向日葵开了。\n今年第一次觉得，夏天好像也没那么难熬。',
          image: flowerCover,
          reposts: '18',
          comments: '64',
          likes: '892',
          verified: true,
          commentList: C4,
          repostList: R4,
        },
        [],
        { regionActions: postActions(true) }
      ),
      makeNode(
        'post',
        140,
        900,
        600,
        {
          avatar: AV.lin,
          name: '林晚',
          time: '昨天 22:40 · 来自 微界轻享版',
          visibility: 'fans',
          content: '排练室的灯换成了暖色。\n这段 demo 先给你们听，别外传。',
          image: MD.cover('仅粉丝 · 排练室', '#3b2f4f', '#e0a15c'),
          reposts: '4',
          comments: '18',
          likes: '126',
          verified: true,
          commentList: [],
          repostList: [],
        },
        [],
        { regionActions: postActions(true) }
      ),
      makeNode(
        'post',
        140,
        1300,
        600,
        {
          avatar: AV.lin,
          name: '林晚',
          time: '2 天前 · 来自 微界网页版',
          visibility: 'friends',
          content: '周叙，你要的谱子打印好了，放你桌上了。\n周五别迟到。',
          image: '',
          reposts: '2',
          comments: '9',
          likes: '38',
          verified: true,
          commentList: [],
          repostList: [],
        },
        [],
        { regionActions: postActions(false) }
      ),
      makeNode(
        'post',
        140,
        1700,
        600,
        {
          avatar: AV.lin,
          name: '林晚',
          time: '3 天前 · 来自 微界网页版',
          visibility: 'self',
          content: '凌晨四点，还在改最后一段。\n明天要是还改不出来，就当没写过。',
          image: '',
          reposts: '0',
          comments: '0',
          likes: '1',
          verified: true,
          commentList: [],
          repostList: [],
        },
        [],
        { regionActions: postActions(false) }
      ),
      makeNode('peopleCard', 760, 80, 220, {
        title: '你可能感兴趣的人',
        items: [
          { avatar: AV.night, name: '夜航星', desc: '独立音乐人' },
          { avatar: AV.zhou, name: '周叙', desc: '摄影博主' },
          { avatar: AV.gua, name: '瓜田速报', desc: '资讯博主' },
        ],
      })
    );

    const p4 = {
      id: 'p4',
      name: '热搜词条',
      url: 'weijie/topic-01.html',
      background: '#f2f3f5',
      nodes: [],
    };
    p4.nodes.push(
      makeNode('header', 0, 0, 1000, { avatar: AV.lin, active: '发现' }, [], { regionActions: headerActions() }),
      makeNode('topicHeader', 140, 80, 600, {
        tag: '#捕梦网#',
        heat: '128.4万讨论 · 3.2亿阅读',
        desc: '一首没写完的歌，和一场没人预料到的网暴。',
      }),
      makeNode(
        'post',
        140,
        260,
        600,
        {
          avatar: AV.lin,
          name: '林晚',
          time: '3 小时前 · 来自 微界网页版',
          content:
            '昨晚 23:40 我还在办公室，整层楼只剩我一个。\n走的时候，消防通道的门是从里面反锁的。\n\n《捕梦网》还差最后一段，明天见。',
          image: studioCover,
          reposts: '57',
          comments: '486',
          likes: '3284',
          verified: true,
          commentList: C1,
          repostList: R1,
        },
        [],
        { regionActions: postActions(false) }
      ),
      makeNode(
        'post',
        140,
        820,
        600,
        {
          avatar: AV.night,
          name: '夜航星',
          time: '5 小时前 · 来自 微界网页版',
          content: '新小样的鼓组重做了三版，还是不对。\n有人听过原版吗？',
          image: '',
          reposts: '24',
          comments: '118',
          likes: '912',
          verified: false,
          commentList: C2,
          repostList: R2,
        },
        [],
        { regionActions: postActions(false) }
      ),
      makeNode('trending', 760, 80, 220, {}, [], {
        regionActions: {
          'item.0': [{ type: 'goto', page: 'p4' }],
          'item.1': [{ type: 'goto', page: 'p4' }],
        },
      })
    );

    const detailPages = [];
    const sources = [];
    [p1, p3, p4].forEach(function (p) {
      p.nodes.forEach(function (n) {
        if (n.type === 'post' && !n.refId) sources.push(n);
      });
    });
    let detailIndex = 0;
    sources.forEach(function (src) {
      const vis = (src.props || {}).visibility || 'public';
      if (vis !== 'public') return; // 私密帖不建详情页，避免绕过可见性
      detailIndex++;
      const pageId = 'd_' + src.id;
      const srcPage = [p1, p3, p4].find(function (pg) { return (pg.nodes || []).indexOf(src) >= 0; });
      const srcPageId = srcPage ? srcPage.id : 'p1';
      src.regionActions = src.regionActions || {};
      src.regionActions.detail = [{ type: 'goto', page: pageId }];
      const dpage = {
        id: pageId,
        name: '详情 · ' + (src.props.name || '帖子') + ' ' + detailIndex,
        url: 'weijie/post-' + detailIndex + '.html',
        background: '#f2f3f5',
        nodes: [],
      };
      dpage.nodes.push(
        makeNode('header', 0, 0, 1000, { avatar: AV.lin }, [], { regionActions: headerActions() })
      );
      dpage.nodes.push(
        makeNode('post', 140, 80, 600, src.props, [], {
          refId: src.id,
          detailRef: true,
          sourcePage: srcPageId,
          openPanel: 'comment',
          regionActions: Object.assign(clone(src.regionActions), {
            back: [{ type: 'goto', page: srcPageId }],
          }),
        })
      );
      detailPages.push(dpage);
    });

    const loginPage = {
      id: 'w_login',
      name: '微界登录',
      url: 'weijie/login.html',
      background: '#f2f3f5',
      nodes: [],
    };
    loginPage.nodes.push(
      makeNode('weiboLogin', 270, 110, 460, {}, [], {
        regionActions: {
          login: [{ type: 'weibologin', page: 'p3' }],
          phoneTab: [{ type: 'toast', text: '验证码登录已屏蔽' }],
          forgot: [{ type: 'toast', text: '示例：请联系管理员' }],
          terms: [{ type: 'toast', text: '示例：用户协议' }],
          privacy: [{ type: 'toast', text: '示例：隐私条款' }],
          back: [{ type: 'goto', page: 'p1' }],
        },
      })
    );

    const microPages = [p1, p3, p4, loginPage].concat(detailPages);
    microPages.forEach(function (p) {
      p.section = 'weijie';
    });

    /* ---------- 噼哩噼哩分区示例页 ---------- */
    function biliPages() {
      const b = MD.cover;
      const headerActions = {
        logo: [{ type: 'goto', page: 'b_space' }],
        search: [{ type: 'search', scope: 'all' }],
        upload: [{ type: 'toast', text: '示例：投稿入口' }],
        avatar: [{ type: 'goto', page: 'b_space' }],
      };
      const tabActions = {
        'tab.home': [{ type: 'goto', page: 'b_space' }],
        'tab.dynamic': [{ type: 'goto', page: 'b_dynamic' }],
        'tab.videos': [{ type: 'toast', text: '示例：投稿列表' }],
        'tab.collections': [{ type: 'goto', page: 'b_collection' }],
        'tab.favorites': [{ type: 'toast', text: '示例：收藏夹' }],
        search: [{ type: 'dynsearch', page: 'b_dynamic' }],
      };
      function bHeader() {
        return makeNode('biliHeader', 0, 0, 1000, { avatar: AV.lin }, [], { regionActions: headerActions });
      }
      /* 空间头：同一账号（props.space）的空间头/标签栏会在 MD.syncBiliChrome 里互相同步 */
      function bBanner() {
        return makeNode('biliSpaceBanner', 0, 80, 1000, {
          space: 'linwan',
          cover: b('空间横幅 · 黄昏的图书馆', '#f6b26b', '#8e7cc3'),
          avatar: AV.lin,
          name: '林晚',
          sign: '她说，梦是还没写完的那首歌。\n白天写词，夜里录音；欢迎来到《捕梦网》的世界。',
        }, [], {
          regionActions: {
            follow: [{ type: 'toast', text: '已关注（示例）' }],
            message: [{ type: 'toast', text: '发消息（示例）' }],
          },
        });
      }
      function bTabs(active) {
        return makeNode('biliSpaceTabs', 0, 80, 1000, { space: 'linwan', active: active }, [], { regionActions: tabActions });
      }

      const videos = [
        { cover: b('《捕梦网》深夜录音室', '#2b2f45', '#6b4f8a'), duration: '03:41', plays: '3.6万', danmaku: '39', title: '林晚原创 / 捕梦网 / 深夜录音室 / 2026 独立音乐创作赛', author: '林晚', date: '12月1日', badge: '合作' },
        { cover: b('幕后 01 · 消防通道', '#3b3f5c', '#8e7cc3'), duration: '04:52', plays: '1.2万', danmaku: '18', title: '《捕梦网》幕后 01：消防通道那一夜，我们录了什么', author: '林晚', date: '12月1日', badge: '' },
        { cover: b('幕后 02 · 23:04 的灯', '#5b6c8f', '#2b2f45'), duration: '02:33', plays: '8610', danmaku: '7', title: '《捕梦网》幕后 02：23:04 的灯与最后一段和声', author: '林晚', date: '12月1日', badge: '' },
        { cover: b('现场 · 向日葵', '#f6b26b', '#e06400'), duration: '03:15', plays: '4321', danmaku: '12', title: '《捕梦网》现场版：楼下向日葵开的时候', author: '林晚', date: '11月30日', badge: '' },
        { cover: b('demo · 06:22', '#69db7c', '#2b7a4b'), duration: '01:58', plays: '987', danmaku: '3', title: '《捕梦网》最初 demo：06:22 的版本', author: '林晚', date: '11月29日', badge: '' },
        { cover: b('PV · 未寄出的信', '#b197fc', '#5f3dc4'), duration: '03:03', plays: '1.1万', danmaku: '24', title: '《捕梦网》PV：未寄出的那封信', author: '林晚', date: '11月28日', badge: '' },
      ];

      const collectionItems = [
        { cover: b('幕后 01', '#3b3f5c', '#8e7cc3'), duration: '04:52', title: '《捕梦网》幕后 01：消防通道', plays: '1.2万', date: '12月1日' },
        { cover: b('幕后 02', '#5b6c8f', '#2b2f45'), duration: '02:33', title: '《捕梦网》幕后 02：23:04 的灯', plays: '8610', date: '12月1日' },
        { cover: b('幕后 03', '#8e7cc3', '#5f3dc4'), duration: '03:26', title: '《捕梦网》幕后 03：鼓组的三次重做', plays: '5320', date: '11月30日' },
        { cover: b('幕后 04', '#f6b26b', '#e06400'), duration: '03:17', title: '《捕梦网》幕后 04：向日葵与夏天', plays: '3257', date: '11月29日' },
      ];

      const space = {
        id: 'b_space',
        section: 'bili',
        name: '个人主页 · 林晚',
        url: 'bili/space.html',
        background: '#f6f7f8',
        nodes: [],
      };
      space.nodes.push(bHeader());
      space.nodes.push(bBanner());
      space.nodes.push(bTabs('主页'));
      space.nodes.push(
        makeNode('biliPinnedVideo', 140, 330, 600, {
          cover: videos[0].cover,
          duration: videos[0].duration,
          title: videos[0].title,
          badge: '合作',
          plays: '3.6万',
          danmaku: '39',
          date: '2026年12月1日',
          desc: '不需要特别的机缘，长久的相处便成为某种情愫的沃土。也却也需要特别的机缘，让情愫于一夜间挣破花苞。',
        }, [], { regionActions: { cover: [{ type: 'goto', page: 'b_video' }] } })
      );
      space.nodes.push(
        makeNode('biliVideoGrid', 140, 620, 600, { title: '视频', sub: '最新发布', items: videos }, [], {
          regionActions: {
            'video.0': [{ type: 'goto', page: 'b_video' }],
            'video.1': [{ type: 'goto', page: 'b_video' }],
            'video.2': [{ type: 'goto', page: 'b_video' }],
            'video.3': [{ type: 'goto', page: 'b_video' }],
            'video.4': [{ type: 'goto', page: 'b_video' }],
            'video.5': [{ type: 'goto', page: 'b_video' }],
          },
        })
      );
      space.nodes.push(
        makeNode('biliCollectionBlock', 140, 1200, 600, {
          title: '合集 · 捕梦网·幕后', count: '4', playAll: '播放全部', more: '查看更多', items: collectionItems,
        }, [], {
          regionActions: {
            more: [{ type: 'goto', page: 'b_collection' }],
            playAll: [{ type: 'toast', text: '示例：播放全部' }],
            'item.0': [{ type: 'goto', page: 'b_video' }],
            'item.1': [{ type: 'goto', page: 'b_video' }],
            'item.2': [{ type: 'goto', page: 'b_video' }],
            'item.3': [{ type: 'goto', page: 'b_video' }],
          },
        })
      );
      space.nodes.push(
        makeNode('biliSpaceSidebar', 760, 330, 220, { school: '南城大学' }, [], {
          regionActions: {
            school: [{ type: 'goto', page: 'o_school' }],
            live: [{ type: 'toast', text: '主播不在，开播时会在动态通知你' }],
          },
        })
      );

      const dynamic = {
        id: 'b_dynamic',
        section: 'bili',
        name: '动态 · 林晚',
        url: 'bili/dynamic.html',
        background: '#f6f7f8',
        nodes: [],
      };
      dynamic.nodes.push(bHeader());
      dynamic.nodes.push(bBanner());
      dynamic.nodes.push(bTabs('动态'));
      dynamic.nodes.push(
        makeNode('biliFeedFilter', 20, 150, 110, { active: '全部' }, [], {
          regionActions: {
            all: [{ type: 'toast', text: '全部动态' }],
            video: [{ type: 'toast', text: '只看视频（示例）' }],
          },
        })
      );
      dynamic.nodes.push(
        makeNode('biliDynamicCard', 140, 150, 600, {
          avatar: AV.lin,
          name: '林晚',
          date: '12月1日 23:40',
          content: '录音室的灯还亮着。\n《捕梦网》最后一段，今晚一定要把它录完。',
          image: b('动态配图 · 深夜的录音室', '#2b2f45', '#6b4f8a'),
          reposts: '57',
          comments: '486',
          commentList: [
            { avatar: AV.zhou, name: '周叙', time: '1 小时前', content: '灯还亮着就说明还没录完，等你。', likes: '128' },
            { avatar: AV.anon, name: '匿名用户', time: '40 分钟前', content: '消防通道的门到底是谁反锁的？', likes: '96' },
            { avatar: AV.night, name: '夜航星', time: '20 分钟前', content: '最后一段和声我来帮你垫。', likes: '47' },
          ],
          repostList: [
            { avatar: AV.zhou, name: '周叙', time: '2 小时前', content: '转了，蹲一个原版。', likes: '12' },
            { avatar: AV.gua, name: '瓜田速报', time: '1 小时前', content: '已关注，蹲后续。', likes: '8' },
          ],
        }, [], {
          regionActions: {
            avatar: [{ type: 'goto', page: 'b_space' }],
            repost: [{ type: 'toggle', panel: 'repost' }],
            comment: [{ type: 'toggle', panel: 'comment' }],
          },
        })
      );
      dynamic.nodes.push(
        makeNode('biliDynamicCard', 140, 900, 600, {
          avatar: AV.night,
          name: '夜航星',
          date: '12月1日 21:10',
          content: '新小样的鼓组重做了三版，还是不对。\n有人听过原版吗？',
          image: b('动态配图 · 鼓组小样', '#3b3f5c', '#8e7cc3'),
          reposts: '24',
          comments: '118',
          commentList: [
            { avatar: AV.lin, name: '林晚', time: '50 分钟前', content: '6/8 那段留着吧，和《捕梦网》很合。', likes: '36' },
          ],
          repostList: [],
        }, [], {
          regionActions: {
            avatar: [{ type: 'goto', page: 'b_space' }],
            repost: [{ type: 'toggle', panel: 'repost' }],
            comment: [{ type: 'toggle', panel: 'comment' }],
          },
        })
      );
      dynamic.nodes.push(
        makeNode('biliSpaceSidebar', 760, 150, 220, { school: '南城大学' }, [], {
          regionActions: {
            school: [{ type: 'goto', page: 'o_school' }],
            live: [{ type: 'toast', text: '主播不在，开播时会在动态通知你' }],
          },
        })
      );

      const video = {
        id: 'b_video',
        section: 'bili',
        name: '视频 · 捕梦网',
        url: 'bili/video.html',
        background: '#f6f7f8',
        nodes: [],
      };
      video.nodes.push(bHeader());
      video.nodes.push(
        makeNode('biliVideoInfo', 140, 80, 600, {
          title: '林晚原创 / 捕梦网 / “深夜录音室” / 2026 独立音乐创作赛',
          plays: '3.6万', danmaku: '39', date: '2026-12-01 23:40', note: '未经作者授权，禁止转载',
        })
      );
      video.nodes.push(
        makeNode('biliPlayer', 140, 190, 600, {}, [], {
          regionActions: { player: [{ type: 'toast', text: '示例：正在播放《捕梦网》（深夜录音室）' }] },
        })
      );
      video.nodes.push(
        makeNode('biliDanmakuBar', 140, 620, 600, {}, [], {
          regionActions: {
            send: [{ type: 'toast', text: '弹幕已发送（示例）' }],
            settings: [{ type: 'toast', text: '弹幕设置（示例）' }],
          },
        })
      );
      video.nodes.push(
        makeNode('biliVideoActions', 140, 700, 600, {}, [], {
          regionActions: {
            like: [{ type: 'toast', text: '已点赞（示例）' }],
            coin: [{ type: 'toast', text: '已投币（示例）' }],
            fav: [{ type: 'toast', text: '已收藏（示例）' }],
            share: [{ type: 'toast', text: '已转发（示例）' }],
          },
        })
      );
      video.nodes.push(
        makeNode('biliComments', 140, 780, 600, {
          count: '204', sort: '最热', placeholder: '万水千山总是情，评论两句行不行',
          items: [
            {
              avatar: AV.zhou, name: '周叙', level: 'LV6', pinned: true,
              content: '谢谢参与制作的老师以及来支持的大家！《捕梦网》承载着我高中时期那份或许稚嫩却始终清澈的感情，是雏鸟会长大翱翔于天际后的回首。',
              date: '2026-12-02 11:21', likes: '73', replyCount: '2',
              replies: [
                { name: '夜航星', content: '老师可以投网易云吗！太神了', contentFormat: 'text' },
                { name: '瓜田速报', content: '蹲一个原版 +1', contentFormat: 'text' },
              ],
              image: '',
            },
            {
              avatar: AV.anon, name: '匿名用户', level: 'LV3', pinned: false,
              content: '上周日推而来，真的很喜欢的一首歌。',
              date: '2026-12-02 09:40', likes: '21', replyCount: '', replies: [],
              image: b('评论配图 · 歌单截图', '#eef0f3', '#c3c9d4'),
            },
            {
              avatar: AV.night, name: '夜航星', level: 'LV5', pinned: false,
              content: '循环了一整晚。消防通道那段和声太顶了。',
              date: '2026-12-02 08:15', likes: '12', replyCount: '1',
              replies: [
                { name: '匿名用户', content: '同感，23:04 的灯那段也是', contentFormat: 'text' },
              ],
              image: '',
            },
          ],
        }, [], {
          regionActions: {
            'avatar.0': [{ type: 'goto', page: 'b_space' }],
            'avatar.1': [{ type: 'goto', page: 'b_space' }],
            'avatar.2': [{ type: 'goto', page: 'b_space' }],
            'image.1': [{ type: 'lightbox' }],
            'replies.0': [{ type: 'toggle', panel: 'replies.0' }],
            'replies.2': [{ type: 'toggle', panel: 'replies.2' }],
          },
        })
      );
      video.nodes.push(
        makeNode('biliCreatorTeam', 760, 80, 220, {
          title: '创作团队',
          members: [
            { avatar: AV.lin, name: '林晚', role: 'UP主' },
            { avatar: AV.zhou, name: '周叙', role: '摄影' },
            { avatar: AV.night, name: '夜航星', role: '编曲' },
            { avatar: AV.gua, name: '瓜田速报', role: '宣传' },
          ],
        }, [], {
          regionActions: {
            'creator.0': [{ type: 'goto', page: 'b_space' }],
            'creator.1': [{ type: 'goto', page: 'b_space' }],
            'creator.2': [{ type: 'goto', page: 'b_space' }],
            'creator.3': [{ type: 'goto', page: 'b_space' }],
          },
        })
      );
      video.nodes.push(
        makeNode('biliSideVideos', 760, 330, 220, {
          title: '接下来播放',
          items: [
            { cover: b('背后 01', '#3b3f5c', '#8e7cc3'), duration: '04:52', title: '《捕梦网》幕后 01：消防通道', author: '林晚', plays: '1.2万', danmaku: '18' },
            { cover: b('背后 02', '#5b6c8f', '#2b2f45'), duration: '02:33', title: '《捕梦网》幕后 02：23:04 的灯', author: '林晚', plays: '8610', danmaku: '7' },
            { cover: b('现场', '#f6b26b', '#e06400'), duration: '03:15', title: '《捕梦网》现场：楼下的向日葵', author: '林晚', plays: '4321', danmaku: '12' },
            { cover: b('PV', '#b197fc', '#5f3dc4'), duration: '03:03', title: '《捕梦网》PV：未寄出的信', author: '林晚', plays: '1.1万', danmaku: '24' },
          ],
        }, [], {
          regionActions: {
            'video.0': [{ type: 'goto', page: 'b_video' }],
            'video.1': [{ type: 'goto', page: 'b_video' }],
            'video.2': [{ type: 'goto', page: 'b_video' }],
            'video.3': [{ type: 'goto', page: 'b_video' }],
          },
        })
      );

      const collection = {
        id: 'b_collection',
        section: 'bili',
        name: '合集 · 捕梦网·幕后',
        url: 'bili/collection.html',
        background: '#f6f7f8',
        nodes: [],
      };
      collection.nodes.push(bHeader());
      collection.nodes.push(bBanner());
      collection.nodes.push(bTabs('合集和系列'));
      collection.nodes.push(
        makeNode('biliVideoGrid', 140, 80, 600, {
          title: '合集 · 捕梦网·幕后', sub: '共 8 个视频',
          items: [
            { cover: b('幕后 01', '#3b3f5c', '#8e7cc3'), duration: '04:52', plays: '1.2万', danmaku: '18', title: '《捕梦网》幕后 01：消防通道那一夜', author: '林晚', date: '12月1日', badge: '' },
            { cover: b('幕后 02', '#5b6c8f', '#2b2f45'), duration: '02:33', plays: '8610', danmaku: '7', title: '《捕梦网》幕后 02：23:04 的灯', author: '林晚', date: '12月1日', badge: '' },
            { cover: b('幕后 03', '#8e7cc3', '#5f3dc4'), duration: '03:26', plays: '5320', danmaku: '9', title: '《捕梦网》幕后 03：鼓组的三次重做', author: '林晚', date: '11月30日', badge: '' },
            { cover: b('幕后 04', '#f6b26b', '#e06400'), duration: '03:17', plays: '3257', danmaku: '6', title: '《捕梦网》幕后 04：向日葵与夏天', author: '林晚', date: '11月29日', badge: '' },
            { cover: b('幕后 05', '#69db7c', '#2b7a4b'), duration: '02:44', plays: '2870', danmaku: '4', title: '《捕梦网》幕后 05：最早的 demo', author: '林晚', date: '11月28日', badge: '' },
            { cover: b('幕后 06', '#ff8787', '#c92a2a'), duration: '03:52', plays: '2140', danmaku: '3', title: '《捕梦网》幕后 06：和声的故事', author: '林晚', date: '11月27日', badge: '' },
          ],
        }, [], {
          regionActions: {
            'video.0': [{ type: 'goto', page: 'b_video' }],
            'video.1': [{ type: 'goto', page: 'b_video' }],
            'video.2': [{ type: 'goto', page: 'b_video' }],
            'video.3': [{ type: 'goto', page: 'b_video' }],
            'video.4': [{ type: 'goto', page: 'b_video' }],
            'video.5': [{ type: 'goto', page: 'b_video' }],
          },
        })
      );

      return [space, dynamic, video, collection];
    }

    /* ---------- 论坛分区示例页 ---------- */
    function forumPages() {
      const AVF = {
        chen: MD.avatar('陈', '#d3f9d8', '#69db7c'),
        jiang: MD.avatar('江', '#d0ebff', '#74c0fc'),
        man: MD.avatar('满', '#fff3bf', '#ffd43b'),
        anon: MD.avatar('匿', '#e5dbff', '#b197fc'),
        admin: MD.avatar('务', '#ffe3e3', '#ff8787'),
      };
      const headerActions = {
        logo: [{ type: 'goto', page: 'f_home' }],
        login: [{ type: 'forumlogin' }],
        register: [{ type: 'toast', text: '示例：注册入口' }],
      };
      function fHeader() {
        return makeNode('forumHeader', 0, 0, 1000, { account: '20160529', password: 'moyan0529' }, [], {
          regionActions: headerActions,
        });
      }
      const threadLinks = {
        a: { type: 'goto', page: 'f_thread_a' },
        b: { type: 'goto', page: 'f_thread_b' },
        notice: { type: 'goto', page: 'f_notice' },
      };
      function fSide(school) {
        return makeNode('forumSide', 760, 80, 220, { modName: '江野', modNote: '版主 · 在线' }, [], {
          regionActions: {
            'related.0': [{ type: 'goto', page: 'f_thread_b' }],
            'related.1': [{ type: 'goto', page: 'f_thread_b' }],
          },
        });
      }

      const home = {
        id: 'f_home',
        section: 'forum',
        name: '论坛首页',
        url: 'forum/index.html',
        background: '#eef2f0',
        nodes: [],
      };
      home.nodes.push(fHeader());
      home.nodes.push(
        makeNode('forumNotice', 140, 90, 600, {}, [], {
          regionActions: { notice: [{ type: 'goto', page: 'f_notice' }] },
        })
      );
      home.nodes.push(
        makeNode('forumBoards', 140, 430, 600, {}, [], {
          regionActions: {
            'board.0': [{ type: 'goto', page: 'f_latest' }],
            'board.1': [{ type: 'toast', text: '示例：校园杂谈' }],
            'board.2': [{ type: 'toast', text: '示例：二手市场' }],
            'board.3': [{ type: 'toast', text: '示例：恋爱树洞' }],
            'board.4': [{ type: 'toast', text: '示例：打听求助' }],
          },
        })
      );
      home.nodes.push(
        makeNode('forumTopicLinks', 760, 90, 220, {}, [], {
          regionActions: {
            'topic.0': [{ type: 'goto', page: 'f_thread_a' }],
            'topic.1': [{ type: 'goto', page: 'f_thread_b' }],
            'topic.2': [{ type: 'goto', page: 'f_thread_b' }],
            'topic.3': [{ type: 'goto', page: 'f_thread_b' }],
            'topic.4': [{ type: 'goto', page: 'f_thread_a' }],
          },
        })
      );
      home.nodes.push(fSide());

      const latest = {
        id: 'f_latest',
        section: 'forum',
        name: '最新发帖',
        url: 'forum/latest.html',
        background: '#eef2f0',
        nodes: [],
      };
      latest.nodes.push(fHeader());
      latest.nodes.push(
        makeNode('forumCrumbs', 140, 90, 600, {
          items: [{ text: '论坛首页' }, { text: '最新发帖' }],
        }, [], {
          regionActions: { 'crumb.0': [{ type: 'goto', page: 'f_home' }] },
        })
      );
      latest.nodes.push(
        makeNode('forumTopicList', 140, 140, 600, {
          filterLabel: '全部主题',
          sortLatest: '最新发帖',
          sortHot: '热门',
          pageCurrent: '1',
          pageTotal: '2',
          items: [
            { title: '打群架时，你冲在第一个，你觉得喊什么口号最屌爆？', weight: '400', tag: '热门', author: '陈屿', replies: '19', views: '5777', lastAuthor: '匿名用户', lastTime: '12-03 21:40', pages: '2 3' },
            { title: '二手吉他转让，九成新，价格可聊', weight: '400', tag: '二手', author: '江野', replies: '8', views: '1200', lastAuthor: '小满', lastTime: '12-03 21:12', pages: '' },
            { title: '有没有人觉得食堂二楼的糖醋排骨变味了', weight: '400', tag: '新人贴', author: '小满', replies: '12', views: '860', lastAuthor: '匿名用户', lastTime: '12-03 20:58', pages: '' },
            { title: '求助：高二（3）班那个戴眼镜的男生叫什么', weight: '400', tag: '打听', author: '匿名用户', replies: '5', views: '430', lastAuthor: '小满', lastTime: '12-03 20:33', pages: '' },
            { title: '关于晚自习后操场的那件事，我想说几句', weight: '700', tag: '热门', author: '匿名用户', replies: '33', views: '2100', lastAuthor: '江野', lastTime: '12-03 20:10', pages: '2 3 4' },
            { title: '恋爱求助：要不要在毕业前告白', weight: '400', tag: '恋爱', author: '匿名用户', replies: '21', views: '1500', lastAuthor: '陈屿', lastTime: '12-03 19:47', pages: '2' },
            { title: '出闲置：高三复习资料一整套，半送半卖', weight: '400', tag: '二手', author: '小满', replies: '6', views: '300', lastAuthor: '匿名用户', lastTime: '12-03 19:22', pages: '' },
            { title: '新人报到，请多关照', weight: '400', tag: '新人贴', author: '阿遥', replies: '3', views: '120', lastAuthor: '江野', lastTime: '12-03 18:55', pages: '' },
            { title: '打听：学校门口那家奶茶店搬哪去了', weight: '400', tag: '打听', author: '阿遥', replies: '4', views: '260', lastAuthor: '匿名用户', lastTime: '12-03 18:30', pages: '' },
            { title: '停站公告：已发布的帖子仍可登录浏览', weight: '700', tag: '热门', author: '站务管理员', replies: '15', views: '980', lastAuthor: '站务管理员', lastTime: '12-03 17:00', pages: '' },
          ],
        }, [], {
          regionActions: {
            'topic.0': [{ type: 'goto', page: 'f_thread_a' }],
            'topic.1': [{ type: 'goto', page: 'f_thread_b' }],
            'topic.2': [{ type: 'goto', page: 'f_thread_a' }],
            'topic.3': [{ type: 'goto', page: 'f_thread_b' }],
            'topic.4': [{ type: 'goto', page: 'f_thread_a' }],
            'topic.5': [{ type: 'goto', page: 'f_thread_b' }],
            'topic.6': [{ type: 'goto', page: 'f_thread_b' }],
            'topic.7': [{ type: 'goto', page: 'f_thread_a' }],
            'topic.8': [{ type: 'goto', page: 'f_thread_b' }],
            'topic.9': [{ type: 'goto', page: 'f_notice' }],
          },
        })
      );
      latest.nodes.push(fSide());

      function threadPage(id, name, url, title, weight, meta, floors, side) {
        const page = { id: id, section: 'forum', name: name, url: url, background: '#eef2f0', nodes: [] };
        page.nodes.push(fHeader());
        page.nodes.push(
          makeNode('forumCrumbs', 140, 90, 600, {
            items: [{ text: '论坛首页' }, { text: '最新发帖' }, { text: name }],
          }, [], {
            regionActions: {
              'crumb.0': [{ type: 'goto', page: 'f_home' }],
              'crumb.1': [{ type: 'goto', page: 'f_latest' }],
            },
          })
        );
        page.nodes.push(makeNode('forumThreadTitle', 140, 130, 600, { title: title, weight: weight, meta: meta }));
        page.nodes.push(
          makeNode('forumThreadBar', 140, 230, 600, {}, [], {
            regionActions: {
              post: [{ type: 'toast', text: '示例：发帖入口' }],
              back: [{ type: 'goto', page: 'f_latest' }],
              next: [{ type: 'toast', text: '已经是最后一页' }],
            },
          })
        );
        floors.forEach(function (f, i) {
          page.nodes.push(
            makeNode('forumFloor', 140, 300 + i * 260, 600, f, [], {
              regionActions: {
                avatar: [{ type: 'toast', text: '示例：查看个人资料' }],
                reply: [{ type: 'toast', text: '示例：引用该楼回复' }],
                quote: [{ type: 'toast', text: '示例：已引用该楼' }],
              },
            })
          );
        });
        page.nodes.push(
          makeNode('forumReplyBox', 140, 300 + floors.length * 260, 600, {}, [], {
            regionActions: {
              submit: [{ type: 'toast', text: '示例：已发表回复' }],
              login: [{ type: 'toast', text: '示例：登录后可回帖' }],
            },
          })
        );
        page.nodes.push(side);
        return page;
      }

      const threadA = threadPage(
        'f_thread_a', '帖子 · 打群架口号', 'forum/thread-a.html',
        '打群架时，你冲在第一个，你觉得喊什么口号最屌爆？', '700',
        '陈屿 发表于 2026-12-03 21:12 · 查看 5777',
        [
          { no: '1', host: true, avatar: AVF.chen, author: '陈屿', level: 'Lv.5', time: '2026-12-03 21:12', text: '打群架时，你冲在第一个，你觉的喊什么口号最屌爆。转', weight: '400', signature: '什么，口号', quote: '' },
          { no: '2', host: false, avatar: AVF.jiang, author: '江野', level: 'Lv.4', time: '2026-12-03 21:18', text: '扎西德勒。', weight: '400', signature: '二手吉他，价格好说', quote: '' },
          { no: '3', host: false, avatar: AVF.anon, author: '匿名用户', level: 'Lv.2', time: '2026-12-03 21:24', text: '楼上笑死我了，这口号是去打架还是去旅游。', weight: '400', signature: '匿名上网，理性发言', quote: '' },
        ],
        fSide()
      );

      const threadB = threadPage(
        'f_thread_b', '帖子 · 二手吉他', 'forum/thread-b.html',
        '二手吉他转让，九成新，价格可聊', '400',
        '江野 发表于 2026-12-03 20:40 · 查看 1200',
        [
          { no: '1', host: true, avatar: AVF.jiang, author: '江野', level: 'Lv.4', time: '2026-12-03 20:40', text: '出一把雅马哈 F310，九成新，琴颈没变形，送琴包和变调夹。\n价格 480，校内面交，可小刀。', weight: '400', signature: '二手吉他，价格好说', quote: '' },
          { no: '2', host: false, avatar: AVF.man, author: '小满', level: 'Lv.3', time: '2026-12-03 20:52', text: '能便宜点吗，400 我今晚就要。', weight: '400', signature: '爱吃食堂二楼', quote: '' },
          { no: '3', host: true, avatar: AVF.jiang, author: '江野', level: 'Lv.4', time: '2026-12-03 21:01', text: '400 可以，明天中午食堂门口见。', weight: '400', signature: '二手吉他，价格好说', quote: '小满：能便宜点吗，400 我今晚就要。' },
        ],
        fSide()
      );

      const notice = {
        id: 'f_notice',
        section: 'forum',
        name: '停站公告',
        url: 'forum/notice.html',
        background: '#eef2f0',
        nodes: [],
      };
      notice.nodes.push(fHeader());
      notice.nodes.push(
        makeNode('forumCrumbs', 140, 90, 600, {
          items: [{ text: '论坛首页' }, { text: '停站公告' }],
        }, [], {
          regionActions: { 'crumb.0': [{ type: 'goto', page: 'f_home' }] },
        })
      );
      notice.nodes.push(
        makeNode('forumThreadTitle', 140, 130, 600, {
          title: '因论坛维护成本日益上涨，本站即日起停站',
          weight: '700',
          meta: '站务管理员 发表于 2026-12-03 17:00 · 置顶',
        })
      );
      notice.nodes.push(
        makeNode('forumThreadBar', 140, 230, 600, {}, [], {
          regionActions: {
            post: [{ type: 'toast', text: '示例：发帖入口' }],
            back: [{ type: 'goto', page: 'f_latest' }],
            next: [{ type: 'toast', text: '已经是最后一页' }],
          },
        })
      );
      notice.nodes.push(
        makeNode('forumFloor', 140, 300, 600, {
          no: '1', host: true, avatar: AVF.admin, author: '站务管理员', level: '站务', time: '2026-12-03 17:00',
          text: '因论坛维护成本日益上涨，本站即日起停站，已发布的帖子登录账号后可正常浏览。\n\n感谢大家这些年在这里留下的每一句话。',
          weight: '400', signature: '东方中学论坛站务组', quote: '',
        }, [], {
          regionActions: {
            avatar: [{ type: 'toast', text: '示例：查看站务资料' }],
            reply: [{ type: 'toast', text: '示例：回复公告' }],
            quote: [{ type: 'toast', text: '示例：引用公告' }],
          },
        })
      );
      notice.nodes.push(
        makeNode('forumFloor', 140, 560, 600, {
          no: '2', host: false, avatar: AVF.anon, author: '匿名用户', level: 'Lv.2', time: '2026-12-03 17:12',
          text: '所以以后还能登录看旧帖吗？', weight: '400', signature: '匿名上网，理性发言', quote: '',
        }, [], {
          regionActions: {
            avatar: [{ type: 'toast', text: '示例：查看个人资料' }],
            reply: [{ type: 'toast', text: '示例：回复该楼' }],
            quote: [{ type: 'toast', text: '示例：已引用该楼' }],
          },
        })
      );
      notice.nodes.push(
        makeNode('forumFloor', 140, 820, 600, {
          no: '3', host: true, avatar: AVF.admin, author: '站务管理员', level: '站务', time: '2026-12-03 17:15',
          text: '可以，登录后旧帖都能正常浏览。停站后不再接受新注册。',
          weight: '400', signature: '东方中学论坛站务组', quote: '匿名用户：所以以后还能登录看旧帖吗？',
        }, [], {
          regionActions: {
            avatar: [{ type: 'toast', text: '示例：查看站务资料' }],
            reply: [{ type: 'toast', text: '示例：回复该楼' }],
            quote: [{ type: 'toast', text: '示例：已引用该楼' }],
          },
        })
      );
      notice.nodes.push(
        makeNode('forumReplyBox', 140, 1080, 600, {}, [], {
          regionActions: {
            submit: [{ type: 'toast', text: '示例：已发表回复' }],
            login: [{ type: 'toast', text: '示例：登录后可回帖' }],
          },
        })
      );
      notice.nodes.push(fSide());

      return [home, latest, threadA, threadB, notice];
    }

    /* ---------- OO 分区示例页 ---------- */
    function ooPages() {
      function ooTitlebarNode(opts) {
        const home = opts && opts.home;
        const props = home ? { homeText: (opts.homeText || '消息') } : {};
        const acts = {
          avatar: [{ type: 'toast', text: '示例：个人资料' }],
          logout: [{ type: 'oologout' }],
          'win.min': [{ type: 'toast', text: '示例：最小化' }],
          'win.max': [{ type: 'toast', text: '示例：最大化' }],
          'win.close': [{ type: 'toast', text: '示例：关闭窗口' }],
        };
        if (home) acts.home = [{ type: 'goto', page: home }];
        return makeNode('ooTitlebar', 0, 0, 1000, props, [], { regionActions: acts });
      }
      function ooContactsNode(opt) {
        const x = opt && typeof opt.x === 'number' ? opt.x : 620;
        const w = opt && typeof opt.w === 'number' ? opt.w : 380;
        const singleTo = opt && opt.singleTo;
        const switchGroups = !!(opt && opt.switchGroups);
        const gAct = function (page) { return [{ type: switchGroups ? 'oogroupswitch' : 'goto', page: page }]; };
        const acts = {
          me: [{ type: 'toast', text: '示例：个人资料' }],
          search: [{ type: 'toast', text: '示例：搜索' }],
          'conv.0': singleTo
            ? [{ type: 'goto', page: singleTo }]
            : [{ type: 'toast', text: '示例：牧星者' }],
          'conv.1': gAct('o_group'),
          'conv.2': gAct('o_group_class'),
          'conv.3': gAct('o_group_club'),
          'conv.4': [{ type: 'toast', text: '示例：切换会话' }],
          'conv.5': [{ type: 'toast', text: '示例：切换会话' }],
        };
        return makeNode('ooContacts', x, 48, w, {}, [], { regionActions: acts });
      }
      function groupMembersNode(cfg) {
        const base = (MD.COMPONENTS.ooGroupMembers || {}).defaults || {};
        const merged = Object.assign({}, base, cfg || {});
        const acts = {
          all: [{ type: 'toast', text: '群成员共 ' + merged.count + ' 人' }],
          announce: [{ type: 'toast', text: '群公告：' + String(merged.announce || '暂无公告').slice(0, 40) }],
        };
        (merged.members || []).forEach(function (m, i) {
          acts['member.' + i] = [{ type: 'toast', text: '已在输入框 @' + m.name }];
        });
        return makeNode('ooGroupMembers', 380, 48, 240, cfg, [], { regionActions: acts });
      }
      function groupChatNode(cfg) {
        return makeNode('ooGroupChat', 0, 48, 620, {
          title: cfg.title,
          groupNo: cfg.groupNo,
          memberCount: cfg.memberCount,
          announce: cfg.announce,
          items: cfg.items,
          history: cfg.history,
        }, [], {
          regionActions: {
            announce: [{ type: 'toggle', panel: 'announce' }],
            members: [{ type: 'oomembers' }],
            history: [{ type: 'toggle', panel: 'history' }],
            historyClose: [{ type: 'toggle', panel: 'history' }],
            more: [{ type: 'toast', text: '示例：群设置' }],
            send: [{ type: 'toast', text: '示例：消息已发送' }],
            close: [{ type: 'toast', text: '示例：关闭群聊' }],
          },
        });
      }
      function groupPage(id, name, url, chat, members) {
        const memberCfg = Object.assign({
          groupName: chat.title,
          groupNo: chat.groupNo,
          announce: chat.announce,
          count: chat.memberCount,
        }, members || {});
        return {
          id: id, section: 'oo', name: name, url: url, background: '#eef3fa',
          nodes: [
            ooTitlebarNode(),
            groupChatNode(chat),
            groupMembersNode(memberCfg),
            ooContactsNode({ x: 620, w: 380, singleTo: 'o_main', switchGroups: true }),
          ],
        };
      }
      function gAva(letter, c1, c2) { return MD.avatar(letter, c1, c2); }

      const login = {
        id: 'o_login',
        section: 'oo',
        name: 'OO 登录',
        url: 'oo/login.html',
        background: '#eaf3fb',
        nodes: [],
      };
      login.nodes.push(
        makeNode('ooLogin', 290, 120, 420, {}, [], {
          regionActions: {
            login: [{ type: 'oologin', page: 'o_main' }],
            phoneTab: [{ type: 'toast', text: '暂不可用' }],
            forgot: [{ type: 'toast', text: '暂不可用' }],
            switch: [{ type: 'toggle', panel: 'accounts' }],
            useInitial: [{ type: 'ooenter', page: 'o_main' }],
            useTarget: [{ type: 'ooselect' }],
            accClose: [{ type: 'toggle', panel: 'accounts' }],
            terms: [{ type: 'toast', text: '示例：服务协议' }],
            privacy: [{ type: 'toast', text: '示例：隐私政策' }],
          },
        })
      );

      const main = {
        id: 'o_main',
        section: 'oo',
        name: 'OO 主界面',
        url: 'oo/main.html',
        background: '#eef3fa',
        nodes: [],
      };
      main.nodes.push(ooTitlebarNode());
      main.nodes.push(
        makeNode('ooChat', 0, 48, 620, {}, [], {
          regionActions: {
            call: [{ type: 'toast', text: '示例：语音通话' }],
            video: [{ type: 'toast', text: '示例：视频通话' }],
            history: [{ type: 'toggle', panel: 'history' }],
            historyClose: [{ type: 'toggle', panel: 'history' }],
            more: [{ type: 'toast', text: '示例：更多' }],
            send: [{ type: 'toast', text: '示例：消息已发送' }],
            close: [{ type: 'toast', text: '示例：关闭会话' }],
          },
        })
      );
      main.nodes.push(ooContactsNode());

      const g1 = groupPage('o_group', '群聊 · 捕梦网筹备组', 'oo/group-main.html', {
        title: '捕梦网筹备组',
        groupNo: '810293741',
        memberCount: '37',
        announce: '明晚 20:00 排练《捕梦网》副歌，带谱子和水；迟到罚唱一首。',
      }, {
        count: '37',
      });

      const g2 = groupPage('o_group_class', '群聊 · 高三（3）班', 'oo/group-class.html', {
        title: '高三（3）班 · 毕业前夜',
        groupNo: '445120087',
        memberCount: '28',
        announce: '毕业相册素材 12/10 截止；周六晚七点，老地方聚。',
        items: [
          { kind: 'time', side: 'other', name: '', role: '', time: '2026/11/30 19:20', text: '', image: '', fileName: '', fileMeta: '' },
          { kind: 'text', side: 'other', name: '班长 陈遇', role: '群主', time: '19:21', text: '周六晚七点，老地方。能来的扣 1。', image: '', fileName: '', fileMeta: '' },
          { kind: 'text', side: 'other', name: '林晚', role: '', time: '19:22', text: '1', image: '', fileName: '', fileMeta: '' },
          { kind: 'text', side: 'other', name: '周叙', role: '', time: '19:23', text: '1，我带相机。', image: '', fileName: '', fileMeta: '' },
          { kind: 'text', side: 'me', name: '枯鹃野鹤。', role: '', time: '19:25', text: '1', image: '', fileName: '', fileMeta: '' },
          { kind: 'text', side: 'other', name: '学委 顾小满', role: '', time: '19:30', text: '毕业相册还差大家的单人照，12/10 前发我，别拖。', image: '', fileName: '', fileMeta: '' },
          { kind: 'text', side: 'other', name: '后排 阿梧', role: '', time: '19:33', text: '能不能别放我上课睡觉那张', image: '', fileName: '', fileMeta: '' },
          { kind: 'time', side: 'other', name: '', role: '', time: '2026/11/29 22:10', text: '', image: '', fileName: '', fileMeta: '' },
          { kind: 'text', side: 'me', name: '枯鹃野鹤。', role: '', time: '22:11', text: '照片我挑好了，明天发群里。', image: '', fileName: '', fileMeta: '' },
        ],
        history: [
          { date: '2026/11/30', items: [
            { time: '19:30', name: '学委 顾小满', text: '单人照 12/10 前发我。' },
            { time: '19:21', name: '班长 陈遇', text: '周六晚七点，老地方。' },
          ] },
          { date: '2026/11/29', items: [
            { time: '22:11', name: '枯鹃野鹤。', text: '照片我挑好了。' },
          ] },
        ],
      }, {
        groupAvatar: gAva('三', '#fff3bf', '#c08a1e'),
        groupName: '高三（3）班 · 毕业前夜',
        groupNo: '445120087',
        count: '28',
        intro: '东方中学 2016 届（3）班：毕业前夜、相册与散伙饭。',
        announce: '毕业相册素材 12/10 截止；周六晚七点，老地方聚。',
        allText: '查看全部 28 人',
        members: [
          { avatar: gAva('陈', '#d3f9d8', '#4ea35f'), name: '班长 陈遇', role: '群主', sign: '最后一个月也别迟到' },
          { avatar: AV.lin, name: '林晚', role: '', sign: '拍照站最后一排' },
          { avatar: AV.zhou, name: '周叙', role: '', sign: '相机已充电' },
          { avatar: AV.night, name: '枯鹃野鹤。', role: '', sign: '无病呻吟是苦口良药' },
          { avatar: gAva('满', '#ffe3e3', '#c0392b'), name: '学委 顾小满', role: '管理员', sign: '相册进度 62%' },
          { avatar: AV.gua, name: '后排 阿梧', role: '', sign: '别拍我睡觉' },
          { avatar: gAva('K', '#edf2f7', '#5c6b7a'), name: '体育委员 老K', role: '', sign: '散伙饭我订位' },
        ],
      });

      const g3 = groupPage('o_group_club', '群聊 · 动画社', 'oo/group-club.html', {
        title: '南城大学 · 动画社',
        groupNo: '602318875',
        memberCount: '56',
        announce: '招新短片 12/15 交片，还缺一组手部镜头；有空的同学在群里接龙。',
        items: [
          { kind: 'time', side: 'other', name: '', role: '', time: '2026/11/28 14:05', text: '', image: '', fileName: '', fileMeta: '' },
          { kind: 'text', side: 'other', name: '社长 沈砚', role: '群主', time: '14:06', text: '招新短片 12/15 交片，现在缺一组手部特写。', image: '', fileName: '', fileMeta: '' },
          { kind: 'text', side: 'other', name: '分镜 阿梧', role: '管理员', time: '14:08', text: '我今晚把分镜补齐，明早发群文件。', image: '', fileName: '', fileMeta: '' },
          { kind: 'text', side: 'other', name: '原画 鲤鱼', role: '', time: '14:12', text: '手部我来画，参考放群里了。', image: '', fileName: '', fileMeta: '' },
          { kind: 'image', side: 'other', name: '原画 鲤鱼', role: '', time: '14:13', text: '', image: MD.cover('群图片 · 手部参考', '#1f2a37', '#3d9df0'), fileName: '手部参考_01.png', fileMeta: '642 KB' },
          { kind: 'text', side: 'me', name: '枯鹃野鹤。', role: '', time: '14:20', text: '后期我可以接，但要在 12/10 前拿到成片。', image: '', fileName: '', fileMeta: '' },
          { kind: 'text', side: 'other', name: '音乐 林晚', role: '', time: '14:22', text: '配乐我先出一版 demo，明天给你们听。', image: '', fileName: '', fileMeta: '' },
          { kind: 'time', side: 'other', name: '', role: '', time: '2026/11/27 21:40', text: '', image: '', fileName: '', fileMeta: '' },
          { kind: 'text', side: 'other', name: '社长 沈砚', role: '群主', time: '21:41', text: '这周先对一次粗剪，时间我另约。', image: '', fileName: '', fileMeta: '' },
        ],
        history: [
          { date: '2026/11/28', items: [
            { time: '14:22', name: '音乐 林晚', text: '配乐先出一版 demo。' },
            { time: '14:06', name: '社长 沈砚', text: '缺一组手部特写。' },
          ] },
          { date: '2026/11/27', items: [
            { time: '21:41', name: '社长 沈砚', text: '这周先对一次粗剪。' },
          ] },
        ],
      }, {
        groupAvatar: gAva('动', '#e5dbff', '#7a5cc4'),
        groupName: '南城大学 · 动画社',
        groupNo: '602318875',
        count: '56',
        intro: '南城大学动画社：招新短片、原创动画与放映活动。',
        announce: '招新短片 12/15 交片，还缺一组手部镜头；有空的同学在群里接龙。',
        allText: '查看全部 56 人',
        members: [
          { avatar: gAva('沈', '#d3f9d8', '#4ea35f'), name: '社长 沈砚', role: '群主', sign: '交片日就是起床日' },
          { avatar: AV.gua, name: '分镜 阿梧', role: '管理员', sign: '分镜补到第 42 格' },
          { avatar: gAva('鲤', '#e7f1fd', '#2f80d8'), name: '原画 鲤鱼', role: '', sign: '手部练习中' },
          { avatar: AV.night, name: '枯鹃野鹤。', role: '', sign: '后期可以接' },
          { avatar: gAva('半', '#ffe3e3', '#c0392b'), name: '后期 半夏', role: '', sign: '调色先放一放' },
          { avatar: AV.lin, name: '音乐 林晚', role: '', sign: '配乐 demo 在路上' },
          { avatar: gAva('满', '#fff3bf', '#c08a1e'), name: '新人 小满', role: '', sign: '刚进社，请多关照' },
        ],
      });

      return [login, main, g1, g2, g3];
    }

    /* ---------- 学校官网分区示例页 ---------- */
    function officialPages() {
      function mcHeader(active) {
        return makeNode('musicHeader', 0, 0, 1000, { active: active }, [], {
          regionActions: {
            home: [{ type: 'goto', page: 'o_school' }],
            about: [{ type: 'goto', page: 'm_about' }],
            org: [{ type: 'goto', page: 'm_org' }],
            practice: [{ type: 'goto', page: 'm_practice' }],
            back: [{ type: 'goto', page: 'b_space' }],
            search: [{ type: 'toast', text: '示例：站内搜索' }],
          },
        });
      }
      function mcFooter() {
        return makeNode('text', 50, 0, 900, {
          content: '南城大学音乐学院 · 版权所有 © 2026 · 本页面为《捕梦网》虚构内容',
          size: 12,
          align: 'center',
          color: '#9b9288',
          lineHeight: 1.6,
        });
      }
      function mcTitle(title) {
        return makeNode('musicPageTitle', 50, 0, 900, { title: title, parent: '首页' }, [], {
          regionActions: { home: [{ type: 'goto', page: 'o_school' }] },
        });
      }
      function mcPage(id, name, url, headerActive, nodes) {
        const page = { id: id, section: 'official', name: name, url: url, background: '#f7f3ee', nodes: [] };
        page.nodes.push(mcHeader(headerActive));
        nodes.forEach(function (n) { page.nodes.push(n); });
        page.nodes.push(mcFooter());
        return page;
      }

      const home = mcPage('o_school', '南城大学 · 音乐学院', 'official/index.html', '首页', [
        makeNode('musicHero', 0, 0, 1000),
        makeNode('text', 50, 0, 900, {
          content:
            '南城大学音乐学院坐落于南城西郊，前身是 1957 年创办的南城音乐学校。学院现有作曲、声乐、钢琴、管弦、音乐教育五个系，建有音乐厅、琴房楼与录音棚，每年举办新年音乐会、艺术实践周与创作者比赛。',
          size: 14,
          align: 'left',
          color: '#5c5147',
          lineHeight: 2,
        }),
      ]);

      const aboutTabs = [
        { label: '学校简介', title: '学院简介', text: '南城大学音乐学院由 1957 年创办的南城音乐学校发展而来，数易校名、几经分合。学院以“铸艺为民、兴乐报国”为院训，设有作曲、声乐、钢琴、管弦、音乐教育五个系，拥有音乐厅、琴房楼、录音棚等教学实践场所。', image: MD.cover('学院风光', '#8b1a1a', '#3b2a1a') },
        { label: '现任领导', title: '现任领导', text: '院长：林知远\n党委书记：周明川\n副院长：沈音、顾清和\n党委副书记：许南' },
        { label: '历任领导', title: '历任领导', text: '1957—1978：老院长 陈望舒\n1978—1996：院长 沈伯安\n1996—2012：院长 顾长风\n2012—2024：院长 林知远' },
        { label: '领导关怀', title: '领导关怀', text: '多年来，上级部门与社会各界关心学院发展，先后支持音乐厅改造、琴房楼扩建与艺术实践基地建设。' },
        { label: '学校风光', title: '校园风光', text: '音乐厅、琴房楼、银杏道与图书馆构成了校园的主要风景。', image: MD.cover('校园风光', '#6b4f1d', '#c39a52') },
        { label: '学校地址', title: '学校地址', text: '地址：南城市西郊大学路 88 号\n邮编：210000\n电话：025-0000 0000' },
      ];
      const about = mcPage('m_about', '学校概况', 'official/about.html', '学校概况', [
        mcTitle('学校概况'),
        makeNode('musicTabs', 50, 0, 900, { interactive: true, showPanels: true, tabs: aboutTabs }),
      ]);

      const orgTabs = [
        { label: '党政办公室', title: '党政办公室', text: '负责学院党务、行政日常事务与对外联络。' },
        { label: '教学单位', title: '教学单位', text: '作曲系、声乐系、钢琴系、管弦系、音乐教育系。' },
        { label: '科研机构', title: '科研机构', text: '音乐研究所、民族音乐研究中心、录音艺术实验室。' },
        { label: '直属单位', title: '直属单位', text: '音乐厅、图书馆、琴房管理中心。' },
        { label: '附属机构', title: '附属机构', text: '附属中等音乐学校、社会音乐教育部。' },
      ];
      const org = mcPage('m_org', '机构设置', 'official/org.html', '机构设置', [
        mcTitle('机构设置'),
        makeNode('musicTabs', 50, 0, 900, { interactive: true, showPanels: true, tabs: orgTabs }),
      ]);

      const practiceTabs = [
        { label: '实践动态', title: '实践动态', text: '' },
        { label: '演出信息', title: '演出信息', text: '' },
        { label: '重大赛事', title: '重大赛事', text: '' },
      ];
      const timeline = [
        { date: '09-02', year: '2026', title: '学院推进原创音乐剧《南城旧梦》创排工作', excerpt: '学院召开创作推进会，主创团队赴多地采风调研，推进剧目创排。', image: MD.cover('创作推进会', '#8b1a1a', '#3b2a1a'), clue: true, targetPage: 'm_contest_2026' },
        { date: '06-18', year: '2026', title: '校园开放日：走进音乐厅与琴房楼', excerpt: '面向中学生与家长开放校园，安排音乐厅参观与小型音乐会。', image: MD.cover('校园开放日', '#3d2b4f', '#8e7cc3'), clue: false, targetPage: '' },
        { date: '09-05', year: '2025', title: '全国音乐教育研讨会在我院召开', excerpt: '来自全国的音乐教育专家围绕“课堂与舞台”展开研讨。', image: MD.cover('音乐教育研讨会', '#2f3c4f', '#7d8ea3'), clue: true, targetPage: 'm_contest_2025' },
        { date: '03-12', year: '2025', title: '春季音乐会：青年教师专场', excerpt: '青年教师与学生在音乐厅同台演出。', image: MD.cover('春季音乐会', '#5c1d1d', '#a06a2c'), clue: false, targetPage: '' },
        { date: '09-01', year: '2024', title: '学院作曲比赛获奖名单公布', excerpt: '本届比赛共收到作品 120 余件，评选出一、二、三等奖。', image: MD.cover('作曲比赛', '#6b4f1d', '#c39a52'), clue: true, targetPage: 'm_contest_2024' },
        { date: '09-03', year: '2023', title: '南城大学生合唱节在我院举行', excerpt: '来自全市高校的合唱团参加展演。', image: MD.cover('合唱节', '#8b1a1a', '#b23a2f'), clue: true, targetPage: 'm_contest_2023' },
      ];
      const practice = mcPage('m_practice', '艺术实践', 'official/practice.html', '艺术实践', [
        mcTitle('艺术实践'),
        makeNode('musicTabs', 50, 0, 900, { interactive: false, showPanels: false, tabs: practiceTabs }),
        makeNode('musicTimeline', 50, 0, 900, { items: timeline }, [], {
          regionActions: {
            'card.0': [{ type: 'goto', page: 'm_contest_2026' }],
            'card.1': [{ type: 'goto', page: 'm_404' }],
            'card.2': [{ type: 'goto', page: 'm_contest_2025' }],
            'card.3': [{ type: 'goto', page: 'm_404' }],
            'card.4': [{ type: 'goto', page: 'm_contest_2024' }],
            'card.5': [{ type: 'goto', page: 'm_contest_2023' }],
          },
        }),
      ]);

      function contestPage(year, rows) {
        const id = 'm_contest_' + year;
        return mcPage(id, '创作者比赛 · ' + year, 'official/contest-' + year + '.html', '艺术实践', [
          mcTitle('创作者比赛'),
          makeNode('musicAttachments', 50, 0, 900, {
            year: String(year),
            title: '创作者比赛',
            subtitle: '以下附件可在官网下载（示例）',
            items: rows,
          }),
        ]);
      }
      const c2026 = contestPage(2026, [
        { name: '附件1：全国大学生艺术展演（2026）获奖名单', date: '2026-09-01', note: '示例' },
        { name: '附件2：“青年红色筑梦之旅”赛道获奖名单', date: '2026-09-01', note: '示例' },
        { name: '附件3：创作者比赛报名表', date: '2026-08-20', note: '示例' },
      ]);
      const c2025 = contestPage(2025, [
        { name: '附件1：全国音乐教育研讨会（2025）论文集', date: '2025-09-04', note: '示例' },
        { name: '附件2：青年教师专场节目单', date: '2025-03-10', note: '示例' },
        { name: '附件3：艺术实践学分认定表', date: '2025-01-15', note: '示例' },
      ]);
      const c2024 = contestPage(2024, [
        { name: '附件1：作曲比赛（2024）获奖名单', date: '2024-08-30', note: '示例' },
        { name: '附件2：作品总谱提交说明', date: '2024-08-01', note: '示例' },
        { name: '附件3：评审细则', date: '2024-07-20', note: '示例' },
      ]);
      const c2023 = contestPage(2023, [
        { name: '附件1：大学生合唱节（2023）参演名单', date: '2023-09-02', note: '示例' },
        { name: '附件2：合唱节曲目单', date: '2023-08-25', note: '示例' },
        { name: '附件3：场地与彩排安排', date: '2023-08-10', note: '示例' },
      ]);

      const notFound = mcPage('m_404', '页面不存在', 'official/404.html', '首页', [
        makeNode('text', 50, 0, 900, { content: '404', size: 72, weight: '700', align: 'center', color: '#8b1a1a', lineHeight: 1.2 }),
        makeNode('text', 50, 0, 900, { content: '页面不存在，或该内容已下线。', size: 14, align: 'center', color: '#7b6f63', lineHeight: 1.8 }),
        makeNode('button', 420, 0, 160, { label: '返回官网首页', style: 'primary', align: 'center' }, [], {
          regionActions: { button: [{ type: 'goto', page: 'o_school' }] },
        }),
      ]);

      return [home, about, org, practice, c2026, c2025, c2024, c2023, notFound];
    }

    const pages = microPages.concat(biliPages()).concat(forumPages()).concat(ooPages()).concat(officialPages());

    const project = {
      version: 4,
      name: '微界 · 交互界面',
      width: 1000,
      sections: defaultSections(),
      activeSection: 'weijie',
      demoSeed: 2,
      forumSeed: 1,
      ooSeed: 1,
      ooGroupSeed: 5,
      officialSeed: 1,
      pages: pages,
      activePage: 'p1',
      searchKeywords: [
        { keys: ['捕梦网', '捕梦', '新歌'], page: 'p4', label: '热搜：捕梦网' },
        { keys: ['林晚', 'linwan'], page: 'p3', label: '用户：林晚' },
        { keys: ['消防通道', '反锁', '23:40'], page: 'p1', label: '帖子：消防通道' },
        { keys: ['向日葵', '图片'], page: 'p3', label: '微博：向日葵' },
      ],
      savedAt: null,
    };
    upgradeForumTopicLinks(project);
    repairFullWidthBlocks(project);
    upgradeWeiboFeatures(project);
    ensureWeiboLoginPage(project);
    syncOOContacts(project);
    upgradeDetailBackLinks(project);
    upgradeSearchKeywords(project);
    return project;
  }

  const DEMO_PAGE_IDS = ['b_space', 'b_dynamic', 'b_video', 'b_collection', 'o_school'];

  /* 清掉非微界页面里“该分区暂时只有通用组件…”的旧占位文案；页面保留。 */
  function cleanPlaceholderText(s) {
    let changed = 0;
    (s.pages || []).forEach(function (p) {
      if (p.section === 'weijie') return;
      const before = (p.nodes || []).length;
      p.nodes = (p.nodes || []).filter(function (n) {
        return !(n.type === 'text' && String((n.props || {}).content || '').indexOf('该分区暂时只有通用组件') >= 0);
      });
      changed += before - p.nodes.length;
    });
    return changed;
  }

  /* 旧工程升级到“标签栏搜索动态 + 楼中楼结构化”：
     - 噼哩空间标签栏没有 search 动作时补上（指向含动态卡的页面）；
     - biliComments 的楼中楼从「昵称：内容」文本行升级为数组。
     幂等，只补不改用户现有配置。 */
  function upgradeBiliFeatures(s) {
    let changed = 0;
    const dynPage = (s.pages || []).find(function (p) {
      return (p.nodes || []).some(function (n) { return n.type === 'biliDynamicCard'; });
    });
    (s.pages || []).forEach(function (p) {
      (p.nodes || []).forEach(function (n) {
        if (n.type === 'biliSpaceTabs') {
          n.regionActions = n.regionActions || {};
          if (!n.regionActions.search) {
            n.regionActions.search = [{ type: 'dynsearch', page: dynPage ? dynPage.id : 'b_dynamic' }];
            changed++;
          }
          n.props = n.props || {};
          if (n.props.search == null) {
            n.props.search = '搜索视频、动态';
            changed++;
          }
        }
        if (n.type === 'biliComments' && n.props && Array.isArray(n.props.items)) {
          n.props.items.forEach(function (c) {
            if (typeof c.replies === 'string') {
              c.replies = c.replies
                .split('\n')
                .filter(Boolean)
                .map(function (line) {
                  const parts = String(line).split('：');
                  return { name: parts[0] || '', content: parts.slice(1).join('：'), contentFormat: 'text' };
                });
              changed++;
            } else if (Array.isArray(c.replies)) {
              c.replies.forEach(function (r) {
                if (r && r.contentFormat == null) {
                  r.contentFormat = 'text';
                  changed++;
                }
              });
            }
          });
        }
      });
    });
    return changed;
  }

  /* 噼哩「空间头 / 空间标签栏」同账号同步（幂等）。
     - 每个节点带 props.space（账号标识，默认 linwan）；
     - syncBiliChrome(s, source)：把 source 的 props 复制给同账号、同类型的其他节点；
       标签栏的 active（当前高亮）按页保留，不参与复制；
     - 不传 source 时只把缺 space 的节点补成默认账号。 */
  function biliSpaceKey(n) {
    return (n && n.props && n.props.space) || 'linwan';
  }

  function syncBiliChrome(s, source) {
    const pages = (s && s.pages) || [];
    let changed = 0;
    if (source && source.props) {
      const key = biliSpaceKey(source);
      pages.forEach(function (p) {
        if (p.section !== 'bili') return;
        (p.nodes || []).forEach(function (n) {
          if (n === source || n.type !== source.type) return;
          if (biliSpaceKey(n) !== key) return;
          const props = JSON.parse(JSON.stringify(source.props));
          if (source.type === 'biliSpaceTabs') {
            props.active = (n.props && n.props.active) || props.active;
          }
          if (JSON.stringify(n.props) !== JSON.stringify(props)) {
            n.props = props;
            changed++;
          }
        });
      });
      return changed;
    }
    pages.forEach(function (p) {
      if (p.section !== 'bili') return;
      (p.nodes || []).forEach(function (n) {
        if (n.type !== 'biliSpaceBanner' && n.type !== 'biliSpaceTabs' && n.type !== 'biliSpaceSidebar') return;
        n.props = n.props || {};
        if (n.props.space == null) {
          n.props.space = 'linwan';
          changed++;
        }
      });
    });
    return changed;
  }

  /* 旧工程补「动态页空间头 / 合集页空间头 + 标签栏」：按个人主页那份深拷贝，幂等。
     只补缺的节点，不动用户已有配置；新节点排在顶栏之后，宽度跟随页面。 */
  function ensureBiliSpaceChrome(s) {
    const pages = (s && s.pages) || [];
    const bili = pages.filter(function (p) { return p.section === 'bili'; });
    if (!bili.length) return 0;
    const width = Number(s.width) || 1000;
    const spacePage =
      pages.find(function (p) { return p.id === 'b_space'; }) || bili[0];
    const refBanner = (spacePage.nodes || []).find(function (n) { return n.type === 'biliSpaceBanner'; });
    const refTabs = (spacePage.nodes || []).find(function (n) { return n.type === 'biliSpaceTabs'; });
    let changed = 0;

    bili.forEach(function (p) {
      const nodes = p.nodes || (p.nodes = []);
      const isSpace = p.id === 'b_space';
      const hasDyn = nodes.some(function (n) { return n.type === 'biliDynamicCard'; });
      const hasGrid = nodes.some(function (n) { return n.type === 'biliVideoGrid'; });
      const isVideoDetail = nodes.some(function (n) {
        return n.type === 'biliVideoInfo' || n.type === 'biliPlayer' || n.type === 'biliVideoActions';
      });
      /* 只给「动态页」和「合集页」补空间外壳；视频详情页、空白页不动 */
      const wantChrome = !isSpace && (hasDyn || (hasGrid && !isVideoDetail));
      let banner = nodes.find(function (n) { return n.type === 'biliSpaceBanner'; });
      let tabs = nodes.find(function (n) { return n.type === 'biliSpaceTabs'; });
      if (!wantChrome && !isSpace) return;

      function insertAfterHeader(node) {
        const hIdx = nodes.findIndex(function (n) { return n.type === 'biliHeader'; });
        if (hIdx >= 0) nodes.splice(hIdx + 1, 0, node);
        else nodes.unshift(node);
      }

      if (!banner && wantChrome) {
        const props = refBanner
          ? JSON.parse(JSON.stringify(refBanner.props || {}))
          : { space: 'linwan' };
        const acts = refBanner && refBanner.regionActions
          ? JSON.parse(JSON.stringify(refBanner.regionActions))
          : {
            follow: [{ type: 'toast', text: '已关注（示例）' }],
            message: [{ type: 'toast', text: '发消息（示例）' }],
          };
        banner = makeNode('biliSpaceBanner', 0, 80, width, props, [], { regionActions: acts });
        insertAfterHeader(banner);
        changed++;
      }

      if (!tabs && wantChrome) {
        const props = refTabs
          ? JSON.parse(JSON.stringify(refTabs.props || {}))
          : { space: 'linwan' };
        props.active = hasDyn ? '动态' : '合集和系列';
        const acts = refTabs && refTabs.regionActions
          ? JSON.parse(JSON.stringify(refTabs.regionActions))
          : {};
        tabs = makeNode('biliSpaceTabs', 0, 80, width, props, [], { regionActions: acts });
        const bIdx = nodes.indexOf(banner);
        if (bIdx >= 0) nodes.splice(bIdx + 1, 0, tabs);
        else insertAfterHeader(tabs);
        changed++;
      }
    });
    changed += syncBiliChrome(s);
    return changed;
  }

  const FULL_WIDTH_TYPES = ['header', 'biliHeader', 'forumHeader', 'ooTitlebar'];

  /* 修复历史数据里被按 600 宽放进去的通栏组件（顶栏/标题栏），改成整页宽。 */
  function repairFullWidthBlocks(s) {
    let changed = 0;
    (s.pages || []).forEach(function (p) {
      (p.nodes || []).forEach(function (n) {
        if (FULL_WIDTH_TYPES.indexOf(n.type) < 0) return;
        if (n.w < s.width * 0.95 || n.x !== 0) {
          n.x = 0;
          n.w = s.width;
          if (n.type !== 'header') n.y = 0;
          changed++;
        }
      });
    });
    return changed;
  }

  /* 论坛最新发帖：从已有 topic.N 跳转动作回填 item.link / item.targetPage。 */
  function upgradeForumTopicLinks(s) {
    let changed = 0;
    (s.pages || []).forEach(function (p) {
      (p.nodes || []).forEach(function (n) {
        if (n.type !== 'forumTopicList' || !n.props || !Array.isArray(n.props.items)) return;
        n.props.items.forEach(function (it, i) {
          if (it.link !== undefined && it.targetPage !== undefined) return;
          const acts = (n.regionActions || {})['topic.' + i] || [];
          const go = acts.filter(function (a) { return a.type === 'goto'; })[0];
          it.link = !!go;
          it.targetPage = go ? go.page : '';
          changed++;
        });
      });
    });
    return changed;
  }

  /* 微界可见性收尾：给旧工程的个人主页头部补「退出登录」区域动作（幂等）。 */
  function upgradeWeiboFeatures(s) {
    let changed = 0;
    (s.pages || []).forEach(function (p) {
      (p.nodes || []).forEach(function (n) {
        if (n.type !== 'profileHeader') return;
        n.regionActions = n.regionActions || {};
        if (n.regionActions.logout) return;
        n.regionActions.logout = [{ type: 'weibologout', page: 'p1' }];
        changed++;
      });
    });
    return changed;
  }

  /* 微界：旧工程缺「微界登录」页时补齐，并修正顶栏 / 登录提示里指向不存在页面的登录跳转（幂等）。 */
  /* 详情页「返回原帖」：给详情页引用补 sourcePage 与 back 动作（幂等）。 */
  function upgradeDetailBackLinks(s) {
    let changed = 0;
    const pages = s.pages || [];
    const sourceOf = {};
    pages.forEach(function (p) {
      if (String(p.id).indexOf('d_') === 0) return;
      (p.nodes || []).forEach(function (n) {
        if (n.type === 'post') sourceOf[n.id] = p.id;
      });
    });
    pages.forEach(function (p) {
      (p.nodes || []).forEach(function (n) {
        if (n.type !== 'post' || !n.refId) return;
        if (n.autoSupertopic) return;
        if (!n.detailRef) {
          n.detailRef = true;
          changed++;
        }
        const src = sourceOf[n.refId] || '';
        if (src && n.sourcePage !== src) {
          n.sourcePage = src;
          changed++;
        }
        n.regionActions = n.regionActions || {};
        const acts = n.regionActions.back || [];
        if (src && (!acts.length || acts[0].type !== 'goto' || acts[0].page !== src)) {
          n.regionActions.back = [{ type: 'goto', page: src }];
          changed++;
        }
      });
    });
    return changed;
  }

  function ensureWeiboLoginPage(s) {
    let changed = 0;
    const pages = s.pages || (s.pages = []);
    if (!pages.some(function (p) { return p.id === 'w_login'; })) {
      pages.push({
        id: 'w_login',
        section: 'weijie',
        name: '微界登录',
        url: 'weijie/login.html',
        background: '#f2f3f5',
        nodes: [
          makeNode('weiboLogin', 270, 110, 460, {}, [], {
            regionActions: {
              login: [{ type: 'weibologin', page: 'p3' }],
              phoneTab: [{ type: 'toast', text: '验证码登录已屏蔽' }],
              forgot: [{ type: 'toast', text: '示例：请联系管理员' }],
              terms: [{ type: 'toast', text: '示例：用户协议' }],
              privacy: [{ type: 'toast', text: '示例：隐私条款' }],
              back: [{ type: 'goto', page: 'p1' }],
            },
          }),
        ],
      });
      changed++;
    }
    const ids = {};
    pages.forEach(function (p) { ids[p.id] = true; });
    pages.forEach(function (p) {
      (p.nodes || []).forEach(function (n) {
        if (n.type !== 'header' && n.type !== 'weiboLoginTip') return;
        n.regionActions = n.regionActions || {};
        const acts = n.regionActions.login || [];
        const go = acts.filter(function (a) { return a.type === 'goto'; })[0];
        if (!go || !ids[go.page]) {
          n.regionActions.login = [{ type: 'goto', page: 'w_login' }];
          changed++;
        }
      });
    });
    return changed;
  }

  /* OO 联系人栏：按「账号标识（props.account）」分组同步。
     - 同一账号的 OO 页联系人栏保持一致；不同账号互不影响；
     - 以被编辑的那份 / 主界面那份为真源，按现有顺序复制（不再按时间重排，顺序交给 ↑↓）；
     - 「我的昵称/签名/头像」一起同步；
     - 重建 conv.N 时保留手工配置：先按会话名复用同页旧动作。 */
  const OO_GROUP_TARGETS = {
    '捕梦网筹备组': 'o_group',
    '高三（3）班 · 毕业前夜': 'o_group_class',
    '南城大学 · 动画社': 'o_group_club',
  };

  function ooAccountOf(n) {
    return (n && n.props && n.props.account) || 'chujuan';
  }

  function ooDefaultConvAction(name, isMain, isGroupPage) {
    const page = OO_GROUP_TARGETS[name];
    if (page) return [{ type: isGroupPage ? 'oogroupswitch' : 'goto', page: page }];
    if (name === '牧星者') {
      return isMain
        ? [{ type: 'toast', text: '示例：牧星者' }]
        : [{ type: 'goto', page: 'o_main' }];
    }
    return [{ type: 'toast', text: '示例：切换会话' }];
  }

  function ooContactsNodes(s) {
    const out = [];
    (s.pages || []).forEach(function (p) {
      if (p.section !== 'oo') return;
      (p.nodes || []).forEach(function (n) {
        if (n.type === 'ooContacts') out.push({ page: p, node: n });
      });
    });
    return out;
  }

  /* 旧工程联系人栏没有账号标识时补默认账号（幂等）。 */
  function normalizeOOAccounts(s) {
    let changed = 0;
    ooContactsNodes(s).forEach(function (t) {
      t.node.props = t.node.props || {};
      if (!t.node.props.account) {
        t.node.props.account = 'chujuan';
        changed++;
      }
    });
    return changed;
  }

  function distributeOOContacts(s, source) {
    if (!source || !source.props) return 0;
    const key = ooAccountOf(source);
    const items = JSON.parse(JSON.stringify(source.props.items || []));
    const targets = ooContactsNodes(s).filter(function (t) {
      return ooAccountOf(t.node) === key;
    });
    let changed = 0;
    targets.forEach(function (t) {
      const isMain = t.page.id === 'o_main';
      const own = {};
      ((t.node.props || {}).items || []).forEach(function (it, i) {
        const act = ((t.node.regionActions || {})['conv.' + i]) || null;
        if (act && act.length && it && it.name && !own[it.name]) own[it.name] = act;
      });
      const before = JSON.stringify({
        items: (t.node.props || {}).items,
        me: [(t.node.props || {}).meName, (t.node.props || {}).meSign, (t.node.props || {}).meAvatar],
        acts: t.node.regionActions,
      });
      t.node.props = t.node.props || {};
      if (t.node !== source) {
        t.node.props.items = JSON.parse(JSON.stringify(items));
        t.node.props.meName = source.props.meName;
        t.node.props.meSign = source.props.meSign;
        t.node.props.meAvatar = source.props.meAvatar;
      }
      t.node.regionActions = t.node.regionActions || {};
      Object.keys(t.node.regionActions).forEach(function (k) {
        if (k.indexOf('conv.') === 0) delete t.node.regionActions[k];
      });
      (t.node.props.items || []).forEach(function (it, i) {
        const name = (it && it.name) || '';
        const keep = own[name];
        t.node.regionActions['conv.' + i] = keep
          ? JSON.parse(JSON.stringify(keep))
          : ooDefaultConvAction(name, isMain, t.page.id.indexOf('o_group') === 0);
      });
      const after = JSON.stringify({
        items: t.node.props.items,
        me: [t.node.props.meName, t.node.props.meSign, t.node.props.meAvatar],
        acts: t.node.regionActions,
      });
      if (after !== before) changed++;
    });
    return changed;
  }

  /* 入口：以主界面为源（load / 默认工程 / 导出用）。 */
  function syncOOContacts(s) {
    const normalized = normalizeOOAccounts(s);
    const main = (s.pages || []).find(function (p) { return p.id === 'o_main'; });
    const mainC = main && (main.nodes || []).find(function (n) { return n.type === 'ooContacts'; });
    if (!mainC) return normalized;
    return normalized + distributeOOContacts(s, mainC);
  }

  /* 入口：以正在编辑的联系人栏为源（编辑器用；只动同账号的页）。 */
  function syncOOContactsFrom(s, node) {
    const normalized = normalizeOOAccounts(s);
    return normalized + distributeOOContacts(s, node);
  }

  /* 主控账号名统一：标题栏「当前用户」= 登录页「初始账号显示名」= 联系人栏「我的昵称」。
     改任意一处，其余两处跟着变（只对默认账号 chujuan 生效，其他账号不动）。 */
  function syncOOAccountName(s, node, path, value) {
    if (!node) return 0;
    if (path !== 'user' && path !== 'meName' && path !== 'initialName') return 0;
    if (node.type === 'ooContacts' && ooAccountOf(node) !== 'chujuan') return 0;
    const name = String(value == null ? '' : value);
    if (!name) return 0;
    let changed = 0;
    (s.pages || []).forEach(function (p) {
      (p.nodes || []).forEach(function (n) {
        if (n === node) return;
        if (n.type === 'ooTitlebar') {
          n.props = n.props || {};
          if (n.props.user !== name) {
            n.props.user = name;
            changed++;
          }
          return;
        }
        if (n.type === 'ooLogin') {
          n.props = n.props || {};
          if (n.props.initialName !== name) {
            n.props.initialName = name;
            changed++;
          }
          return;
        }
        if (n.type === 'ooContacts' && ooAccountOf(n) === 'chujuan') {
          n.props = n.props || {};
          if (n.props.meName !== name) {
            n.props.meName = name;
            changed++;
          }
        }
      });
    });
    return changed;
  }

  /* 旧工程补齐 OO 聊天窗的标准动作（只补缺的键，不动已有配置；每个工程只跑一次）。
     典型场景：早期工程里的聊天窗没有 history 动作，点 🕘 没反应。 */
  function ensureOOActions(s) {
    if (s.ooActionSeed >= 1) return 0;
    s.ooActionSeed = 1;
    const chat = {
      call: [{ type: 'toast', text: '示例：语音通话' }],
      video: [{ type: 'toast', text: '示例：视频通话' }],
      history: [{ type: 'toggle', panel: 'history' }],
      historyClose: [{ type: 'toggle', panel: 'history' }],
      more: [{ type: 'toast', text: '示例：更多' }],
      send: [{ type: 'toast', text: '示例：消息已发送' }],
      close: [{ type: 'toast', text: '示例：关闭会话' }],
    };
    const group = {
      announce: [{ type: 'toggle', panel: 'announce' }],
      members: [{ type: 'oomembers' }],
      history: [{ type: 'toggle', panel: 'history' }],
      historyClose: [{ type: 'toggle', panel: 'history' }],
      more: [{ type: 'toast', text: '示例：群设置' }],
      send: [{ type: 'toast', text: '示例：消息已发送' }],
      close: [{ type: 'toast', text: '示例：关闭群聊' }],
    };
    let changed = 0;
    (s.pages || []).forEach(function (p) {
      if (p.section !== 'oo') return;
      (p.nodes || []).forEach(function (n) {
        const defaults = n.type === 'ooChat' ? chat : n.type === 'ooGroupChat' ? group : null;
        if (!defaults) return;
        n.regionActions = n.regionActions || {};
        Object.keys(defaults).forEach(function (k) {
          if (n.regionActions[k] && n.regionActions[k].length) return;
          n.regionActions[k] = JSON.parse(JSON.stringify(defaults[k]));
          changed++;
        });
      });
    });
    return changed;
  }

  /* 旧工程里没有噼哩示例页时补齐（按 id 幂等，已有页面不重复加）。
     只补一次：demoSeed 标记后不再回填，避免用户删掉示例页又被加回来。 */
  function seedDemoPages(s) {
    if (s.demoSeed) return 0;
    const need = DEMO_PAGE_IDS.filter(function (id) {
      return !(s.pages || []).some(function (p) { return p.id === id; });
    });
    if (!need.length) {
      s.demoSeed = 2;
      return 0;
    }
    const def = defaultProject();
    let added = 0;
    def.pages.forEach(function (p) {
      if (need.indexOf(p.id) < 0) return;
      s.pages.push(JSON.parse(JSON.stringify(p)));
      added++;
    });
    s.demoSeed = 2;
    if (added && !s.pages.some(function (p) { return p.id === s.activePage; })) {
      const first = s.pages.find(function (p) { return p.section === s.activeSection; }) || s.pages[0];
      s.activePage = first ? first.id : '';
    }
    return added;
  }

  const FORUM_PAGE_IDS = ['f_home', 'f_latest', 'f_thread_a', 'f_thread_b', 'f_notice'];

  /* 旧工程里没有论坛示例页时补齐（幂等，只补一次；不动已有页面）。 */
  function seedForumPages(s) {
    if (s.forumSeed) return 0;
    const need = FORUM_PAGE_IDS.filter(function (id) {
      return !(s.pages || []).some(function (p) { return p.id === id; });
    });
    if (!need.length) {
      s.forumSeed = 1;
      return 0;
    }
    const def = defaultProject();
    let added = 0;
    def.pages.forEach(function (p) {
      if (need.indexOf(p.id) < 0) return;
      s.pages.push(JSON.parse(JSON.stringify(p)));
      added++;
    });
    s.forumSeed = 1;
    if (added && !s.pages.some(function (p) { return p.id === s.activePage; })) {
      const first = s.pages.find(function (p) { return p.section === s.activeSection; }) || s.pages[0];
      s.activePage = first ? first.id : '';
    }
    return added;
  }

  const OO_PAGE_IDS = ['o_login', 'o_main'];

  /* 旧工程里没有 OO 示例页时补齐（幂等，只补一次）。 */
  function seedOOPages(s) {
    if (s.ooSeed) return 0;
    const need = OO_PAGE_IDS.filter(function (id) {
      return !(s.pages || []).some(function (p) { return p.id === id; });
    });
    if (!need.length) {
      s.ooSeed = 1;
      return 0;
    }
    const def = defaultProject();
    let added = 0;
    def.pages.forEach(function (p) {
      if (need.indexOf(p.id) < 0) return;
      s.pages.push(JSON.parse(JSON.stringify(p)));
      added++;
    });
    s.ooSeed = 1;
    if (added && !s.pages.some(function (p) { return p.id === s.activePage; })) {
      const first = s.pages.find(function (p) { return p.section === s.activeSection; }) || s.pages[0];
      s.activePage = first ? first.id : '';
    }
    return added;
  }

  const OO_GROUP_PAGE_IDS = ['o_group', 'o_group_class', 'o_group_club'];

  /* 群页联系人栏：群会话的 goto 改成 oogroupswitch（原地切换），幂等。 */
  function upgradeOOGroupSwitch(s) {
    let changed = 0;
    (s.pages || []).forEach(function (p) {
      if (p.section !== 'oo' || p.id.indexOf('o_group') !== 0) return;
      const chat = (p.nodes || []).find(function (n) { return n.type === 'ooGroupChat'; });
      const members = (p.nodes || []).find(function (n) { return n.type === 'ooGroupMembers'; });
      if (chat && members) {
        const cp = chat.props || {};
        const mp = members.props || (members.props = {});
        const defs = (MD.COMPONENTS.ooGroupMembers || {}).defaults || {};
        [['groupName', cp.title], ['groupNo', cp.groupNo], ['announce', cp.announce], ['count', cp.memberCount]].forEach(function (pair) {
          const k = pair[0];
          const v = pair[1];
          if (v == null) return;
          if (mp[k] != null && mp[k] !== '' && mp[k] !== defs[k]) return;
          if (mp[k] !== v) {
            mp[k] = v;
            changed++;
          }
        });
      }
      (p.nodes || []).forEach(function (n) {
        if (n.type !== 'ooContacts' || !n.regionActions) return;
        Object.keys(n.regionActions).forEach(function (k) {
          if (k.indexOf('conv.') !== 0) return;
          (n.regionActions[k] || []).forEach(function (a) {
            if (a && a.type === 'goto' && OO_GROUP_PAGE_IDS.indexOf(a.page) >= 0) {
              a.type = 'oogroupswitch';
              changed++;
            }
          });
        });
      });
    });
    return changed;
  }

  /* 旧工程 OO 群消息升级（幂等，只补一次）：
     v2：群不再单独列成页面 —— 群会话并进联系人栏，标题栏「群聊」改为群聊页的「消息」。
     - 补 3 个群聊页（没有才补）
     - 删除自动生成的「OO 群消息」页（只有仍是默认结构时才删）
     - 群聊页标题栏补「消息」回主界面；其他 OO 页去掉旧的「群聊」入口
     - 联系人栏保证 3 个群会话存在，并按顺序重建 conv 动作 */
  function seedOOGroupPages(s) {
    if (s.ooGroupSeed >= 5) return 0;
    const def = defaultProject();
    let changed = 0;
    const pages = s.pages || [];

    const oldGroups = pages.find(function (p) { return p.id === 'o_groups'; });
    if (oldGroups) {
      const types = (oldGroups.nodes || []).map(function (n) { return n.type; }).join(',');
      if (types === 'ooTitlebar,ooGroupList,ooContacts') {
        s.pages = pages.filter(function (p) { return p.id !== 'o_groups'; });
        changed++;
        if (s.activePage === 'o_groups') {
          const first = s.pages.find(function (p) { return p.section === 'oo'; }) || s.pages[0];
          s.activePage = first ? first.id : '';
        }
      }
    }

    OO_GROUP_PAGE_IDS.forEach(function (id) {
      if ((s.pages || []).some(function (p) { return p.id === id; })) return;
      const p = def.pages.find(function (x) { return x.id === id; });
      if (p) {
        s.pages.push(JSON.parse(JSON.stringify(p)));
        changed++;
      }
    });

    const groups = [
      { name: '捕梦网筹备组', page: 'o_group', avatar: MD.avatar('捕', '#e7f1fd', '#2f80d8'), preview: '牧星者：分轨 v3 传群文件了', time: '昨天', badge: '12' },
      { name: '高三（3）班 · 毕业前夜', page: 'o_group_class', avatar: MD.avatar('三', '#fff3bf', '#c08a1e'), preview: '班长 陈遇：周六晚七点，老地方', time: '11/30', badge: '3' },
      { name: '南城大学 · 动画社', page: 'o_group_club', avatar: MD.avatar('动', '#e5dbff', '#7a5cc4'), preview: '社长 沈砚：招新短片还差一组手部镜头', time: '11/28', badge: '' },
    ];
    const junk = ['奇美拉堂堂来袭！', '挖土坐企划锐意制作中！'];

    (s.pages || []).forEach(function (p) {
      if (p.section !== 'oo') return;
      const isGroupPage = p.id.indexOf('o_group') === 0;
      (p.nodes || []).forEach(function (n) {
        if (n.type === 'ooTitlebar') {
          n.regionActions = n.regionActions || {};
          n.props = n.props || {};
          if (n.regionActions.groups) {
            delete n.regionActions.groups;
            changed++;
          }
          if (isGroupPage) {
            if (n.props.homeText !== '消息') { n.props.homeText = '消息'; changed++; }
            if (!n.regionActions.home || !n.regionActions.home.length || n.regionActions.home[0].page !== 'o_main') {
              n.regionActions.home = [{ type: 'goto', page: 'o_main' }];
              changed++;
            }
          } else {
            if (n.props.homeText) { n.props.homeText = ''; changed++; }
            if (n.regionActions.home) { delete n.regionActions.home; changed++; }
          }
        }
        if (n.type === 'ooContacts' && Array.isArray((n.props || {}).items)) {
          n.props.account = n.props.account || 'chujuan';
          /* 只补默认账号的示例群会话，别的账号的联系人栏不动 */
          if (n.props.account !== 'chujuan') return;
          const names = n.props.items.map(function (it) { return (it && it.name) || ''; });
          let list = n.props.items;
          if (junk.some(function (j) { return names.indexOf(j) >= 0; })) {
            list = list.filter(function (it) { return junk.indexOf((it && it.name) || '') < 0; });
            changed++;
          }
          groups.forEach(function (g) {
            if (!list.some(function (it) { return (it && it.name) === g.name; })) {
              list.push({ avatar: g.avatar, name: g.name, preview: g.preview, time: g.time, badge: g.badge });
              changed++;
            }
          });
          const seen = {};
          list = list.filter(function (it) {
            const k = (it && it.name) || '';
            if (seen[k]) { changed++; return false; }
            seen[k] = true;
            return true;
          });
          n.props.items = list;
          n.regionActions = n.regionActions || {};
          Object.keys(n.regionActions).forEach(function (k) {
            if (k.indexOf('conv.') === 0) delete n.regionActions[k];
          });
          list.forEach(function (it, i) {
            const g = groups.find(function (x) { return x.name === ((it && it.name) || ''); });
            n.regionActions['conv.' + i] = g
              ? [{ type: isGroupPage ? 'oogroupswitch' : 'goto', page: g.page }]
              : [{ type: 'toast', text: '示例：切换会话' }];
          });
          changed++;
        }
      });
    });
    /* v4：群聊页改为「聊窗 620 + 联系人 380（两页一致）」，群成员栏变成可折叠抽屉；
       并去掉群聊页顶栏多余的「消息」按钮（回主界面靠联系人栏的「牧星者」）。 */
    OO_GROUP_PAGE_IDS.forEach(function (id) {
      const p = (s.pages || []).find(function (x) { return x.id === id; });
      if (!p) return;
      const defPage = def.pages.find(function (x) { return x.id === id; });
      const defContacts = defPage && (defPage.nodes || []).find(function (n) { return n.type === 'ooContacts'; });
      (p.nodes || []).forEach(function (n) {
        if (n.type === 'ooTitlebar') {
          n.props = n.props || {};
          n.regionActions = n.regionActions || {};
          if (n.props.homeText) { n.props.homeText = ''; changed++; }
          if (n.regionActions.home) { delete n.regionActions.home; changed++; }
        }
        if (n.type === 'ooGroupChat') {
          if (n.x !== 0 || n.w !== 620) { n.x = 0; n.w = 620; changed++; }
          n.regionActions = n.regionActions || {};
          const mActs = n.regionActions.members || [];
          if (!mActs.length || mActs[0].type !== 'oomembers') {
            n.regionActions.members = [{ type: 'oomembers' }];
            changed++;
          }
        }
        if (n.type === 'ooGroupMembers' && (n.x !== 380 || n.w !== 240)) { n.x = 380; n.w = 240; changed++; }
        if (n.type === 'ooContacts') {
          if (n.x !== 620 || n.w !== 380) { n.x = 620; n.w = 380; changed++; }
          n.regionActions = n.regionActions || {};
          const acts = n.regionActions['conv.0'] || [];
          if (!acts.length || acts[0].type !== 'goto' || acts[0].page !== 'o_main') {
            n.regionActions['conv.0'] = [{ type: 'goto', page: 'o_main' }];
            changed++;
          }
        }
      });
      if (!(p.nodes || []).some(function (n) { return n.type === 'ooContacts'; }) && defContacts) {
        const clone = JSON.parse(JSON.stringify(defContacts));
        clone.regionActions = clone.regionActions || {};
        clone.regionActions['conv.0'] = [{ type: 'goto', page: 'o_main' }];
        p.nodes.push(clone);
        changed++;
      }
    });

    s.ooGroupSeed = 5;
    return changed;
  }

  const OFFICIAL_PAGE_IDS = [
    'o_school', 'm_about', 'm_org', 'm_practice',
    'm_contest_2026', 'm_contest_2025', 'm_contest_2024', 'm_contest_2023', 'm_404',
  ];

  /* 旧工程官网升级：旧 o_school 占位页替换成音乐学院主页，补齐其余官网页。 */
  function seedOfficialPages(s) {
    if (s.officialSeed) return 0;
    const def = defaultProject();
    const defHome = def.pages.find(function (p) { return p.id === 'o_school'; });
    let changed = 0;
    const existing = (s.pages || []).find(function (p) { return p.id === 'o_school'; });
    if (existing && defHome) {
      const hasMusic = (existing.nodes || []).some(function (n) { return n.type === 'musicHeader'; });
      if (!hasMusic) {
        existing.name = defHome.name;
        existing.url = defHome.url;
        existing.background = defHome.background;
        existing.nodes = JSON.parse(JSON.stringify(defHome.nodes));
        changed++;
      }
    }
    OFFICIAL_PAGE_IDS.forEach(function (id) {
      if (id === 'o_school') return;
      if ((s.pages || []).some(function (p) { return p.id === id; })) return;
      const p = def.pages.find(function (x) { return x.id === id; });
      if (p) {
        s.pages.push(JSON.parse(JSON.stringify(p)));
        changed++;
      }
    });
    if (!(s.pages || []).some(function (p) { return p.id === 'o_school'; }) && defHome) {
      s.pages.push(JSON.parse(JSON.stringify(defHome)));
      changed++;
    }
    s.officialSeed = 1;
    return changed;
  }

  function load() {
    let raw = null;
    try {
      raw = localStorage.getItem(KEY);
    } catch (e) {
      persist = false;
    }
    if (raw) {
      try {
        const s = JSON.parse(raw);
        if (s && s.version === 4 && Array.isArray(s.pages) && s.pages.length) {
          const needMigrate =
            !Array.isArray(s.sections) ||
            !s.sections.length ||
            s.pages.some(function (p) { return !p.section; });
          if (needMigrate) {
            try {
              localStorage.setItem(KEY + '.bak', raw);
            } catch (e) {
              /* 备份失败不阻挡迁移 */
            }
          }
          state = migrate(s);
          const cleaned = cleanPlaceholderText(state);
          const seeded = seedDemoPages(state);
          const forumSeeded = seedForumPages(state);
          const ooSeeded = seedOOPages(state);
          const ooGroupSeeded = seedOOGroupPages(state);
          const ooSwitch = upgradeOOGroupSwitch(state);
          const officialSeeded = seedOfficialPages(state);
          const upgraded = upgradeBiliFeatures(state);
          const biliChrome = ensureBiliSpaceChrome(state);
          const repaired = repairFullWidthBlocks(state);
          const topicLinked = upgradeForumTopicLinks(state);
          const weiboUpgraded = upgradeWeiboFeatures(state);
          const weiboLoginEnsured = ensureWeiboLoginPage(state);
          const ooContactsSynced = syncOOContacts(state);
          const ooActions = ensureOOActions(state);
          const backLinked = upgradeDetailBackLinks(state);
          if (cleaned || seeded || forumSeeded || ooSeeded || ooGroupSeeded || ooSwitch || officialSeeded || upgraded || biliChrome || repaired || topicLinked || weiboUpgraded || weiboLoginEnsured || ooContactsSynced || ooActions || backLinked) {
            try {
              if (!localStorage.getItem(KEY + '.cleanup.bak')) localStorage.setItem(KEY + '.cleanup.bak', raw);
            } catch (e) {
              /* 备份失败不阻挡清理 */
            }
            saveNow();
          }
          return state;
        }
      } catch (e) {
        /* 数据损坏，退回示例 */
      }
    }
    state = defaultProject();
    return state;
  }

  function saveSoon() {
    if (!persist) {
      if (saveCb) saveCb('readonly');
      return;
    }
    clearTimeout(saveTimer);
    if (saveCb) saveCb('saving');
    saveTimer = setTimeout(saveNow, 400);
  }

  function saveNow() {
    if (!persist) {
      if (saveCb) saveCb('readonly');
      return;
    }
    try {
      state.savedAt = Date.now();
      localStorage.setItem(KEY, JSON.stringify(state));
      if (saveCb) saveCb('saved');
    } catch (e) {
      persist = false;
      if (saveCb) saveCb('readonly');
    }
  }

  function replace(next) {
    state = next;
    saveSoon();
  }

  function reset() {
    state = defaultProject();
    saveNow();
    return state;
  }

  MD.uid = uid;
  MD.makeNode = makeNode;
  MD.defaultSections = defaultSections;
  MD.migrateProject = migrate;
  MD.upgradeSearchKeywords = upgradeSearchKeywords;
  MD.pageAccountTag = pageAccountTag;
  MD.Store = {
    load: load,
    get: function () {
      return state;
    },
    replace: replace,
    reset: reset,
    defaultProject: defaultProject,
    migrate: migrate,
    cleanPlaceholderText: cleanPlaceholderText,
    seedDemoPages: seedDemoPages,
    seedForumPages: seedForumPages,
    seedOOPages: seedOOPages,
    seedOOGroupPages: seedOOGroupPages,
    seedOfficialPages: seedOfficialPages,
    upgradeBiliFeatures: upgradeBiliFeatures,
    ensureBiliSpaceChrome: ensureBiliSpaceChrome,
    syncBiliChrome: syncBiliChrome,
    upgradeForumTopicLinks: upgradeForumTopicLinks,
    upgradeWeiboFeatures: upgradeWeiboFeatures,
    ensureWeiboLoginPage: ensureWeiboLoginPage,
    syncOOContacts: syncOOContacts,
    syncOOContactsFrom: syncOOContactsFrom,
    syncOOAccountName: syncOOAccountName,
    ensureOOActions: ensureOOActions,
    upgradeOOGroupSwitch: upgradeOOGroupSwitch,
    upgradeDetailBackLinks: upgradeDetailBackLinks,
    repairFullWidthBlocks: repairFullWidthBlocks,
    saveSoon: saveSoon,
    saveNow: saveNow,
    canPersist: function () {
      return persist;
    },
    onSave: function (fn) {
      saveCb = fn;
    },
    key: KEY,
  };
})();
