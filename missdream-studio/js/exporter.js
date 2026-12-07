/* 网页工坊 · 导出
 * 把当前工程编译成一个可双击打开、完全离线的单文件 HTML 游戏。
 * 玩家只能点击“红框区域”里配置了动作的元素。
 */
(function () {
  const MD = (window.MD = window.MD || {});

  function buildGameHTML(state, startId) {
    MD.reconcileSupertopicPages(state);
    MD.syncPostRefs(state);
    if (MD.Store && MD.Store.syncOOContacts) MD.Store.syncOOContacts(state);
    if (MD.Store && MD.Store.syncBiliChrome) MD.Store.syncBiliChrome(state);
    const pages = {};
    const actions = {};
    const regions = {};
    const dyn = {};
    let forum = null;
    let oo = null;
    let weibo = null;

    state.pages.forEach(function (p) {
      pages[p.id] = {
        name: p.name,
        section: p.section || '',
        width: state.width,
        bg: p.background || '#f2f3f5',
        html: MD.renderPage(p),
        flow: MD.computeFlow(p, state.width),
      };
      const dynItems = [];
      (p.nodes || []).forEach(function (n) {
        if (n.type === 'biliDynamicCard') {
          dynItems.push({ id: n.id, text: MD.plainText((n.props || {}).content) });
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
    });

    const start = startId && pages[startId] ? startId : state.pages[0].id;
    const payload = JSON.stringify({
      pages: pages,
      actions: actions,
      regions: regions,
      keywords: state.searchKeywords || [],
      dyn: dyn,
      forum: forum || { account: '', password: '' },
      oo: oo || { account: '', password: '', loginPage: '', mainPage: '' },
      weibo: weibo || { account: '', password: '', userName: '', loginPage: '', targetPage: '' },
      start: start,
    }).replace(/</g, '\\u003c');

    const runtime =
      '(function(){' +
      'var D=' + payload + ';' +
      'var root=document.getElementById("game");' +
      'var vars={};var ooRead={};var current=null;var forumAuthed=false;try{forumAuthed=sessionStorage.getItem("mdforum")==="1";}catch(e){}var ooAuthed=true;var ooAccount="initial";try{var ooSaved=sessionStorage.getItem("mdoo");if(ooSaved==="none"){ooAuthed=false;ooAccount="";}else if(ooSaved==="target"||ooSaved==="initial"){ooAccount=ooSaved;}}catch(e){}var weiboAuthed=false;try{weiboAuthed=sessionStorage.getItem("mdweibo")==="1";}catch(e){}' +
      'function reflow(){var p=D.pages[current];if(!p)return;var flow=p.flow||[];var fullBottom=0;for(var i=0;i<flow.length;i++){var g=flow[i];if(!g.full)continue;var y=0;for(var j=0;j<g.ids.length;j++){var el=root.querySelector(\'[data-node-id="\'+g.ids[j]+\'"]\');if(!el||el.hidden)continue;el.style.top=y+"px";y+=el.offsetHeight+g.gap;}if(y>fullBottom)fullBottom=y;}for(var i2=0;i2<flow.length;i2++){var g2=flow[i2];if(g2.full)continue;var y2=g2.start<fullBottom?fullBottom:g2.start;for(var j2=0;j2<g2.ids.length;j2++){var el2=root.querySelector(\'[data-node-id="\'+g2.ids[j2]+\'"]\');if(!el2||el2.hidden)continue;el2.style.top=y2+"px";y2+=el2.offsetHeight+g2.gap;}}var bottom=0;var ns=root.querySelectorAll(".md-node");for(var k=0;k<ns.length;k++){if(ns[k].hidden)continue;bottom=Math.max(bottom,ns[k].offsetTop+ns[k].offsetHeight);}root.style.minHeight=Math.max(window.innerHeight,bottom+80)+"px";}' +
      'function fit(){reflow();}' +
      'function toast(msg){var host=document.getElementById("md-toast-host");if(!msg)return;var d=document.createElement("div");d.className="md-toast";d.textContent=msg;host.appendChild(d);setTimeout(function(){d.className="md-toast out";setTimeout(function(){if(d.parentNode)d.parentNode.removeChild(d);},280);},2600);}' +
      'function markHot(){var els=root.querySelectorAll("[data-region]");for(var i=0;i<els.length;i++){var el=els[i];var n=el.closest("[data-node-id]");if(!n)continue;var id=n.getAttribute("data-node-id");var key=el.getAttribute("data-region");var acts=D.regions[id]&&D.regions[id][key];if(acts&&acts.length){el.classList.add("md-hot");el.setAttribute("tabindex","0");}}}' +
      'function closeSearch(){var x=document.getElementById("md-search-overlay");if(x&&x.parentNode)x.parentNode.removeChild(x);}' +
      'function openSearch(scope){closeSearch();var ov=document.createElement("div");ov.className="md-search-overlay";ov.id="md-search-overlay";var title=scope==="mine"?"搜索我的微博":"搜索微界";ov.innerHTML=\'<div class="md-search-card"><h3>\'+title+\'</h3><input class="md-search-input" id="md-search-input" placeholder="输入关键词，例如：捕梦网 / 林晚 / 消防通道"><div class="md-search-hint">试试：捕梦网、林晚、消防通道、向日葵</div><div class="md-search-msg" id="md-search-msg"></div><div class="md-search-actions"><button class="md-search-btn" data-cancel>取消</button><button class="md-search-btn primary" data-go>搜索</button></div></div>\';document.body.appendChild(ov);var input=ov.querySelector("#md-search-input");function close(){if(ov.parentNode)ov.parentNode.removeChild(ov);}function go(){var q=(input.value||"").trim().toLowerCase();if(!q){ov.querySelector("#md-search-msg").textContent="请输入关键词";return;}var hit=null;var kws=D.keywords||[];for(var i=0;i<kws.length;i++){var keys=kws[i].keys||[];for(var j=0;j<keys.length;j++){if(q.indexOf(String(keys[j]).toLowerCase())>=0){hit=kws[i];break;}}if(hit)break;}if(hit&&D.pages[hit.page]){close();show(hit.page);}else{ov.querySelector("#md-search-msg").textContent="没有找到相关结果，换个词试试";}}ov.addEventListener("click",function(e){if(e.target===ov){close();return;}if(e.target.closest("[data-cancel]")){close();return;}if(e.target.closest("[data-go]")){go();return;}});input.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();go();}if(e.key==="Escape"){close();}});setTimeout(function(){input.focus();},30);}' +
      'function openDynSearch(action){closeSearch();var pageId=(action&&action.page)||"";if(!D.pages[pageId]){toast("没有配置目标动态页");return;}var ov=document.createElement("div");ov.className="md-search-overlay";ov.id="md-search-overlay";ov.innerHTML=\'<div class="md-search-card"><h3>搜索动态</h3><input class="md-search-input" id="md-search-input" placeholder="输入关键词，只搜索动态正文"><div class="md-search-hint">留空提交 = 显示全部；命中后只显示相关动态</div><div class="md-search-msg" id="md-search-msg"></div><div class="md-search-actions"><button class="md-search-btn" data-cancel>取消</button><button class="md-search-btn" data-all>显示全部</button><button class="md-search-btn primary" data-go>搜索</button></div></div>\';document.body.appendChild(ov);var input=ov.querySelector("#md-search-input");function close(){if(ov.parentNode)ov.parentNode.removeChild(ov);}function restoreAll(){var els=root.querySelectorAll(".md-node");for(var k=0;k<els.length;k++)els[k].hidden=false;reflow();}function apply(q){show(pageId);var list=(D.dyn&&D.dyn[pageId])||[];var hits=0;for(var i=0;i<list.length;i++){var el=root.querySelector(\'[data-node-id="\'+list[i].id+\'"]\');if(!el)continue;var hit=!q||String(list[i].text||"").toLowerCase().indexOf(q)>=0;el.hidden=!hit;if(hit)hits++;}reflow();if(!q)toast("已显示全部动态");else if(hits)toast("找到 "+hits+" 条动态");else{restoreAll();toast("没有找到匹配的动态，已显示全部");}}function go(){var q=(input.value||"").trim().toLowerCase();close();apply(q);}ov.addEventListener("click",function(e){if(e.target===ov){close();return;}if(e.target.closest("[data-cancel]")){close();return;}if(e.target.closest("[data-all]")){close();apply("");return;}if(e.target.closest("[data-go]")){go();return;}});input.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();go();}if(e.key==="Escape"){close();}});setTimeout(function(){input.focus();},30);}' +
      'function closeForumGate(){var g=document.getElementById("md-forum-gate");if(g&&g.parentNode)g.parentNode.removeChild(g);}' +
      'function forumGate(p){closeForumGate();if(!p||p.section!=="forum"||forumAuthed)return;var els=root.querySelectorAll(".md-node");var head=root.querySelector(\'[data-type="forumHeader"]\');for(var i=0;i<els.length;i++){if(head&&els[i]===head)continue;els[i].hidden=true;}var top=head?(head.offsetTop+head.offsetHeight+40):140;var d=document.createElement("div");d.id="md-forum-gate";d.className="md-forum-gate";d.style.top=top+"px";d.innerHTML="<b>请先登录后浏览帖子</b><span>在右上角输入账号和密码，点「登录」后即可浏览。</span>";root.appendChild(d);reflow();}' +
      'function forumLogin(){var u=root.querySelector(".fm-user");var p=root.querySelector(".fm-pass");var acc=(D.forum&&D.forum.account)||"";var pw=(D.forum&&D.forum.password)||"";if(u&&p&&String(u.value||"").trim()===acc&&String(p.value||"")===pw){forumAuthed=true;try{sessionStorage.setItem("mdforum","1");}catch(e){}toast("登录成功");show(current);}else{toast("账号或密码不正确");}}' +
      'function filterTopics(sel){var list=sel.closest(".fm-topic-list");if(!list)return;var v=sel.value;var rows=list.querySelectorAll(".fm-topic");var n=0;for(var i=0;i<rows.length;i++){var hit=!v||rows[i].getAttribute("data-tag")===v;rows[i].hidden=!hit;if(hit)n++;}var empty=list.querySelector(".fm-topic-empty");if(empty)empty.hidden=n>0;reflow();}' +
      'function sortTopics(el){var list=el.closest(".fm-topic-list");if(!list)return;var mode=el.getAttribute("data-fm-sort");var box=list.querySelector(".fm-topic-rows");if(!box)return;var rows=[];var all=box.querySelectorAll(".fm-topic");for(var i=0;i<all.length;i++)rows.push(all[i]);rows.sort(function(a,b){if(mode==="hot"){return (Number(b.getAttribute("data-replies"))||0)-(Number(a.getAttribute("data-replies"))||0);}return (Number(a.getAttribute("data-order"))||0)-(Number(b.getAttribute("data-order"))||0);});for(var j=0;j<rows.length;j++)box.appendChild(rows[j]);var tabs=list.querySelectorAll("[data-fm-sort]");for(var k=0;k<tabs.length;k++)tabs[k].classList.toggle("on",tabs[k]===el);reflow();}' +
      'function ooSetUser(name){if(!name)return;var u=root.querySelector(".oo-tb-user span");if(u)u.textContent=name;var m=root.querySelector(".oo-me-text b");if(m)m.textContent=name;}' +
      'function weiboSetUser(){var name=(D.weibo&&D.weibo.userName)||"林晚";var els=root.querySelectorAll("[data-weibo-user-name]");for(var i=0;i<els.length;i++){els[i].textContent=name;}var as=root.querySelectorAll("[data-weibo-avatar]");for(var k=0;k<as.length;k++){var src=weiboAuthed?as[k].getAttribute("data-user-src"):as[k].getAttribute("data-guest-src");if(src)as[k].src=src;as[k].classList.toggle("is-guest",!weiboAuthed);}}' +
      'function applyWeiboVisibility(){var ns=root.querySelectorAll("[data-visibility]");for(var i=0;i<ns.length;i++){ns[i].hidden=!weiboAuthed;}var gs=root.querySelectorAll("[data-weibo-guest]");for(var j=0;j<gs.length;j++){gs[j].hidden=weiboAuthed;}var os=root.querySelectorAll("[data-weibo-authed-only]");for(var k=0;k<os.length;k++){os[k].hidden=!weiboAuthed;}reflow();}' +
      'function weiboLogin(action){var u=root.querySelector(".wj-user");var p=root.querySelector(".wj-pass");var acc=(D.weibo&&D.weibo.account)||"";var pw=(D.weibo&&D.weibo.password)||"";if(u&&p&&String(u.value||"").trim()===acc&&String(p.value||"")===pw){weiboAuthed=true;try{sessionStorage.setItem("mdweibo","1");}catch(e){}toast("登录成功");show((action&&action.page)||(D.weibo&&D.weibo.targetPage)||"p3");}else{toast("账号或密码不正确");}}' +
      'function weiboLogout(action){weiboAuthed=false;try{sessionStorage.removeItem("mdweibo");}catch(e){}toast("已退出登录");show((action&&action.page)||"p1");}' +
      'function ooEnterInitial(action){ooAuthed=true;ooAccount="initial";try{sessionStorage.setItem("mdoo","initial");}catch(e){}toast("已进入初始账号");show((action&&action.page)||(D.oo&&D.oo.mainPage)||(D.oo&&D.oo.loginPage));}' +
      'function ooSelectTarget(){var u=root.querySelector(".oo-user");if(u)u.value=(D.oo&&D.oo.account)||"";var panel=root.querySelector(".oo-accounts");if(panel)panel.hidden=true;var p=root.querySelector(".oo-pass");if(p)p.focus();toast("请输入该账号的密码");reflow();}' +
      'function ooLogout(){ooAuthed=false;ooAccount="";try{sessionStorage.setItem("mdoo","none");}catch(e){}toast("已退出登录");show((D.oo&&D.oo.loginPage)||"");}' +
      'function ooLogin(action){var u=root.querySelector(".oo-user");var p=root.querySelector(".oo-pass");var acc=(D.oo&&D.oo.account)||"";var pw=(D.oo&&D.oo.password)||"";if(u&&p&&String(u.value||"").trim()===acc&&String(p.value||"")===pw){ooAuthed=true;ooAccount="target";try{sessionStorage.setItem("mdoo","target");}catch(e){}toast("登录成功");show((action&&action.page)||(D.oo&&D.oo.mainPage)||(D.oo&&D.oo.loginPage));ooSetUser(D.oo&&D.oo.targetName);}else{toast("账号或密码不正确");}}' +
      'function filterOOHistory(sel){var panel=sel.closest(".oo-history");if(!panel)return;var v=sel.value;var days=panel.querySelectorAll(".oo-day");for(var i=0;i<days.length;i++){days[i].hidden=!!v&&days[i].getAttribute("data-date")!==v;}reflow();}' +
      'function openLightbox(src){if(!src)return;var ov=document.createElement("div");ov.className="md-lightbox";ov.id="md-lightbox";ov.innerHTML=\'<button class="md-lightbox-close">×</button><img src="\'+String(src).replace(/"/g,"&quot;")+\'" alt="">\';document.body.appendChild(ov);function close(){if(ov.parentNode)ov.parentNode.removeChild(ov);document.removeEventListener("keydown",onKey);}function onKey(e){if(e.key==="Escape")close();}ov.addEventListener("click",function(e){if(e.target===ov||e.target.closest(".md-lightbox-close"))close();});document.addEventListener("keydown",onKey);}' +
      'function togglePanel(regionEl,panelName){var nodeEl=regionEl?regionEl.closest("[data-node-id]"):null;if(!nodeEl)return;var target=nodeEl.querySelector(\'[data-panel="\'+panelName+\'"]\');if(!target)return;var panels=nodeEl.querySelectorAll("[data-panel]");for(var i=0;i<panels.length;i++){if(panels[i]!==target)panels[i].hidden=true;}target.hidden=!target.hidden;reflow();}' +
      'function run(a,regionEl){if(!a||!a.type)return;if(a.type==="goto"){if(D.pages[a.page])show(a.page);}else if(a.type==="toast"){toast(a.text||"");}else if(a.type==="setVar"){vars[a.name]=a.value;toast(a.text||("已记录："+(a.name||"变量")));}else if(a.type==="search"){openSearch(a.scope||"all");}else if(a.type==="dynsearch"){openDynSearch(a);}else if(a.type==="forumlogin"){forumLogin();}else if(a.type==="oologin"){ooLogin(a);}else if(a.type==="ooenter"){ooEnterInitial(a);}else if(a.type==="ooselect"){ooSelectTarget();}else if(a.type==="oologout"){ooLogout();}else if(a.type==="weibologin"){weiboLogin(a);}else if(a.type==="weibologout"){weiboLogout(a);}else if(a.type==="oomembers"){var gm=root.querySelectorAll("[data-type=ooGroupMembers]");for(var gi2=0;gi2<gm.length;gi2++){gm[gi2].hidden=!gm[gi2].hidden;}reflow();}else if(a.type==="lightbox"){var src=regionEl?regionEl.getAttribute("data-lightbox-src"):"";if(!src&&regionEl){var im=regionEl.querySelector("img");if(im)src=im.src;}openLightbox(src);}else if(a.type==="toggle"){var wantRepost=(a.panel||"comment")==="repost";var visPost=regionEl&&regionEl.closest?regionEl.closest("[data-visibility]"):null;if(wantRepost&&visPost){var vk=visPost.getAttribute("data-visibility");toast(({fans:"仅粉丝可见",friends:"好友圈",self:"仅自己可见"}[vk]||"非公开")+"的内容不能转发");return;}togglePanel(regionEl,a.panel||"comment");}}' +
      'function ooConvName(el){var b=el.querySelector(".oo-conv-body b");return b?String(b.textContent||"").trim():"";}' +
      'function ooClearBadge(el){if(!el)return;var i=el.querySelector(".oo-conv-meta i");if(i&&i.parentNode)i.parentNode.removeChild(i);}' +
      'function markOORead(id){var cs=root.querySelectorAll(\'[data-type="ooContacts"]\');for(var i=0;i<cs.length;i++){var nid=cs[i].getAttribute("data-node-id");var rg=D.regions[nid]||{};var items=cs[i].querySelectorAll(".oo-conv");for(var t=0;t<items.length;t++){var act=rg["conv."+t]&&rg["conv."+t][0];if(act&&act.type==="goto"&&act.page===id){var nm=ooConvName(items[t]);if(nm)ooRead[nm]=1;}if(ooRead[ooConvName(items[t])])ooClearBadge(items[t]);}}}' +
      'function show(id){var p=D.pages[id];if(!p)return;closeSearch();root.innerHTML=p.html;var gmd=root.querySelectorAll(\'.md-node[data-type="ooGroupMembers"]\');for(var gx=0;gx<gmd.length;gx++){gmd[gx].hidden=true;}markOORead(id);root.style.width=p.width+"px";root.style.background=p.bg||"#f2f3f5";document.title=p.name||"微界";current=id;window.scrollTo(0,0);reflow();forumGate(p);markHot();weiboSetUser();applyWeiboVisibility();if(p.section==="oo"&&ooAuthed&&ooAccount==="target")ooSetUser((D.oo&&D.oo.targetName)||"");setTimeout(reflow,120);root.classList.remove("page-in");void root.offsetWidth;root.classList.add("page-in");}' +
      'root.addEventListener("click",function(e){var regionEl=e.target.closest?e.target.closest("[data-region]"):null;var nodeEl=e.target.closest?e.target.closest("[data-node-id]"):null;if(!nodeEl)return;var id=nodeEl.getAttribute("data-node-id");if(regionEl){var key=regionEl.getAttribute("data-region");var acts=D.regions[id]&&D.regions[id][key];if(!acts||!acts.length)return;if(key.indexOf("conv.")===0){ooClearBadge(regionEl);var ooNm=ooConvName(regionEl);if(ooNm)ooRead[ooNm]=1;}e.preventDefault();e.stopPropagation();for(var i=0;i<acts.length;i++)run(acts[i],regionEl);return;}if(nodeEl.getAttribute("data-type")==="hotspot"){var na=D.actions[id];if(na&&na.length){e.preventDefault();for(var j=0;j<na.length;j++)run(na[j],nodeEl);}}},false);' +
      'root.addEventListener(\"click\",function(e){var t=e.target;if(!t||!t.closest)return;if(t.closest(\"[data-region]\"))return;if(t.closest(\"[data-type=ooGroupMembers]\"))return;var chat=t.closest(\".oo-gchat\");if(!chat)return;var gm=root.querySelectorAll(\"[data-type=ooGroupMembers]\");var closed=false;for(var i=0;i<gm.length;i++){if(!gm[i].hidden){gm[i].hidden=true;closed=true;}}if(closed)reflow();},false);' +
      'root.addEventListener("change",function(e){if(!e.target||!e.target.classList)return;if(e.target.classList.contains("fm-filter-select")){filterTopics(e.target);}else if(e.target.classList.contains("oo-date-select")){filterOOHistory(e.target);}},false);' +
      'root.addEventListener("click",function(e){var s=e.target.closest?e.target.closest("[data-fm-sort]"):null;if(!s)return;e.preventDefault();e.stopPropagation();sortTopics(s);},false);' +
      'root.addEventListener("click",function(e){var t=e.target.closest?e.target.closest("[data-mc-tab]"):null;if(t){e.preventDefault();e.stopPropagation();musicTab(t);return;}var b=e.target.closest?e.target.closest("[data-mc-prev],[data-mc-next],[data-mc-dot]"):null;if(b){e.preventDefault();e.stopPropagation();musicCarousel(b);}},false);' +
      'function musicCarousel(el){var hero=el.closest(".mc-hero");if(!hero)return;var slides=hero.querySelectorAll(".mc-slide");var dots=hero.querySelectorAll(".mc-dot");var idx=0;for(var i=0;i<slides.length;i++){if(slides[i].classList.contains("on"))idx=i;}if(el.hasAttribute("data-mc-next")){idx=(idx+1)%slides.length;}else if(el.hasAttribute("data-mc-prev")){idx=(idx-1+slides.length)%slides.length;}else{idx=Number(el.getAttribute("data-mc-dot"))||0;}for(var j=0;j<slides.length;j++){slides[j].classList.toggle("on",j===idx);slides[j].hidden=j!==idx;}for(var k=0;k<dots.length;k++){dots[k].classList.toggle("on",k===idx);}reflow();}' +
      'function musicTab(el){var box=el.closest(".mc-tabs");if(!box)return;var idx=Number(el.getAttribute("data-mc-tab"));var tabs=box.querySelectorAll(".mc-tab");var panels=box.querySelectorAll(".mc-panel");for(var i=0;i<tabs.length;i++){tabs[i].classList.toggle("on",i===idx);}for(var j=0;j<panels.length;j++){panels[j].hidden=j!==idx;}reflow();}' +
      'root.addEventListener("keydown",function(e){if((e.key==="Enter"||e.key===" ")&&e.target&&e.target.getAttribute&&e.target.getAttribute("data-region")){e.preventDefault();e.target.click();}});' +
      'root.addEventListener("load",function(e){if(e.target&&e.target.tagName==="IMG"){reflow();}},true);' +
      'window.addEventListener("resize",reflow);' +
      'show(D.start);' +
      '})();';

    return (
      '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + MD.esc(state.name || '微界') + '</title>\n' +
      '<style>\n' + MD.PAGE_CSS + '\n' + MD.GAME_CSS + '\n</style>\n</head>\n<body>\n' +
      '<div id="game" class="md-page"></div>\n' +
      '<div id="md-toast-host"></div>\n' +
      '<script>\n' + runtime + '\n</' + 'script>\n</body>\n</html>'
    );
  }

  function safeName(name) {
    return String(name || 'weijie').replace(/[\\/:*?"<>|]/g, '_').slice(0, 60);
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
    download: download,
    safeName: safeName,
  };
})();
