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
    sources.forEach(function (src, i) {
      const pageId = 'd_' + src.id;
      src.regionActions = src.regionActions || {};
      src.regionActions.detail = [{ type: 'goto', page: pageId }];
      const dpage = {
        id: pageId,
        name: '详情 · ' + (src.props.name || '帖子') + ' ' + (i + 1),
        url: 'weijie/post-' + (i + 1) + '.html',
        background: '#f2f3f5',
        nodes: [],
      };
      dpage.nodes.push(
        makeNode('header', 0, 0, 1000, { avatar: AV.lin }, [], { regionActions: headerActions() })
      );
      dpage.nodes.push(
        makeNode('post', 140, 80, 600, src.props, [], {
          refId: src.id,
          openPanel: 'comment',
          regionActions: clone(src.regionActions),
        })
      );
      detailPages.push(dpage);
    });

    const pages = [p1, p3, p4].concat(detailPages);
    pages.forEach(function (p) {
      p.section = 'weijie';
    });

    return {
      version: 4,
      name: '微界 · 交互界面',
      width: 1000,
      sections: defaultSections(),
      activeSection: 'weijie',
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
  MD.Store = {
    load: load,
    get: function () {
      return state;
    },
    replace: replace,
    reset: reset,
    defaultProject: defaultProject,
    migrate: migrate,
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
