/* 伪网页工坊 · 编辑器主体 */
(function () {
  const MD = (window.MD = window.MD || {});
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  let host = null;
  let shadow = null;
  let root = null;
  let ready = false;
  let scale = 1;
  let zoomMode = 'fit';
  let pageH = 720;
  let selectedId = null;
  let selectedRegion = null;
  let selectedTopicIndex = null;
  let pendingTopicFocus = false;
  let editing = false;
  let canvasRaf = null;

  const undoStack = [];
  const redoStack = [];

  const state = () => MD.Store.get();
  const activePage = () => {
    const s = state();
    return s.pages.find((p) => p.id === s.activePage) || null;
  };
  const findNode = (id) => {
    if (!id) return null;
    const p = activePage();
    if (!p) return null;
    return (p.nodes || []).find((n) => n.id === id) || null;
  };
  const findSourceNode = (node) => {
    if (!node || !node.refId) return node;
    const s = state();
    for (let i = 0; i < s.pages.length; i++) {
      const found = (s.pages[i].nodes || []).find((n) => n.id === node.refId);
      if (found) return found;
    }
    return node;
  };
  const selectedContentNode = () => findSourceNode(findNode(selectedId));
  const nodeEl = (id) => (root ? root.querySelector('.md-node[data-node-id="' + id + '"]') : null);

  /* 交互区域 = 组件声明的区域 + 作者在画布上拾取的自定义区域 */
  function getRegions(node) {
    const def = node ? MD.COMPONENTS[node.type] : null;
    if (!def) return [];
    const declared = typeof def.regions === 'function' ? def.regions(node) : (def.regions || []);
    const custom = (node.customRegions || []).map(function (r) {
      return { key: r.key, label: r.label || '自定义区域', custom: true, broken: !!r._broken, conflict: r._conflict || '' };
    });
    return declared.concat(custom);
  }

  function regionEl(nodeId, regionKey) {
    if (!root) return null;
    return root.querySelector('.md-node[data-node-id="' + nodeId + '"] [data-region="' + regionKey + '"]');
  }

  /* ============ 启动 ============ */

  function boot() {
    MD.Store.load();
    /* 老工程的自定义区域只有 path/hint：加载时补一次语义锚点并保存 */
    if (MD.repairCustomRegions) {
      const rep = MD.repairCustomRegions(state());
      if (rep && rep.changed) MD.Store.saveSoon();
    }
    MD.Store.onSave(onSaveState);
    onSaveState(MD.Store.canPersist() ? 'saved' : 'readonly');

    buildPalette();
    renderSectionBar();
    renderTabs();
    bindTopbar();
    bindSectionBar();
    bindTabs();
    bindPalette();
    bindInspector();
    bindRichEditor();
    bindMenu();
    bindExportUI();
    bindPreview();
    bindModalInputs();

    initCanvas();
    window.addEventListener('resize', onResize);
    document.addEventListener('keydown', onKey);

    window.addEventListener('error', (e) => crash(e.message || '未知错误'));

    renderInspector();
    updateBrand();
    updateStatus();
    updateHistoryButtons();
    if (!MD.Store.canPersist()) {
      setTimeout(function () {
        toast('预览环境不能本地保存：请用「导出工程 JSON」备份，或双击 打开工坊.cmd 本地运行');
      }, 800);
    }
    applyDeepLink();
  }

  function applyDeepLink() {
    try {
      const params = new URLSearchParams(location.search);
      const page = params.get('page');
      if (page) {
        const s = state();
        if (s.pages.some((p) => p.id === page)) {
          const target = s.pages.find((p) => p.id === page);
          s.activePage = page;
          s.activeSection = target.section;
          selectedId = null;
          buildPalette();
          renderSectionBar();
          renderTabs();
          renderCanvas();
          renderInspector();
          updateStatus();
        }
      }
      if (params.get('preview')) setTimeout(openPreview, 700);
    } catch (_) {}
  }

  /* ============ 画布 ============ */

  function initCanvas() {
    host = $('#stage');
    if (!host) {
      crash('找不到画布容器 #stage');
      return;
    }
    shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<style>' + MD.PAGE_CSS + MD.EDITOR_CSS + '</style>' +
      '<div id="md-root" class="md-page"></div>';
    root = shadow.querySelector('#md-root');
    host.__md = { shadow: shadow, root: root };
    ready = true;
    bindCanvas();
    computeScale();
    renderCanvas();
  }

  function bindCanvas() {
    shadow.addEventListener('pointerdown', onCanvasDown, true);
    shadow.addEventListener('pointermove', function (e) {
      if (!pickState) return;
      const el = e.target;
      setPickHover(el && el !== root && el.classList && el.closest && el.closest('.md-node') ? el : null);
    }, true);
    shadow.addEventListener('dblclick', onCanvasDblClick, true);
    shadow.addEventListener('dragover', function (e) {
      e.preventDefault();
      try {
        e.dataTransfer.dropEffect = 'copy';
      } catch (_) {}
    });
    shadow.addEventListener('drop', onCanvasDrop, false);
    shadow.addEventListener('load', onCanvasLoad, true);
    shadow.addEventListener('click', onCanvasClick, false);
    shadow.addEventListener('click', function (e) {
      const a = e.target.closest && e.target.closest('a');
      if (a) e.preventDefault();
    });
  }

  function renderCanvas() {
    if (!ready) return;
    const s = state();
    const p = activePage();
    if (!p) {
      renderEmptySection();
      return;
    }
    root.style.width = s.width + 'px';
    root.style.background = p.background || '#f2f3f5';
    if (MD.reconcileSupertopicPages(s)) MD.Store.saveSoon();
    MD.syncPostRefs(s);
    root.innerHTML = MD.renderPage(p);
    decoratePosts();
    applyPostPanels();
    persistRegionRepairs();
    requestAnimationFrame(reflow);
    setTimeout(reflow, 180);
  }

  /* 渲染时解析自定义区域可能补上 anchor/path；统一在这里落盘一次 */
  function persistRegionRepairs() {
    const s = state();
    let dirty = false;
    (s.pages || []).forEach(function (p) {
      (p.nodes || []).forEach(function (n) {
        (n.customRegions || []).forEach(function (r) {
          if (r._dirty) {
            r._dirty = false;
            dirty = true;
          }
        });
      });
    });
    if (dirty) MD.Store.saveSoon();
  }

  function renderEmptySection() {
    const s = state();
    const sec = s.sections.find(function (x) { return x.id === activeSectionId(); });
    root.style.width = s.width + 'px';
    root.style.background = '#f2f3f5';
    root.innerHTML =
      '<div class="md-empty-section"><b>' + MD.esc(sec ? sec.name : '') + ' · 分区还是空的</b>' +
      '<p>点页面栏右侧的 + 新建页面，再从左侧组件库添加组件。</p></div>';
    pageH = 520;
    host.style.width = s.width + 'px';
    host.style.height = pageH + 'px';
    host.style.transformOrigin = 'top left';
    host.style.transform = 'scale(' + scale + ')';
    const wrap = $('#stageWrap');
    if (wrap) {
      wrap.style.width = Math.round(s.width * scale) + 'px';
      wrap.style.height = Math.round(pageH * scale) + 'px';
    }
    updateSelection();
    updateStatus();
  }

  function decoratePosts() {
    if (!root) return;
    root.querySelectorAll('.md-node[data-type="post"]').forEach(function (el) {
      if (el.querySelector('.md-post-tools')) return;
      const node = findNode(el.getAttribute('data-node-id'));
      if (!node) return;
      let html = '';
      if (!node.refId) html += '<button type="button" data-post-add>+ 增加</button>';
      if (!node.autoSupertopic) html += '<button type="button" class="del" data-post-del>删除</button>';
      if (!html) return;
      const tools = document.createElement('div');
      tools.className = 'md-post-tools';
      tools.innerHTML = html;
      el.appendChild(tools);
    });
  }

  function applyPostPanels() {
    if (!root) return;
    root.querySelectorAll('.md-node').forEach(function (el) {
      const panels = el.querySelectorAll('[data-panel]');
      if (!panels.length) return;
      const node = findNode(el.getAttribute('data-node-id'));
      const isSel = node && node.id === selectedId;
      let show = null;
      if (isSel && selectedRegion) {
        if (el.querySelector('[data-panel="' + selectedRegion + '"]')) show = selectedRegion;
        else if (selectedRegion === 'comment' || selectedRegion === 'repost') show = selectedRegion;
      }
      if (!show) show = (node && node.openPanel) || null;
      panels.forEach(function (panel) {
        panel.hidden = panel.getAttribute('data-panel') !== show;
      });
      /* 自定义区域落在折叠面板里时，保持面板展开，否则拾取后看不见 */
      if (isSel && selectedRegion && node && (node.customRegions || []).some(function (r) { return r.key === selectedRegion; })) {
        const reg = el.querySelector('[data-region="' + selectedRegion + '"]');
        const panel = reg ? reg.closest('[data-panel]') : null;
        if (panel) panel.hidden = false;
      }
    });
  }

  function onCanvasClick(e) {
    const add = e.target.closest ? e.target.closest('[data-post-add]') : null;
    const del = e.target.closest ? e.target.closest('[data-post-del]') : null;
    if (!add && !del) return;
    const el = (add || del).closest('.md-node');
    const node = el ? findNode(el.getAttribute('data-node-id')) : null;
    if (!node) return;
    e.preventDefault();
    e.stopPropagation();
    if (add) addPostAfter(node);
    else deletePost(node);
  }

  function headerRegionActions() {
    return {
      logo: [{ type: 'goto', page: 'p1' }],
      search: [{ type: 'search', scope: 'all' }],
      avatar: [{ type: 'goto', page: 'p3' }],
    };
  }

  function ensureDetailPage(postNode) {
    if (!postNode || postNode.refId) return null;
    const s = state();
    let existing = null;
    s.pages.forEach(function (p) {
      const isDetailPage = p.id === 'd_' + postNode.id;
      const hasDetailRef = (p.nodes || []).some(function (n) {
        return n.type === 'post' && n.refId === postNode.id && n.detailRef;
      });
      if (isDetailPage || hasDetailRef) existing = p;
    });
    if (existing) return existing;
    const pageId = 'd_' + postNode.id;
    const sourcePage = s.pages.find(function (p) {
      return (p.nodes || []).some(function (n) { return n.id === postNode.id; });
    });
    const headerSrc = sourcePage
      ? (sourcePage.nodes || []).find(function (n) { return n.type === 'header'; })
      : null;
    const page = {
      id: pageId,
      section: sourcePage ? sourcePage.section : 'weijie',
      name: '详情 · ' + (postNode.props.name || '帖子') + ' ' + (s.pages.length + 1),
      url: 'weijie/post-' + (s.pages.length + 1) + '.html',
      background: '#f2f3f5',
      nodes: [],
    };
    const headerProps = headerSrc ? JSON.parse(JSON.stringify(headerSrc.props)) : {};
    page.nodes.push(
      MD.makeNode('header', 0, 0, s.width, headerProps, [], {
        regionActions: headerRegionActions(),
      })
    );
    postNode.regionActions = postNode.regionActions || {};
    postNode.regionActions.detail = [{ type: 'goto', page: pageId }];
    page.nodes.push(
      MD.makeNode('post', 140, 80, 600, postNode.props, [], {
        refId: postNode.id,
        detailRef: true,
        openPanel: 'comment',
        regionActions: JSON.parse(JSON.stringify(postNode.regionActions)),
      })
    );
    s.pages.push(page);
    return page;
  }

  function addPostAfter(node) {
    const s = state();
    const p = activePage();
    const idx = p.nodes.indexOf(node);
    if (idx < 0) return;
    pushUndo(JSON.stringify(s));
    const n = MD.makeNode(
      'post',
      node.x,
      node.y + 0.5,
      node.w,
      {
        avatar: MD.avatar('新', '#e9ecef', '#ced4da'),
        name: '新用户',
        time: '刚刚 · 来自 微界网页版',
        content: '在这里写一条新帖子……',
        image: '',
        reposts: '0',
        comments: '0',
        likes: '0',
        verified: false,
        commentList: [],
        repostList: [],
      },
      [],
      {
        regionActions: {
          repost: [{ type: 'toggle', panel: 'repost' }],
          comment: [{ type: 'toggle', panel: 'comment' }],
        },
      }
    );
    p.nodes.splice(idx + 1, 0, n);
    ensureDetailPage(n);
    renderTabs();
    MD.Store.saveSoon();
    renderCanvas();
    selectNode(n.id);
    toast('已在下方新增帖子');
  }

  function removeDetailRef(node) {
    const s = state();
    const p = activePage();
    pushUndo(JSON.stringify(s));
    p.nodes = p.nodes.filter(function (n) { return n.id !== node.id; });
    selectedId = null;
    selectedRegion = null;
    MD.Store.saveSoon();
    renderCanvas();
    renderInspector();
    updateStatus();
    toast('已移除详情页引用');
  }

  function deleteSourceNode(node) {
    const s = state();
    const source = node;
    const sourceId = source.id;
    const sourcePage = s.pages.find(function (p) {
      return (p.nodes || []).some(function (n) { return n.id === sourceId; });
    });
    const detailIds = s.pages
      .filter(function (p) {
        return (
          p.id === 'd_' + sourceId ||
          (p.nodes || []).some(function (n) {
            return n.type === 'post' && n.refId === sourceId && n.detailRef;
          })
        );
      })
      .map(function (p) { return p.id; });
    pushUndo(JSON.stringify(s));
    if (sourcePage) {
      sourcePage.nodes = sourcePage.nodes.filter(function (n) { return n.id !== sourceId; });
    }
    s.pages.forEach(function (pg) {
      pg.nodes = (pg.nodes || []).filter(function (n) {
        return !(n.type === 'post' && n.refId === sourceId && n.autoSupertopic);
      });
    });
    s.pages = s.pages.filter(function (p) { return detailIds.indexOf(p.id) < 0; });
    if (detailIds.indexOf(s.activePage) >= 0) {
      s.activePage = sourcePage ? sourcePage.id : (s.pages[0] ? s.pages[0].id : '');
    }
    selectedId = null;
    selectedRegion = null;
    MD.Store.saveSoon();
    renderTabs();
    renderCanvas();
    renderInspector();
    updateStatus();
    toast('已删除帖子');
  }

  function openDetailDeleteConfirm(node) {
    const s = state();
    const src = s.pages.reduce(function (acc, p) {
      return acc || (p.nodes || []).find(function (n) { return n.id === node.refId; }) || null;
    }, null);
    const old = document.getElementById('mdConfirm');
    if (old) old.remove();
    const box = document.createElement('div');
    box.id = 'mdConfirm';
    box.className = 'md-confirm';
    box.innerHTML =
      '<div class="md-confirm-card">' +
      '<b>删除这张帖子</b>' +
      '<p>详情页里的帖子是引用。只移除这一页的引用，还是连同源帖子（及它的详情页）一起删掉？</p>' +
      '<div class="md-confirm-actions">' +
      '<button type="button" data-confirm="cancel">取消</button>' +
      '<button type="button" data-confirm="ref">只移除这页引用</button>' +
      '<button type="button" class="danger" data-confirm="source">删除源帖子</button>' +
      '</div></div>';
    document.body.appendChild(box);
    box.addEventListener('click', function (e) {
      const t = e.target.closest ? e.target.closest('[data-confirm]') : null;
      if (!t) return;
      const act = t.getAttribute('data-confirm');
      box.remove();
      if (act === 'ref') removeDetailRef(node);
      else if (act === 'source' && src) deleteSourceNode(src);
    });
  }

  function deletePost(node) {
    if (node.refId) {
      if (node.autoSupertopic) {
        toast('这是超话页的自动卡片；取消帖子的超话后会自动移除');
        return;
      }
      if (node.detailRef) {
        openDetailDeleteConfirm(node);
        return;
      }
      removeDetailRef(node);
      return;
    }
    deleteSourceNode(node);
  }


  function reflow() {
    if (!ready) return;
    const s = state();
    const p = activePage();
    if (!p) return;
    const flow = MD.computeFlow(p, s.width);
    let fullBottom = 0;
    flow.forEach(function (group) {
      if (!group.full) return;
      let top = 0;
      group.ids.forEach(function (id) {
        const node = findNode(id);
        const el = nodeEl(id);
        if (!node || !el) return;
        node.y = Math.round(top);
        el.style.top = node.y + 'px';
        top += el.offsetHeight + group.gap;
      });
      fullBottom = Math.max(fullBottom, top);
    });
    flow.forEach(function (group) {
      if (group.full) return;
      let top = Math.max(group.start, fullBottom);
      group.ids.forEach(function (id) {
        const node = findNode(id);
        const el = nodeEl(id);
        if (!node || !el) return;
        node.y = Math.round(top);
        el.style.top = node.y + 'px';
        top += el.offsetHeight + group.gap;
      });
    });
    let bottom = 0;
    (p.nodes || []).forEach(function (n) {
      const el = nodeEl(n.id);
      bottom = Math.max(bottom, n.y + (el ? el.offsetHeight : 80));
    });
    pageH = Math.max(660, Math.round(bottom + 60));
    root.style.minHeight = pageH + 'px';
    host.style.width = s.width + 'px';
    host.style.height = pageH + 'px';
    host.style.transformOrigin = 'top left';
    host.style.transform = 'scale(' + scale + ')';
    const wrap = $('#stageWrap');
    wrap.style.width = Math.round(s.width * scale) + 'px';
    wrap.style.height = Math.round(pageH * scale) + 'px';
    updateSelection();
    updateStatus();
  }

  function measure() {
    reflow();
  }

  function renderCanvasSoon() {
    if (canvasRaf) cancelAnimationFrame(canvasRaf);
    canvasRaf = requestAnimationFrame(function () {
      canvasRaf = null;
      renderCanvas();
    });
  }

  function computeScale() {
    const s = state();
    const wb = $('#workbench');
    const avail = Math.max(320, wb.clientWidth - 80);
    if (zoomMode === 'fit') scale = Math.min(1, avail / s.width);
    else scale = Number(zoomMode) || 1;
    scale = clamp(scale, 0.3, 1.5);
    return scale;
  }

  function onResize() {
    computeScale();
    if (!activePage()) renderEmptySection();
    else measure();
  }

  /* ============ 选中层 ============ */

  function selectNode(id, regionKey, topicIndex) {
    selectedId = id || null;
    selectedRegion = selectedId ? regionKey || null : null;
    selectedTopicIndex = typeof topicIndex === 'number' && !isNaN(topicIndex) ? topicIndex : null;
    pendingTopicFocus = selectedTopicIndex !== null;
    applyPostPanels();
    updateSelection();
    renderInspector();
    updateStatus();
    if (ready) requestAnimationFrame(reflow);
  }

  function updateSelection() {
    const box = $('#selBox');
    if (!box) return;
    if (!ready || !selectedId) {
      box.hidden = true;
      return;
    }
    const node = findNode(selectedId);
    const el = nodeEl(selectedId);
    if (!node || !el) {
      box.hidden = true;
      return;
    }
    const r = el.getBoundingClientRect();
    const f = $('#stageWrap').getBoundingClientRect();
    box.hidden = false;
    box.style.left = r.left - f.left + 'px';
    box.style.top = r.top - f.top + 'px';
    box.style.width = r.width + 'px';
    box.style.height = r.height + 'px';
    const def = MD.COMPONENTS[node.type];
    $('#selLabel').textContent = def ? def.name : node.type;
    const handle = $('#selHandle');
    if (handle) handle.style.display = 'none';
  }

  /* ============ 画布事件 ============ */

  /* ============ 画布拾取：把任意元素变成可点区域 ============ */
  let pickState = null;
  let pickHoverEl = null;

  function setPickHover(el) {
    if (pickHoverEl === el) return;
    if (pickHoverEl) pickHoverEl.classList.remove('md-pick-hover');
    pickHoverEl = el;
    if (pickHoverEl) pickHoverEl.classList.add('md-pick-hover');
  }

  function stopPick() {
    pickState = null;
    if (host) host.classList.remove('picking');
    setPickHover(null);
  }

  function startPick(nodeId, key) {
    if (!nodeId) return;
    pickState = { nodeId: nodeId, key: key || '' };
    if (host) host.classList.add('picking');
    toast(key ? '点新的目标元素重新绑定；Esc 取消' : '点画布上任意元素，把它变成可点区域；Esc 取消');
  }

  function finishPick(el) {
    if (!pickState) return;
    const nodeEl = el && el.closest ? el.closest('.md-node') : null;
    if (!nodeEl) {
      toast('请点画布里的组件元素');
      return;
    }
    if (el.closest && el.closest('.md-post-tools')) {
      toast('这是编辑器工具按钮，不能拾取');
      return;
    }
    const node = findNode(nodeEl.getAttribute('data-node-id'));
    if (!node) return;
    const editNode = findSourceNode(node) || node;
    const existKey = el.getAttribute('data-region');
    if (!pickState.key && existKey) {
      stopPick();
      selectNode(node.id);
      selectedRegion = existKey;
      renderInspector();
      toast('这个元素本来就有交互区域，已为你打开它');
      return;
    }
    if (pickState.key && existKey) {
      toast('这个元素已经有交互区域「' + existKey + '」，不能再叠一个；请换一个元素');
      return;
    }
    const path = MD.pathWithin(nodeEl, el);
    if (!path || !path.length) {
      toast('这个位置不能拾取，换一个元素试试');
      return;
    }
    const anchor = MD.anchorWithin ? MD.anchorWithin(nodeEl, el) : null;
    const text = MD.pickTextOf(el);
    const hint = {
      tag: el.tagName,
      cls: el.className && el.className.split ? String(el.className).split(' ')[0] : '',
      text: text.slice(0, 24),
    };
    const label = text ? '自定义 · ' + text.slice(0, 12) : '自定义 · <' + String(el.tagName).toLowerCase() + '>';
    const key = pickState.key;
    pushUndo(JSON.stringify(state()));
    editNode.customRegions = editNode.customRegions || [];
    let targetKey = key;
    if (targetKey) {
      const r = editNode.customRegions.filter(function (x) { return x.key === targetKey; })[0];
      if (r) {
        r.path = path;
        r.hint = hint;
        r.anchor = anchor;
        r._broken = false;
        r._conflict = null;
      }
    } else {
      targetKey = 'pick_' + Math.random().toString(36).slice(2, 7);
      editNode.customRegions.push({ key: targetKey, label: label, path: path, hint: hint, anchor: anchor });
    }
    MD.Store.saveNow();
    stopPick();
    selectNode(node.id);
    selectedRegion = targetKey;
    renderCanvas();
    renderInspector();
    toast('已绑定可点区域，右侧可以配动作了');
  }

  function deleteCustomRegion(key) {
    const node = selectedContentNode();
    if (!node) return;
    pushUndo(JSON.stringify(state()));
    node.customRegions = (node.customRegions || []).filter(function (r) { return r.key !== key; });
    if (node.regionActions) delete node.regionActions[key];
    if (selectedRegion === key) selectedRegion = null;
    MD.Store.saveNow();
    renderCanvas();
    renderInspector();
    toast('已删除自定义区域');
  }

  function onCanvasDown(e) {
    if (e.button !== 0) return;
    if (pickState) {
      e.preventDefault();
      e.stopPropagation();
      finishPick(e.target);
      return;
    }
    const t = e.target;
    if (!t) return;
    if (t.closest && t.closest('.md-post-tools')) return;
    if (t.isContentEditable) return;
    const el = t.closest ? t.closest('.md-node') : null;
    if (!el) {
      selectNode(null);
      return;
    }
    const node = findNode(el.getAttribute('data-node-id'));
    if (!node) return;
    const topicRow = t.closest ? t.closest('.fm-topic') : null;
    const topicIndex = topicRow && node.type === 'forumTopicList' ? Number(topicRow.getAttribute('data-order')) : null;
    const panel = t.closest ? t.closest('[data-panel]') : null;
    if (panel) {
      selectNode(node.id, panel.getAttribute('data-panel'), topicIndex);
      return;
    }
    const region = t.closest ? t.closest('[data-region]') : null;
    selectNode(node.id, region ? region.getAttribute('data-region') : null, topicIndex);
  }

  function startMove(e, node, el) {
    const before = JSON.stringify(state());
    const sx = e.screenX;
    const sy = e.screenY;
    const ox = node.x;
    const oy = node.y;
    let moved = false;

    const shield = document.createElement('div');
    shield.className = 'drag-shield';
    document.body.appendChild(shield);
    document.body.classList.add('md-dragging');

    function move(ev) {
      const dx = (ev.screenX - sx) / scale;
      const dy = (ev.screenY - sy) / scale;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 3) return;
      moved = true;
      node.x = Math.round(clamp(ox + dx, 0, Math.max(0, state().width - node.w)));
      node.y = Math.max(0, Math.round(oy + dy));
      el.style.left = node.x + 'px';
      el.style.top = node.y + 'px';
      updateSelection();
    }

    function up() {
      shield.remove();
      document.body.classList.remove('md-dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (moved) {
        pushUndo(before);
        MD.Store.saveSoon();
        renderInspector();
        updateStatus();
      }
    }

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  function startResize(e) {
    e.preventDefault();
    e.stopPropagation();
    const node = findNode(selectedId);
    const el = node ? nodeEl(node.id) : null;
    if (!node || !el) return;

    const before = JSON.stringify(state());
    const sx = e.clientX;
    const w0 = node.w;
    let changed = false;

    const shield = document.createElement('div');
    shield.className = 'drag-shield';
    document.body.appendChild(shield);

    function move(ev) {
      const w = clamp(
        Math.round(w0 + (ev.clientX - sx) / scale),
        80,
        Math.max(80, state().width - node.x)
      );
      if (w === node.w) return;
      node.w = w;
      changed = true;
      el.style.width = w + 'px';
      updateSelection();
    }

    function up() {
      shield.remove();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (changed) {
        pushUndo(before);
        MD.Store.saveSoon();
        measure();
        renderInspector();
      }
    }

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  function onCanvasLoad(e) {
    if (e.target && e.target.tagName === 'IMG') {
      requestAnimationFrame(measure);
    }
  }

  function onCanvasDblClick(e) {
    const t = e.target;
    const img = t.closest ? t.closest('[data-img]') : null;
    if (img) {
      const el = img.closest('.md-node');
      const node = el ? findNode(el.getAttribute('data-node-id')) : null;
      if (node) {
        const panel = t.closest('[data-panel]');
        selectNode(node.id, panel ? panel.getAttribute('data-panel') : null);
        pickImage(img.getAttribute('data-img'));
      }
      return;
    }
    const ed = t.closest ? t.closest('[data-edit]') : null;
    if (!ed) return;
    const el = ed.closest('.md-node');
    const node = el ? findNode(el.getAttribute('data-node-id')) : null;
    if (!node) return;
    const panel = t.closest('[data-panel]');
    selectNode(node.id, panel ? panel.getAttribute('data-panel') : null);
    const path = ed.getAttribute('data-edit');
    const contentNode = findSourceNode(node);
    if (!contentNode) return;
    const field = MD.fieldFor(node.type, path);
    if (field && field.rich) {
      const dot = path.lastIndexOf('.');
      const objPath = dot >= 0 ? path.slice(0, dot) : '';
      const key = dot >= 0 ? path.slice(dot + 1) : path;
      const target = objPath ? MD.getPath(contentNode.props, objPath) : contentNode.props;
      openRichEditor(target, key, field.label || '正文');
      return;
    }
    startInlineEdit(ed, contentNode, path);
  }

  function onCanvasDrop(e) {
    e.preventDefault();
    const dt = e.dataTransfer;
    if (!dt) return;
    const targetImg = e.target.closest ? e.target.closest('[data-img]') : null;
    const files = dt.files;
    if (!files || !files.length) return;
    const f = files[0];
    if (!/^image\//.test(f.type)) return;
    if (!targetImg) {
      toast('位置已锁定：请把图片拖到已有图片上替换');
      return;
    }
    readImage(f, function (data) {
      const el = targetImg.closest('.md-node');
      const node = el ? findNode(el.getAttribute('data-node-id')) : null;
      if (!node) return;
      pushUndo(JSON.stringify(state()));
      MD.setPath(node.props, targetImg.getAttribute('data-img'), data);
      MD.Store.saveSoon();
      renderCanvas();
      renderInspector();
      toast('图片已替换');
    });
  }

  /* ============ 文本内联编辑 ============ */

  function startInlineEdit(el, node, path) {
    if (editing) return;
    editing = true;
    const field = MD.fieldFor(node.type, path);
    const multiline = field && field.type === 'textarea';
    const before = el.innerText;
    const snap = JSON.stringify(state());

    el.setAttribute('contenteditable', 'true');
    el.classList.add('md-editing');
    el.focus();

    try {
      const d = el.ownerDocument;
      const range = d.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      const sel = d.defaultView.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(range);
      }
    } catch (_) {}

    let done = false;
    function finish(save) {
      if (done) return;
      done = true;
      editing = false;
      el.removeAttribute('contenteditable');
      el.classList.remove('md-editing');
      if (save) {
        let val = el.innerText.replace(/\u00a0/g, ' ');
        if (!multiline) val = val.trim();
        if (val !== before) {
          pushUndo(snap);
          MD.setPath(node.props, path, val);
          MD.Store.saveSoon();
          renderCanvas();
          renderInspector();
          return;
        }
      }
      renderCanvas();
    }

    el.addEventListener('blur', function () { finish(true); }, { once: true });
    el.addEventListener('keydown', function (ev) {
      ev.stopPropagation();
      if (ev.key === 'Escape') {
        ev.preventDefault();
        el.innerText = before;
        el.blur();
      }
      if (ev.key === 'Enter' && !multiline && !ev.shiftKey) {
        ev.preventDefault();
        el.blur();
      }
    });
    el.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
  }

  /* ============ 正文富文本（帖子 / 动态 / 评论 / 转发 / 楼中楼通用） ============ */

  let rtTarget = null;
  let rtField = 'content';
  let rtFmtKey = 'contentFormat';
  let rtLabel = '正文';
  let rtSnap = null;
  let rtRange = null;

  function textToParagraphs(text) {
    return String(text == null ? '' : text)
      .split(/\n/)
      .map(function (line) {
        return '<div>' + (line ? MD.esc(line) : '<br>') + '</div>';
      })
      .join('');
  }

  function normalizeRichArea(area) {
    const out = [];
    let run = null;
    Array.prototype.slice.call(area.childNodes).forEach(function (node) {
      const isBlock = node.nodeType === 1 && /^(DIV|P)$/i.test(node.tagName);
      if (isBlock) {
        out.push(node);
        run = null;
        return;
      }
      if (!run) {
        run = document.createElement('div');
        out.push(run);
      }
      run.appendChild(node);
    });
    area.innerHTML = '';
    out.forEach(function (n) {
      if (n.nodeType === 1 && !n.textContent && !n.querySelector('br')) n.appendChild(document.createElement('br'));
      area.appendChild(n);
    });
    if (!area.children.length) {
      const d = document.createElement('div');
      d.appendChild(document.createElement('br'));
      area.appendChild(d);
    }
  }

  /* target = 存放字段的对象（node.props 或 列表条目）；field 默认 content，
     格式存到同名 + Format（content → contentFormat）。 */
  function openRichEditor(target, field, label) {
    if (!target) return;
    const area = $('#rtArea');
    if (!area) return;
    const key = field || 'content';
    const fmtKey = key + 'Format';
    rtTarget = target;
    rtField = key;
    rtFmtKey = fmtKey;
    rtLabel = label || '正文';
    rtSnap = JSON.stringify(state());
    area.innerHTML = target[fmtKey] === 'html' ? MD.sanitizeRichHTML(target[key]) : textToParagraphs(target[key]);
    normalizeRichArea(area);
    rtRange = null;
    const err = $('#rtError');
    if (err) err.textContent = '';
    const title = $('#rtTitle');
    if (title) title.textContent = '编辑' + rtLabel;
    $('#rtOverlay').hidden = false;
    setTimeout(function () {
      area.focus();
      const r = document.createRange();
      r.selectNodeContents(area);
      r.collapse(false);
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(r);
      }
      rtRange = r.cloneRange();
    }, 30);
  }

  function closeRichEditor() {
    const ov = $('#rtOverlay');
    if (ov) ov.hidden = true;
    const area = $('#rtArea');
    if (area) area.innerHTML = '';
    rtTarget = null;
    rtSnap = null;
    rtRange = null;
  }

  function saveRichEditor() {
    if (!rtTarget) {
      closeRichEditor();
      return;
    }
    const area = $('#rtArea');
    normalizeRichArea(area);
    const html = MD.sanitizeRichHTML(area.innerHTML);
    const label = rtLabel;
    const changed = rtTarget[rtField] !== html || rtTarget[rtFmtKey] !== 'html';
    if (changed) {
      pushUndo(rtSnap);
      rtTarget[rtField] = html;
      rtTarget[rtFmtKey] = 'html';
      MD.Store.saveSoon();
    }
    closeRichEditor();
    if (changed) {
      renderCanvas();
      renderInspector();
      updateStatus();
      toast(label + '已更新');
    }
  }

  function saveRichRange() {
    const area = $('#rtArea');
    const ov = $('#rtOverlay');
    if (!area || !ov || ov.hidden) return;
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    const r = sel.getRangeAt(0);
    if (area.contains(r.commonAncestorContainer)) rtRange = r.cloneRange();
  }

  function richRangeOrAll() {
    const area = $('#rtArea');
    area.focus();
    const sel = window.getSelection();
    sel.removeAllRanges();
    let r;
    if (rtRange && area.contains(rtRange.commonAncestorContainer)) {
      r = rtRange.cloneRange();
    } else {
      r = document.createRange();
      r.selectNodeContents(area);
    }
    if (r.collapsed) {
      r = document.createRange();
      r.selectNodeContents(area);
    }
    sel.addRange(r);
    return r;
  }

  function applyRichInline(prop, value) {
    const area = $('#rtArea');
    const range = richRangeOrAll();
    const texts = [];
    const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT, null);
    while (walker.nextNode()) {
      const t = walker.currentNode;
      if (t.nodeValue && range.intersectsNode(t)) texts.push(t);
    }
    const err = $('#rtError');
    if (!texts.length) {
      if (err) err.textContent = '先选中要改的文字';
      return;
    }
    if (err) err.textContent = '';
    let first = null;
    let last = null;
    texts.forEach(function (t) {
      if (!t.isConnected) return;
      const r = document.createRange();
      const start = t === range.startContainer ? range.startOffset : 0;
      const end = t === range.endContainer ? range.endOffset : t.nodeValue.length;
      if (end <= start) return;
      r.setStart(t, start);
      r.setEnd(t, end);
      const frag = r.extractContents();
      if (!frag.textContent) return;
      const span = document.createElement('span');
      span.style.setProperty(prop, value);
      span.appendChild(frag);
      r.insertNode(span);
      if (!first) first = span;
      last = span;
    });
    if (first && last) {
      const sel = window.getSelection();
      sel.removeAllRanges();
      const r2 = document.createRange();
      r2.setStartBefore(first);
      r2.setEndAfter(last);
      sel.addRange(r2);
      rtRange = r2.cloneRange();
    }
  }

  function applyRichBlock(prop, value) {
    const area = $('#rtArea');
    const range = richRangeOrAll();
    let blocks = Array.prototype.slice.call(area.children).filter(function (b) {
      return range.intersectsNode(b);
    });
    if (!blocks.length) {
      let el = range.startContainer;
      while (el && el.parentNode !== area) el = el.parentNode;
      if (el && el.nodeType === 1) blocks.push(el);
    }
    if (!blocks.length) blocks = Array.prototype.slice.call(area.children);
    blocks.forEach(function (b) {
      if (b.nodeType === 1) b.style.setProperty(prop, value);
    });
  }

  function bindRichEditor() {
    const ov = $('#rtOverlay');
    if (!ov) return;
    $('#rtClose').addEventListener('click', closeRichEditor);
    $('#rtCancel').addEventListener('click', closeRichEditor);
    $('#rtSave').addEventListener('click', saveRichEditor);
    ov.addEventListener('click', function (e) {
      if (e.target === ov) closeRichEditor();
    });
    $('#rtWeight').addEventListener('change', function (e) {
      applyRichInline('font-weight', e.target.value);
    });
    $('#rtSize').addEventListener('change', function (e) {
      applyRichInline('font-size', e.target.value + 'px');
    });
    $('#rtColor').addEventListener('change', function (e) {
      applyRichInline('color', e.target.value);
    });
    Array.prototype.slice.call(ov.querySelectorAll('[data-rt-color]')).forEach(function (b) {
      b.addEventListener('click', function () {
        applyRichInline('color', b.getAttribute('data-rt-color'));
      });
    });
    $('#rtAlign').addEventListener('change', function (e) {
      applyRichBlock('text-align', e.target.value);
    });
    $('#rtLH').addEventListener('change', function (e) {
      applyRichBlock('line-height', e.target.value);
    });
    document.addEventListener('selectionchange', saveRichRange);
    $('#rtArea').addEventListener('paste', function (e) {
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData('text/plain') || '';
      document.execCommand('insertText', false, text);
    });
    $('#rtArea').addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRichEditor();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        saveRichEditor();
      }
    });
  }

  /* ============ 图片 ============ */

  function readImage(file, cb) {
    const reader = new FileReader();
    reader.onload = function () {
      const img = new Image();
      img.onload = function () {
        try {
          const max = 1600;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          const k = Math.min(1, max / Math.max(w, h));
          w = Math.max(1, Math.round(w * k));
          h = Math.max(1, Math.round(h * k));
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const g = c.getContext('2d');
          g.drawImage(img, 0, 0, w, h);
          let out = c.toDataURL('image/webp', 0.86);
          if (!out || out.indexOf('data:image/webp') !== 0) out = c.toDataURL('image/jpeg', 0.86);
          cb(out);
        } catch (err) {
          cb(reader.result);
        }
      };
      img.onerror = function () { cb(reader.result); };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function pickImage(path) {
    const node = selectedContentNode();
    if (!node) return;
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.onchange = function () {
      const f = inp.files && inp.files[0];
      if (!f) return;
      readImage(f, function (data) {
        pushUndo(JSON.stringify(state()));
        MD.setPath(node.props, path, data);
        MD.Store.saveSoon();
        renderCanvas();
        renderInspector();
        toast('图片已更新');
      });
    };
    inp.click();
  }

  function clearImage(path) {
    const node = selectedContentNode();
    if (!node) return;
    pushUndo(JSON.stringify(state()));
    const fallback = /(^|\.)avatar$/.test(path)
      ? MD.avatar('?', '#eef0f3', '#d5d9df')
      : '';
    MD.setPath(node.props, path, fallback);
    MD.Store.saveSoon();
    renderCanvas();
    renderInspector();
  }

  /* ============ 增删改组件 ============ */

  function addComponent(type) {
    const def = MD.COMPONENTS[type];
    if (!def) return;
    const s = state();
    const p = activePage();
    if (!p) {
      toast('这个分区还没有页面，先点 + 新建页面');
      return;
    }
    const insertAfter = !!($('#insertAfter') && $('#insertAfter').checked);
    const SINGLE_HEADERS = ['header', 'biliHeader', 'forumHeader', 'ooTitlebar'];
    if (SINGLE_HEADERS.indexOf(type) >= 0 && p.nodes.some((n) => n.type === type)) {
      toast('每页只能有一个' + (def.name || '顶栏'));
      return;
    }
    if (type === 'post' && p.nodes.some(function (n) { return n.type === 'post' && n.refId; })) {
      toast('详情页是单帖视图，请回原页面新增帖子');
      return;
    }
    const defW = Number(def.width) || 600;
    const fullWidth = defW >= s.width * 0.95;
    let x = Number.isFinite(def.x) ? def.x : 140;
    let y = Number.isFinite(def.y) ? def.y : 80;
    let w = defW;
    if (fullWidth) {
      x = 0;
      y = 0;
      w = s.width;
    } else if (defW <= 140) {
      x = 20;
    } else if (defW <= 240) {
      x = 760;
    }
    pushUndo(JSON.stringify(s));
    const node = MD.makeNode(type, x, y, w, {}, [], type === 'hotspot' ? { h: 56 } : null);
    if (type === 'post') {
      node.props.commentList = [];
      node.props.repostList = [];
      node.regionActions = {
        repost: [{ type: 'toggle', panel: 'repost' }],
        comment: [{ type: 'toggle', panel: 'comment' }],
      };
    }
    let idx = p.nodes.length;
    if (fullWidth) {
      idx = 0;
    } else if (insertAfter && selectedId) {
      const sel = findNode(selectedId);
      if (sel) idx = p.nodes.indexOf(sel) + 1;
    } else if (type === 'post' && selectedId) {
      const sel = findNode(selectedId);
      if (sel && sel.type === 'post') idx = p.nodes.indexOf(sel) + 1;
    } else {
      const footerIdx = p.nodes.findIndex(function (n) {
        return (
          n.type === 'text' &&
          n.x === 140 &&
          n.w === 600 &&
          String((n.props || {}).content || '').indexOf('让每一次发声') >= 0
        );
      });
      if (footerIdx >= 0) idx = footerIdx;
    }
    p.nodes.splice(idx, 0, node);
    if (type === 'post') {
      ensureDetailPage(node);
      renderTabs();
    }
    MD.Store.saveSoon();
    renderCanvas();
    selectNode(node.id);
    setTimeout(scrollToNode, 90);
  }

  function pageBottom() {
    const p = activePage();
    let b = 0;
    (p.nodes || []).forEach(function (n) {
      const el = nodeEl(n.id);
      b = Math.max(b, n.y + (el ? el.offsetHeight : 90));
    });
    return b;
  }

  function addImageNode(data, x, y) {
    const s = state();
    const p = activePage();
    pushUndo(JSON.stringify(s));
    const node = MD.makeNode('image', Math.round(clamp(x - 180, 0, s.width - 360)), Math.round(Math.max(0, y - 20)), 360, {
      src: data,
      caption: '',
    });
    p.nodes.push(node);
    MD.Store.saveSoon();
    renderCanvas();
    selectNode(node.id);
  }

  function deleteNode() {
    const node = findNode(selectedId);
    if (!node) return;
    if (node.type === 'post' && !node.refId) {
      deletePost(node);
      return;
    }
    const p = activePage();
    const idx = p.nodes.indexOf(node);
    if (idx < 0) return;
    pushUndo(JSON.stringify(state()));
    p.nodes.splice(idx, 1);
    selectedId = null;
    selectedRegion = null;
    MD.Store.saveSoon();
    renderCanvas();
    renderInspector();
    updateStatus();
    toast('已删除组件');
  }

  function duplicateNode() {
    const node = findNode(selectedId);
    if (!node) return;
    const p = activePage();
    pushUndo(JSON.stringify(state()));
    const copy = JSON.parse(JSON.stringify(node));
    copy.id = MD.uid('n');
    copy.x += 24;
    copy.y += 24;
    p.nodes.push(copy);
    selectedId = copy.id;
    selectedRegion = null;
    MD.Store.saveSoon();
    renderCanvas();
    renderInspector();
    updateSelection();
    toast('已复制组件');
  }

  function moveLayer(dir) {
    const node = findNode(selectedId);
    if (!node) return;
    const p = activePage();
    const i = p.nodes.indexOf(node);
    const j = dir === 'up' ? i + 1 : i - 1;
    if (j < 0 || j >= p.nodes.length) return;
    pushUndo(JSON.stringify(state()));
    p.nodes[i] = p.nodes[j];
    p.nodes[j] = node;
    MD.Store.saveSoon();
    renderCanvas();
    updateSelection();
  }

  /* ============ 页面 ============ */

  function activeSectionId() {
    const s = state();
    return s.activeSection || 'weijie';
  }

  /* 页面下拉：按分区分组，跨分区可选（goto / 搜索 / 超话页面都用它）。 */
  function pageOptionsHTML(selected, emptyLabel) {
    const s = state();
    const groups = s.sections
      .map(function (sec) {
        const ps = s.pages.filter(function (p) { return p.section === sec.id; });
        if (!ps.length) return '';
        return (
          '<optgroup label="' + MD.esc(sec.name) + '">' +
          ps.map(function (p) {
            return '<option value="' + p.id + '"' + (p.id === selected ? ' selected' : '') + '>' + MD.esc(p.name) + '</option>';
          }).join('') +
          '</optgroup>'
        );
      })
      .join('');
    return (emptyLabel ? '<option value=""' + (!selected ? ' selected' : '') + '>' + MD.esc(emptyLabel) + '</option>' : '') + groups;
  }

  /* 搜索关键词的分区锁：空值 = 跟随目标页面所在分区。 */
  function sectionOptionsHTML(selected) {
    const s = state();
    return (
      '<option value=""' + (!selected ? ' selected' : '') + '>跟随页面分区</option>' +
      s.sections
        .map(function (sec) {
          return '<option value="' + sec.id + '"' + (sec.id === selected ? ' selected' : '') + '>' + MD.esc(sec.name) + '</option>';
        })
        .join('')
    );
  }

  function renderSectionBar() {
    const host = $('#sections');
    if (!host) return;
    const s = state();
    host.innerHTML = s.sections
      .map(function (sec) {
        const n = s.pages.filter(function (p) { return p.section === sec.id; }).length;
        return (
          '<button class="section-chip' + (sec.id === s.activeSection ? ' on' : '') + '" data-section="' + sec.id + '" title="切到该分区">' +
          MD.esc(sec.name) + '<em>' + n + '</em></button>'
        );
      })
      .join('');
  }

  function switchSection(id) {
    const s = state();
    const sec = s.sections.find(function (x) { return x.id === id; });
    if (!sec) return;
    s.activeSection = id;
    const page = s.pages.find(function (p) { return p.section === id; });
    s.activePage = page ? page.id : '';
    selectedId = null;
    selectedRegion = null;
    MD.Store.saveSoon();
    buildPalette();
    renderSectionBar();
    renderTabs();
    renderInspector();
    renderCanvas();
    updateStatus();
    const wb = $('#workbench');
    if (wb) wb.scrollTop = 0;
  }

  function bindSectionBar() {
    const host = $('#sections');
    if (!host) return;
    host.addEventListener('click', function (e) {
      const btn = e.target.closest ? e.target.closest('[data-section]') : null;
      if (btn) switchSection(btn.getAttribute('data-section'));
    });
  }

  function renderTabs() {
    const s = state();
    const host = $('#tabs');
    const sec = activeSectionId();
    host.innerHTML =
      s.pages
        .filter(function (p) { return p.section === sec && String(p.id).indexOf('d_') !== 0; })
        .map(
          (p) =>
            '<button class="tab' + (p.id === s.activePage ? ' on' : '') + '" draggable="true" data-tab="' + p.id + '" title="双击重命名 / 拖动排序">' +
            MD.esc(p.name) +
            '</button>'
        )
        .join('') + '<button class="tab add" data-tab-add title="新建页面">+</button>';
  }

  function switchPage(id) {
    const s = state();
    const page = s.pages.find((p) => p.id === id);
    if (!page) return;
    if (s.activePage === id) return;
    s.activePage = id;
    s.activeSection = page.section;
    selectedId = null;
    selectedRegion = null;
    MD.Store.saveSoon();
    buildPalette();
    renderSectionBar();
    renderTabs();
    renderInspector();
    renderCanvas();
    updateStatus();
    const wb = $('#workbench');
    if (wb) wb.scrollTop = 0;
  }

  function addPage() {
    const s = state();
    const sec = s.sections.find(function (x) { return x.id === activeSectionId(); }) || s.sections[0];
    const id = 'p_' + Math.random().toString(36).slice(2, 7);
    const page = {
      id: id,
      section: sec.id,
      name: '新页面 ' + (s.pages.length + 1),
      url: (sec.slug || sec.id) + '/page-' + (s.pages.length + 1) + '.html',
      background: '#f2f3f5',
      nodes: [],
    };
    pushUndo(JSON.stringify(s));
    if (sec.id === 'weijie') {
      page.nodes.push(MD.makeNode('header', 0, 0, s.width, {}));
      page.nodes.push(
        MD.makeNode('text', 140, 100, 520, {
          content: '新页面。从左侧拖组件进来，或双击这里改字。',
        })
      );
    } else {
      page.nodes.push(
        MD.makeNode('text', 140, 90, 560, {
          content: sec.name + ' 分区 · 新页面。\n从左侧组件库拖入组件。',
        })
      );
    }
    s.pages.push(page);
    s.activePage = id;
    s.activeSection = sec.id;
    selectedId = null;
    selectedRegion = null;
    MD.Store.saveNow();
    buildPalette();
    renderSectionBar();
    renderTabs();
    renderInspector();
    renderCanvas();
    updateStatus();
    toast('已在「' + sec.name + '」新建页面');
  }

  function deletePage(id) {
    const s = state();
    if (s.pages.length <= 1) return;
    const p = s.pages.find((x) => x.id === id);
    if (!p) return;
    if (!confirm('删除页面「' + p.name + '」？')) return;
    pushUndo(JSON.stringify(s));
    s.pages = s.pages.filter((x) => x.id !== id);
    const sourceIds = new Set();
    s.pages.forEach(function (pg) {
      (pg.nodes || []).forEach(function (n) {
        if (n.type === 'post' && !n.refId) sourceIds.add(n.id);
      });
    });
    s.pages = s.pages.filter(function (pg) {
      return !(pg.nodes || []).some(function (n) {
        return n.type === 'post' && n.refId && !n.autoSupertopic && !sourceIds.has(n.refId);
      });
    });
    s.pages.forEach(function (pg) {
      (pg.nodes || []).forEach(function (n) {
        if (n.type === 'post' && !n.refId && n.regionActions && n.regionActions.detail) {
          const target = n.regionActions.detail[0] && n.regionActions.detail[0].page;
          if (!s.pages.some(function (x) { return x.id === target; })) delete n.regionActions.detail;
        }
        if (n.type === 'post' && !n.refId && n.regionActions && n.regionActions.supertopic) {
          const st = n.regionActions.supertopic[0];
          if (!st || !s.pages.some(function (x) { return x.id === st.page; })) {
            delete n.regionActions.supertopic;
            if (n.props) n.props.supertopicPage = '';
          }
        }
      });
    });
    if (!s.pages.some(function (x) { return x.id === s.activePage; })) {
      const same = s.pages.find(function (x) { return x.section === s.activeSection; });
      const first = same || s.pages[0];
      s.activePage = first ? first.id : '';
      if (first) s.activeSection = first.section;
    }
    selectedId = null;
    selectedRegion = null;
    MD.Store.saveNow();
    buildPalette();
    renderSectionBar();
    renderTabs();
    renderInspector();
    renderCanvas();
    updateStatus();
  }

  let pageMenuEl = null;

  function onPageMenuDocDown(e) {
    if (!pageMenuEl) return;
    if (e.target && pageMenuEl.contains(e.target)) return;
    closePageMenu();
  }

  function closePageMenu() {
    if (pageMenuEl && pageMenuEl.parentNode) pageMenuEl.parentNode.removeChild(pageMenuEl);
    pageMenuEl = null;
    document.removeEventListener('pointerdown', onPageMenuDocDown, true);
  }

  /* 页面右键/⋯ 菜单：标签栏与右侧页面列表共用。
     关闭监听绑在 pointerdown（capture）而不是 click(once)：
     否则菜单项点击的 stopPropagation 会让 once 监听残留，下一次打开菜单又把它立刻关掉。 */
  function openPageMenu(x, y, id) {
    closePageMenu();
    const s = state();
    const p = s.pages.find(function (x2) { return x2.id === id; });
    if (!p) return;
    const box = document.createElement('div');
    box.className = 'page-menu';
    box.innerHTML =
      '<button data-menu-rename>重命名</button>' +
      '<button data-menu-copy>复制页面</button>' +
      '<button class="danger" data-menu-del>删除页面</button>';
    document.body.appendChild(box);
    const r = box.getBoundingClientRect();
    box.style.left = Math.max(8, Math.min(x, window.innerWidth - r.width - 8)) + 'px';
    box.style.top = Math.max(8, Math.min(y, window.innerHeight - r.height - 8)) + 'px';
    pageMenuEl = box;
    box.addEventListener('click', function (e) {
      const b = e.target.closest('button');
      if (!b) return;
      e.stopPropagation();
      closePageMenu();
      if (b.hasAttribute('data-menu-rename')) return renamePageById(id);
      if (b.hasAttribute('data-menu-copy')) return duplicatePage(id);
      if (b.hasAttribute('data-menu-del')) return deletePage(id);
    });
    document.addEventListener('pointerdown', onPageMenuDocDown, true);
  }

  function renamePageById(id) {
    const s = state();
    const p = s.pages.find(function (x) { return x.id === id; });
    if (!p) return;
    const name = prompt('页面名称', p.name);
    if (name && name.trim()) {
      pushUndo(JSON.stringify(s));
      p.name = name.trim();
      MD.Store.saveSoon();
      renderTabs();
      renderInspector();
      toast('页面已重命名');
    }
  }

  function uniquePageName(base) {
    const s = state();
    let name = base;
    let i = 2;
    while (s.pages.some(function (p) { return p.name === name; })) {
      name = base + ' (' + i + ')';
      i++;
    }
    return name;
  }

  function newNodeId() {
    return 'n_' + Math.random().toString(36).slice(2, 8);
  }

  /* 复制页面：节点 id 全部重生成；详情页复制后转成独立普通页（去掉 refId / detailRef /
     返回原帖），避免一张帖子出现两个详情页，破坏 ensureDetailPage 与删帖联动。 */
  function duplicatePage(id) {
    const s = state();
    const src = s.pages.find(function (p) { return p.id === id; });
    if (!src) return;
    pushUndo(JSON.stringify(s));
    const page = JSON.parse(JSON.stringify(src));
    const isDetail =
      String(src.id).indexOf('d_') === 0 ||
      (src.nodes || []).some(function (n) { return n.detailRef; });
    page.id = 'p_' + Math.random().toString(36).slice(2, 8);
    const baseName = isDetail ? String(src.name).replace(/^详情\s*·\s*/, '') : String(src.name);
    page.name = uniquePageName(baseName + ' 副本');
    const url = String(src.url || '');
    const dot = url.lastIndexOf('.');
    page.url = dot > 0 ? url.slice(0, dot) + '-copy' + url.slice(dot) : url + '-copy';
    (page.nodes || []).forEach(function (n) {
      n.id = newNodeId();
      if (!isDetail) return;
      delete n.refId;
      delete n.detailRef;
      if (n.regionActions) {
        delete n.regionActions.back;
        delete n.regionActions.detail;
      }
    });
    const at = s.pages.indexOf(src);
    s.pages.splice(at + 1, 0, page);
    s.activePage = page.id;
    s.activeSection = page.section;
    selectedId = null;
    selectedRegion = null;
    MD.Store.saveNow();
    buildPalette();
    renderSectionBar();
    renderTabs();
    renderInspector();
    renderCanvas();
    updateStatus();
    toast('已复制页面「' + page.name + '」');
  }

  function setPageWidth(value) {
    const s = state();
    const old = s.width;
    const w = clamp(Math.round(Number(value) || old), 720, 1440);
    if (w === old) return;
    pushUndo(JSON.stringify(s));
    s.width = w;
    s.pages.forEach((p) => {
      p.nodes.forEach((n) => {
        if (n.type === 'header') {
          n.x = 0;
          n.w = w;
        }
      });
    });
    computeScale();
    MD.Store.saveSoon();
    renderCanvas();
    renderInspector();
    updateStatus();
  }

  /* ============ 撤销 ============ */

  function pushUndo(snap) {
    undoStack.push(snap);
    if (undoStack.length > 60) undoStack.shift();
    redoStack.length = 0;
    updateHistoryButtons();
  }

  function undo() {
    if (!undoStack.length) return;
    redoStack.push(JSON.stringify(state()));
    MD.Store.replace(JSON.parse(undoStack.pop()));
    afterHistory();
  }

  function redo() {
    if (!redoStack.length) return;
    undoStack.push(JSON.stringify(state()));
    MD.Store.replace(JSON.parse(redoStack.pop()));
    afterHistory();
  }

  function afterHistory() {
    selectedId = null;
    selectedRegion = null;
    const s = state();
    const pg = activePage();
    if (pg) {
      s.activeSection = pg.section;
    } else {
      const first = s.pages.find(function (x) { return x.section === s.activeSection; }) || s.pages[0];
      s.activePage = first ? first.id : '';
      if (first) s.activeSection = first.section;
    }
    MD.Store.saveNow();
    buildPalette();
    renderSectionBar();
    renderTabs();
    renderInspector();
    renderCanvas();
    updateHistoryButtons();
    updateStatus();
    updateBrand();
  }

  function updateHistoryButtons() {
    const u = $('#btnUndo');
    const r = $('#btnRedo');
    if (u) u.disabled = undoStack.length === 0;
    if (r) r.disabled = redoStack.length === 0;
  }

  /* ============ 属性面板 ============ */

  function renderInspector() {
    const host = $('#inspector');
    if (!host) return;
    const view = selectedId ? findNode(selectedId) : null;
    const content = view ? findSourceNode(view) : null;
    host.innerHTML = view ? nodeInspectorHTML(view, content) + pageListHTML(state()) : pageInspectorHTML();
    if (pendingTopicFocus && selectedTopicIndex != null) {
      const item = host.querySelector('.list-item[data-item-index="' + selectedTopicIndex + '"]');
      if (item) {
        item.classList.add('focus');
        const ir = host.getBoundingClientRect();
        const r = item.getBoundingClientRect();
        host.scrollTop += r.top - ir.top - 120;
      }
    }
    pendingTopicFocus = false;
  }

  function pageListHTML(s) {
    return (
      '<div class="insp-section">' +
      '<h4>页面列表（按分区）</h4>' +
      '<div class="page-list">' +
      s.sections
        .map(function (sec) {
          const ps = s.pages.filter(function (x) { return x.section === sec.id; });
          return (
            '<div class="page-group"><div class="page-group-title">' + MD.esc(sec.name) + '<em>' + ps.length + '</em></div>' +
            (ps.length
              ? ps
                  .map(function (x) {
                    return (
                      '<div class="page-row' + (x.id === s.activePage ? ' on' : '') + '">' +
                      '<button class="page-open" data-page-switch="' + x.id + '">' + MD.esc(x.name) + '</button>' +
                      '<button class="mini" data-page-menu="' + x.id + '" title="重命名 / 复制 / 删除">⋯</button>' +
                      '</div>'
                    );
                  })
                  .join('')
              : '<div class="empty">暂无页面</div>') +
            '</div>'
          );
        })
        .join('') +
      '</div>' +
      '<button class="add-btn" data-page-add>+ 新建页面</button>' +
      '</div>'
    );
  }

  function pageInspectorHTML() {
    const s = state();
    const p = activePage();
    const curSec = s.sections.find(function (x) { return x.id === (p ? p.section : s.activeSection); }) || s.sections[0];
    const head =
      '<div class="insp-section">' +
      '<h4>项目</h4>' +
      '<label class="fld"><span>项目名称</span><input type="text" data-proj="name" value="' + MD.esc(s.name) + '"></label>' +
      '</div>';
    const current = p
      ? '<div class="insp-section">' +
        '<h4>当前页面 · ' + MD.esc(curSec ? curSec.name : '') + '</h4>' +
        '<label class="fld"><span>页面名称</span><input type="text" data-page="name" value="' + MD.esc(p.name) + '"></label>' +
        '<label class="fld"><span>页面地址</span><input type="text" data-page="url" value="' + MD.esc(p.url || '') + '"></label>' +
        '<label class="fld"><span>账号标识</span><input type="text" data-page="account" value="' + MD.esc(p.account || '') +
        '" placeholder="' + MD.esc(MD.pageAccountTag(p) ? '自动：' + MD.pageAccountTag(p) : '留空 = 自动从页面组件读') + '"></label>' +
        (p.section === 'bili' && !p.account && !MD.pageAccountTag(p)
          ? '<p class="hint">⚠ 这页读不到账号标识：搜索的账号锁在这页不生效。要锁就填一个，例如 linwan。</p>'
          : '') +
        '<label class="fld"><span>所属分区</span><select data-page="section">' +
        s.sections
          .map(function (x) {
            return '<option value="' + x.id + '"' + (p.section === x.id ? ' selected' : '') + '>' + MD.esc(x.name) + '</option>';
          })
          .join('') +
        '</select></label>' +
        '<label class="fld"><span>背景色</span><input type="color" data-page="background" value="' + MD.esc(p.background || '#f2f3f5') + '"></label>' +
        '<p class="hint">设计宽度 1000px 已锁定；页面高度随内容自动增长。</p>' +
        '</div>'
      : '<div class="insp-section"><h4>当前分区 · ' + MD.esc(curSec ? curSec.name : '') + '</h4>' +
        '<p class="hint">该分区还没有页面；点下面「+ 新建页面」开始，或切到其他分区。</p></div>';
    const list = pageListHTML(s);
    const keywords =
      '<div class="insp-section">' +
      '<h4>搜索关键词</h4>' +
      '<p class="hint">玩家在搜索框输入这些词时跳到对应页面。只有和当前页面同分区、同账号、同登录状态的条目才会命中。</p>' +
      ((s.searchKeywords || []).length
        ? s.searchKeywords
            .map(function (k, i) {
              return (
                '<div class="kw-row">' +
                '<input type="text" data-kw="keys" data-kw-index="' + i + '" value="' +
                MD.esc((k.keys || []).join(' / ')) + '" placeholder="关键词，用 / 分隔">' +
                '<select data-kw="page" data-kw-index="' + i + '">' + pageOptionsHTML(k.page) + '</select>' +
                '<button class="mini danger" data-kw-del="' + i + '">×</button>' +
                '<div class="kw-sub">' +
                '<select data-kw="section" data-kw-index="' + i + '" title="分区锁：留空 = 跟随目标页面所在分区">' + sectionOptionsHTML(k.section) + '</select>' +
                '<input type="text" data-kw="account" data-kw-index="' + i + '" value="' +
                MD.esc(k.account || '') + '" placeholder="账号（留空=跟随页面）" title="账号锁：留空 = 跟随目标页面上的账号标识，噼哩用">' +
                '<label class="kw-login"><input type="checkbox" data-kw="loginOnly" data-kw-index="' + i + '"' +
                (k.loginOnly ? ' checked' : '') + '>登录后才搜到</label>' +
                '</div>' +
                '</div>'
              );
            })
            .join('')
        : '<div class="empty">还没有关键词</div>') +
      '<button class="add-btn" data-kw-add>+ 添加关键词</button>' +
      '</div>';
    return (
      head +
      current +
      list +
      keywords +
      '<div class="insp-section tips">' +
      '<p>· 组件位置和宽度已锁定</p>' +
      '<p>· 双击文字直接改，双击图片换图</p>' +
      '<p>· 帖子卡悬停可增加 / 删除</p>' +
      '</div>'
    );
  }

  function nodeInspectorHTML(view, content) {
    const def = MD.COMPONENTS[content.type];
    if (!def) return '<div class="insp-section">未知组件</div>';
    const fields = (def.fields || []).filter(function (f) {
      if (!f.dependsOn) return true;
      const p = content.props || {};
      return typeof f.dependsOn === 'function' ? !!f.dependsOn(p) : !!p[f.dependsOn];
    }).map((f) => controlHTML(f, MD.getPath(content.props, f.key), f.key, content.props, '')).join('');
    const regions = getRegions(content);
    const interaction = content.type === 'hotspot'
      ? actionsHTML(content, null)
      : regionsHTML(content, regions);
    const title = view.refId
      ? view.autoSupertopic
        ? '超话页面卡片（与源帖子同步）'
        : '帖子详情（与源帖子同步）'
      : def.name;
    return (
      '<div class="insp-head">' +
      '<div class="insp-title"><b>' + MD.esc(title) + '</b><small>' + MD.esc(view.id) + '</small></div>' +
      '<button class="mini danger" data-node-del title="删除组件">删除</button>' +
      '</div>' +
      '<div class="insp-section">' +
      '<h4>布局</h4>' +
      '<p class="hint">位置与宽度已锁定；高度随文字、图片和展开列表自动调整。</p>' +
      (view.refId ? '<p class="hint">这是引用，修改会同步到源帖子；源帖子和这里始终是同一份数据。</p>' : '') +
      '<div class="row-btns"><button class="mini" id="focusNode">在画布中定位</button></div>' +
      '</div>' +
      '<div class="insp-section"><h4>内容</h4>' + fields + '</div>' +
      interaction
    );
  }

  function regionsHTML(node, regions) {
    const customBtns = function (r) {
      if (!r.custom) return '';
      return (
        '<button class="mini" data-region-repick="' + MD.esc(r.key) + '">重拾取</button>' +
        '<button class="mini danger" data-region-del="' + MD.esc(r.key) + '">删除</button>'
      );
    };
    const cards = regions.length
      ? regions.map(function (r) {
        const acts = (node.regionActions && node.regionActions[r.key]) || [];
        const open = selectedRegion === r.key;
        return (
          '<div class="region-card' + (open ? ' open' : '') + (r.broken ? ' broken' : '') + '">' +
          '<div class="region-head" data-region-toggle="' + MD.esc(r.key) + '">' +
          '<span class="region-dot"></span>' +
          '<b>' + MD.esc(r.label) + '</b>' +
          '<span class="region-count">' + (acts.length ? acts.length + ' 个动作' : '未配置') + '</span>' +
          '<button class="mini" data-region-locate="' + MD.esc(r.key) + '">定位</button>' +
          customBtns(r) +
          '</div>' +
          (r.broken ? '<div class="region-broken">元素已找不到，点「重拾取」重新绑定</div>' : '') +
          (r.conflict ? '<div class="region-broken">该元素已被区域「' + MD.esc(r.conflict) + '」占用，动作不会生效；请重拾取到别的元素</div>' : '') +
          (open ? '<div class="region-body">' + actionsHTML(node, r.key) + '</div>' : '') +
          '</div>'
        );
      }).join('')
      : '<div class="empty">还没有交互区域。点下面的「拾取元素」，再到画布上点一下要能点的位置。</div>';
    return (
      '<div class="insp-section">' +
      '<h4>交互区域 <span class="h4-sub">只有配置了动作的区域，玩家才能点击</span></h4>' +
      cards +
      '<button class="add-btn" data-region-pick>+ 拾取元素（点画布）</button>' +
      '</div>'
    );
  }

  function controlHTML(field, value, path, props, objPath) {
    const label = MD.esc(field.label || field.key);
    if (field.rich) {
      const fmtKey = (field.key || 'content') + 'Format';
      const fmt = props && props[fmtKey] === 'html' ? 'html' : 'text';
      const preview = MD.postContentHTML({ content: value || '', contentFormat: fmt });
      const body =
        fmt === 'html'
          ? '<div class="rich-preview">' + preview + '</div>'
          : '<textarea data-path="' + path + '" rows="3">' + MD.esc(value || '') + '</textarea>';
      const targetAttr = objPath ? ' data-rich-target="' + MD.esc(objPath) + '"' : '';
      return (
        '<div class="fld rich-fld"><span>' + label + '</span>' + body +
        '<div class="row-btns"><button type="button" class="mini" data-rich-edit data-rich-field="' + MD.esc(field.key) + '"' + targetAttr + '>编辑' +
        label + '（字重 / 字号 / 颜色 / 对齐 / 行高）</button></div>' +
        '<p class="hint">双击正文也可以打开；选中文字后改格式只影响选中部分。</p>' +
        '</div>'
      );
    }
    if (field.type === 'textarea') {
      return (
        '<label class="fld"><span>' + label + '</span><textarea data-path="' + path + '" rows="3">' +
        MD.esc(value || '') +
        '</textarea></label>'
      );
    }
    if (field.type === 'number') {
      return (
        '<label class="fld"><span>' + label + '</span><input type="number" data-path="' + path + '" value="' +
        (Number.isFinite(Number(value)) ? Number(value) : 0) + '"></label>'
      );
    }
    if (field.type === 'color') {
      return (
        '<label class="fld"><span>' + label + '</span><input type="color" data-path="' + path + '" value="' +
        MD.esc(value || '#1f2329') + '"></label>'
      );
    }
    if (field.type === 'checkbox') {
      return (
        '<label class="fld check"><input type="checkbox" data-path="' + path + '"' + (value ? ' checked' : '') +
        '><span>' + label + '</span></label>'
      );
    }
    if (field.type === 'select') {
      return (
        '<label class="fld"><span>' + label + '</span><select data-path="' + path + '">' +
        (field.options || [])
          .map((o) => '<option value="' + MD.esc(o.value) + '"' + (o.value === value ? ' selected' : '') + '>' + MD.esc(o.label) + '</option>')
          .join('') +
        '</select></label>'
      );
    }
    if (field.type === 'page') {
      return (
        '<label class="fld"><span>' + label + '</span><select data-path="' + path + '">' +
        pageOptionsHTML(value, '（不跳转）') +
        '</select></label>'
      );
    }
    if (field.type === 'image') {
      const src = value || '';
      return (
        '<div class="fld"><span>' + label + '</span><div class="img-field">' +
        (src ? '<img src="' + MD.esc(src) + '" alt="">' : '<div class="img-empty">无图片</div>') +
        '<div class="img-btns"><button class="mini" data-pick="' + path + '">更换</button>' +
        '<button class="mini" data-clear="' + path + '">清除</button></div>' +
        '</div></div>'
      );
    }
    if (field.type === 'list') {
      return listHTML(field, value || [], path);
    }
    return (
      '<label class="fld"><span>' + label + '</span><input type="text" data-path="' + path + '" value="' +
      MD.esc(value == null ? '' : value) + '"></label>'
    );
  }

  function listHTML(field, items, path) {
    const rows = items
      .map((item, i) => {
        const base = path + '.' + i;
        return (
          '<div class="list-item" data-item-index="' + i + '">' +
          '<div class="list-item-head"><b>' + (i + 1) + '</b><span class="li-actions">' +
          '<button class="mini" data-list-up="' + base + '">↑</button>' +
          '<button class="mini" data-list-down="' + base + '">↓</button>' +
          '<button class="mini danger" data-list-del="' + base + '">删除</button>' +
          '</span></div>' +
          (field.itemFields || []).map((f) => controlHTML(f, item[f.key], base + '.' + f.key, item, base)).join('') +
          '</div>'
        );
      })
      .join('');
    return (
      '<div class="list-field">' +
      '<div class="list-label">' + MD.esc(field.label) + '<span>' + items.length + ' 条</span></div>' +
      rows +
      '<button class="add-btn" data-list-add="' + path + '">+ 添加一条</button>' +
      '</div>'
    );
  }

  function getActionList(node, regionKey, create) {
    if (!regionKey) {
      if (!node.actions && create) node.actions = [];
      return node.actions || [];
    }
    if (!node.regionActions && create) node.regionActions = {};
    const map = node.regionActions || {};
    if (!map[regionKey] && create) map[regionKey] = [];
    return map[regionKey] || [];
  }

  function actionsHTML(node, regionKey) {
    const acts = getActionList(node, regionKey, false);
    const attr = regionKey ? ' data-act-region="' + MD.esc(regionKey) + '"' : '';
    const typeOptions =
      '<option value="goto">跳转页面</option>' +
      '<option value="toast">弹出提示</option>' +
      '<option value="setVar">设置变量</option>' +
      '<option value="search">打开搜索</option>' +
      '<option value="dynsearch">搜索动态</option>' +
      '<option value="oogroupswitch">群间切换（OO 群）</option>' +
      '<option value="forumlogin">登录校验（论坛）</option>' +
      '<option value="oologin">OO 登录校验</option>' +
      '<option value="ooenter">OO 初始账号进入</option>' +
      '<option value="ooselect">OO 选择目标账号</option>' +
      '<option value="oologout">OO 退出登录</option>' +
      '<option value="weibologin">微界登录校验</option>' +
      '<option value="weibologout">微界退出登录</option>' +
      '<option value="biliavatar">噼哩头像（未登录去登录 / 已登录回主页）</option>' +
      '<option value="lightbox">图片放大</option>' +
      '<option value="toggle">展开/收起列表</option>';
    const rows = acts.length
      ? acts
          .map(function (a, i) {
            let params = '';
            if (a.type === 'goto') {
              params =
                '<select data-act-field="page" data-act-index="' + i + '"' + attr + '>' +
                pageOptionsHTML(a.page) +
                '</select>';
            } else if (a.type === 'toast') {
              params =
                '<input type="text" data-act-field="text" data-act-index="' + i + '"' + attr +
                ' value="' + MD.esc(a.text || '') + '" placeholder="提示文案">';
            } else if (a.type === 'setVar') {
              params =
                '<input type="text" data-act-field="name" data-act-index="' + i + '"' + attr +
                ' value="' + MD.esc(a.name || '') + '" placeholder="变量名">' +
                '<input type="text" data-act-field="value" data-act-index="' + i + '"' + attr +
                ' value="' + MD.esc(a.value || '') + '" placeholder="值">';
            } else if (a.type === 'search') {
              params =
                '<select data-act-field="scope" data-act-index="' + i + '"' + attr + '>' +
                '<option value="all"' + (a.scope !== 'mine' ? ' selected' : '') + '>全站搜索</option>' +
                '<option value="mine"' + (a.scope === 'mine' ? ' selected' : '') + '>搜索我的微博</option>' +
                '</select>';
            } else if (a.type === 'dynsearch') {
              params =
                '<select data-act-field="page" data-act-index="' + i + '"' + attr + '>' +
                pageOptionsHTML(a.page) +
                '</select><span class="act-hint">命中后只显示相关动态</span>';
            } else if (a.type === 'oogroupswitch') {
              params =
                '<select data-act-field="page" data-act-index="' + i + '"' + attr + '>' +
                pageOptionsHTML(a.page) +
                '</select><span class="act-hint">在同一页原地切换 OO 群聊</span>';
            } else if (a.type === 'forumlogin') {
              params = '<span class="act-hint">校验论坛顶栏的账号密码，成功后解锁论坛</span>';
            } else if (a.type === 'oologin') {
              params =
                '<select data-act-field="page" data-act-index="' + i + '"' + attr + '>' +
                pageOptionsHTML(a.page) +
                '</select><span class="act-hint">校验 OO 登录页的账号密码，成功后进入目标页</span>';
            } else if (a.type === 'ooenter') {
              params =
                '<select data-act-field="page" data-act-index="' + i + '"' + attr + '>' +
                pageOptionsHTML(a.page) +
                '</select><span class="act-hint">初始账号无需密码，直接进入</span>';
            } else if (a.type === 'ooselect') {
              params = '<span class="act-hint">把目标账号填进账号框，等待输入密码</span>';
            } else if (a.type === 'oologout') {
              params = '<span class="act-hint">退出当前账号并回到 OO 登录页</span>';
            } else if (a.type === 'weibologin') {
              params =
                '<select data-act-field="page" data-act-index="' + i + '"' + attr + '>' +
                pageOptionsHTML(a.page) +
                '</select><span class="act-hint">校验微界登录页的账号密码，成功后进入目标页</span>';
            } else if (a.type === 'weibologout') {
              params =
                '<select data-act-field="page" data-act-index="' + i + '"' + attr + '>' +
                pageOptionsHTML(a.page) +
                '</select><span class="act-hint">清掉登录状态并隐藏非公开内容，回到所选页面</span>';
            } else if (a.type === 'biliavatar') {
              params = '<span class="act-hint">未登录进入噼哩登录页；已登录显示账号头像并回到该账号主页</span>';
            } else if (a.type === 'lightbox') {
              params = '<span class="act-hint">点击后放大该区域图片</span>';
            } else if (a.type === 'toggle') {
              if (/^replies\.\d+$/.test(regionKey || '')) {
                params =
                  '<select data-act-field="panel" data-act-index="' + i + '"' + attr + '>' +
                  '<option value="' + MD.esc(regionKey) + '" selected>这条评论的楼中楼</option>' +
                  '</select>';
              } else {
                params =
                  '<select data-act-field="panel" data-act-index="' + i + '"' + attr + '>' +
                  '<option value="repost"' + (a.panel === 'repost' ? ' selected' : '') + '>转发列表</option>' +
                  '<option value="comment"' + (a.panel !== 'repost' ? ' selected' : '') + '>评论列表</option>' +
                  '</select>';
              }
            }
            return (
              '<div class="act-row">' +
              '<select class="act-type" data-act-type="' + i + '"' + attr + '>' +
              typeOptions.replace('value="' + a.type + '"', 'value="' + a.type + '" selected') +
              '</select>' +
              params +
              '<button class="mini danger" data-act-del="' + i + '"' + attr + ' title="删除动作">×</button>' +
              '</div>'
            );
          })
          .join('')
      : '<div class="empty">还没有动作</div>';
    const add = '<button class="add-btn" data-act-add' + attr + '>+ 添加动作</button>';
    if (regionKey) return '<div class="act-list">' + rows + add + '</div>';
    return '<div class="insp-section"><h4>交互 <span class="h4-sub">点击时</span></h4>' + rows + add + '</div>';
  }

  /* ============ 属性面板事件 ============ */

  function bindInspector() {
    const host = $('#inspector');
    host.addEventListener('focusin', function (e) {
      const t = e.target;
      if (t.matches('input,textarea,select')) {
        t._snap = JSON.stringify(state());
        t._dirty = false;
      }
    });
    host.addEventListener('input', onInspectorInput);
    host.addEventListener('change', onInspectorChange);
    host.addEventListener('click', onInspectorClick);
  }

  function ensureChange(el) {
    if (!el._dirty) {
      pushUndo(el._snap || JSON.stringify(state()));
      el._dirty = true;
    }
  }

  /* 属性面板重绘会把输入框整个换掉，连续输入/中文输入法会断。
     这里记下正在编辑的控件与光标位置，重绘后原样恢复。 */
  function captureFieldFocus(el) {
    if (!el || !el.getAttribute) return null;
    const attrs = ['data-path', 'data-page', 'data-proj', 'data-act-field', 'data-kw'];
    for (let i = 0; i < attrs.length; i++) {
      if (!el.hasAttribute(attrs[i])) continue;
      let start = null;
      let end = null;
      try {
        start = el.selectionStart;
        end = el.selectionEnd;
      } catch (e) {
        /* number / color 等控件没有选区 */
      }
      return {
        attr: attrs[i],
        value: el.getAttribute(attrs[i]),
        tag: el.tagName,
        type: el.type || '',
        start: start,
        end: end,
      };
    }
    return null;
  }

  function restoreFieldFocus(snap) {
    if (!snap) return;
    const list = Array.prototype.slice.call(document.querySelectorAll('#inspector [' + snap.attr + ']'));
    const el = list.find(function (x) {
      return x.tagName === snap.tag && x.getAttribute(snap.attr) === snap.value;
    });
    if (!el) return;
    try {
      el.focus();
      if (snap.start != null && el.setSelectionRange && el.type !== 'color' && el.type !== 'number') {
        el.setSelectionRange(snap.start, snap.end);
      }
    } catch (e) {
      /* 控件不支持选区就不恢复 */
    }
  }

  function onInspectorInput(e) {
    const t = e.target;
    if (!t.matches) return;
    if (t.matches('[data-page="width"]')) return;
    handleInspectorField(t, true);
  }

  function onInspectorChange(e) {
    const t = e.target;
    if (!t.matches) return;
    handleInspectorField(t, false);
  }

  function handleInspectorField(t, live) {
    const snap = captureFieldFocus(t);
    try {
      if (t.matches('[data-path]')) return setProp(t, live);
      if (t.matches('[data-geom]')) return setGeom(t);
      if (t.matches('[data-proj]')) return setProj(t);
      if (t.matches('[data-page]')) return setPageField(t, live);
      if (t.matches('[data-act-field]')) return setActField(t);
      if (t.matches('[data-act-type]')) return setActType(t);
      if (t.matches('[data-kw]')) return setKeyword(t);
    } finally {
      restoreFieldFocus(snap);
    }
  }

  /* live=true 表示还在敲字（input 事件），此时不重绘面板，避免打断连续输入。 */
  function setProp(t, live) {
    const node = selectedContentNode();
    if (!node) return;
    ensureChange(t);
    let v = t.value;
    if (t.type === 'checkbox') v = t.checked;
    else if (t.type === 'number') v = Number(t.value);
    const path = t.getAttribute('data-path');
    MD.setPath(node.props, path, v);
    /* 主控账号名：标题栏「当前用户」/ 登录页「初始账号显示名」/ 联系人栏「我的昵称」三处联动 */
    if (
      (node.type === 'ooTitlebar' && path === 'user') ||
      (node.type === 'ooLogin' && path === 'initialName') ||
      (node.type === 'ooContacts' && path === 'meName')
    ) {
      if (MD.Store.syncOOAccountName) MD.Store.syncOOAccountName(state(), node, path, v);
    }
    if (node.type === 'ooContacts') {
      if (MD.Store.syncOOContactsFrom) MD.Store.syncOOContactsFrom(state(), node);
      MD.Store.saveSoon();
      renderCanvasSoon();
      if (!live) renderInspector();
      return;
    }
    if (node.type === 'biliSpaceBanner' || node.type === 'biliSpaceTabs' || node.type === 'biliSpaceSidebar') {
      if (MD.Store.syncBiliChrome) MD.Store.syncBiliChrome(state(), node);
      MD.Store.saveSoon();
      renderCanvasSoon();
      if (!live) renderInspector();
      return;
    }
    if (node.type === 'post' && (path === 'supertopic' || path === 'supertopicPage')) {
      syncSupertopicAction(node);
      MD.Store.saveSoon();
      renderCanvasSoon();
      if (path === 'supertopicPage' && !live) renderInspector();
      return;
    }
    if (node.type === 'post' && (path === 'fwOn' || path === 'fwMedia')) {
      MD.Store.saveSoon();
      renderCanvasSoon();
      renderInspector();
      return;
    }
    const topicField = node.type === 'forumTopicList' ? path.match(/^items\.(\d+)\.(link|targetPage)$/) : null;
    if (topicField) {
      syncForumTopicAction(node, Number(topicField[1]));
      MD.Store.saveSoon();
      renderCanvasSoon();
      renderInspector();
      return;
    }
    MD.Store.saveSoon();
    renderCanvasSoon();
  }

  /* 最新发帖列表：勾选可跳转 + 选页面，自动维护 topic.N 的 goto 动作。 */
  function syncForumTopicAction(node, idx) {
    const items = (node.props && node.props.items) || [];
    const it = items[idx];
    if (!it) return;
    if (!node.regionActions) node.regionActions = {};
    if (it.link) {
      if (!it.targetPage) {
        const cur = activePage();
        const cand =
          state().pages.find(function (p) { return p.section === 'forum' && (!cur || p.id !== cur.id); }) ||
          state().pages.find(function (p) { return p.section === 'forum'; });
        it.targetPage = cand ? cand.id : '';
      }
      if (it.targetPage) node.regionActions['topic.' + idx] = [{ type: 'goto', page: it.targetPage }];
      else delete node.regionActions['topic.' + idx];
    } else {
      delete node.regionActions['topic.' + idx];
    }
  }

  /* 超话名 + 超话页面都填了，就自动把标签做成“跳到该超话页”的区域动作；
     未填全时移除动作，保证“没配超话就不显示、也不可点”。*/
  function syncSupertopicAction(node) {
    if (!node.regionActions) node.regionActions = {};
    const name = String((node.props && node.props.supertopic) || '').trim();
    const pageId = (node.props && node.props.supertopicPage) || '';
    if (name && pageId) node.regionActions.supertopic = [{ type: 'goto', page: pageId }];
    else delete node.regionActions.supertopic;
  }

  function setGeom(t) {
    const node = findNode(selectedId);
    if (!node) return;
    const s = state();
    ensureChange(t);
    const v = Number(t.value) || 0;
    const kind = t.getAttribute('data-geom');
    if (kind === 'x') node.x = Math.round(clamp(v, 0, Math.max(0, s.width - node.w)));
    else if (kind === 'y') node.y = Math.max(0, Math.round(v));
    else if (kind === 'w') node.w = Math.round(clamp(v, 80, Math.max(80, s.width - node.x)));
    const el = nodeEl(node.id);
    if (el) {
      el.style.left = node.x + 'px';
      el.style.top = node.y + 'px';
      el.style.width = node.w + 'px';
    }
    MD.Store.saveSoon();
    measure();
  }

  function setProj(t) {
    ensureChange(t);
    state().name = t.value;
    updateBrand();
    MD.Store.saveSoon();
  }

  function setPageField(t, live) {
    const s = state();
    const p = activePage();
    if (!p) return;
    const key = t.getAttribute('data-page');
    if (key === 'width') {
      setPageWidth(t.value);
      return;
    }
    ensureChange(t);
    if (key === 'background') {
      p.background = t.value;
      MD.Store.saveSoon();
      renderCanvasSoon();
      return;
    }
    if (key === 'section') {
      const target = s.sections.find(function (x) { return x.id === t.value; });
      if (!target) return;
      p.section = target.id;
      s.activeSection = target.id;
      MD.Store.saveSoon();
      buildPalette();
      renderSectionBar();
      renderTabs();
      renderCanvas();
      if (!live) renderInspector();
      return;
    }
    p[key] = t.value;
    if (key === 'name') renderTabs();
    MD.Store.saveSoon();
  }

  function setActField(t) {
    const node = selectedContentNode();
    if (!node) return;
    const regionKey = t.getAttribute('data-act-region') || null;
    const list = getActionList(node, regionKey, false);
    const i = Number(t.getAttribute('data-act-index'));
    if (!list[i]) return;
    ensureChange(t);
    list[i][t.getAttribute('data-act-field')] = t.value;
    MD.Store.saveSoon();
  }

  function setActType(t) {
    const node = selectedContentNode();
    if (!node) return;
    const regionKey = t.getAttribute('data-act-region') || null;
    const list = getActionList(node, regionKey, true);
    const i = Number(t.getAttribute('data-act-type'));
    ensureChange(t);
    list[i] = defaultAction(t.value, regionKey);
    MD.Store.saveSoon();
    renderInspector();
  }

  function defaultAction(type, regionKey) {
    if (type === 'goto') return { type: 'goto', page: state().pages[0].id };
    if (type === 'toast') return { type: 'toast', text: '你发现了什么……' };
    if (type === 'search') return { type: 'search', scope: 'all' };
    if (type === 'dynsearch') {
      const dyn = state().pages.find(function (p) {
        return (p.nodes || []).some(function (n) { return n.type === 'biliDynamicCard'; });
      });
      return { type: 'dynsearch', page: dyn ? dyn.id : (state().pages[0] || {}).id };
    }
    if (type === 'oogroupswitch') {
      const g = state().pages.find(function (p) { return p.id === 'o_group'; }) ||
        state().pages.find(function (p) {
          return p.section === 'oo' && (p.nodes || []).some(function (n) { return n.type === 'ooGroupChat'; });
        });
      return { type: 'oogroupswitch', page: g ? g.id : '' };
    }
    if (type === 'forumlogin') return { type: 'forumlogin' };
    if (type === 'oologin') {
      const ooPage = state().pages.find(function (p) {
        return p.section === 'oo' && (p.nodes || []).some(function (n) { return n.type === 'ooTitlebar'; });
      }) || state().pages.find(function (p) { return p.section === 'oo'; });
      return { type: 'oologin', page: ooPage ? ooPage.id : '' };
    }
    if (type === 'ooenter') {
      const ooPage = state().pages.find(function (p) {
        return p.section === 'oo' && (p.nodes || []).some(function (n) { return n.type === 'ooTitlebar'; });
      }) || state().pages.find(function (p) { return p.section === 'oo'; });
      return { type: 'ooenter', page: ooPage ? ooPage.id : '' };
    }
    if (type === 'ooselect') return { type: 'ooselect' };
    if (type === 'oologout') return { type: 'oologout' };
    if (type === 'weibologin') {
      const profile = state().pages.find(function (p) { return p.id === 'p3'; }) || state().pages[0];
      return { type: 'weibologin', page: profile ? profile.id : '' };
    }
    if (type === 'weibologout') return { type: 'weibologout', page: 'p1' };
    if (type === 'biliavatar') return { type: 'biliavatar', page: 'b_elephant_private', loginPage: 'b_elephant_login' };
    if (type === 'lightbox') return { type: 'lightbox' };
    if (type === 'toggle') {
      return { type: 'toggle', panel: /^replies\.\d+$/.test(regionKey || '') ? regionKey : 'comment' };
    }
    return { type: 'setVar', name: 'clue_01', value: '1', text: '获得线索' };
  }

  function onInspectorClick(e) {
    const t = e.target.closest(
      '[data-region-locate],[data-region-toggle],[data-region-pick],[data-region-repick],[data-region-del],[data-kw-add],[data-kw-del],[data-node-del],[data-dup],[data-layer],[data-act-add],[data-act-del],[data-list-add],[data-list-del],[data-list-up],[data-list-down],[data-pick],[data-clear],[data-page-switch],[data-page-menu],[data-page-del],[data-page-add],[data-rich-edit],#focusNode'
    );
    if (!t) return;
    if (t.id === 'focusNode') return scrollToNode();
    if (t.hasAttribute('data-rich-edit')) {
      const node = selectedContentNode();
      if (!node) return;
      const targetPath = t.getAttribute('data-rich-target') || '';
      const fieldName = t.getAttribute('data-rich-field') || 'content';
      const target = targetPath ? MD.getPath(node.props, targetPath) : node.props;
      const field = MD.fieldFor(node.type, targetPath ? targetPath + '.' + fieldName : fieldName);
      return openRichEditor(target, fieldName, (field && field.label) || '正文');
    }
    if (t.hasAttribute('data-region-locate')) return locateRegion(t.getAttribute('data-region-locate'));
    if (t.hasAttribute('data-region-toggle')) return toggleRegion(t.getAttribute('data-region-toggle'));
    if (t.hasAttribute('data-region-pick')) {
      const node = selectedContentNode();
      if (node) startPick(node.id);
      return;
    }
    if (t.hasAttribute('data-region-repick')) {
      const node = selectedContentNode();
      if (node) startPick(node.id, t.getAttribute('data-region-repick'));
      return;
    }
    if (t.hasAttribute('data-region-del')) return deleteCustomRegion(t.getAttribute('data-region-del'));
    if (t.hasAttribute('data-kw-add')) return addKeyword();
    if (t.hasAttribute('data-kw-del')) return delKeyword(Number(t.getAttribute('data-kw-del')));
    if (t.hasAttribute('data-node-del')) return deleteNode();
    if (t.hasAttribute('data-dup')) return duplicateNode();
    if (t.hasAttribute('data-layer')) return moveLayer(t.getAttribute('data-layer'));
    if (t.hasAttribute('data-act-add')) return addAction(t.getAttribute('data-act-region') || null);
    if (t.hasAttribute('data-act-del')) return delAction(Number(t.getAttribute('data-act-del')), t.getAttribute('data-act-region') || null);
    if (t.hasAttribute('data-list-add')) return addListItem(t.getAttribute('data-list-add'));
    if (t.hasAttribute('data-list-del')) return delListItem(t.getAttribute('data-list-del'));
    if (t.hasAttribute('data-list-up')) return moveListItem(t.getAttribute('data-list-up'), -1);
    if (t.hasAttribute('data-list-down')) return moveListItem(t.getAttribute('data-list-down'), 1);
    if (t.hasAttribute('data-pick')) return pickImage(t.getAttribute('data-pick'));
    if (t.hasAttribute('data-clear')) return clearImage(t.getAttribute('data-clear'));
    if (t.hasAttribute('data-page-switch')) return switchPage(t.getAttribute('data-page-switch'));
    if (t.hasAttribute('data-page-menu')) return openPageMenu(e.clientX, e.clientY, t.getAttribute('data-page-menu'));
    if (t.hasAttribute('data-page-del')) return deletePage(t.getAttribute('data-page-del'));
    if (t.hasAttribute('data-page-add')) return addPage();
  }

  function addAction(regionKey) {
    const node = selectedContentNode();
    if (!node) return;
    pushUndo(JSON.stringify(state()));
    const list = getActionList(node, regionKey, true);
    list.push(defaultAction('toast'));
    MD.Store.saveSoon();
    renderInspector();
  }

  function delAction(i, regionKey) {
    const node = selectedContentNode();
    if (!node) return;
    const list = getActionList(node, regionKey, false);
    if (!list[i]) return;
    pushUndo(JSON.stringify(state()));
    list.splice(i, 1);
    MD.Store.saveSoon();
    renderInspector();
  }

  function toggleRegion(key) {
    selectedRegion = selectedRegion === key ? null : key;
    applyPostPanels();
    renderInspector();
    if (selectedRegion) scrollToRegion(key);
    requestAnimationFrame(reflow);
  }

  function locateRegion(key) {
    selectedRegion = key;
    applyPostPanels();
    renderInspector();
    scrollToRegion(key);
    requestAnimationFrame(reflow);
  }

  function scrollToRegion(key) {
    if (!selectedId) return;
    const el = regionEl(selectedId, key);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const wb = $('#workbench');
    const wr = wb.getBoundingClientRect();
    if (r.top < wr.top + 20 || r.bottom > wr.bottom - 20) {
      wb.scrollTop += r.top - wr.top - 100;
    }
  }

  function addKeyword() {
    const s = state();
    pushUndo(JSON.stringify(s));
    s.searchKeywords = s.searchKeywords || [];
    s.searchKeywords.push({ keys: ['新关键词'], page: s.pages[0].id, label: '', section: '', account: '', loginOnly: false });
    MD.Store.saveSoon();
    renderInspector();
  }

  function delKeyword(i) {
    const s = state();
    if (!s.searchKeywords || !s.searchKeywords[i]) return;
    pushUndo(JSON.stringify(s));
    s.searchKeywords.splice(i, 1);
    MD.Store.saveSoon();
    renderInspector();
  }

  function setKeyword(t) {
    const s = state();
    const i = Number(t.getAttribute('data-kw-index'));
    const row = (s.searchKeywords || [])[i];
    if (!row) return;
    const field = t.getAttribute('data-kw');
    /* 勾选框会同时触发 input + change，值没变就别刷撤销记录 */
    if (field !== 'keys') {
      const next = field === 'loginOnly' ? !!t.checked : String(t.value || '');
      const cur = field === 'loginOnly' ? !!row.loginOnly : field === 'account' ? String(row.account || '') : field === 'section' ? String(row.section || '') : String(row.page || '');
      if (next === cur) return;
    }
    ensureChange(t);
    if (field === 'keys') {
      row.keys = t.value
        .split(/[|/、,，]/)
        .map(function (x) { return x.trim(); })
        .filter(Boolean);
    } else if (field === 'loginOnly') {
      row.loginOnly = !!t.checked;
    } else if (field === 'section') {
      row.section = t.value;
    } else if (field === 'account') {
      row.account = String(t.value || '').trim();
    } else {
      row.page = t.value;
    }
    MD.Store.saveSoon();
  }

  /* 列表字段可能嵌套（例如 评论.楼中楼），统一按路径解析到数组。 */
  function resolveListTarget(path) {
    const node = selectedContentNode();
    if (!node) return null;
    const field = MD.fieldFor(node.type, path);
    if (!field || field.type !== 'list') return null;
    const parts = String(path).split('.');
    const key = parts.pop();
    const parent = parts.length ? MD.getPath(node.props, parts.join('.')) : node.props;
    if (!parent) return null;
    if (!Array.isArray(parent[key])) parent[key] = [];
    return { node: node, field: field, list: parent[key] };
  }

  function addListItem(path) {
    const t = resolveListTarget(path);
    if (!t) return;
    pushUndo(JSON.stringify(state()));
    const item = JSON.parse(JSON.stringify(t.field.itemDefaults || {}));
    /* 联系人栏：新增会话置顶 */
    if (t.node.type === 'ooContacts') t.list.unshift(item);
    else t.list.push(item);
    if (t.node.type === 'ooContacts' && MD.Store.syncOOContactsFrom) {
      MD.Store.syncOOContactsFrom(state(), t.node);
    }
    MD.Store.saveSoon();
    renderInspector();
    renderCanvas();
  }

  function delListItem(path) {
    const parts = String(path).split('.');
    const idx = Number(parts.pop());
    const t = resolveListTarget(parts.join('.'));
    if (!t || !t.list[idx]) return;
    pushUndo(JSON.stringify(state()));
    t.list.splice(idx, 1);
    if (t.node.type === 'ooContacts' && MD.Store.syncOOContactsFrom) {
      MD.Store.syncOOContactsFrom(state(), t.node);
    }
    MD.Store.saveSoon();
    renderInspector();
    renderCanvas();
  }

  function moveListItem(path, dir) {
    const parts = String(path).split('.');
    const idx = Number(parts.pop());
    const t = resolveListTarget(parts.join('.'));
    if (!t) return;
    const j = idx + dir;
    if (j < 0 || j >= t.list.length || !t.list[idx]) return;
    pushUndo(JSON.stringify(state()));
    const tmp = t.list[idx];
    t.list[idx] = t.list[j];
    t.list[j] = tmp;
    if (t.node.type === 'ooContacts' && MD.Store.syncOOContactsFrom) {
      MD.Store.syncOOContactsFrom(state(), t.node);
    }
    MD.Store.saveSoon();
    renderInspector();
    renderCanvas();
  }

  function scrollToNode() {
    const el = nodeEl(selectedId);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const wb = $('#workbench');
    const wr = wb.getBoundingClientRect();
    if (r.top < wr.top + 20 || r.bottom > wr.bottom - 20) {
      wb.scrollTop += r.top - wr.top - 80;
    }
  }

  /* ============ 顶部 / 菜单 / 预览 / 导入导出 ============ */

  function bindTopbar() {
    $('#btnUndo').addEventListener('click', undo);
    $('#btnRedo').addEventListener('click', redo);
    $('#btnPreview').addEventListener('click', openPreview);
    $('#btnExport').addEventListener('click', function (e) {
      e.stopPropagation();
      toggleExportMenu();
    });
    $('#btnMenu').addEventListener('click', function (e) {
      e.stopPropagation();
      const m = $('#menu');
      m.hidden = !m.hidden;
    });
    $('#zoomSel').addEventListener('change', function () {
      zoomMode = this.value;
      computeScale();
      measure();
    });
    $('#palSearch').addEventListener('input', function () {
      const q = this.value.trim().toLowerCase();
      $$('.pal-item').forEach((el) => {
        const hit = !q || el.textContent.toLowerCase().indexOf(q) >= 0;
        el.style.display = hit ? '' : 'none';
      });
      $$('.pal-group').forEach((g) => {
        const any = $$('.pal-item', g).some((el) => el.style.display !== 'none');
        if (q && any) {
          g.classList.remove('collapsed');
          const c = g.querySelector('.pal-caret');
          if (c) c.textContent = '▼';
        }
      });
    });
  }

  function bindTabs() {
    const tabs = $('#tabs');
    let lastTab = { id: null, t: 0 };
    let dragPageId = null;
    let justDragged = false;

    function reorderPage(fromId, toId, after) {
      if (fromId === toId) return;
      const s = state();
      const from = s.pages.findIndex(function (p) { return p.id === fromId; });
      if (from < 0) return;
      pushUndo(JSON.stringify(s));
      const page = s.pages.splice(from, 1)[0];
      let to = s.pages.findIndex(function (p) { return p.id === toId; });
      if (to < 0) {
        s.pages.splice(from, 0, page);
        return;
      }
      if (after) to += 1;
      s.pages.splice(to, 0, page);
      MD.Store.saveSoon();
      renderTabs();
      renderInspector();
      toast('已调整页面顺序');
    }

    tabs.addEventListener('click', function (e) {
      if (justDragged) {
        justDragged = false;
        return;
      }
      const b = e.target.closest('[data-tab]');
      if (b) {
        const id = b.getAttribute('data-tab');
        const now = Date.now();
        if (lastTab.id === id && now - lastTab.t < 380) {
          lastTab = { id: null, t: 0 };
          renamePageById(id);
          return;
        }
        lastTab = { id: id, t: now };
        switchPage(id);
        return;
      }
      if (e.target.closest('[data-tab-add]')) addPage();
    });

    tabs.addEventListener('contextmenu', function (e) {
      const b = e.target.closest('[data-tab]');
      if (!b) return;
      e.preventDefault();
      openPageMenu(e.clientX, e.clientY, b.getAttribute('data-tab'));
    });

    tabs.addEventListener('dragstart', function (e) {
      closePageMenu();
      const b = e.target.closest('[data-tab]');
      if (!b) return;
      dragPageId = b.getAttribute('data-tab');
      e.dataTransfer.effectAllowed = 'move';
      try {
        e.dataTransfer.setData('text/plain', dragPageId);
      } catch (_) {}
      b.classList.add('dragging');
    });

    tabs.addEventListener('dragover', function (e) {
      const b = e.target.closest('[data-tab]');
      if (!b || !dragPageId) return;
      e.preventDefault();
      try {
        e.dataTransfer.dropEffect = 'move';
      } catch (_) {}
      $$('.tab.drag-over').forEach(function (x) { x.classList.remove('drag-over'); });
      b.classList.add('drag-over');
    });

    tabs.addEventListener('dragleave', function (e) {
      const b = e.target.closest('[data-tab]');
      if (b) b.classList.remove('drag-over');
    });

    tabs.addEventListener('drop', function (e) {
      const b = e.target.closest('[data-tab]');
      if (!b || !dragPageId) return;
      e.preventDefault();
      const rect = b.getBoundingClientRect();
      const after = e.clientX > rect.left + rect.width / 2;
      const from = dragPageId;
      dragPageId = null;
      justDragged = true;
      setTimeout(function () { justDragged = false; }, 200);
      reorderPage(from, b.getAttribute('data-tab'), after);
    });

    tabs.addEventListener('dragend', function (e) {
      const b = e.target.closest('[data-tab]');
      if (b) b.classList.remove('dragging');
      $$('.tab.drag-over').forEach(function (x) { x.classList.remove('drag-over'); });
      dragPageId = null;
      justDragged = true;
      setTimeout(function () { justDragged = false; }, 200);
    });
  }

  function buildPalette() {
    const host = $('#palList');
    const sec = activeSectionId();
    host.innerHTML = MD.GROUPS.map(function (g) {
      const types = g.types.filter(function (t) {
        const d = MD.COMPONENTS[t];
        return d && (!d.sections || d.sections.indexOf(sec) >= 0);
      });
      if (!types.length) return '';
      const items = types
        .map(function (t) {
          const d = MD.COMPONENTS[t];
          return (
            '<div class="pal-item" data-pal="' + t + '" title="单击添加到页面">' +
            '<span class="pal-ico">' + d.icon + '</span>' +
            '<span class="pal-name">' + MD.esc(d.name) + '</span></div>'
          );
        })
        .join('');
      return (
        '<div class="pal-group" data-group="' + MD.esc(g.name) + '">' +
        '<div class="pal-group-title" data-group-toggle="' + MD.esc(g.name) + '">' +
        '<span class="pal-caret">▼</span><span>' + MD.esc(g.name) + '</span>' +
        '<em>' + types.length + '</em></div>' +
        '<div class="pal-group-body">' + items + '</div></div>'
      );
    }).join('');
  }

  function bindPalette() {
    const host = $('#palList');
    host.addEventListener('click', function (e) {
      const title = e.target.closest('[data-group-toggle]');
      if (title) {
        const group = title.closest('.pal-group');
        group.classList.toggle('collapsed');
        const caret = title.querySelector('.pal-caret');
        if (caret) caret.textContent = group.classList.contains('collapsed') ? '▶' : '▼';
        return;
      }
      const item = e.target.closest('[data-pal]');
      if (!item) return;
      const type = item.getAttribute('data-pal');
      const def = MD.COMPONENTS[type];
      if (!def) return;
      addComponent(type);
      toast('已添加：' + def.name);
    });
  }

  function bindMenu() {
    const menu = $('#menu');
    menu.addEventListener('click', function (e) {
      const item = e.target.closest('[data-menu]');
      if (!item) return;
      menu.hidden = true;
      menuAction(item.getAttribute('data-menu'));
    });
    document.addEventListener('click', function (e) {
      if (!menu.hidden && !e.target.closest('#menu') && !e.target.closest('#btnMenu')) menu.hidden = true;
    });
  }

  function menuAction(name) {
    if (name === 'exportProject') return exportProject();
    if (name === 'importProject') return $('#projPick').click();
    if (name === 'reset') {
      if (!confirm('重置为示例工程？当前未导出的修改会丢失。')) return;
      MD.Store.reset();
      undoStack.length = 0;
      redoStack.length = 0;
      selectedId = null;
      afterHistory();
      toast('已重置为示例工程');
      return;
    }
    if (name === 'clearLocal') {
      if (!confirm('清除浏览器里的本地保存？建议先导出工程。')) return;
      try {
        localStorage.removeItem(MD.Store.key);
      } catch (_) {}
      MD.Store.reset();
      undoStack.length = 0;
      redoStack.length = 0;
      selectedId = null;
      afterHistory();
      toast('本地缓存已清除');
    }
  }

  function exportGame() {
    const s = state();
    checkRegionsBeforeExport();
    const html = MD.Exporter.buildGameHTML(s, s.pages[0].id);
    MD.Exporter.download(MD.Exporter.safeName(s.name) + '.html', html, 'text/html;charset=utf-8');
    toast('已导出单文件游戏 HTML');
  }

  /* 导出前自检：解析全部自定义区域；失效/冲突只提示，不阻塞导出 */
  function checkRegionsBeforeExport() {
    if (!MD.repairCustomRegions) return null;
    const rep = MD.repairCustomRegions(state());
    if (rep && rep.changed) MD.Store.saveNow();
    if (rep && (rep.broken || rep.conflict)) {
      toast('有 ' + (rep.broken + rep.conflict) + ' 个自定义区域失效或被占用，导出里可能点不到；请先在右侧「交互区域」重拾取');
    }
    return rep;
  }

  /* ============ 导出：单页 / 批量（2026-12-08 新增） ============ */
  let exportMode = '';

  function toggleExportMenu() {
    const m = $('#exportMenu');
    if (!m) return;
    m.hidden = !m.hidden;
  }

  function bindExportUI() {
    const menu = $('#exportMenu');
    const dlg = $('#exportDlg');
    if (menu) {
      menu.addEventListener('click', function (e) {
        const item = e.target.closest('[data-exp]');
        if (!item) return;
        menu.hidden = true;
        const mode = item.getAttribute('data-exp');
        if (mode === 'game') return exportGame();
        openExportDialog(mode);
      });
    }
    document.addEventListener('click', function (e) {
      if (menu && !menu.hidden && !e.target.closest('#exportMenu') && !e.target.closest('#btnExport')) menu.hidden = true;
    });
    if ($('#xdClose')) $('#xdClose').addEventListener('click', closeExportDialog);
    if ($('#xdCancel')) $('#xdCancel').addEventListener('click', closeExportDialog);
    if ($('#xdAll')) {
      $('#xdAll').addEventListener('change', function () {
        const on = this.checked;
        const box = $('#xdList');
        if (!box) return;
        box.querySelectorAll('input[data-page-id]').forEach(function (i) { i.checked = on; });
      });
    }
    if ($('#xdGo')) $('#xdGo').addEventListener('click', runExport);
    if (dlg) {
      dlg.addEventListener('click', function (e) {
        if (e.target === dlg) closeExportDialog();
      });
    }
  }

  function openExportDialog(mode) {
    exportMode = mode;
    const s = state();
    const bySec = {};
    s.pages.forEach(function (p) {
      const k = p.section || 'weijie';
      (bySec[k] = bySec[k] || []).push(p);
    });
    const order = (s.sections || []).map(function (x) { return x.id; });
    const secName = function (id) {
      const sec = (s.sections || []).find(function (x) { return x.id === id; });
      return sec ? sec.name : (id || '其他');
    };
    const groups = order.concat(Object.keys(bySec).filter(function (k) { return order.indexOf(k) < 0; }));
    let html = '';
    groups.forEach(function (sid) {
      const list = bySec[sid];
      if (!list) return;
      html += '<div class="xd-group"><b>' + MD.esc(secName(sid)) + '</b><div class="xd-rows">';
      list.forEach(function (p) {
        const cur = (s.activePage || s.pages[0].id) === p.id;
        const checked = mode === 'single' ? (cur ? ' checked' : '') : ' checked';
        html += '<label class="xd-row"><input type="' + (mode === 'single' ? 'radio' : 'checkbox') + '" name="xdPick"' +
          ' data-page-id="' + MD.esc(p.id) + '"' + checked + '><span>' + MD.esc(p.name) + '</span><small>' + MD.esc(p.id) + '</small></label>';
      });
      html += '</div></div>';
    });
    $('#xdList').innerHTML = html;
    $('#xdTitle').textContent = mode === 'single' ? '单页导出（含可达页面）' : '批量导出到 html/ 文件夹';
    $('#xdHint').textContent = mode === 'single'
      ? '选一个起点页：导出文件包含它和沿跳转可达的页面，仍是单个 HTML。'
      : '勾选要导出的页面：每个页面写成一个独立 HTML，跳转自动链接到同目录文件。';
    $('#xdAll').parentNode.hidden = mode === 'single';
    $('#xdAll').checked = true;
    $('#xdGo').textContent = mode === 'single' ? '导出单页' : '写入 html/';
    $('#exportDlg').hidden = false;
  }

  function closeExportDialog() {
    const dlg = $('#exportDlg');
    if (dlg) dlg.hidden = true;
  }

  async function runExport() {
    try {
      const s = state();
      const picked = Array.prototype.slice.call(document.querySelectorAll('#xdList input[data-page-id]:checked'));
      const ids = picked.map(function (i) { return i.getAttribute('data-page-id'); });
      if (!ids.length) {
        toast('先勾选要导出的页面');
        return;
      }
      checkRegionsBeforeExport();
      if (exportMode === 'single') {
        const pageId = ids[0];
        const p = s.pages.find(function (x) { return x.id === pageId; });
        const out = MD.Exporter.buildPageHTML(s, pageId);
        const file = MD.Exporter.safeName(pageId + '-' + (p ? p.name : pageId)) + '.html';
        await saveExportFiles([{ id: pageId, name: p ? p.name : pageId, file: file, html: out.html }], null, '单页');
        return;
      }
      const plan = MD.Exporter.buildBatchPlan(s, ids);
      await saveExportFiles(plan.files, plan.manifest, '批量');
    } catch (e) {
      toast('导出失败：' + (e && e.message ? e.message : e));
    }
  }

  async function saveExportFiles(files, manifest, label) {
    const go = $('#xdGo');
    if (go) go.disabled = true;
    try {
      const r = await MD.Exporter.writeBatch(files, manifest);
      if (r.status === 'ok') {
        toast(label + '：已写入 ' + r.written + ' 个文件到 ' + r.dir + '/');
        closeExportDialog();
        return;
      }
      if (r.status === 'cancel') return;
      if (r.status === 'unsupported') {
        MD.Exporter.downloadBatch(files);
        toast(label + '：浏览器不支持直接写文件夹，已下载 ' + files.length + ' 个文件，请放进 missdream-studio/html/');
        closeExportDialog();
        return;
      }
      toast(label + '失败：' + (r.error || '未知错误'));
    } catch (e) {
      toast(label + '失败：' + (e && e.message));
    } finally {
      if (go) go.disabled = false;
    }
  }

  function exportProject() {
    const s = state();
    MD.Exporter.download(
      MD.Exporter.safeName(s.name) + '.mdproj.json',
      JSON.stringify(s, null, 2),
      'application/json;charset=utf-8'
    );
    toast('已导出工程 JSON');
  }

  function bindModalInputs() {
    $('#projPick').addEventListener('change', function () {
      const f = this.files && this.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = function () {
        try {
          const s = JSON.parse(reader.result);
          if (!s || !Array.isArray(s.pages) || !s.pages.length || !s.width) throw new Error('不是有效的工程文件');
          MD.Store.migrate(s);
          if (MD.Store.upgradeBiliFeatures) MD.Store.upgradeBiliFeatures(s);
          if (MD.Store.upgradeForumTopicLinks) MD.Store.upgradeForumTopicLinks(s);
          if (MD.Store.upgradeWeiboFeatures) MD.Store.upgradeWeiboFeatures(s);
          if (MD.Store.ensureWeiboLoginPage) MD.Store.ensureWeiboLoginPage(s);
          if (MD.Store.repairFullWidthBlocks) MD.Store.repairFullWidthBlocks(s);
          if (MD.Store.seedOOPages) MD.Store.seedOOPages(s);
          if (MD.Store.seedOfficialPages) MD.Store.seedOfficialPages(s);
          if (MD.Store.upgradeOOGroupSwitch) MD.Store.upgradeOOGroupSwitch(s);
          if (!s.pages.some((p) => p.id === s.activePage)) s.activePage = s.pages[0].id;
          MD.Store.replace(s);
          undoStack.length = 0;
          redoStack.length = 0;
          selectedId = null;
          afterHistory();
          toast('工程已导入');
        } catch (err) {
          toast('导入失败：' + err.message);
        }
      };
      reader.readAsText(f);
      this.value = '';
    });
  }

  function bindPreview() {
    $('#pvClose').addEventListener('click', closePreview);
    $('#pvNew').addEventListener('click', function () {
      const s = state();
      checkRegionsBeforeExport();
      const html = MD.Exporter.buildGameHTML(s, previewStartId(s));
      const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
      const w = window.open(url, '_blank');
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      if (!w) toast('浏览器拦截了新标签，请允许弹窗');
    });
    $('#previewOverlay').addEventListener('click', function (e) {
      if (e.target === this) closePreview();
    });
  }

  /* 试玩从当前页开始；OO 主界面默认已登录初始账号，不再强制回登录页。 */
  function previewStartId(s) {
    return s.activePage || (s.pages[0] && s.pages[0].id);
  }

  function openPreview() {
    const s = state();
    checkRegionsBeforeExport();
    const html = MD.Exporter.buildGameHTML(s, previewStartId(s));
    $('#pvFrame').srcdoc = html;
    $('#previewOverlay').hidden = false;
  }

  function closePreview() {
    $('#previewOverlay').hidden = true;
    $('#pvFrame').srcdoc = '';
  }

  /* ============ 状态 / 提示 ============ */

  function onSaveState(status, err) {
    const el = $('#saveState');
    if (!el) return;
    if (status === 'readonly') {
      el.textContent = '预览模式 · 不保存';
      el.className = 'save-state readonly';
      return;
    }
    if (status === 'saving') {
      el.textContent = '保存中…';
      el.className = 'save-state saving';
    } else if (status === 'saved') {
      el.textContent = '已保存';
      el.className = 'save-state';
    } else {
      el.textContent = '本地保存失败';
      el.className = 'save-state error';
      if (err) toast('本地保存失败（图片可能太大），请导出工程 JSON');
    }
  }

  function updateBrand() {
    const el = $('#projName');
    if (el) el.textContent = state().name;
  }

  function updateStatus() {
    const s = state();
    const p = activePage();
    const sec = s.sections.find(function (x) { return x.id === (p ? p.section : activeSectionId()); });
    const left = $('#statusLeft');
    if (left) {
      left.textContent =
        s.name + ' · ' + (sec ? sec.name : '') + ' · ' + s.pages.length + ' 页 · ' + (p ? p.nodes.length : 0) + ' 个组件';
    }
    const right = $('#statusRight');
    if (right) {
      const node = selectedId ? findNode(selectedId) : null;
      const def = node ? MD.COMPONENTS[node.type] : null;
      const regions = node ? getRegions(node) : [];
      const reg = selectedRegion ? regions.find(function (r) { return r.key === selectedRegion; }) : null;
      if (reg) {
        right.textContent = '已选中红框：' + reg.label + ' · 只有配置了动作的区域玩家才能点';
      } else {
        right.textContent = node
          ? '已选中 ' + (def ? def.name : node.type) + ' · 双击文字改字 · Delete 删除'
          : '单击组件添加 · 双击文字改字 · Ctrl+Z 撤销 · 点「试玩」看效果';
      }
    }
  }

  function toast(msg) {
    const host = $('#toastHost');
    if (!host) return;
    const d = document.createElement('div');
    d.className = 'toast';
    d.textContent = msg;
    host.appendChild(d);
    setTimeout(function () {
      d.classList.add('out');
      setTimeout(function () { d.remove(); }, 280);
    }, 2400);
  }

  function crash(msg) {
    const el = $('#crash');
    if (!el) return;
    el.hidden = false;
    el.textContent = '脚本错误：' + msg;
  }

  /* ============ 键盘 ============ */

  function onKey(e) {
    if (pickState && e.key === 'Escape') {
      e.preventDefault();
      stopPick();
      toast('已退出拾取');
      return;
    }
    const path = e.composedPath ? e.composedPath() : [];
    const t = (path && path[0]) || e.target || {};
    const tag = (t.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable;
    const meta = e.ctrlKey || e.metaKey;

    if (typing) return;

    if (meta && e.key && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (meta && e.key && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
      return;
    }

    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (selectedId) {
        e.preventDefault();
        deleteNode();
      }
      return;
    }
    if (e.key === 'Escape') {
      selectNode(null);
      return;
    }
  }

  /* ============ 启动 ============ */

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
