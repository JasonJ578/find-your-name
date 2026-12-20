/* 网页工坊 · 导出
 * 三种模式共用同一套页面渲染与运行时：
 *   game  ：整包（或页面子集）单文件，页间用 show() 切换（原行为）
 *   file  ：批量导出，一个页面一个文件；未包含的页面跳转成同目录文件链接
 *   single：单页导出 = 从该页出发、沿 goto 可达的页面闭包，仍是一个文件（见 buildPageHTML）
 *
 * 兼容：buildGameHTML(state, startId) 保持原签名与原行为，回归脚本依赖它。
 * 登录态：file 模式优先用 localStorage（跨文件共享），不可用时自动退回 sessionStorage；
 *         其它模式保持 sessionStorage，行为与旧导出一致。
 */
(function () {
  const MD = (window.MD = window.MD || {});

  function safeName(name) {
    return String(name || 'page')
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 48) || 'page';
  }

  function hashStr(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(16);
  }

  /* 导出前统一收拾一遍工程（超话页、引用同步、OO 联系人栏、噼哩空间头） */
  function normalize(state) {
    MD.reconcileSupertopicPages(state);
    MD.syncPostRefs(state);
    if (MD.Store && MD.Store.syncOOContacts) MD.Store.syncOOContacts(state);
    if (MD.Store && MD.Store.syncBiliChrome) MD.Store.syncBiliChrome(state);
  }

  /* 页面「账号标识」：手填优先，否则从噼哩空间外壳（横幅 / 标签栏 / 侧栏）的 space 读。
     用于搜索的账号锁：同一个账号只搜得到自己的内容（2026-12-11）。 */
  function accountOfPage(p) {
    if (!p) return '';
    if (p.account) return String(p.account);
    const nodes = p.nodes || [];
    for (let i = 0; i < nodes.length; i++) {
      const sp = nodes[i] && nodes[i].props ? nodes[i].props.space : '';
      if (sp) return String(sp);
    }
    return '';
  }

  /* 一次性收集整个工程：页面 HTML、每个节点的动作/交互区域、动态索引、登录配置 */
  function collect(state) {
    normalize(state);
    const pages = {};
    const nodeIds = {};
    const actions = {};
    const regions = {};
    const dyn = {};
    const users = {};
    let forum = null;
    let oo = null;
    let weibo = null;
  const weiboMap = {};
  const biliUsers = {};
  const biliAvatars = {};
    const ooGroups = {};

    state.pages.forEach(function (p) {
      nodeIds[p.id] = [];
      const dynItems = [];
      const groupNodes = {};
      (p.nodes || []).forEach(function (n) {
        nodeIds[p.id].push(n.id);
        if (n.type === 'ooGroupChat') groupNodes.chat = n;
        if (n.type === 'ooGroupMembers') groupNodes.members = n;
        if (n.type === 'biliDynamicCard') {
          dynItems.push({ id: n.id, text: MD.plainText((n.props || {}).content) });
        }
        if (n.type === 'profileHeader') {
          const uname = (n.props || {}).name;
          if (uname) users[uname] = p.id;
        } else if (n.type === 'biliSpaceBanner') {
          const uname = (n.props || {}).name;
          if (uname && !users[uname]) users[uname] = p.id;
        }
        if (!forum && n.type === 'forumHeader') {
          forum = { account: (n.props || {}).account || '', password: (n.props || {}).password || '' };
        }
        if (!oo && n.type === 'ooLogin') {
          const loginAct = ((n.regionActions || {}).login || [])[0];
          oo = {
            account: (n.props || {}).account || '',
            password: (n.props || {}).password || '',
            initialName: (n.props || {}).initialName || '',
            targetName: (n.props || {}).targetName || '',
            loginPage: p.id,
            mainPage: (loginAct && loginAct.page) || '',
          };
        }
        if (!weibo && n.type === 'weiboLogin') {
          const wLoginAct = ((n.regionActions || {}).login || [])[0];
          weibo = {
            account: (n.props || {}).account || '',
            password: (n.props || {}).password || '',
            userName: (n.props || {}).userName || '',
            loginPage: p.id,
            targetPage: (wLoginAct && wLoginAct.page) || '',
          };
        }
        if (n.type === "biliSpaceBanner" && n.props && n.props.name && !biliUsers[n.props.name]) {
          biliUsers[n.props.name] = p.id;
          if (n.props.avatar) biliAvatars[n.props.name] = n.props.avatar;
        }
        if (n.type === "weiboLogin") {
          const wAct = ((n.regionActions || {}).login || [])[0];
          weiboMap[n.id] = {
            account: (n.props || {}).account || "",
            password: (n.props || {}).password || "",
            userName: (n.props || {}).userName || "",
            targetPage: (wAct && wAct.page) || "",
          };
        }
        if (n.actions && n.actions.length) actions[n.id] = n.actions;
        if (n.regionActions) {
          const out = {};
          Object.keys(n.regionActions).forEach(function (k) {
            const list = n.regionActions[k];
            if (list && list.length) out[k] = list;
          });
          if (Object.keys(out).length) regions[n.id] = out;
        }
      });
      if (dynItems.length) dyn[p.id] = dynItems;
      if (groupNodes.chat) {
        ooGroups[p.id] = {
          chat: { id: groupNodes.chat.id, html: MD.renderNode(groupNodes.chat) },
          members: groupNodes.members ? { id: groupNodes.members.id, html: MD.renderNode(groupNodes.members) } : null,
        };
      }
      pages[p.id] = {
        name: p.name,
        section: p.section || '',
        account: accountOfPage(p),
        width: state.width,
        bg: p.background || '#f2f3f5',
        stage16x9: !!(p.stage16x9 || p.stage === '16x9'),
        stageTheme: p.stageTheme || p.theme || '',
        html: MD.renderPage(p),
        flow: MD.computeFlow(p, state.width),
      };
    });

    return {
      pages: pages,
      nodeIds: nodeIds,
      actions: actions,
      regions: regions,
      dyn: dyn,
      /* 关键词补齐三把锁：分区 / 账号留空表示跟随目标页面（旧工程没有这两个字段也能跑）；
         论坛未登录整站不可见，所以论坛词默认要登录才算命中。 */
      keywords: (state.searchKeywords || []).map(function (k) {
        const tp = pages[k.page] || {};
        const sec = k.section || tp.section || '';
        return {
          keys: (k.keys || []).slice(),
          page: k.page,
          label: k.label || '',
          section: sec,
          account: k.account || tp.account || '',
          loginOnly: k.loginOnly === undefined || k.loginOnly === null ? sec === 'forum' : !!k.loginOnly,
        };
      }),
      sections: (state.sections || []).map(function (x) {
        return { id: x.id, name: x.name };
      }),
      users: users,
      ooGroups: ooGroups,
      forum: forum,
      oo: oo,
      weibo: weibo,
      weiboMap: weiboMap,
      biliUsers: biliUsers,
      biliAvatars: biliAvatars,
    };
  }

  /* 按页面子集组装 payload；links 仅批量模式使用（页面 id → 同目录文件名） */
  function buildPayload(col, ids, startId, opts) {
    const pages = {};
    const actions = {};
    const regions = {};
    const dyn = {};
    const ooGroups = {};
    ids.forEach(function (pid) {
      if (!col.pages[pid]) return;
      pages[pid] = col.pages[pid];
      if (col.ooGroups && col.ooGroups[pid]) ooGroups[pid] = col.ooGroups[pid];
      (col.nodeIds[pid] || []).forEach(function (nid) {
        if (col.actions[nid]) actions[nid] = col.actions[nid];
        if (col.regions[nid]) regions[nid] = col.regions[nid];
      });
      if (col.dyn[pid]) dyn[pid] = col.dyn[pid];
    });
    const start = pages[startId] ? startId : Object.keys(pages)[0];
    return {
      v: 2,
      mode: (opts && opts.mode) || 'game',
      pages: pages,
      actions: actions,
      regions: regions,
      keywords: col.keywords,
      sections: col.sections || [],
      users: col.users || {},
      dyn: dyn,
      ooGroups: ooGroups,
      forum: col.forum || { account: '', password: '' },
      oo: col.oo || { account: '', password: '', loginPage: '', mainPage: '', initialName: '', targetName: '' },
      weibo: col.weibo || { account: '', password: '', userName: '', loginPage: '', targetPage: '' },
    weiboMap: col.weiboMap || {},
    biliUsers: col.biliUsers || {},
    biliAvatars: col.biliAvatars || {},
      start: start,
      links: (opts && opts.links) || null,
    };
  }

  /* 任务栏控制器：正常函数写法，导出时序列化进独立 HTML；不依赖外部资源。 */
  function taskbarFactory(env) {
    var APPS = [
      {
        id: 'oo',
        name: 'OO',
        icon: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="13" fill="#18b8f2"/><ellipse cx="24" cy="24.5" rx="11.3" ry="14.4" fill="#17233d"/><path d="M13.2 22.5c-4.4 2.3-5.6 8.4-2.1 11.1 1.8 1.4 4 .2 4.9-2.8M34.8 22.5c4.4 2.3 5.6 8.4 2.1 11.1-1.8 1.4-4 .2-4.9-2.8" fill="#17233d"/><ellipse cx="24" cy="28.1" rx="7.3" ry="10.1" fill="#f7fbff"/><ellipse cx="19.6" cy="18.9" rx="2.5" ry="3.2" fill="#fff"/><ellipse cx="28.4" cy="18.9" rx="2.5" ry="3.2" fill="#fff"/><circle cx="20.2" cy="19.2" r="1.25" fill="#17233d"/><circle cx="27.8" cy="19.2" r="1.25" fill="#17233d"/><path d="M20.8 23.2c1.7-1.4 4.7-1.4 6.4 0-1 2-2.1 2.9-3.2 3.4-1.1-.5-2.2-1.4-3.2-3.4z" fill="#ff9d28"/><path d="M16.5 37.4c1.6 2.7 4.2 3.7 7.5 3.7s5.9-1 7.5-3.7c-2.1.5-4.6.8-7.5.8s-5.4-.3-7.5-.8z" fill="#ff9d28"/></svg>'
      },
      {
        id: 'bili',
        name: '噼哩噼哩',
        icon: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="13" fill="#fb7299"/><rect x="9.5" y="17" width="29" height="20" rx="6.5" fill="none" stroke="#fff" stroke-width="3.2"/><path d="M17 12.2l5.2 5.8M31 12.2l-5.2 5.8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M19.3 24.6v3.1M28.7 24.6v3.1" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/><path d="M20.5 32.4c2.2 1.2 4.8 1.2 7 0" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round"/></svg>'
      },
      {
        id: 'weijie',
        name: '微界',
        icon: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="13" fill="#ff9918"/><path d="M8.4 30.1c1.5-7.5 8.2-13.1 16-13.1 6.3 0 10.7 3.3 10.7 8 0 5.8-7.2 10.4-15.7 10.4-5.2 0-10.2-1.4-11-5.3z" fill="#fff"/><ellipse cx="21.5" cy="27.1" rx="5.5" ry="4.6" fill="#ff8b12"/><circle cx="22.6" cy="26.5" r="2.15" fill="#fff"/><path d="M32.1 17.3c2.6 1.7 4.2 4.1 4.5 7.2M33.4 12.6c4.3 2.7 7 6.9 7.4 12" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>'
      },
      {
        id: 'forum',
        name: '论坛',
        icon: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="13" fill="#2f9474"/><path d="M10 15.4c0-3 2.4-5.4 5.4-5.4h17.2c3 0 5.4 2.4 5.4 5.4v12.4c0 3-2.4 5.4-5.4 5.4H22.3l-6.8 5.4.7-5.4h-.8c-3 0-5.4-2.4-5.4-5.4V15.4z" fill="#fff"/><circle cx="16.5" cy="21.5" r="2.1" fill="#2f9474"/><circle cx="24" cy="21.5" r="2.1" fill="#2f9474"/><circle cx="31.5" cy="21.5" r="2.1" fill="#2f9474"/></svg>'
      },
      {
        id: 'official',
        name: '官网',
        icon: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="13" fill="#923b48"/><path d="M8.5 18.7L24 9.5l15.5 9.2v3H8.5v-3z" fill="#fff"/><path d="M12.4 22.5h4v13h-4zM22 22.5h4v13h-4zM31.6 22.5h4v13h-4zM9.5 36h29v3.2h-29z" fill="#fff"/><circle cx="24" cy="16.5" r="2.2" fill="#923b48"/></svg>'
      }
    ];
    var byId = {};
    var pages = (env && env.pages) || {};
    var links = (env && env.links) || null;
    var store = env && env.store;
    var unlocked = {};
    var lastPage = {};
    var activeSection = '';
    var collapsed = false;
    var dock = document.createElement('nav');
    var row = document.createElement('div');
    var collapseBtn = document.createElement('button');
    var expandBtn = document.createElement('button');
    var buttons = {};
    var STORE_KEY = 'mdappdock1';

    function available(id) {
      return !!(id && (pages[id] || (links && links[id])));
    }

    function isAppPage(id, p) {
      if (!id || !p || !byId[p.section]) return false;
      if (id === 'p_start' || id === 'ending_truth') return false;
      if (/^(search_|we_search_)/.test(String(id)) || String(p.name || '').indexOf('搜索') === 0) return false;
      return true;
    }

    function hideDock(id, p) {
      if (id === 'p_start' || id === 'ending_truth') return true;
      var name = String((p && p.name) || '');
      return name.indexOf('开始 ·') === 0 || name.indexOf('结案') === 0 || name.indexOf('真相 ·') === 0;
    }

    function loadState() {
      if (!store) return;
      try {
        var saved = JSON.parse(store.getItem(STORE_KEY) || 'null');
        if (!saved) return;
        APPS.forEach(function (a) {
          var lp = saved.lastPage && saved.lastPage[a.id];
          if (saved.unlocked && saved.unlocked[a.id] && available(lp)) {
            unlocked[a.id] = true;
            lastPage[a.id] = lp;
          }
        });
      } catch (e) {}
    }

    function saveState() {
      if (!store) return;
      try {
        store.setItem(STORE_KEY, JSON.stringify({ unlocked: unlocked, lastPage: lastPage }));
      } catch (e) {}
    }

    function press(btn) {
      if (!btn) return;
      btn.classList.remove('is-pressed');
      void btn.offsetWidth;
      btn.classList.add('is-pressed');
      clearTimeout(btn.__mdPressTimer);
      btn.__mdPressTimer = setTimeout(function () { btn.classList.remove('is-pressed'); }, 190);
    }

    function openApp(id) {
      if (!unlocked[id]) {
        if (env && env.toast) env.toast('再去别的地方看看吧');
        return;
      }
      var target = lastPage[id];
      if (!available(target)) {
        if (env && env.toast) env.toast('这个应用上次的页面不在这里');
        return;
      }
      if (env && env.current && env.current() === target) return;
      if (env && env.open) env.open(target);
    }

    function render(justUnlocked) {
      APPS.forEach(function (a) {
        var btn = buttons[a.id];
        var on = !!unlocked[a.id];
        var active = on && activeSection === a.id;
        btn.classList.toggle('is-locked', !on);
        btn.classList.toggle('is-unlocked', on);
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.setAttribute('aria-label', on ? a.name + (active ? '，当前应用' : '') : '未解锁应用');
        var mode = on ? 'open' : 'lock';
        if (btn.__mdMode !== mode) {
          var slot = btn.querySelector('.md-app-slot');
          var nm = btn.querySelector('.md-app-name');
          slot.innerHTML = on ? a.icon : '<span class="md-app-lock" aria-hidden="true">?</span>';
          nm.textContent = on ? a.name : '？？？';
          btn.__mdMode = mode;
        }
        if (justUnlocked === a.id) {
          btn.classList.remove('just-unlocked');
          void btn.offsetWidth;
          btn.classList.add('just-unlocked');
          clearTimeout(btn.__mdUnlockTimer);
          btn.__mdUnlockTimer = setTimeout(function () { btn.classList.remove('just-unlocked'); }, 520);
        }
      });
    }

    function syncPlacement() {
      /* 任务栏始终挂在屏幕最上层：不再随旧页 / 16:9 舞台更换父容器。 */
      if (dock.parentNode !== document.body) document.body.appendChild(dock);
      var shown = !dock.hidden;
      var open = shown && !collapsed;
      dock.classList.toggle('is-collapsed', collapsed);
      dock.setAttribute('data-collapsed', collapsed ? '1' : '0');
      collapseBtn.setAttribute('aria-hidden', collapsed ? 'true' : 'false');
      expandBtn.setAttribute('aria-hidden', collapsed ? 'false' : 'true');
      document.documentElement.classList.toggle('md-dock-on', open);
      document.documentElement.classList.toggle('md-dock-collapsed', shown && collapsed);
    }

    function setCollapsed(next) {
      collapsed = !!next;
      syncPlacement();
      try { if (env && env.reflow) env.reflow(); } catch (e) {}
    }

    function visit(id, p) {
      var hidden = hideDock(id, p);
      dock.hidden = hidden;
      if (hidden) {
        activeSection = '';
        render();
        syncPlacement();
        return;
      }
      var sec = p && byId[p.section] ? p.section : '';
      var just = '';
      if (sec && isAppPage(id, p)) {
        if (!unlocked[sec]) just = sec;
        unlocked[sec] = true;
        lastPage[sec] = id;
        activeSection = sec;
        saveState();
      } else {
        activeSection = '';
      }
      render(just);
      syncPlacement();
    }

    row.className = 'md-app-row';
    row.setAttribute('role', 'group');
    APPS.forEach(function (a) {
      byId[a.id] = a;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'md-app-btn is-locked';
      btn.setAttribute('data-app', a.id);
      /* 初始 HTML 就带完整未解锁 UI，不依赖后续脚本再补格子。 */
      btn.innerHTML = '<span class="md-app-slot"><span class="md-app-lock" aria-hidden="true">?</span></span><span class="md-app-name">？？？</span>';
      btn.__mdMode = 'lock';
      btn.addEventListener('click', function () {
        press(btn);
        openApp(a.id);
      });
      buttons[a.id] = btn;
      row.appendChild(btn);
    });
    collapseBtn.type = 'button';
    collapseBtn.className = 'md-app-toggle md-app-collapse';
    collapseBtn.setAttribute('aria-label', '收起任务栏');
    collapseBtn.setAttribute('title', '收起任务栏');
    collapseBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>';
    collapseBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      setCollapsed(true);
    });
    expandBtn.type = 'button';
    expandBtn.className = 'md-app-toggle md-app-expand';
    expandBtn.setAttribute('aria-label', '展开任务栏');
    expandBtn.setAttribute('title', '展开任务栏');
    expandBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15l7-7 7 7"/></svg>';
    expandBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      setCollapsed(false);
    });
    dock.id = 'md-app-dock';
    dock.className = 'md-app-dock';
    dock.setAttribute('aria-label', '应用任务栏');
    dock.hidden = true;
    dock.appendChild(collapseBtn);
    dock.appendChild(row);
    dock.appendChild(expandBtn);
    document.body.appendChild(dock);
    loadState();
    render();

    return {
      visit: visit,
      syncPlacement: syncPlacement,
      isVisible: function () { return !dock.hidden; },
      isExpanded: function () { return !dock.hidden && !collapsed; },
      isCollapsed: function () { return !!collapsed; },
      getUnlocked: function () { return unlocked; },
      getLastPages: function () { return lastPage; }
    };
  }

  function runtimeFor(payload) {
    const src =
      '(function(){' +
      'var D=' + JSON.stringify(payload).replace(/</g, '\\u003c') + ';' +
      'var SS=(function(){try{if(D.mode==="file"){localStorage.setItem("md__probe","1");localStorage.removeItem("md__probe");return localStorage;}}catch(e){}try{return sessionStorage;}catch(e){return {getItem:function(){return null;},setItem:function(){},removeItem:function(){}};}})();' +
      'var __taskbarFactory=' + taskbarFactory.toString() + ';' +
      'var root=document.getElementById("game");var shell=document.getElementById("md-stage-shell");var stageWrap=document.getElementById("md-stage-wrap");var stage=document.getElementById("md-stage");var scroller=document.getElementById("md-stage-scroll");var STAGE_W=1000,STAGE_H=562.5,stageMode=false;' +
      'function fitStage(){if(!stageMode||!shell||!stageWrap||!stage)return;var cs=window.getComputedStyle?window.getComputedStyle(shell):null;var pl=cs?parseFloat(cs.paddingLeft)||0:0,pr=cs?parseFloat(cs.paddingRight)||0:0,pt=cs?parseFloat(cs.paddingTop)||0:0,pb=cs?parseFloat(cs.paddingBottom)||0:0;var vw=shell.clientWidth-pl-pr,vh=shell.clientHeight-pt-pb;if(window.visualViewport){vw=Math.min(vw,window.visualViewport.width-pl-pr);vh=Math.min(vh,window.visualViewport.height-pt-pb);}var scale=Math.max(.1,Math.min(vw/STAGE_W,vh/STAGE_H));var sw=STAGE_W*scale,sh=STAGE_H*scale;stageWrap.style.width=sw+"px";stageWrap.style.height=sh+"px";stage.style.transform="scale("+scale+")";var gapX=Math.max(0,vw-sw),gapY=Math.max(0,vh-sh);stageWrap.style.borderRadius=gapX+gapY<3?"0px":Math.max(0,Math.min(18,Math.min(gapX,gapY)/3))+"px";}' +
      'function themeFor(p){var th=String((p&&(p.theme||p.stageTheme))||"").toLowerCase();if(/^(start|finale|weijie|oo|bili|forum|official|search)$/.test(th))return th;if(!p)return "weijie";if(p.id==="p_start")return "start";if(p.id==="ending_truth"||String(p.name||"").indexOf("结案")>=0)return "finale";if(/^(search_|we_search_)/.test(String(p.id||""))||String(p.name||"").indexOf("搜索")>=0)return "search";if(p.section==="oo"||p.section==="bili"||p.section==="forum"||p.section==="official")return p.section;return "weijie";}' +
      'function applyStageTheme(p){stageMode=!!(p&&(p.stage16x9===true||p.stage==="16x9"));var th=themeFor(p);if(shell)shell.className=stageMode?"md-stage-shell md-theme-"+th:"md-stage-shell md-stage-free";if(stage)stage.setAttribute("data-theme",stageMode?th:"legacy");document.documentElement.classList.toggle("md-stage-active",stageMode);}' +
      'window.addEventListener("resize",fitStage);if(window.visualViewport){window.visualViewport.addEventListener("resize",fitStage);window.visualViewport.addEventListener("scroll",fitStage);}' +
      'var navStack=[];var navBack=false;var backBtn=document.createElement("button");backBtn.id="md-back-btn";backBtn.type="button";backBtn.textContent="← 返回上一页";backBtn.hidden=true;backBtn.addEventListener("click",function(){if(!navStack.length)return;var prev=navStack.pop();navBack=true;show(prev);});function updateBack(){var host=stageMode?stageWrap:document.body;if(host&&backBtn.parentNode!==host)host.appendChild(backBtn);backBtn.hidden=!(navStack&&navStack.length);}' +
      'var vars={};var ooRead={};var current=null;var forumAuthed=false;try{forumAuthed=SS.getItem("mdforum")==="1";}catch(e){}var ooAuthed=true;var ooAccount="initial";try{var ooSaved=SS.getItem("mdoo");if(ooSaved==="none"){ooAuthed=false;ooAccount="";}else if(ooSaved==="target"||ooSaved==="initial"){ooAccount=ooSaved;}}catch(e){}var weiboAuthed=false;try{weiboAuthed=SS.getItem("mdweibo")==="1";}catch(e){}var weiboName="";try{weiboName=SS.getItem("mdweiboname")||"";}catch(e){}var biliAuthed=false;try{biliAuthed=SS.getItem("mdbiliauth")==="1";}catch(e){}var biliName="";try{biliName=SS.getItem("mdbiliauthname")||"";}catch(e){}' +
      'function reflow(){var p=D.pages[current];if(!p)return;var flow=p.flow||[];var fullBottom=0;for(var i=0;i<flow.length;i++){var g=flow[i];if(!g.full)continue;var y=0;for(var j=0;j<g.ids.length;j++){var el=root.querySelector(\'[data-node-id="\'+g.ids[j]+\'"]\');if(!el||el.hidden)continue;el.style.top=y+"px";y+=el.offsetHeight+g.gap;}if(y>fullBottom)fullBottom=y;}for(var i2=0;i2<flow.length;i2++){var g2=flow[i2];if(g2.full)continue;var y2=g2.start<fullBottom?fullBottom:g2.start;for(var j2=0;j2<g2.ids.length;j2++){var el2=root.querySelector(\'[data-node-id="\'+g2.ids[j2]+\'"]\');if(!el2||el2.hidden)continue;el2.style.top=y2+"px";y2+=el2.offsetHeight+g2.gap;}}var bottom=0;var ns=root.querySelectorAll(".md-node");for(var k=0;k<ns.length;k++){if(ns[k].hidden)continue;bottom=Math.max(bottom,ns[k].offsetTop+ns[k].offsetHeight);}root.style.minHeight=Math.max(stageMode?STAGE_H:window.innerHeight,bottom+80)+"px";}' +
      'function fit(){reflow();}' +
      'function closeReward(){var d=document.getElementById("md-reward");if(d&&d.parentNode)d.parentNode.removeChild(d);}' +
      'function openReward(text,page){closeReward();var d=document.createElement("div");d.id="md-reward";d.innerHTML=\'<div class="md-reward-card"><div class="md-reward-text"></div><button class="md-reward-btn" type="button">点击回到微博首页</button></div>\';document.body.appendChild(d);d.querySelector(".md-reward-text").textContent=text||"";d.querySelector(".md-reward-btn").addEventListener("click",function(){closeReward();show(page||"p1");});d.addEventListener("click",function(ev){if(ev.target===d)closeReward();});}' +
      'function toast(msg){var host=document.getElementById("md-toast-host");if(!msg)return;var d=document.createElement("div");d.className="md-toast";d.textContent=msg;host.appendChild(d);setTimeout(function(){d.className="md-toast out";setTimeout(function(){if(d.parentNode)d.parentNode.removeChild(d);},280);},2600);}' +
      'function biliGo(el){var n=el&&el.getAttribute?el.getAttribute("data-bili-user"):"";if(!n)return false;var tp=(D.biliUsers||{})[n];if(!tp)return false;show(tp);return true;}' +
      'function markHot(){var els=root.querySelectorAll("[data-region]");for(var i=0;i<els.length;i++){var el=els[i];var n=el.closest("[data-node-id]");if(!n)continue;var id=n.getAttribute("data-node-id");var key=el.getAttribute("data-region");var acts=D.regions[id]&&D.regions[id][key];if(acts&&acts.length){el.classList.add("md-hot");el.setAttribute("tabindex","0");}}var us=root.querySelectorAll("[data-user]");for(var k2=0;k2<us.length;k2++){var un2=us[k2].getAttribute("data-user");if(D.users&&D.users[un2])us[k2].classList.add("md-userlink");}var bs=root.querySelectorAll("[data-bili-user]");for(var k3=0;k3<bs.length;k3++){var bn=bs[k3].getAttribute("data-bili-user");if(D.biliUsers&&D.biliUsers[bn])bs[k3].classList.add("md-userlink");}}' +
      'function closeSearch(){var x=document.getElementById("md-search-overlay");if(x&&x.parentNode)x.parentNode.removeChild(x);}' +
      'function loggedInFor(sec){if(sec==="forum")return !!forumAuthed;if(sec==="oo")return !!ooAuthed;if(sec==="weijie")return !!weiboAuthed;return true;}' +
      'function sectionNameOf(id){var ss=D.sections||[];for(var i=0;i<ss.length;i++){if(ss[i].id===id)return String(ss[i].name||"");}return id?String(id):"";}' +
      'function pageTag(id){var p=id?D.pages[id]:null;return p&&p.account?String(p.account):"";}' +
      'function identityOf(sec){if(sec==="weijie")return weiboAuthed?String(weiboName||((D.weibo&&D.weibo.userName)||"")):"";if(sec==="oo"){if(!ooAuthed)return "";if(ooAccount==="target")return String((D.oo&&D.oo.targetName)||"");if(ooAccount==="initial")return String((D.oo&&D.oo.initialName)||"");return "";}if(sec==="forum")return forumAuthed?String((D.forum&&D.forum.account)||""):"";return "";}' +
      'function kwState(r,scope,curSec,curAcc){if(scope==="mine"&&r.section&&r.section!=="weijie")return "skip";if(r.section&&curSec&&r.section!==curSec)return "skip";var idn=identityOf(r.section||curSec);if(r.account&&r.account!=="*"&&curAcc&&String(r.account)!==curAcc)return "account";if(r.account&&r.account!=="*"&&idn&&String(r.account)!==idn)return "account";if(r.loginOnly&&!loggedInFor(r.section||curSec))return "login";return "ok";}' +
      'function openSearch(scope){closeSearch();scope=scope||"all";var cur=D.pages[current]||{};var curSec=cur.section||"";var curAcc=pageTag(current);var secName=sectionNameOf(curSec);if(scope==="mine"&&!weiboAuthed){toast("登录后才能搜索我的微博");return;}var kws=D.keywords||[];var title=scope==="mine"?"搜索我的微博":(secName?"搜索"+secName:"搜索");var ov=document.createElement("div");ov.className="md-search-overlay";ov.id="md-search-overlay";ov.innerHTML=\'<div class="md-search-card"><h3>\'+title+\'</h3><input class="md-search-input" id="md-search-input" placeholder="输入关键词，回车搜索"><div class="md-search-msg" id="md-search-msg"></div><div class="md-search-actions"><button class="md-search-btn" data-cancel>取消</button><button class="md-search-btn primary" data-go>搜索</button></div></div>\';document.body.appendChild(ov);var input=ov.querySelector("#md-search-input");var msg=ov.querySelector("#md-search-msg");function close(){if(ov.parentNode)ov.parentNode.removeChild(ov);}function go(){var q=(input.value||"").trim().toLowerCase();if(!q){msg.textContent="请输入关键词";return;}var hit=null;var why="";for(var i=0;i<kws.length&&!hit;i++){var r=kws[i];var st=kwState(r,scope,curSec,curAcc);if(st==="skip")continue;var ks=r.keys||[];var matched=false;for(var j=0;j<ks.length;j++){var key=String(ks[j]).toLowerCase();if(!key)continue;if(q.indexOf(key)>=0||key.indexOf(q)>=0){matched=true;break;}}if(!matched)continue;if(st==="ok")hit=r;else if(!why)why=st;}if(hit&&D.pages[hit.page]){close();show(hit.page);return;}if(why==="login")msg.textContent="这一条要登录后才能搜到";else if(why==="account")msg.textContent="这一条属于另一个账号，换个账号再搜";else msg.textContent="没有找到相关结果，换个词试试";}ov.addEventListener("click",function(e){if(e.target===ov){close();return;}if(e.target.closest("[data-cancel]")){close();return;}if(e.target.closest("[data-go]")){go();return;}});input.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();go();}if(e.key==="Escape"){close();}});setTimeout(function(){input.focus();},30);}' +
      'function openDynSearch(action){closeSearch();var pageId=(action&&action.page)||"";if(!D.pages[pageId]){toast("没有配置目标动态页");return;}var ov=document.createElement("div");ov.className="md-search-overlay";ov.id="md-search-overlay";ov.innerHTML=\'<div class="md-search-card"><h3>搜索动态</h3><input class="md-search-input" id="md-search-input" placeholder="输入关键词，只搜索动态正文"><div class="md-search-hint">留空提交 = 显示全部；命中后只显示相关动态</div><div class="md-search-msg" id="md-search-msg"></div><div class="md-search-actions"><button class="md-search-btn" data-cancel>取消</button><button class="md-search-btn" data-all>显示全部</button><button class="md-search-btn primary" data-go>搜索</button></div></div>\';document.body.appendChild(ov);var input=ov.querySelector("#md-search-input");function close(){if(ov.parentNode)ov.parentNode.removeChild(ov);}function restoreAll(){var els=root.querySelectorAll(".md-node");for(var k=0;k<els.length;k++)els[k].hidden=false;reflow();}function apply(q){show(pageId);var list=(D.dyn&&D.dyn[pageId])||[];var hits=0;for(var i=0;i<list.length;i++){var el=root.querySelector(\'[data-node-id="\'+list[i].id+\'"]\');if(!el)continue;var hit=!q||String(list[i].text||"").toLowerCase().indexOf(q)>=0;el.hidden=!hit;if(hit)hits++;}reflow();if(!q)toast("已显示全部动态");else if(hits)toast("找到 "+hits+" 条动态");else{restoreAll();toast("没有找到匹配的动态，已显示全部");}}function go(){var q=(input.value||"").trim().toLowerCase();close();apply(q);}ov.addEventListener("click",function(e){if(e.target===ov){close();return;}if(e.target.closest("[data-cancel]")){close();return;}if(e.target.closest("[data-all]")){close();apply("");return;}if(e.target.closest("[data-go]")){go();return;}});input.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();go();}if(e.key==="Escape"){close();}});setTimeout(function(){input.focus();},30);}' +
      'function closeForumGate(){var g=document.getElementById("md-forum-gate");if(g&&g.parentNode)g.parentNode.removeChild(g);}' +
      'function forumGate(p){closeForumGate();if(!p||p.section!=="forum"||forumAuthed)return;var els=root.querySelectorAll(".md-node");var head=root.querySelector(\'[data-type="forumHeader"]\');for(var i=0;i<els.length;i++){if(head&&els[i]===head)continue;els[i].hidden=true;}var top=head?(head.offsetTop+head.offsetHeight+40):140;var d=document.createElement("div");d.id="md-forum-gate";d.className="md-forum-gate";d.style.top=top+"px";d.innerHTML="<b>请先登录后浏览帖子</b><span>在右上角输入账号和密码，点「登录」后即可浏览。</span>";root.appendChild(d);reflow();}' +
      'function applyForum(p){if(!p||p.section!=="forum")return;var g=root.querySelectorAll("[data-forum-guest]");for(var i=0;i<g.length;i++)g[i].hidden=!!forumAuthed;var a=root.querySelectorAll("[data-forum-authed]");for(var j=0;j<a.length;j++)a[j].hidden=!forumAuthed;var ns=root.querySelectorAll("[data-forum-user-name]");for(var k=0;k<ns.length;k++)ns[k].textContent=(D.forum&&D.forum.account)||"";}' +
      'function forumLogin(action){var u=root.querySelector(".fm-user");var p=root.querySelector(".fm-pass");var acc=(D.forum&&D.forum.account)||"";var pw=(D.forum&&D.forum.password)||"";if(u&&p&&String(u.value||"").trim()===acc&&String(p.value||"")===pw){forumAuthed=true;try{SS.setItem("mdforum","1");}catch(e){}toast("登录成功");show((action&&action.page)||current);}else{toast("账号或密码不正确");}}' +
      'function filterTopics(sel){var list=sel.closest(".fm-topic-list");if(!list)return;var v=sel.value;var rows=list.querySelectorAll(".fm-topic");var n=0;for(var i=0;i<rows.length;i++){var hit=!v||rows[i].getAttribute("data-tag")===v;rows[i].hidden=!hit;if(hit)n++;}var empty=list.querySelector(".fm-topic-empty");if(empty)empty.hidden=n>0;reflow();}' +
      'function sortTopics(el){var list=el.closest(".fm-topic-list");if(!list)return;var mode=el.getAttribute("data-fm-sort");var box=list.querySelector(".fm-topic-rows");if(!box)return;var rows=[];var all=box.querySelectorAll(".fm-topic");for(var i=0;i<all.length;i++)rows.push(all[i]);rows.sort(function(a,b){if(mode==="hot"){return (Number(b.getAttribute("data-replies"))||0)-(Number(a.getAttribute("data-replies"))||0);}return (Number(a.getAttribute("data-order"))||0)-(Number(b.getAttribute("data-order"))||0);});for(var j=0;j<rows.length;j++)box.appendChild(rows[j]);var tabs=list.querySelectorAll("[data-fm-sort]");for(var k=0;k<tabs.length;k++)tabs[k].classList.toggle("on",tabs[k]===el);reflow();}' +
      'function ooSetUser(name){if(!name)return;var u=root.querySelector(".oo-tb-user span");if(u)u.textContent=name;var m=root.querySelector(".oo-me-text b");if(m)m.textContent=name;}' +
      'function weiboSetUser(){var name=weiboAuthed?(weiboName||(D.weibo&&D.weibo.userName)||""):"未登录";var els=root.querySelectorAll("[data-weibo-user-name]");for(var i=0;i<els.length;i++){els[i].textContent=name;}var as=root.querySelectorAll("[data-weibo-avatar]");for(var k=0;k<as.length;k++){var src=weiboAuthed?as[k].getAttribute("data-user-src"):as[k].getAttribute("data-guest-src");if(src)as[k].src=src;as[k].classList.toggle("is-guest",!weiboAuthed);}}' +
      'function applyBiliAuth(){var hs=root.querySelectorAll(\'[data-type="biliHeader"] img[data-region="avatar"]\');for(var i=0;i<hs.length;i++){var im=hs[i];if(!im.getAttribute("data-bili-base-src"))im.setAttribute("data-bili-base-src",im.getAttribute("src")||"");var src=biliAuthed&&biliName&&D.biliAvatars?D.biliAvatars[biliName]:"";if(src)im.src=src;else{var base=im.getAttribute("data-bili-base-src");if(base)im.src=base;}}}' +
      'function togglePasswordEye(btn){var target=btn&&btn.getAttribute("data-pw-eye");var input=target&&root.querySelector("."+target);if(!input)return;var show=input.type==="password";input.type=show?"text":"password";btn.setAttribute("aria-pressed",show?"true":"false");btn.setAttribute("aria-label",show?"隐藏密码":"显示密码");btn.classList.toggle("is-on",show);var ico=btn.querySelector(".pw-eye-ico");if(ico)ico.textContent=show?"🙈":"👁";var lab=btn.querySelector("[data-pw-eye-label]");if(lab)lab.textContent=show?"隐藏":"显示";}' +
      'function closeBiliMenu(){var m=document.getElementById("md-bili-menu");if(m&&m.parentNode)m.parentNode.removeChild(m);}function toggleBiliMenu(a,anchor){closeBiliMenu();if(!biliAuthed){show((a&&a.loginPage)||"b_elephant_login");return;}var m=document.createElement("div");m.id="md-bili-menu";m.className="md-bili-menu";m.innerHTML=\'<button type="button" data-bili-go>个人主页</button><button type="button" data-bili-out>退出登录</button>\';document.body.appendChild(m);var r=anchor&&anchor.getBoundingClientRect?anchor.getBoundingClientRect():{right:window.innerWidth-20,bottom:52};var mw=136;m.style.left=Math.max(8,Math.min(window.innerWidth-mw-8,r.right-mw))+"px";m.style.top=Math.max(8,r.bottom+8)+"px";m.querySelector("[data-bili-go]").addEventListener("click",function(e){e.preventDefault();e.stopPropagation();closeBiliMenu();show((a&&a.page)||"b_elephant_private");});m.querySelector("[data-bili-out]").addEventListener("click",function(e){e.preventDefault();e.stopPropagation();closeBiliMenu();biliAuthed=false;biliName="";try{SS.removeItem("mdbiliauth");SS.removeItem("mdbiliauthname");}catch(er){}toast("已退出登录");show(current);});}document.addEventListener("scroll",closeBiliMenu,true);' +
      'function applyWeiboVisibility(){var ns=root.querySelectorAll("[data-visibility]");for(var i=0;i<ns.length;i++){ns[i].hidden=!weiboAuthed;}var gs=root.querySelectorAll("[data-weibo-guest]");for(var j=0;j<gs.length;j++){gs[j].hidden=weiboAuthed;}var os=root.querySelectorAll("[data-weibo-authed-only]");for(var k=0;k<os.length;k++){os[k].hidden=!weiboAuthed;}reflow();}' +
      'function weiboLogin(action,regionEl){var nd=regionEl&&regionEl.closest?regionEl.closest("[data-node-id]"):null;var nid=nd?nd.getAttribute("data-node-id"):"";var cfg=(D.weiboMap&&D.weiboMap[nid])||D.weibo||{};var u=root.querySelector(".wj-user");var p=root.querySelector(".wj-pass");var acc=cfg.account||"";var pw=cfg.password||"";if(u&&p&&String(u.value||"").trim()===String(acc)&&String(p.value||"")===String(pw)){if((action&&action.page)==="b_elephant_private"){biliAuthed=true;biliName=cfg.userName||"我怕被人暗地笑话";try{SS.setItem("mdbiliauth","1");SS.setItem("mdbiliauthname",biliName||"");}catch(e){}toast("登录成功");show(action.page);return;}weiboAuthed=true;weiboName=cfg.userName||((D.weibo&&D.weibo.userName)||"");try{SS.setItem("mdweibo","1");SS.setItem("mdweiboname",weiboName||"");}catch(e){}weiboSetUser();toast("登录成功");show((action&&action.page)||cfg.targetPage||(D.weibo&&D.weibo.targetPage)||"p3");}else{toast("账号或密码不正确");}}' +
      'function weiboLogout(action){weiboAuthed=false;try{SS.removeItem("mdweibo");}catch(e){}toast("已退出登录");show((action&&action.page)||"p1");}' +
      'function ooEnterInitial(action){ooAuthed=true;ooAccount="initial";try{SS.setItem("mdoo","initial");}catch(e){}toast("已进入初始账号");show((action&&action.page)||(D.oo&&D.oo.mainPage)||(D.oo&&D.oo.loginPage));}' +
      'function ooSelectTarget(){var u=root.querySelector(".oo-user");if(u)u.value=(D.oo&&D.oo.account)||"";var panel=root.querySelector(".oo-accounts");if(panel)panel.hidden=true;var p=root.querySelector(".oo-pass");if(p)p.focus();toast("请输入该账号的密码");reflow();}' +
      'function ooLogout(){ooAuthed=false;ooAccount="";try{SS.setItem("mdoo","none");}catch(e){}toast("已退出登录");show((D.oo&&D.oo.loginPage)||"");}' +
      'function ooLogin(action){var u=root.querySelector(".oo-user");var p=root.querySelector(".oo-pass");var acc=(D.oo&&D.oo.account)||"";var pw=(D.oo&&D.oo.password)||"";if(u&&p&&String(u.value||"").trim()===acc&&String(p.value||"")===pw){ooAuthed=true;ooAccount="target";try{SS.setItem("mdoo","target");}catch(e){}toast("登录成功");show((action&&action.page)||(D.oo&&D.oo.mainPage)||(D.oo&&D.oo.loginPage));ooSetUser(D.oo&&D.oo.targetName);}else{toast("账号或密码不正确");}}' +
      'function applyOOHistoryFilter(panel){if(!panel)return;var dateSel=panel.querySelector(".oo-date-select");var date=dateSel?dateSel.value:"";var input=panel.querySelector(".oo-h-search-input");var q=input?String(input.value||"").trim().toLowerCase():"";var days=panel.querySelectorAll(".oo-day");var total=0;for(var i=0;i<days.length;i++){var day=days[i];var msgs=day.querySelectorAll(".oo-h-msg");var shown=0;for(var j=0;j<msgs.length;j++){var hit=(!date||day.getAttribute("data-date")===date)&&(!q||String(msgs[j].textContent||"").toLowerCase().indexOf(q)>=0);msgs[j].hidden=!hit;if(hit)shown++;}day.hidden=shown===0;total+=shown;}var empty=panel.querySelector(".oo-h-empty");if(empty)empty.hidden=total>0;reflow();}' +
      'function filterOOHistory(sel){applyOOHistoryFilter(sel.closest(".oo-history"));}' +
      'function openLightbox(src){if(!src)return;var ov=document.createElement("div");ov.className="md-lightbox";ov.id="md-lightbox";ov.innerHTML=\'<button class="md-lightbox-close">×</button><img src="\'+String(src).replace(/"/g,"&quot;")+\'" alt="">\';document.body.appendChild(ov);function close(){if(ov.parentNode)ov.parentNode.removeChild(ov);document.removeEventListener("keydown",onKey);}function onKey(e){if(e.key==="Escape")close();}ov.addEventListener("click",function(e){if(e.target===ov||e.target.closest(".md-lightbox-close"))close();});document.addEventListener("keydown",onKey);}' +
      'function togglePanel(regionEl,panelName){var nodeEl=regionEl?regionEl.closest("[data-node-id]"):null;if(!nodeEl)return;var target=nodeEl.querySelector(\'[data-panel="\'+panelName+\'"]\');if(!target&&regionEl){var rk=regionEl.getAttribute("data-region");if(rk)target=nodeEl.querySelector(\'[data-panel="\'+rk+\'"]\');}if(!target)return;var panels=nodeEl.querySelectorAll("[data-panel]");for(var i=0;i<panels.length;i++){if(panels[i]!==target)panels[i].hidden=true;}target.hidden=!target.hidden;reflow();}' +
      'function run(a,regionEl){if(!a||!a.type)return;if(a.type==="goto"){if(D.pages[a.page])show(a.page);else if(D.links&&D.links[a.page])location.href=D.links[a.page];else toast("该页面没有包含在本次导出里");}else if(a.type==="toast"){toast(a.text||"");}else if(a.type==="setVar"){vars[a.name]=a.value;toast(a.text||("已记录："+(a.name||"变量")));}else if(a.type==="search"){openSearch(a.scope||"all");}else if(a.type==="dynsearch"){openDynSearch(a);}else if(a.type==="oogroupswitch"){ooSwitchGroup(a.page);}else if(a.type==="forumlogin"){forumLogin(a);}else if(a.type==="forumlogout"){forumAuthed=false;try{SS.removeItem("mdforum");}catch(e){}toast("已退出登录");show(current);}else if(a.type==="oologin"){ooLogin(a);}else if(a.type==="ooenter"){ooEnterInitial(a);}else if(a.type==="ooselect"){ooSelectTarget();}else if(a.type==="oologout"){ooLogout();}else if(a.type==="weibologin"){weiboLogin(a,regionEl);}else if(a.type==="weibologout"){weiboLogout(a);}else if(a.type==="biliavatar"){toggleBiliMenu(a,regionEl);}else if(a.type==="oomembers"){var gm=root.querySelectorAll("[data-type=ooGroupMembers]");for(var gi2=0;gi2<gm.length;gi2++){gm[gi2].hidden=!gm[gi2].hidden;}reflow();}else if(a.type==="lightbox"){var src=regionEl?regionEl.getAttribute("data-lightbox-src"):"";if(!src&&regionEl){var im=regionEl.querySelector("img");if(im)src=im.src;}openLightbox(src);}else if(a.type==="toggle"){var wantRepost=(a.panel||"comment")==="repost";var visPost=regionEl&&regionEl.closest?regionEl.closest("[data-visibility]"):null;if(wantRepost&&visPost){var vk=visPost.getAttribute("data-visibility");toast(({fans:"仅粉丝可见",friends:"好友圈",self:"仅自己可见"}[vk]||"非公开")+"的内容不能转发");return;}togglePanel(regionEl,a.panel||"comment");}}' +
      'function ooConvName(el){var b=el.querySelector(".oo-conv-body b");return b?String(b.textContent||"").trim():"";}' +
      'function ooSwitchGroup(id){var g=D.ooGroups&&D.ooGroups[id];if(!g){if(D.links&&D.links[id]){location.href=D.links[id];return;}toast("该群没有包含在本次导出里");return;}var chat=root.querySelector(".oo-gchat");var cw=chat?chat.closest(".md-node"):null;if(cw&&g.chat&&g.chat.html){cw.outerHTML=g.chat.html;}var mem=root.querySelector(".oo-group-members");var mw=mem?mem.closest(".md-node"):null;if(mw&&g.members&&g.members.html){mw.outerHTML=g.members.html;}var ps=root.querySelectorAll("[data-panel]");for(var i=0;i<ps.length;i++)ps[i].hidden=true;var gm=root.querySelectorAll("[data-type=ooGroupMembers]");for(var j=0;j<gm.length;j++)gm[j].hidden=true;reflow();markHot();}' +
      'function ooClearBadge(el){if(!el)return;var i=el.querySelector(".oo-conv-meta i");if(i&&i.parentNode)i.parentNode.removeChild(i);}' +
      'function markOORead(id){var cs=root.querySelectorAll(\'[data-type="ooContacts"]\');for(var i=0;i<cs.length;i++){var nid=cs[i].getAttribute("data-node-id");var rg=D.regions[nid]||{};var items=cs[i].querySelectorAll(".oo-conv");for(var t=0;t<items.length;t++){var act=rg["conv."+t]&&rg["conv."+t][0];if(act&&act.type==="goto"&&act.page===id){var nm=ooConvName(items[t]);if(nm)ooRead[nm]=1;}if(ooRead[ooConvName(items[t])])ooClearBadge(items[t]);}}}' +
      'function show(id){var p=D.pages[id];if(!p){if(D.links&&D.links[id]){location.href=D.links[id];return;}if(D.mode==="file")toast("该页面没有包含在本次导出里");return;}if(current&&current!==id&&!navBack){navStack.push(current);if(navStack.length>30)navStack.shift();}if(navBack)navBack=false;closeSearch();closeBiliMenu();applyStageTheme(p);root.innerHTML=p.html;applyBiliAuth();var gmd=root.querySelectorAll(\'.md-node[data-type="ooGroupMembers"]\');for(var gx=0;gx<gmd.length;gx++){gmd[gx].hidden=true;}markOORead(id);root.style.width=p.width+"px";root.style.background=stageMode?"transparent":(p.bg||"#f2f3f5");document.title=p.name||"微界";current=id;if(stageMode){fitStage();if(scroller)scroller.scrollTop=0;}else window.scrollTo(0,0);reflow();forumGate(p);applyForum(p);markHot();weiboSetUser();applyWeiboVisibility();if(p.section==="oo"&&ooAuthed&&ooAccount==="target")ooSetUser((D.oo&&D.oo.targetName)||"");setTimeout(reflow,120);root.classList.remove("page-in");void root.offsetWidth;root.classList.add("page-in");updateBack();}' +
      'function mdPagerHTML(page,total,forum){var cur=page+1;var go=forum?"data-forum-go":"data-md-page-go",first=forum?"data-forum-first":"data-md-page-first",last=forum?"data-forum-last":"data-md-page-last";var out="";for(var n=Math.max(1,cur-2);n<=Math.min(total,cur+2);n++)out+=\'<button type="button" class="md-pager-num\'+(n===cur?" on":"")+\'" \'+go+\'="\'+(n-1)+\'">\'+n+\'</button>\';if(cur+2<total)out+=\'<span class="md-pager-ellipsis">……</span>\';if(cur>1)out+=\'<button type="button" class="md-pager-jump" \'+first+\'>首页</button>\';if(cur<total)out+=\'<button type="button" class="md-pager-jump" \'+last+\'>尾页</button>\';return out;}' +
      'function setMdPage(box,next){var n=Number(box.getAttribute("data-pages"))||1;var p=Math.max(0,Math.min(n-1,Number(next)||0));box.setAttribute("data-page",String(p));var groups=box.querySelectorAll("[data-md-page-group]");for(var i=0;i<groups.length;i++)groups[i].hidden=(i!==p);var pager=box.querySelector("[data-md-pager]");if(pager)pager.innerHTML=mdPagerHTML(p,n,false);reflow();}' +
      'root.addEventListener("click",function(e){var b=e.target.closest?e.target.closest("[data-md-page-go],[data-md-page-first],[data-md-page-last]"):null;if(!b)return;var box=b.closest("[data-md-paginated]");if(!box)return;e.preventDefault();e.stopPropagation();var n=Number(box.getAttribute("data-pages"))||1;var p=b.hasAttribute("data-md-page-first")?0:b.hasAttribute("data-md-page-last")?n-1:Number(b.getAttribute("data-md-page-go"))||0;setMdPage(box,p);},false);' +
      'function placeForumPager(){var pg=root.querySelector("#md-forum-pager");if(!pg)return;var fs=root.querySelectorAll(\'.md-node[data-type="forumFloor"]\');var last=null;for(var i=0;i<fs.length;i++){if(!fs[i].hidden)last=fs[i];}if(!last)return;pg.style.left=last.offsetLeft+"px";pg.style.top=(last.offsetTop+last.offsetHeight+8)+"px";pg.style.width=last.offsetWidth+"px";var need=last.offsetTop+last.offsetHeight+60;var cur=parseFloat(root.style.minHeight)||0;if(cur<need)root.style.minHeight=need+"px";}' +
      'function setupForumPager(){var old=root.querySelector("#md-forum-pager");if(old&&old.parentNode)old.parentNode.removeChild(old);root.__mdForumPage=0;var fs=Array.prototype.slice.call(root.querySelectorAll(\'.md-node[data-type="forumFloor"]\'));if(fs.length<=10||!forumAuthed)return;var pages=Math.ceil(fs.length/10);var pg=document.createElement("div");pg.id="md-forum-pager";pg.className="md-pager md-forum-pager";root.appendChild(pg);function paint(){var p=root.__mdForumPage||0;for(var i=0;i<fs.length;i++)fs[i].hidden=(Math.floor(i/10)!==p);pg.innerHTML=mdPagerHTML(p,pages,true);var bi=root.querySelector(\'.fm-threadbar [data-edit="pageInfo"]\');if(bi)bi.textContent=(p+1)+" / "+pages+" 页";reflow();}function goPage(next){var p=Math.max(0,Math.min(pages-1,Number(next)||0));if(p===root.__mdForumPage)return;root.__mdForumPage=p;paint();}pg.addEventListener("click",function(e){var b=e.target.closest?e.target.closest("[data-forum-go],[data-forum-first],[data-forum-last]"):null;if(!b)return;e.preventDefault();e.stopPropagation();var p=b.hasAttribute("data-forum-first")?0:b.hasAttribute("data-forum-last")?pages-1:Number(b.getAttribute("data-forum-go"))||0;goPage(p);});var nb=root.querySelector(\'.fm-threadbar [data-region="next"]\');if(nb){nb.addEventListener("click",function(e){e.preventDefault();e.stopImmediatePropagation();var cur=root.__mdForumPage||0;if(cur>=pages-1){toast("已经是最后一页");return;}goPage(cur+1);});}paint();}' +
      'root.addEventListener("click",function(e){var regionEl=e.target.closest?e.target.closest("[data-region]"):null;var nodeEl=e.target.closest?e.target.closest("[data-node-id]"):null;if(!nodeEl)return;var id=nodeEl.getAttribute("data-node-id");if(regionEl&&biliGo(regionEl)){e.preventDefault();e.stopPropagation();return;}if(regionEl){var key=regionEl.getAttribute("data-region");var acts=D.regions[id]&&D.regions[id][key];if(!acts||!acts.length)return;if(key.indexOf("conv.")===0){ooClearBadge(regionEl);var ooNm=ooConvName(regionEl);if(ooNm)ooRead[ooNm]=1;}e.preventDefault();e.stopPropagation();for(var i=0;i<acts.length;i++)run(acts[i],regionEl);return;}if(nodeEl.getAttribute("data-type")==="hotspot"){var na=D.actions[id];if(na&&na.length){e.preventDefault();for(var j=0;j<na.length;j++)run(na[j],nodeEl);}}},false);' +
      'root.addEventListener("click",function(e){var a=e.target.closest?e.target.closest(".wj-at"):null;if(!a)return;var nm=a.getAttribute("data-at");var tp=(D.users||{})[nm];if(!tp)return;e.preventDefault();e.stopPropagation();show(tp);},false);' +
      'root.addEventListener("click",function(e){var u=e.target.closest?e.target.closest("[data-user]"):null;if(u){var un=u.getAttribute("data-user");var up=(D.users||{})[un];if(up){e.preventDefault();e.stopPropagation();show(up);return;}}},false);' +
      'root.addEventListener("click",function(e){var rw=e.target.closest?e.target.closest("[data-reward]"):null;if(rw){e.preventDefault();e.stopPropagation();openReward(rw.getAttribute("data-reward"),rw.getAttribute("data-reward-page"));return;}},false);' +
      'root.addEventListener("click",function(e){var u=e.target.closest?e.target.closest("[data-bili-user]"):null;if(!u||u.hasAttribute("data-region"))return;if(biliGo(u)){e.preventDefault();e.stopPropagation();}},false);' +
      'root.addEventListener("click",function(e){var a=e.target.closest?e.target.closest("a[data-goto]"):null;if(!a)return;var tp=a.getAttribute("data-goto");if(!tp||!D.pages[tp])return;e.preventDefault();e.stopPropagation();show(tp);},false);' +
      'root.addEventListener("click",function(e){var lb=e.target.closest?e.target.closest("[data-lightbox-src]"):null;if(!lb)return;var reg=e.target.closest?e.target.closest("[data-region]"):null;if(reg){var nodeEl=reg.closest("[data-node-id]");var id=nodeEl&&nodeEl.getAttribute("data-node-id");var key=reg.getAttribute("data-region");var acts=id&&D.regions[id]&&D.regions[id][key];if(acts&&acts.length)return;}e.preventDefault();e.stopPropagation();openLightbox(lb.getAttribute("data-lightbox-src"));},false);' +
      'root.addEventListener("click",function(e){var t=e.target;if(!t||!t.closest)return;if(t.closest("[data-region]"))return;if(t.closest("[data-type=ooGroupMembers]"))return;var chat=t.closest(".oo-gchat");if(!chat)return;var gm=root.querySelectorAll("[data-type=ooGroupMembers]");var closed=false;for(var i=0;i<gm.length;i++){if(!gm[i].hidden){gm[i].hidden=true;closed=true;}}if(closed)reflow();},false);' +
      'root.addEventListener("change",function(e){if(!e.target||!e.target.classList)return;if(e.target.classList.contains("fm-filter-select")){filterTopics(e.target);}else if(e.target.classList.contains("oo-date-select")){filterOOHistory(e.target);}},false);' +
      'root.addEventListener("input",function(e){if(e.target&&e.target.classList&&e.target.classList.contains("oo-h-search-input")){applyOOHistoryFilter(e.target.closest(".oo-history"));}},false);' +
      'root.addEventListener("click",function(e){var s=e.target.closest?e.target.closest("[data-fm-sort]"):null;if(!s)return;e.preventDefault();e.stopPropagation();sortTopics(s);},false);' +
      'root.addEventListener("click",function(e){var t=e.target.closest?e.target.closest("[data-mc-tab]"):null;if(t){e.preventDefault();e.stopPropagation();musicTab(t);return;}var b=e.target.closest?e.target.closest("[data-mc-prev],[data-mc-next],[data-mc-dot]"):null;if(b){e.preventDefault();e.stopPropagation();musicCarousel(b);}},false);' +
      'function musicCarousel(el){var hero=el.closest(".mc-hero");if(!hero)return;var slides=hero.querySelectorAll(".mc-slide");var dots=hero.querySelectorAll(".mc-dot");var idx=0;for(var i=0;i<slides.length;i++){if(slides[i].classList.contains("on"))idx=i;}if(el.hasAttribute("data-mc-next")){idx=(idx+1)%slides.length;}else if(el.hasAttribute("data-mc-prev")){idx=(idx-1+slides.length)%slides.length;}else{idx=Number(el.getAttribute("data-mc-dot"))||0;}for(var j=0;j<slides.length;j++){slides[j].classList.toggle("on",j===idx);slides[j].hidden=j!==idx;}for(var k=0;k<dots.length;k++){dots[k].classList.toggle("on",k===idx);}reflow();}' +
      'function musicTab(el){var box=el.closest(".mc-tabs");if(!box)return;var idx=Number(el.getAttribute("data-mc-tab"));var tabs=box.querySelectorAll(".mc-tab");var panels=box.querySelectorAll(".mc-panel");for(var i=0;i<tabs.length;i++){tabs[i].classList.toggle("on",i===idx);}for(var j=0;j<panels.length;j++){panels[j].hidden=j!==idx;}reflow();}' +
      'root.addEventListener("click",function(e){var eye=e.target.closest?e.target.closest("[data-pw-eye]"):null;if(!eye)return;e.preventDefault();e.stopPropagation();togglePasswordEye(eye);},false);' +
      'root.addEventListener("keydown",function(e){if((e.key==="Enter"||e.key===" ")&&e.target&&e.target.getAttribute&&e.target.getAttribute("data-region")){e.preventDefault();e.target.click();}});' +
      'root.addEventListener("load",function(e){if(e.target&&e.target.tagName==="IMG"){reflow();}},true);' +
      'window.addEventListener("resize",function(){fitStage();reflow();});' +
      'var taskbar=null;var __baseReflow=reflow;reflow=function(){__baseReflow();placeForumPager();if(taskbar&&taskbar.isExpanded()){var mh=parseFloat(root.style.minHeight)||0;var vh=stageMode?STAGE_H:window.innerHeight;if(mh>vh)root.style.minHeight=(mh+16)+"px";}};' +
      'var __navBuckets={other:navStack};function __navKey(id){var p=id?D.pages[id]:null;if(!p)return "other";if(id==="p_start"||id==="ending_truth"||/^(search_|we_search_)/.test(String(id))||String(p.name||"").indexOf("搜索")===0)return "other";return p.section||"other";}' +
      'var __baseShow=show;show=function(id,opts){opts=opts||{};var prev=current;var fromDock=!!opts.fromDock;var prevKey=prev?__navKey(prev):null;var destKey=id?__navKey(id):"other";if(prevKey&&navStack&&__navBuckets[prevKey]!==navStack)__navBuckets[prevKey]=navStack;var destStack=__navBuckets[destKey]||(__navBuckets[destKey]=[]);if(fromDock){navStack=destStack;navBack=true;__baseShow(id);}else{if(prevKey)navStack=__navBuckets[prevKey]||(__navBuckets[prevKey]=navStack);else navStack=destStack;__baseShow(id);navStack=destStack;__navBuckets[destKey]=destStack;updateBack();}if(!D.pages[id]){navBack=false;return;}if(taskbar){taskbar.syncPlacement();taskbar.visit(id,D.pages[id]);}setupForumPager();reflow();};' +
      'taskbar=__taskbarFactory({pages:D.pages,links:D.links||null,store:D.mode==="file"?SS:null,current:function(){return current;},toast:toast,reflow:function(){reflow();},open:function(id){show(id,{fromDock:true});}});fitStage();show(D.start);' +
      '})();';
    return src;
  }

  function assemble(state, payload) {
    const name = (state && state.name) || '微界';
    return (
      '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
      '<title>' + MD.esc(name) + '</title>\n' +
      '<style>\n' + MD.PAGE_CSS + '\n' + MD.GAME_CSS + '\n</style>\n</head>\n<body>\n' +
      '<div id="md-stage-shell" class="md-stage-shell md-theme-weijie">\n' +
      '  <div id="md-stage-wrap" class="md-stage-wrap">\n' +
      '    <div id="md-stage" class="md-stage">\n' +
      '      <div id="md-stage-scroll" class="md-stage-scroll"><div id="game" class="md-page"></div></div>\n' +
      '    </div>\n' +
      '  </div>\n' +
      '</div>\n' +
      '<div id="md-toast-host"></div>\n' +
      '<script>\n' + runtimeFor(payload) + '\n</' + 'script>\n</body>\n</html>'
    );
  }

  /* 整包 / 子集单文件。buildGameHTML(state, startId) 旧用法行为不变。 */
  function buildGameHTML(state, startId, opts) {
    const ids = opts && opts.pageIds && opts.pageIds.length ? opts.pageIds.slice() : state.pages.map(function (p) { return p.id; });
    const col = collect(state);
    const payload = buildPayload(col, ids, startId, opts || {});
    return assemble(state, payload);
  }

  /* 单页导出：从该页出发沿 goto 走可达闭包，仍是一个文件 */
  function closurePages(state, startId) {
    const byId = {};
    state.pages.forEach(function (p) { byId[p.id] = p; });
    const seen = {};
    const out = [];
    const queue = [startId];
    while (queue.length && out.length < 200) {
      const id = queue.shift();
      if (!byId[id] || seen[id]) continue;
      seen[id] = 1;
      out.push(id);
      const p = byId[id];
      (p.nodes || []).forEach(function (n) {
        const lists = [];
        if (n.regionActions) Object.keys(n.regionActions).forEach(function (k) { lists.push(n.regionActions[k]); });
        if (n.actions && n.actions.length) lists.push(n.actions);
        lists.forEach(function (list) {
          (list || []).forEach(function (a) {
            if (!a) return;
            if ((a.type === 'goto' || a.type === 'dynsearch' || a.type === 'oogroupswitch') && a.page && byId[a.page] && !seen[a.page]) queue.push(a.page);
          });
        });
      });
    }
    return out;
  }

  function buildPageHTML(state, pageId) {
    const ids = closurePages(state, pageId);
    return { html: buildGameHTML(state, pageId, { pageIds: ids, mode: 'game' }), pages: ids };
  }

  /* 批量：每页一个文件，goto 改写为同目录文件链接；返回 { files, manifest } */
  function buildBatchPlan(state, pageIds) {
    const selected = pageIds && pageIds.length ? pageIds.slice() : state.pages.map(function (p) { return p.id; });
    const col = collect(state);
    const used = {};
    const names = {};
    selected.forEach(function (pid) {
      const p = state.pages.find(function (x) { return x.id === pid; });
      if (!p) return;
      const base = safeName(pid + '-' + (p.name || pid));
      let file = base + '.html';
      let k = 2;
      while (used[file]) file = base + '-' + (k++) + '.html';
      used[file] = 1;
      names[pid] = file;
    });
    const files = [];
    const manifestPages = [];
    selected.forEach(function (pid) {
      if (!names[pid]) return;
      const p = state.pages.find(function (x) { return x.id === pid; });
      const links = {};
      Object.keys(names).forEach(function (id) {
        if (id !== pid) links[id] = encodeURIComponent(names[id]);
      });
      const payload = buildPayload(col, [pid], pid, { mode: 'file', links: links });
      const html = assemble(state, payload);
      files.push({ id: pid, name: p.name, file: names[pid], html: html });
      manifestPages.push({
        id: pid,
        name: p.name,
        section: p.section || '',
        file: names[pid],
        hash: hashStr(html),
        size: html.length,
      });
    });
    return {
      files: files,
      manifest: {
        name: (state && state.name) || '微界',
        exportedAt: new Date().toISOString(),
        formatVersion: 2,
        mode: 'batch',
        pages: manifestPages,
      },
    };
  }

  /* 直接写进用户选的文件夹（html/）。返回 {status:'ok'|'cancel'|'unsupported'|'error', ...} */
  async function writeBatch(files, manifest) {
    if (typeof window.showDirectoryPicker !== 'function') return { status: 'unsupported' };
    if (!files || !files.length) return { status: 'error', error: '没有可导出的页面' };
    let dir;
    try {
      dir = await window.showDirectoryPicker({ id: 'md-html', mode: 'readwrite' });
    } catch (e) {
      if (e && e.name === 'AbortError') return { status: 'cancel' };
      return { status: 'unsupported', error: (e && e.message) || '' };
    }
    try {
      for (const f of files) {
        const fh = await dir.getFileHandle(f.file, { create: true });
        const w = await fh.createWritable();
        await w.write(f.html);
        await w.close();
      }
      if (manifest) {
        const fh = await dir.getFileHandle('_manifest.json', { create: true });
        const w = await fh.createWritable();
        await w.write(JSON.stringify(manifest, null, 2));
        await w.close();
      }
      return { status: 'ok', dir: dir.name || 'html', written: files.length };
    } catch (e) {
      return { status: 'error', error: (e && e.message) || '' };
    }
  }

  /* 浏览器不支持目录写入时的降级：逐个下载 */
  function downloadBatch(files) {
    let n = 0;
    files.forEach(function (f, i) {
      setTimeout(function () {
        download(f.file, f.html, 'text/html;charset=utf-8');
      }, i * 180);
      n++;
    });
    return n;
  }

  function download(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      a.remove();
      URL.revokeObjectURL(url);
    }, 1200);
  }

  MD.Exporter = {
    buildGameHTML: buildGameHTML,
    buildPageHTML: buildPageHTML,
    buildBatchPlan: buildBatchPlan,
    writeBatch: writeBatch,
    downloadBatch: downloadBatch,
    download: download,
    safeName: safeName,
    closurePages: closurePages,
  };
})();
