/* 伪网页工坊 · 页面样式层
 * PAGE_CSS  : 画布/导出通用的“微界”组件样式
 * EDITOR_CSS: 只在编辑器 iframe 里追加的辅助样式（热点框、编辑描边等）
 * GAME_CSS  : 导出单文件游戏时追加的外壳样式（页面居中、提示气泡）
 */
(function () {
  const MD = (window.MD = window.MD || {});

  MD.PAGE_CSS = `
:root,.md-page{
  --bg:#f2f3f5; --surface:#ffffff; --surface-2:#f7f8fa;
  --text:#1f2329; --text-2:#4e5969; --muted:#8a919c; --line:#e5e6eb;
  --brand:#ff8200; --brand-strong:#e67300; --brand-soft:#fff3e6;
  --hot:#eb7350; --link:#1a6fd4;
  --radius:10px; --radius-sm:6px;
  --font:system-ui,-apple-system,"Segoe UI","Microsoft YaHei","PingFang SC","Hiragino Sans GB",sans-serif;
  --bl-pink:#fb7299; --bl-pink-strong:#e45f85; --bl-blue:#00aeec;
  --bl-bg:#f6f7f8; --bl-text:#18191c; --bl-sub:#61666d; --bl-muted:#9499a0; --bl-line:#e3e5e7;
}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{
  margin:0;background:var(--bg);color:var(--text);
  font-family:var(--font);font-size:15px;line-height:1.6;
  -webkit-font-smoothing:antialiased;
}
img{max-width:100%;height:auto;display:block}
a{color:var(--link);text-decoration:none}
button,input,textarea,select{font:inherit}
button{cursor:pointer}

/* 页面根 */
.md-page{
  position:relative;margin:0 auto;background:var(--bg);min-height:100vh;
  font-family:var(--font);font-size:15px;line-height:1.6;color:var(--text);
  -webkit-font-smoothing:antialiased;
}
.md-node{position:absolute;box-sizing:border-box}

/* 头像 */
.wj-avatar{width:44px;height:44px;border-radius:50%;object-fit:cover;flex:0 0 auto;background:#eef0f3}
.wj-avatar.sm{width:34px;height:34px}
.wj-avatar.xs{width:30px;height:30px}
.wj-avatar.is-guest{filter:grayscale(1);opacity:.85}

/* 顶栏 */
.wj-header{width:100%;background:#fff;border-bottom:1px solid var(--line)}
.wj-header-inner{height:56px;display:flex;align-items:center;gap:24px;padding:0 20px}
.wj-logo{display:flex;align-items:center;gap:8px;font-weight:800;font-size:17px;letter-spacing:.02em;white-space:nowrap}
.wj-logo-mark{width:30px;height:30px;border-radius:8px;display:grid;place-items:center;background:var(--brand);color:#fff;font-size:15px;font-weight:800}
.wj-nav{display:flex;align-items:center;gap:20px;font-size:14px;color:var(--text-2);white-space:nowrap}
.wj-nav span{position:relative;padding:18px 0}
.wj-nav span.on{color:var(--text);font-weight:700}
.wj-nav span.on::after{content:"";position:absolute;left:50%;transform:translateX(-50%);bottom:10px;width:18px;height:2px;border-radius:2px;background:var(--brand)}
.wj-search{flex:1;max-width:320px;height:34px;border:1px solid var(--line);border-radius:17px;background:var(--surface-2);display:flex;align-items:center;gap:7px;padding:0 14px;color:var(--muted);font-size:13px;white-space:nowrap;overflow:hidden}
.wj-search svg{width:14px;height:14px;flex:0 0 auto}
.wj-login{display:inline-flex;align-items:center;height:28px;padding:0 14px;border-radius:14px;background:#ff8200;color:#fff;font-size:13px;font-weight:600;white-space:nowrap;cursor:default}
.wj-login.md-hot:hover,.wj-login:hover{background:#e87700;color:#fff}
﻿.wj-loginpage{background:#fff;border-radius:8px;padding:24px 30px 18px;box-shadow:0 10px 34px rgba(30,30,50,.08);color:#333}
.wj-login-brandrow{display:flex;align-items:center;gap:8px;margin-bottom:16px}
.wj-login-logo{width:22px;height:22px;border-radius:50%;background:#ff8200;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:12px;line-height:1}
.wj-login-brandrow b{font-size:15px;color:#333}
.wj-login-tabs{display:flex;gap:26px;border-bottom:1px solid #eee;margin-bottom:16px}
.wj-login-tabs span{padding:8px 0;font-size:14px;color:#999;position:relative}
.wj-login-tabs .on{color:#333;font-weight:600}
.wj-login-tabs .on::after{content:'';position:absolute;left:0;right:0;bottom:-1px;height:2px;background:#ff8200}
.wj-login-tabs .off{color:#c3c3c3}
.wj-login-field{position:relative;display:block;border-bottom:1px solid #eee;padding:8px 0;margin-bottom:6px}
.wj-login-field>span{display:block;font-size:10px;color:#bbb;margin-bottom:2px}
.wj-login-field input{width:100%;box-sizing:border-box;border:0;outline:0;background:transparent;font-size:14px;color:#333;padding:3px 0;font-family:inherit}
.wj-pass-row{display:flex;align-items:center;gap:6px}
.wj-pass-row input{flex:1;min-width:0}
.wj-login-pass .wj-login-forgot{right:48px;bottom:9px}
.pw-eye{display:inline-flex;align-items:center;gap:2px;border:0;background:transparent;padding:2px;color:#3d8fdb;font:600 10px/1.2 var(--font);white-space:nowrap;cursor:pointer}
.pw-eye:hover,.pw-eye.is-on{color:#1667b7}
.pw-eye-ico{font-size:11px;line-height:1}
input[type="password"]::-ms-reveal,input[type="password"]::-ms-clear{display:none}
.wj-login-forgot{position:absolute;right:0;bottom:12px;font-style:normal;font-size:11px;color:#4c8fe0}
.wj-login-btn{margin-top:18px;background:#ff8200;color:#fff;text-align:center;padding:10px;border-radius:22px;font-size:15px;font-weight:600}
.wj-login-agree{font-size:10px;color:#9b9b9b;line-height:1.7;margin:10px 0 0}
.wj-login-agree b{color:#4c8fe0;font-weight:400}
.wj-login-back{display:block;text-align:center;margin-top:12px;font-size:11px;color:#9b9b9b}
.wj-login-tip{display:flex;align-items:center;gap:12px;background:#fff7f3;border:1px solid #ffd9c9;border-radius:10px;padding:12px 16px}
.wj-lt-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.wj-lt-text b{font-size:13px;color:#b34b28}
.wj-lt-text span{font-size:11px;color:#b9806c}
.wj-lt-btn{background:#eb7350;color:#fff;font-size:12px;padding:7px 16px;border-radius:16px;white-space:nowrap}
.wj-header .wj-avatar{margin-left:0}
.wj-header-user{display:flex;align-items:center;gap:10px;margin-left:auto}
.wj-user-name{font-size:13px;font-weight:600;color:var(--text);white-space:nowrap}
/* 未登录 / 已登录互斥：hidden 必须真的不占位（否则被 display 规则盖掉） */
[data-weibo-guest][hidden],[data-weibo-authed-only][hidden]{display:none !important}

/* 卡片 */
.wj-card{background:#fff;border:1px solid var(--line);border-radius:var(--radius);box-shadow:0 1px 2px rgba(16,24,40,.04)}

/* 发布框 */
.wj-composer{background:#fff;border:1px solid var(--line);border-radius:var(--radius);padding:16px;box-shadow:0 1px 2px rgba(16,24,40,.04)}
.wj-composer-row{display:flex;gap:12px;align-items:flex-start}
.wj-composer-main{flex:1;min-width:0}
.wj-composer-fake{height:46px;color:var(--muted);font-size:14px;line-height:46px;border:0;background:transparent;overflow:hidden;white-space:nowrap}
.wj-composer-bar{display:flex;align-items:center;gap:20px;margin-top:8px;padding-top:12px;border-top:1px solid var(--line);color:var(--muted);font-size:13px}
.wj-composer-bar .wj-btn{margin-left:auto;height:30px;font-size:12px;padding:0 16px}

/* 帖子 */
.wj-post{padding:16px}
.wj-vis{display:flex;align-items:center;justify-content:space-between;margin:-4px 0 10px;font-size:11px;color:#9096a3;line-height:1.6}
.wj-vis-text{display:inline-flex;align-items:center;gap:4px}
.wj-vis.friends .wj-vis-text{color:#eb7350}
.wj-vis-ico{font-style:normal;font-size:11px}
.wj-vis-fold{color:#c2c7d0;font-size:13px;line-height:1}
.wj-post-head{display:flex;gap:12px;align-items:flex-start}
.wj-post-meta{flex:1;min-width:0}
.wj-user{display:flex;align-items:center;gap:6px;font-size:14px;font-weight:700;line-height:1.4}
.wj-v{display:inline-grid;place-items:center;width:14px;height:14px;border-radius:50%;background:var(--brand);color:#fff;font-size:9px;font-weight:700;flex:0 0 auto}
.wj-time{display:block;color:var(--muted);font-size:12px;margin-top:1px}
.wj-supertopic-line{margin:0 0 6px;line-height:1}
.wj-supertopic{display:inline-flex;align-items:center;height:18px;padding:0 7px;border-radius:9px;background:var(--brand-soft);color:var(--brand-strong);font-size:11px;font-weight:600;line-height:18px;white-space:nowrap;flex:0 0 auto}
.wj-more{margin-left:auto;color:var(--muted);font-size:16px;letter-spacing:2px;line-height:1;flex:0 0 auto}
.wj-post-text{margin:12px 0 0;font-size:15px;line-height:1.72}
.wj-post-body{white-space:pre-wrap;word-break:break-word}
.wj-post-body.is-rich{white-space:normal}
.wj-post-body.is-rich div,.wj-post-body.is-rich p{margin:0}
.wj-post-media{margin-top:12px;border-radius:8px;overflow:hidden;background:#eef0f3}
.wj-at{color:#eb7350;cursor:pointer}
.wj-at:hover{text-decoration:underline}
.md-node a[data-goto]{color:#00a1d6;cursor:pointer;text-decoration:none;border-bottom:1px solid rgba(0,161,214,.45)}
.md-node a[data-goto]:hover{text-decoration:underline}
.md-node .wj-post-body a[data-goto],.md-node .wj-c-text a[data-goto]{color:#eb7350;border-bottom-color:rgba(235,115,80,.45)}
.wj-c-liked{display:inline-block;margin-right:10px;color:#eb7350}
.wj-post-media img{width:100%;height:auto;display:block}
.wj-post-actions{display:flex;align-items:center;gap:28px;margin-top:12px;padding-top:10px;border-top:1px solid var(--line);color:var(--muted);font-size:13px}
/* 转发帖内嵌原帖卡片（只读、无交互） */
.wj-embed{margin-top:12px;border:1px solid #e3e8f0;border-radius:10px;background:#f7f9fc;padding:12px 14px}
.wj-embed-head{display:flex;align-items:center;gap:8px}
.wj-embed-head .wj-avatar{width:28px;height:28px;border-radius:50%}
.wj-embed-user{font-size:13px;font-weight:600;color:#1f5f9e}
.wj-embed-time{margin-left:auto;font-size:11px;color:#8a94a2}
.wj-embed-topic{margin-top:8px;font-size:12px;color:#eb7350}
.wj-embed-body{margin-top:8px;font-size:14px;line-height:1.7;color:#333;word-break:break-word}
.wj-embed-media{margin-top:10px;border-radius:8px;overflow:hidden;background:#eef0f3;display:grid;grid-template-columns:1fr;gap:2px}
.wj-embed-media img{display:block;width:100%;height:auto}
.wj-embed-media.is-multi{grid-template-columns:repeat(3,1fr)}
.wj-embed-media.is-multi img{aspect-ratio:1/1;object-fit:cover;height:auto}
.wj-embed-video{position:relative;display:flex;align-items:center;justify-content:center;background:#000;aspect-ratio:16/9}
.wj-embed-video img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.55;aspect-ratio:auto}
.wj-embed-play{position:relative;z-index:1;width:52px;height:52px;border-radius:50%;background:rgba(255,255,255,.15);border:1.5px solid rgba(255,255,255,.8)}
.wj-embed-play:before{content:"";position:absolute;left:20px;top:15px;border-top:11px solid transparent;border-bottom:11px solid transparent;border-left:17px solid #fff}
.wj-embed-dur{position:absolute;right:10px;bottom:8px;z-index:1;color:#fff;font-size:11px}
.wj-act{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.wj-act svg{width:15px;height:15px}
.wj-act-locked{color:#c2c7d0;cursor:not-allowed}
.wj-post-panel{border-top:1px solid var(--line);margin-top:8px;padding-top:4px}
.wj-panel-title{display:flex;align-items:center;gap:6px;padding:6px 0 2px;font-size:14px;font-weight:700}
.wj-panel-title b{color:var(--brand);font-size:12px}
.wj-panel-hot{font-size:11px;line-height:16px;color:#8a94a6;font-weight:400;border:1px solid var(--line);border-radius:4px;padding:0 5px;background:#f7f8fa;white-space:nowrap}
.wj-post-panel .wj-comment:first-of-type{border-top:0}

/* 评论 */
.wj-comments{padding:16px}
.wj-c-title{display:flex;align-items:center;gap:7px;margin:0 0 4px;font-size:15px;font-weight:700;line-height:1.5}
.wj-c-title b{color:var(--brand);font-size:13px;font-weight:700}
.wj-comment{display:flex;gap:12px;padding:12px 0;border-top:1px solid var(--line)}
.wj-c-title + .wj-comment{border-top:0;padding-top:8px}
.wj-c-body{flex:1;min-width:0}
.wj-c-head{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.wj-c-name{font-size:13px;font-weight:700}
.wj-c-time{color:var(--muted);font-size:11px}
.wj-c-text{margin:3px 0 0;color:var(--text-2);font-size:14px;line-height:1.65;white-space:pre-wrap;word-break:break-word}
.wj-c-text.is-rich{white-space:normal}
.wj-c-text.is-rich div,.wj-c-text.is-rich p{margin:0}
.wj-c-foot{margin-top:5px;color:var(--muted);font-size:11px}
.wj-c-foot b{font-weight:400}

/* 热搜 */
.wj-trending{padding:16px}
.wj-t-title{display:flex;align-items:center;justify-content:space-between;font-size:14px;font-weight:700;margin-bottom:2px}
.wj-t-title span{font-size:12px;font-weight:400;color:var(--muted)}
.wj-t-list{list-style:none;margin:0;padding:0;counter-reset:wjt}
.wj-t-list li{counter-increment:wjt;display:flex;align-items:baseline;gap:8px;padding:7px 0;font-size:13px;line-height:1.4}
.wj-t-list li::before{content:counter(wjt);flex:0 0 14px;width:14px;color:var(--muted);font-size:12px;font-variant-numeric:tabular-nums}
.wj-t-list li:nth-child(-n+3)::before{color:var(--hot);font-weight:700}
.wj-t-tag{color:var(--text-2);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wj-t-hot{margin-left:auto;color:var(--muted);font-size:11px;white-space:nowrap}
.wj-t-badge{display:inline-block;margin-left:4px;padding:0 3px;border-radius:3px;background:var(--hot);color:#fff;font-size:10px;line-height:14px;vertical-align:1px}

/* 左侧导航 */
.wj-sidenav{padding:6px;display:flex;flex-direction:column;gap:2px}
.wj-sidenav-item{display:flex;align-items:center;gap:8px;padding:8px;border-radius:7px;font-size:12.5px;color:var(--text);cursor:default}
.wj-sidenav-item.on{background:var(--brand-soft);color:var(--brand-strong);font-weight:700}
.wj-sidenav-item em{margin-left:auto;font-size:11px;color:var(--muted);font-style:normal}

/* 信息流标签 */
.wj-feedtabs{display:flex;align-items:center;gap:22px;padding:0 16px;height:44px;overflow:hidden}
.wj-feedtab{position:relative;padding:12px 0;font-size:13px;color:var(--text-2);white-space:nowrap}
.wj-feedtab.on{color:var(--text);font-weight:700}
.wj-feedtab.on::after{content:"";position:absolute;left:50%;transform:translateX(-50%);bottom:7px;width:18px;height:2px;border-radius:2px;background:var(--brand)}

/* 个人主页头部 */
.wj-profile{overflow:hidden}
.wj-profile-cover{height:150px;background-size:cover;background-position:center}
.wj-profile-main{padding:0 24px;position:relative}
.wj-profile-tools{position:absolute;right:24px;top:12px}
.wj-profile-logout{display:inline-flex;align-items:center;height:26px;padding:0 12px;border:1px solid var(--line);border-radius:13px;background:#fff;color:var(--text-2);font-size:12px;line-height:1;white-space:nowrap}
.wj-profile-logout[hidden]{display:none}
.wj-profile-avatar{width:76px;height:76px;border:4px solid #fff;margin-top:-38px;box-shadow:0 2px 8px rgba(0,0,0,.08)}
.wj-profile-name{display:flex;align-items:center;gap:7px;margin-top:7px;font-size:20px;font-weight:800}
.wj-profile-bio{margin:5px 0 3px;color:var(--text-2);font-size:13px;line-height:1.6}
.wj-profile-meta{color:var(--muted);font-size:12px}
.wj-profile-stats{display:flex;gap:22px;margin-top:12px;color:var(--text-2);font-size:13px}
.wj-profile-stats b{color:var(--text);font-size:14px}
.wj-profile-tabs{display:flex;align-items:center;gap:24px;margin-top:16px;border-bottom:1px solid var(--line);min-height:46px}
.wj-profile-tablist{display:flex;align-items:center;gap:24px}
.wj-profile-tab{position:relative;padding:13px 0;font-size:14px;color:var(--text-2);white-space:nowrap}
.wj-profile-tab.on{color:var(--text);font-weight:700}
.wj-profile-tab.on::after{content:"";position:absolute;left:50%;transform:translateX(-50%);bottom:-1px;width:24px;height:2px;background:var(--brand)}
.wj-profile-search{margin-left:auto;display:flex;align-items:center;gap:6px;height:28px;padding:0 12px;border:1px solid var(--line);border-radius:14px;color:var(--muted);font-size:12px;background:var(--surface-2);white-space:nowrap}
.wj-profile-search svg{width:13px;height:13px}

/* 感兴趣的人 */
.wj-people{padding:16px}
.wj-people-title{display:flex;justify-content:space-between;align-items:center;font-size:14px;font-weight:700;margin-bottom:6px}
.wj-people-title span{font-size:11px;color:var(--muted);font-weight:400}
.wj-person-row{display:flex;align-items:center;gap:9px;padding:8px 0}
.wj-person-info{flex:1;min-width:0}
.wj-person-info strong{display:block;font-size:13px;font-weight:600}
.wj-person-info span{display:block;color:var(--muted);font-size:11px;margin-top:1px}
.wj-follow{flex:0 0 auto;padding:3px 8px;border:1px solid var(--brand);border-radius:12px;color:var(--brand);font-size:11px}

/* 热搜词条头 */
.wj-topic{padding:22px 24px}
.wj-topic-kicker{color:var(--hot);font-size:12px;font-weight:700;letter-spacing:.08em}
.wj-topic-tag{margin:6px 0 4px;font-size:30px;line-height:1.2;font-weight:800;letter-spacing:.01em}
.wj-topic-heat{color:var(--muted);font-size:12px}
.wj-topic-desc{margin:14px 0 0;color:var(--text-2);font-size:14px;line-height:1.7}

/* 超话头 */
.wj-supertopic-head{padding:20px 24px}
.wj-st-kicker{color:var(--brand-strong);font-size:12px;font-weight:700;letter-spacing:.08em}
.wj-st-main{display:flex;align-items:center;gap:12px;margin-top:6px;flex-wrap:wrap}
.wj-st-name{margin:0;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:.01em}
.wj-st-stats{color:var(--muted);font-size:12px}
.wj-st-follow{margin-left:auto;display:inline-flex;align-items:center;height:30px;padding:0 15px;border-radius:15px;background:var(--brand);color:#fff;font-size:12px;font-weight:600;white-space:nowrap}
.wj-st-intro{margin:10px 0 0;color:var(--text-2);font-size:13px;line-height:1.7}

/* 文本 / 图片 / 按钮 */
.wj-text{white-space:pre-wrap;word-break:break-word}
[data-lightbox-src]{cursor:zoom-in}
.wj-figure{margin:0}
.wj-figure img{width:100%;display:block;background:#eef0f3}
.wj-figure figcaption{text-align:center;font-size:12px;color:var(--muted);margin-top:6px}
.wj-btn{display:inline-flex;align-items:center;justify-content:center;height:34px;padding:0 18px;border-radius:17px;font-size:13px;font-weight:600;white-space:nowrap;background:var(--brand);color:#fff;border:1px solid transparent;line-height:1;text-decoration:none}
.wj-btn.ghost{background:#fff;border-color:var(--line);color:var(--text-2)}
.wj-btn.link{background:transparent;border-color:transparent;color:var(--link);padding:0;height:auto}
.wj-btn:hover{text-decoration:none}
.wj-btn.primary:hover{background:var(--brand-strong)}
.wj-btn.ghost:hover{border-color:var(--brand);color:var(--brand)}
.wj-btn.link:hover{color:var(--brand-strong)}

/* ================= 噼哩噼哩（bili） ================= */
.bl-header{width:100%;background:#fff;border-bottom:1px solid var(--bl-line)}
.bl-header-in{height:56px;display:flex;align-items:center;gap:14px;padding:0 16px}
.bl-logo{display:flex;align-items:center;gap:6px;font-weight:800;font-size:16px;color:var(--bl-pink);white-space:nowrap}
.bl-logo-mark{width:26px;height:26px;border-radius:8px;background:var(--bl-pink);color:#fff;display:grid;place-items:center;font-size:13px}
.bl-nav{display:flex;align-items:center;gap:12px;font-size:12px;color:var(--bl-text);white-space:nowrap}
.bl-search{flex:1;max-width:270px;height:32px;border-radius:16px;background:var(--bl-bg);border:1px solid var(--bl-line);display:flex;align-items:center;gap:6px;padding:0 12px;color:var(--bl-muted);font-size:12px;white-space:nowrap;overflow:hidden}
.bl-search svg{width:13px;height:13px;flex:0 0 auto}
.bl-tools{display:flex;align-items:center;gap:10px;font-size:11px;color:var(--bl-sub);white-space:nowrap}
.bl-upload{height:30px;padding:0 12px;border-radius:15px;background:var(--bl-pink);color:#fff;font-size:12px;display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
.bl-upload svg{width:12px;height:12px}
.bl-avatar{width:38px;height:38px;border-radius:50%;object-fit:cover;background:#eef0f3}
.bl-avatar.sm{width:30px;height:30px}

.bl-space{background:#fff;border-radius:10px;overflow:hidden;border:1px solid var(--bl-line)}
.bl-space-banner{height:160px;background-size:cover;background-position:center}
.bl-space-body{display:flex;gap:14px;padding:0 18px;align-items:flex-start}
.bl-space-avatar{width:78px;height:78px;border-radius:50%;border:3px solid #fff;margin-top:-40px;object-fit:cover;background:#eef0f3}
.bl-space-info{flex:1;min-width:0;padding-top:8px}
.bl-space-name{display:flex;align-items:center;gap:8px;font-size:18px;font-weight:800}
.bl-level{font-size:10px;font-weight:700;color:#fff;background:var(--bl-pink);border-radius:3px;padding:1px 4px}
.bl-badge{font-size:10px;color:var(--bl-pink);border:1px solid var(--bl-pink);border-radius:3px;padding:1px 5px}
.bl-space-sign{color:var(--bl-sub);font-size:12px;line-height:1.6;margin-top:4px;white-space:pre-wrap}
.bl-space-btns{display:flex;gap:8px;padding-top:10px}
.bl-btn-pink{height:30px;padding:0 14px;border-radius:15px;background:var(--bl-pink);color:#fff;font-size:12px;display:inline-flex;align-items:center;white-space:nowrap}
.bl-btn-ghost{height:30px;padding:0 14px;border-radius:15px;border:1px solid var(--bl-line);color:var(--bl-sub);font-size:12px;display:inline-flex;align-items:center;background:#fff;white-space:nowrap}
.bl-space-stats{display:flex;gap:22px;padding:10px 18px;border-top:1px solid var(--bl-line);margin-top:10px;font-size:12px;color:var(--bl-sub)}
.bl-space-stats b{color:var(--bl-text);font-weight:600}

.bl-tabs{display:flex;align-items:center;gap:20px;padding:0 16px;height:44px;background:#fff;border-bottom:1px solid var(--bl-line)}
.bl-tab{position:relative;padding:13px 0;font-size:13px;color:var(--bl-sub);display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
.bl-tab em{font-style:normal;color:var(--bl-muted);font-size:11px}
.bl-tab.on{color:var(--bl-text);font-weight:700}
.bl-tab.on::after{content:"";position:absolute;left:50%;transform:translateX(-50%);bottom:5px;width:22px;height:2px;background:var(--bl-pink);border-radius:2px}
.bl-tab-search{margin-left:auto;display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 12px;border-radius:14px;background:var(--bl-bg);color:var(--bl-muted);font-size:11px;white-space:nowrap}
.bl-tab-search svg{width:12px;height:12px}

.bl-card{background:#fff;border:1px solid var(--bl-line);border-radius:10px}
.bl-cover{position:relative;border-radius:8px;overflow:hidden;background:#eef0f3}
.bl-cover img{display:block;width:100%;aspect-ratio:16/10;object-fit:cover}
.bl-dur{position:absolute;right:6px;bottom:6px;background:rgba(0,0,0,.62);color:#fff;font-size:10px;border-radius:3px;padding:0 4px;line-height:15px;z-index:1}
.bl-vstat{position:absolute;left:6px;bottom:6px;color:#fff;font-size:10px;background:rgba(0,0,0,.42);border-radius:3px;padding:0 4px;line-height:15px}
.bl-coop{position:absolute;right:6px;top:6px;background:var(--bl-pink);color:#fff;font-size:10px;border-radius:3px;padding:0 4px;line-height:15px;z-index:1}

.bl-pin{display:flex;gap:16px;padding:14px;align-items:flex-start}
.bl-pin-cover{width:300px;flex:0 0 auto}
.bl-pin-info{flex:1;min-width:0;padding-top:2px}
.bl-pin-title{font-size:15px;font-weight:700;line-height:1.5;color:var(--bl-text)}
.bl-pin-desc{margin-top:8px;color:var(--bl-sub);font-size:12px;line-height:1.7;white-space:pre-wrap;max-height:44px;overflow:hidden}
.bl-meta{display:flex;gap:14px;color:var(--bl-muted);font-size:11px;margin-top:10px}
.bl-meta b{color:var(--bl-sub);font-weight:400}

.bl-section{background:#fff;border:1px solid var(--bl-line);border-radius:10px;padding:14px 16px}
.bl-section-head{display:flex;align-items:baseline;gap:8px;margin-bottom:10px;font-size:15px;font-weight:700}
.bl-section-sub{font-size:11px;color:var(--bl-muted);font-weight:400}
.bl-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.bl-vcard{min-width:0}
.bl-vtitle{margin-top:6px;font-size:12px;line-height:1.45;color:var(--bl-text);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
.bl-vmeta{display:flex;justify-content:space-between;gap:8px;margin-top:4px;font-size:10.5px;color:var(--bl-muted);white-space:nowrap;overflow:hidden}

.bl-collection{padding:14px 16px}
.bl-col-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
.bl-col-head b{font-size:15px}
.bl-col-head em{font-style:normal;color:var(--bl-muted);font-size:12px;margin-left:4px}
.bl-col-btns{display:flex;gap:8px}
.bl-col-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}

.bl-side{display:flex;flex-direction:column;gap:12px}
.bl-side-card{background:#fff;border:1px solid var(--bl-line);border-radius:10px;padding:12px 14px}
.bl-side-title{font-size:12px;font-weight:700;color:var(--bl-text);margin-bottom:6px}
.bl-side-row{display:flex;justify-content:space-between;font-size:11.5px;color:var(--bl-muted);padding:3px 0}
.bl-side-row span{color:var(--bl-sub)}
.bl-side-text{font-size:11.5px;color:var(--bl-sub);line-height:1.65;white-space:pre-wrap}
.bl-link{color:var(--bl-blue);font-size:11.5px;display:inline-block;margin-top:4px}

.bl-filter{background:#fff;border:1px solid var(--bl-line);border-radius:10px;padding:6px}
.bl-filter-item{display:block;padding:7px 9px;border-radius:6px;font-size:12px;color:var(--bl-sub)}
.bl-filter-item.on{background:#fff0f4;color:var(--bl-pink);font-weight:700}

.bl-dyn{padding:14px 16px}
.bl-dyn-head{display:flex;gap:10px;align-items:center}
.bl-dyn-meta{display:flex;flex-direction:column}
.bl-dyn-meta b{font-size:13px}
.bl-dyn-meta span{font-size:11px;color:var(--bl-muted)}
.bl-dyn-text{margin-top:10px;font-size:13.5px;line-height:1.7;white-space:pre-wrap;word-break:break-word}
.bl-dyn-text.is-rich{white-space:normal}
.bl-dyn-text.is-rich div,.bl-dyn-text.is-rich p{margin:0}
.bl-dyn-media{margin-top:10px;border-radius:8px;overflow:hidden}
.bl-dyn-media img{display:block;width:100%;height:auto}
.bl-dyn-actions{display:flex;gap:26px;margin-top:10px;padding-top:9px;border-top:1px solid var(--bl-line);font-size:12px;color:var(--bl-muted)}
.bl-act b{font-weight:400}
.bl-panel{border-top:1px solid var(--bl-line);margin-top:8px;padding-top:4px}
.bl-panel-title{font-size:12px;font-weight:700;color:var(--bl-sub);padding:5px 0 2px}
.bl-panel-title b{color:var(--bl-pink);font-size:11px}
.bl-panel-hot{font-size:10px;color:var(--bl-muted);font-weight:400;border:1px solid var(--line);border-radius:4px;padding:0 4px;margin-left:4px;white-space:nowrap}
.bl-row{display:flex;gap:9px;padding:8px 0;border-top:1px solid var(--bl-line)}
.bl-panel-title + .bl-row{border-top:0}
.bl-row-body{flex:1;min-width:0}
.bl-row-head{display:flex;gap:8px;align-items:baseline}
.bl-row-head b{font-size:11.5px}
.bl-row-head span{font-size:10px;color:var(--bl-muted)}
.bl-row-text{font-size:12px;color:var(--bl-sub);line-height:1.6;white-space:pre-wrap}
.bl-row-text.is-rich{white-space:normal}
.bl-row-text.is-rich div,.bl-row-text.is-rich p{margin:0}
.bl-row-foot{font-size:10px;color:var(--bl-muted);margin-top:3px}

.bl-vinfo{background:#fff;border:1px solid var(--bl-line);border-radius:10px;padding:14px 16px}
.bl-vinfo-title{margin:0 0 8px;font-size:17px;line-height:1.45;font-weight:700;color:var(--bl-text)}
.bl-vinfo-meta{display:flex;gap:16px;font-size:11.5px;color:var(--bl-muted);flex-wrap:wrap}
.bl-vinfo-meta b{color:var(--bl-sub);font-weight:400}
.bl-vinfo-note{color:var(--bl-muted)}
.bl-player{background:#0b0c0f;border-radius:10px;overflow:hidden}
.bl-player-stage{position:relative;aspect-ratio:16/9;display:flex;align-items:center;justify-content:center}
.bl-player-btn{width:56px;height:56px;border-radius:50%;background:rgba(255,255,255,.12);border:1.5px solid rgba(255,255,255,.75);display:flex;align-items:center;justify-content:center;color:#fff}
.bl-player-btn svg{width:26px;height:26px}
.bl-player-bar{display:flex;align-items:center;gap:14px;height:38px;padding:0 14px;color:#c9ccd4;font-size:11px;background:rgba(0,0,0,.35)}
.bl-player-play{display:inline-flex}
.bl-player-play svg{width:14px;height:14px}
.bl-player-spacer{flex:1}
.bl-actions{display:flex;align-items:center;gap:24px;background:#fff;border:1px solid var(--bl-line);border-radius:10px;padding:10px 16px}
.bl-action{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--bl-sub);white-space:nowrap}
.bl-action-ico{display:inline-flex;width:18px;height:18px;color:var(--bl-sub)}
.bl-action-ico svg{width:18px;height:18px}
.bl-action b{font-weight:600;color:var(--bl-text)}
.bl-danmaku{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid var(--bl-line);border-radius:10px;padding:8px 12px;font-size:12px}
.bl-dm-ico{display:inline-flex;color:var(--bl-sub)}
.bl-dm-ico svg{width:16px;height:16px}
.bl-dm-input{flex:1;color:var(--bl-muted);background:var(--bl-bg);border-radius:14px;height:28px;line-height:28px;padding:0 12px;overflow:hidden;white-space:nowrap}
.bl-dm-eti{color:var(--bl-muted);font-size:11px;white-space:nowrap}
.bl-dm-send{background:var(--bl-blue);color:#fff;border-radius:5px;padding:4px 14px;font-size:12px;white-space:nowrap}

.bl-team-head{font-size:12px;color:var(--bl-sub);margin-bottom:10px}
.bl-team-head b{color:var(--bl-pink)}
.bl-team-list{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
.bl-team-item{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:11px;text-align:center}
.bl-team-item b{font-size:11px;color:var(--bl-text)}
.bl-team-item span{font-size:10px;color:var(--bl-muted)}

.bl-comments{background:#fff;border:1px solid var(--bl-line);border-radius:10px;padding:14px 16px}
.bl-c-head{display:flex;align-items:baseline;gap:14px;font-size:14px;font-weight:700}
.bl-c-head em{font-style:normal;color:var(--bl-muted);font-size:12px;font-weight:400}
.bl-c-hot{font-size:10px;color:var(--bl-muted);font-weight:400;border:1px solid var(--line);border-radius:4px;padding:0 4px;white-space:nowrap}
.bl-c-sort{font-size:11px;color:var(--bl-muted);font-weight:400}
.bl-c-input{margin-top:10px;background:var(--bl-bg);color:var(--bl-muted);border-radius:8px;padding:9px 12px;font-size:12px}
.bl-comment{display:flex;gap:10px;padding:12px 0;border-bottom:1px solid var(--bl-line)}
.bl-comment:last-child{border-bottom:0}
.bl-c-body{flex:1;min-width:0}
.bl-c-meta{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.bl-c-meta b{font-size:12px;color:var(--bl-text)}
.bl-level{font-size:9px;color:#fff;background:var(--bl-muted);border-radius:3px;padding:1px 4px;font-weight:700}
.bl-pin-badge{font-size:9px;color:var(--bl-pink);border:1px solid var(--bl-pink);border-radius:3px;padding:0 4px}
.bl-replies{margin-top:8px;background:#f6f7f9;border-radius:6px;padding:7px 10px}
.bl-reply{font-size:12px;line-height:1.75;color:#61666d}
.bl-reply b{color:#00a1d6;font-weight:600;margin-right:6px}
.bl-c-text{margin-top:4px;font-size:12.5px;line-height:1.7;color:var(--bl-text);white-space:pre-wrap;word-break:break-word}
.bl-c-text.is-rich{white-space:normal}
.bl-c-text.is-rich div,.bl-c-text.is-rich p{margin:0}
.bl-c-img{margin-top:6px;max-width:180px;border-radius:6px;overflow:hidden}
.bl-c-img img{display:block;width:100%}
.bl-c-foot{display:flex;gap:14px;font-size:10.5px;color:var(--bl-muted);margin-top:5px}
.bl-c-more{margin-top:5px;color:var(--bl-blue);font-size:10.5px;display:inline-block}
.bl-c-replies{margin-top:6px;background:var(--bl-bg);border-radius:6px;padding:6px 10px}
.bl-c-reply{display:flex;gap:6px;font-size:11px;line-height:1.7;color:var(--bl-sub)}
.bl-c-reply b{color:var(--bl-blue);font-weight:600}
.bl-c-reply-text{min-width:0}
.bl-c-reply-text.is-rich{white-space:normal}
.bl-c-reply-text.is-rich div,.bl-c-reply-text.is-rich p{margin:0}

.bl-sv{display:flex;flex-direction:column}
.bl-sv-item{display:flex;gap:8px;padding:6px 0}
.bl-sv-cover{position:relative;width:112px;flex:0 0 auto;border-radius:6px;overflow:hidden;background:#eef0f3}
.bl-sv-cover img{display:block;width:100%;aspect-ratio:16/10;object-fit:cover}
.bl-sv-cover .bl-dur{right:4px;bottom:4px;font-size:9px}
.bl-sv-body{flex:1;min-width:0}
.bl-sv-title{font-size:11.5px;line-height:1.45;color:var(--bl-text);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}

/* ================= 论坛（forum） ================= */
.fm-header{background:#0f6b5c;color:#fff;border-radius:3px 3px 0 0;overflow:hidden}
.fm-header-top{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 18px 10px}
.fm-brand{display:flex;align-items:center;gap:10px;min-width:0}
.fm-brand-mark{width:46px;height:46px;border-radius:5px;background:#f6f1e2;color:#0f6b5c;font-size:26px;font-weight:800;display:flex;align-items:center;justify-content:center;font-family:"STKaiti","KaiTi",serif}
.fm-brand b{font-family:"STKaiti","KaiTi",serif;font-size:27px;letter-spacing:2px}
.fm-brand em{font-style:normal;font-size:10.5px;opacity:.7;margin-left:4px;white-space:nowrap}
.fm-login{display:flex;align-items:center;gap:6px;background:rgba(255,255,255,.10);padding:7px 9px;border-radius:3px}
.fm-login-field{display:flex;align-items:center;gap:4px;background:#fff;border-radius:2px;padding:2px 6px}
.fm-login-field label{font-size:10px;color:#5c6b66;white-space:nowrap}
.fm-login-field input{border:0;outline:0;width:92px;font-size:11px;color:#233;padding:3px 2px;background:transparent}
.fm-pass-field input{width:68px}
.fm-pass-field .pw-eye{color:#21796b;font-size:9.5px;padding:1px}
.fm-login-btn{background:#e9c46a;color:#4a3510;font-size:12px;font-weight:700;padding:6px 14px;border-radius:2px;white-space:nowrap}
.fm-register{font-size:10.5px;color:#e9f5f1;text-decoration:underline;white-space:nowrap}
.fm-nav{display:flex;align-items:center;background:#0a594d;padding:0 18px}
.fm-nav-in{display:flex;flex:1;min-width:0}
.fm-nav-item{padding:9px 14px;font-size:12.5px;color:#d8ece7;border-left:1px solid rgba(255,255,255,.08);white-space:nowrap}
.fm-nav-item.on{background:#e9c46a;color:#3d2c08;font-weight:700}
.fm-nav-right{font-size:10.5px;color:#bfe0d8;white-space:nowrap}

.fm-card{background:#fff;border:1px solid #d8ded9;border-radius:3px;padding:14px 16px}
.fm-card-title{display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:2px solid #0f6b5c;padding-bottom:8px;margin-bottom:10px;font-size:14px;font-weight:700;color:#243530}
.fm-card-title em{font-style:normal;font-size:10.5px;color:#8b958f;font-weight:400}
.fm-card-title .fm-more{font-size:11px;color:#0f6b5c;font-weight:400}

.fm-notice{display:flex;gap:16px;background:linear-gradient(90deg,#fff9ec,#fff);border-color:#e5d7b8}
.fm-notice-side{flex:0 0 92px;border-right:1px dashed #e0d3b4;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px}
.fm-notice-label{background:#c0392b;color:#fff;font-size:12px;font-weight:700;padding:3px 10px;border-radius:2px;letter-spacing:1px;white-space:nowrap}
.fm-notice-date{font-size:10.5px;color:#9b8a67}
.fm-notice-main{flex:1;min-width:0}
.fm-notice-main h3{margin:0 0 6px;font-size:16px;color:#3a2f1b;line-height:1.45}
.fm-notice-main p{margin:0 0 8px;font-size:12px;line-height:1.7;color:#6f644e;white-space:pre-wrap}
.fm-more{font-size:11.5px;color:#c0392b;white-space:nowrap}

.fm-board-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px 14px}
.fm-board{display:flex;align-items:center;gap:10px;padding:10px;border:1px solid #e2e7e3;border-radius:3px;background:#fbfcfb}
.fm-board:hover{border-color:#9cc4b9;background:#f4faf8}
.fm-board-icon{width:34px;height:34px;flex:0 0 auto;border-radius:4px;background:#0f6b5c;color:#fff;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:700}
.fm-board-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.fm-board-body b{font-size:12.5px;color:#22332e}
.fm-board-body span{font-size:10.5px;color:#8b968f;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fm-board-today{font-size:10px;color:#9aa49e;white-space:nowrap}
.fm-board-today b{color:#c0392b}

.fm-link-list{display:flex;flex-direction:column;gap:9px}
.fm-link-row{display:flex;flex-direction:column;gap:3px;padding-bottom:8px;border-bottom:1px dotted #e2e7e3}
.fm-link-row:last-child{border-bottom:0;padding-bottom:0}
.fm-link-row b{font-size:12px;line-height:1.5;color:#243530;font-weight:500;word-break:break-word}
.fm-link-row.slim b{font-size:11.5px}
.fm-link-meta{display:flex;align-items:center;gap:6px;font-size:10px;color:#98a29c;min-width:0}
.fm-link-meta em{font-style:normal;margin-left:auto;white-space:nowrap}

.fm-tag{display:inline-block;font-size:9.5px;line-height:1.5;padding:0 5px;border-radius:2px;border:1px solid currentColor;white-space:nowrap}
.fm-tag-new{color:#c0392b;background:#fdf0ee}
.fm-tag-hot{color:#d97706;background:#fff8ec}
.fm-tag-love{color:#c2255c;background:#fff0f5}
.fm-tag-trade{color:#1a7f5a;background:#eefaf4}
.fm-tag-ask{color:#1a6fb5;background:#eef5fd}

.fm-crumbs{display:flex;align-items:center;gap:6px;font-size:11.5px;color:#8b968f;padding:2px 0}
.fm-crumb{color:#0f6b5c}
.fm-crumbs em{font-style:normal;color:#b5bdb8}

.fm-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:10px;border-bottom:1px solid #e2e7e3}
.fm-filter{display:flex;align-items:center;gap:6px;font-size:11px;color:#6b7671}
.fm-filter-select{font-size:11.5px;padding:4px 6px;border:1px solid #cfd8d3;border-radius:2px;background:#fff;color:#243530;outline:none}
.fm-sorts{display:flex;gap:4px;font-size:11.5px}
.fm-sort{padding:4px 10px;border:1px solid #d8ded9;border-radius:2px;color:#5d6a64;background:#f7f9f8}
.fm-sort.on{background:#0f6b5c;border-color:#0f6b5c;color:#fff;font-weight:700}
.fm-topic-head,.fm-topic{display:grid;grid-template-columns:36px minmax(0,1fr) 74px 78px 100px;gap:8px;align-items:center}
.fm-topic-head{font-size:10.5px;color:#98a29c;padding:8px 4px;border-bottom:1px solid #e2e7e3}
.fm-topic{padding:9px 4px;border-bottom:1px dotted #e6ebe7;font-size:11.5px;color:#4e5a54}
.fm-topic[hidden]{display:none}
.fm-topic-empty[hidden]{display:none}
.fm-topic:hover{background:#f6faf8}
.fm-topic-icon{width:22px;height:22px;border-radius:2px;background:#e8efec;color:#0f6b5c;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700}
.fm-topic-title{display:flex;align-items:center;gap:6px;min-width:0}
.fm-topic-title b{font-weight:500;color:#22332e;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fm-topic-pages{font-style:normal;font-size:10px;color:#8b968f;white-space:nowrap}
.fm-link-mark{font-size:10px;color:#0f6b5c;font-weight:700;flex:0 0 auto}
.fm-topic-author{color:#5d6a64;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fm-topic-stats b{color:#c0392b;font-weight:600}
.fm-topic-stats em{font-style:normal;color:#b5bdb8;margin:0 2px}
.fm-topic-last{display:flex;flex-direction:column;font-size:10px;color:#8b968f;line-height:1.4;min-width:0}
.fm-topic-last b{font-weight:400;color:#5d6a64;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fm-topic-last em{font-style:normal;white-space:nowrap}
.fm-topic-empty{padding:18px;text-align:center;color:#98a29c;font-size:12px}
.fm-pager{display:flex;align-items:center;justify-content:flex-end;gap:4px;padding-top:10px;font-size:11px;color:#6b7671}
.fm-pager-info{margin-right:auto;color:#98a29c}
.fm-page{min-width:22px;height:22px;padding:0 6px;border:1px solid #d8ded9;border-radius:2px;display:flex;align-items:center;justify-content:center;background:#fff}
.fm-page.next{padding:0 10px}

.fm-thread-title-wrap{padding:14px 16px;background:#fff;border:1px solid #d8ded9;border-left:4px solid #0f6b5c;border-radius:3px}
.fm-thread-title{margin:0;font-size:18px;line-height:1.5;color:#22332e}
.fm-thread-meta{margin-top:6px;font-size:10.5px;color:#98a29c}
.fm-threadbar{display:flex;align-items:center;gap:10px}
.fm-threadbar-right{margin-left:auto;display:flex;align-items:center;gap:6px}
.fm-btn{display:inline-flex;align-items:center;gap:4px;padding:7px 16px;border-radius:2px;font-size:12px;white-space:nowrap}
.fm-btn.primary{background:#0f6b5c;color:#fff;font-weight:700}
.fm-btn.ghost{background:#fff;border:1px solid #d0d8d3;color:#4e5a54}
.fm-pageinfo{font-size:11px;color:#8b968f;white-space:nowrap}

.fm-floor{display:flex;gap:14px;padding:16px}
.fm-floor-side{flex:0 0 86px;display:flex;flex-direction:column;align-items:center;gap:5px;padding-right:12px;border-right:1px dotted #e2e7e3}
.fm-floor-side .fm-avatar{width:52px;height:52px;border-radius:3px;object-fit:cover}
.fm-floor-side b{font-size:12px;color:#22332e;text-align:center;word-break:break-all}
.fm-level{font-size:9.5px;color:#8b968f}
.fm-host-badge{font-size:9px;color:#fff;background:#c0392b;border-radius:2px;padding:1px 5px}
.fm-floor-main{flex:1;min-width:0}
.fm-floor-head{display:flex;align-items:center;justify-content:space-between;color:#98a29c;font-size:10.5px}
.fm-floor-no{font-weight:700;color:#0f6b5c;font-size:11.5px}
.fm-floor-text{margin-top:10px;font-size:13px;line-height:1.85;color:#2b3330;white-space:pre-wrap;word-break:break-word}
.fm-floor-quote{margin-top:8px;padding:8px 10px;background:#f5f7f6;border-left:3px solid #cfd8d3;color:#6b7671;font-size:11.5px;line-height:1.7;white-space:pre-wrap}
.fm-floor-sign{margin-top:12px;padding-top:8px;border-top:1px dotted #e2e7e3;font-size:10.5px;color:#9aa49e}
.fm-floor-actions{display:flex;gap:14px;margin-top:6px;font-size:11px;color:#0f6b5c}

.fm-reply{padding:0;overflow:hidden}
.fm-reply-toolbar{display:flex;align-items:center;gap:10px;padding:7px 10px;background:#f5f7f6;border-bottom:1px solid #dfe5e1;font-size:12px;color:#5d6a64}
.fm-reply-toolbar b{font-weight:800}
.fm-reply-toolbar .fm-adv{margin-left:auto;font-size:11px;color:#8b968f}
.fm-reply-input{min-height:96px;background:#fff;padding:12px;font-size:12px;color:#98a29c}
.fm-reply-foot{display:flex;align-items:center;gap:8px;padding:10px 12px;font-size:11px;color:#8b968f;border-top:1px solid #dfe5e1;background:#fbfcfb}
.fm-reply-hint b{color:#0f6b5c;font-weight:500}
.fm-reply-submit{margin-left:auto;background:#0f6b5c;color:#fff;font-weight:700;font-size:12px;padding:7px 18px;border-radius:2px}

.fm-side{display:flex;flex-direction:column;gap:16px}
.fm-side-card{padding:12px}
.fm-mod{display:flex;align-items:center;gap:8px;font-size:11px;color:#5d6a64}
.fm-mod-avatar{width:32px;height:32px;border-radius:3px;background:#0f6b5c;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700}
.fm-mod b{font-size:12px;color:#22332e}
.fm-mod em{font-style:normal;margin-left:auto;color:#8b968f;font-size:10px}

/* 登录门禁（只在导出/试玩里出现） */
.md-forum-gate{position:absolute;left:50%;transform:translateX(-50%);width:600px;background:#fff;border:1px solid #d8ded9;border-top:4px solid #0f6b5c;border-radius:3px;padding:36px 24px;text-align:center;box-shadow:0 8px 24px rgba(20,40,32,.08);z-index:5}
.md-forum-gate b{display:block;font-size:17px;color:#22332e;margin-bottom:8px}
.md-forum-gate span{font-size:12px;color:#7c8781}

/* ================= OO（oo） ================= */
.oo-login{background:#fff;border-radius:14px;padding:34px 36px 26px;box-shadow:0 18px 48px rgba(40,90,150,.18);font-size:13px}
.oo-login-brand{text-align:center;font-size:44px;font-weight:800;letter-spacing:4px;background:linear-gradient(90deg,#3d9df0,#8a6df0);-webkit-background-clip:text;background-clip:text;color:transparent;font-family:"Segoe UI",system-ui,sans-serif}
.oo-login-tabs{display:flex;justify-content:center;gap:26px;margin:18px 0 20px;font-size:14px}
.oo-login-tabs .on{font-weight:700;color:#1f2a37;border-bottom:2px solid #1f2a37;padding-bottom:5px}
.oo-login-tabs .off{color:#9aa4b2}
.oo-switch-row{display:flex;justify-content:flex-end;margin:-12px 2px 10px}
.oo-switch{font-size:10.5px;color:#3d9df0}
.oo-accounts{margin-top:14px;border:1px solid #e3ebf4;border-radius:8px;overflow:hidden;background:#fbfdff}
.oo-acc-head{display:flex;align-items:center;justify-content:space-between;padding:8px 10px;background:#f2f7fd;font-size:11px;color:#41505f}
.oo-acc-head span{color:#8a94a2;font-size:14px}
.oo-acc-row{display:flex;align-items:center;gap:8px;padding:9px 10px;border-top:1px solid #eef3f8}
.oo-acc-row:hover{background:#f7fbff}
.oo-acc-ava{width:30px;height:30px;border-radius:50%;background:#ffe3e3;color:#c0392b;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex:0 0 auto}
.oo-acc-ava.blue{background:#e7f1fd;color:#1a6fb5}
.oo-acc-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.oo-acc-text b{font-size:11.5px;color:#26313d}
.oo-acc-text em{font-style:normal;font-size:9.5px;color:#98a3b1}
.oo-acc-go{font-size:10.5px;color:#3d9df0;white-space:nowrap}
.oo-field{display:flex;align-items:center;gap:8px;background:#f2f5f9;border-radius:8px;padding:10px 12px;margin-bottom:12px}
.oo-field-ico{font-size:13px;opacity:.7}
.oo-field input{flex:1;border:0;outline:0;background:transparent;font-size:13px;color:#22303f}
.oo-field .pw-eye{flex:none;color:#3d8fdb}
.oo-field-arrow{color:#9aa4b2;font-size:11px}
.oo-forgot{color:#3d9df0;font-size:11px;white-space:nowrap}
.oo-forgot.off{color:#b3bcc8}
.oo-login-opts{display:flex;justify-content:space-between;font-size:11px;color:#7c8896;margin:2px 2px 16px}
.oo-opt{display:inline-flex;align-items:center;gap:5px}
.oo-opt i{width:13px;height:13px;border-radius:50%;border:1px solid #c9d2dd;display:inline-flex;align-items:center;justify-content:center;font-size:9px;font-style:normal;color:#fff}
.oo-opt.on i{background:#3d9df0;border-color:#3d9df0}
.oo-opt.off{color:#aab3bf}
.oo-login-btn{background:#3d9df0;color:#fff;text-align:center;padding:11px;border-radius:8px;font-size:14px;font-weight:700}
.oo-agree{margin-top:16px;font-size:10.5px;color:#8a94a2;display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.oo-agree i{width:12px;height:12px;border-radius:50%;border:1px solid #c9d2dd;display:inline-block}
.oo-agree.on i{display:inline-flex;align-items:center;justify-content:center;background:#3d9df0;border-color:#3d9df0;color:#fff;font:700 9px/1 var(--font);font-style:normal}
.oo-agree b{color:#3d9df0;font-weight:500}

.oo-titlebar{height:46px;background:linear-gradient(180deg,#4aa8f0,#3897e6);color:#fff;display:flex;align-items:center;padding:0 14px;border-radius:6px 6px 0 0}
.oo-tb-left{display:flex;align-items:center;gap:8px}
.oo-tb-mark{width:24px;height:24px;border-radius:6px;background:#fff;color:#3897e6;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center}
.oo-tb-left b{font-size:13px;letter-spacing:1px}
.oo-tb-right{margin-left:auto;display:flex;align-items:center;gap:14px}
.oo-tb-user{display:flex;align-items:center;gap:6px;font-size:11.5px}
.oo-tb-user i{width:18px;height:18px;border-radius:50%;background:#cfe7fb;display:inline-block}
.oo-tb-user em{font-style:normal;font-size:10px;background:rgba(255,255,255,.22);padding:0 6px;border-radius:8px}
.oo-tb-logout{font-size:10.5px;background:rgba(255,255,255,.18);padding:3px 8px;border-radius:8px;color:#fff}
.oo-win-btns{display:flex;gap:10px;font-size:13px}
.oo-win-btns .close{font-size:16px}

.oo-chat{position:relative;background:#fff;border:1px solid #dfe8f2;border-top:0;display:flex;flex-direction:column;height:660px;overflow:hidden}
.oo-chat-head{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid #eef3f8}
.oo-chat-head b{font-size:14px;color:#1f2a37}
.oo-chat-tools{display:flex;gap:14px;color:#6b7887;font-size:14px}
.oo-msg-area{flex:1 1 auto;min-height:0;overflow-y:auto;padding:14px 16px;background:#fff;display:flex;flex-direction:column;gap:12px}
.oo-time{text-align:center;color:#a3adba;font-size:10.5px;margin:4px 0}
.oo-msg{display:flex;gap:8px;align-items:flex-start}
.oo-msg.me{flex-direction:row-reverse}
.oo-ava{width:32px;height:32px;border-radius:50%;object-fit:cover;flex:0 0 auto}
.oo-ava.sm{width:24px;height:24px}
.oo-msg-body{max-width:78%}
.oo-bubble{background:#f2f5f9;border-radius:8px;padding:8px 11px;font-size:12.5px;color:#26313d;line-height:1.65;white-space:pre-wrap;word-break:break-word}
.oo-bubble.is-rich{white-space:normal}
.oo-bubble.is-rich div,.oo-bubble.is-rich p{margin:0}
.oo-msg.me .oo-bubble{background:#3d9df0;color:#fff}
.oo-file{background:#f7fafd;border:1px solid #e3ebf4;border-radius:8px;padding:8px;width:230px}
.oo-file img{display:block;width:100%;border-radius:5px;margin-bottom:6px}
.oo-file b{display:block;font-size:11.5px;color:#26313d;font-weight:500;word-break:break-all}
.oo-file em{display:block;font-style:normal;font-size:10px;color:#98a3b1;margin-top:2px}
.oo-flash{display:inline-block;margin-top:5px;font-size:10px;color:#3d9df0}
.oo-file.plain{display:flex;align-items:center;gap:8px;width:210px}
.oo-file-ico{font-size:20px}
.oo-editor{flex:0 0 auto;border-top:1px solid #eef3f8}
.oo-editor-bar{display:flex;gap:12px;padding:7px 14px;color:#6b7887;font-size:13px}
.oo-editor-bar .oo-clock{margin-left:auto}
.oo-input{min-height:84px;padding:6px 16px 12px;color:#a3adba;font-size:11.5px}
.oo-send-row{display:flex;justify-content:flex-end;gap:8px;padding:0 14px 12px}
.oo-btn{padding:7px 20px;border-radius:5px;font-size:12px}
.oo-btn.ghost{background:#fff;border:1px solid #d5dfe9;color:#4e5a68}
.oo-btn.primary{background:#3d9df0;color:#fff;font-weight:600}
.oo-history{position:absolute;top:0;right:0;bottom:0;width:300px;background:#fff;border-left:1px solid #e3ebf4;box-shadow:-8px 0 22px rgba(30,70,120,.08);z-index:3;display:flex;flex-direction:column}
.oo-history[hidden]{display:none}
.oo-h-head{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-bottom:1px solid #eef3f8}
.oo-h-head b{font-size:13px}
.oo-h-close{color:#8a94a2;font-size:16px}
.oo-h-tabs{display:flex;gap:12px;padding:8px 14px;font-size:11px;color:#6b7887;border-bottom:1px solid #eef3f8}
.oo-h-tabs .on{color:#3d9df0;font-weight:700}
.oo-h-search{margin:10px 12px;background:#f2f5f9;border-radius:6px;padding:7px 10px;font-size:11px;color:#9aa4b2;display:flex;align-items:center;gap:6px}
.oo-h-search-input{flex:1;min-width:0;border:0;background:transparent;outline:none;font:inherit;color:#3f4a57}
.oo-h-empty{padding:20px 12px;text-align:center;font-size:11px;color:#a3adba}
.oo-h-filter{display:flex;align-items:center;gap:8px;padding:0 12px 8px;font-size:10.5px;color:#8a94a2}
.oo-date-select{font-size:10.5px;border:1px solid #d5dfe9;border-radius:4px;padding:3px 4px;color:#3f4a57;background:#fff}
.oo-h-days{flex:1;overflow:auto;padding:4px 12px 12px}
.oo-day[hidden]{display:none}
.oo-day>b{display:block;font-size:10.5px;color:#a3adba;margin:8px 0 5px}
.oo-h-msg{display:flex;gap:8px;padding:5px 0;font-size:11px;color:#3f4a57}
.oo-h-msg span{font-weight:600}
.oo-h-msg em{font-style:normal;color:#a3adba;margin-left:6px;font-size:10px}
.oo-h-msg p,.oo-h-msg .oo-h-text{margin:2px 0 0;color:#6b7887;font-size:10.5px}
.oo-h-msg .oo-h-text.is-rich{white-space:normal}
.oo-h-msg .oo-h-text.is-rich div,.oo-h-msg .oo-h-text.is-rich p{margin:0}

.oo-contacts{background:#fff;border:1px solid #dfe8f2;border-top:0;display:flex;flex-direction:column;height:660px}
.oo-me{display:flex;align-items:center;gap:10px;padding:16px 14px 12px;background:linear-gradient(135deg,#eaf4ff,#f7fbff)}
.oo-me-ava{width:46px;height:46px;border-radius:50%;object-fit:cover}
.oo-me-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.oo-me-text b{font-size:13px;color:#1f2a37}
.oo-me-text span{font-size:10px;color:#8a94a2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.oo-me-more{color:#8a94a2}
.oo-search{margin:10px 12px;background:#f2f5f9;border-radius:16px;padding:7px 12px;font-size:11px;color:#9aa4b2}
.oo-contact-tabs{display:flex;gap:14px;padding:0 14px 8px;font-size:11.5px;color:#6b7887;border-bottom:1px solid #eef3f8}
.oo-contact-tabs .on{color:#3d9df0;font-weight:700}
.oo-convs{flex:1;overflow:auto}
.oo-conv{display:flex;align-items:center;gap:10px;padding:9px 12px;border-bottom:1px solid #f2f6fa}
.oo-conv:hover{background:#f7fbff}
.oo-conv-ava{width:38px;height:38px;border-radius:50%;object-fit:cover}
.oo-conv-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.oo-conv-body b{font-size:12px;color:#26313d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.oo-conv-body span{font-size:10.5px;color:#98a3b1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.oo-conv-meta{display:flex;flex-direction:column;align-items:flex-end;gap:4px}
.oo-conv-meta em{font-style:normal;font-size:9.5px;color:#a3adba}
.oo-conv-meta i{font-style:normal;background:#f04b4b;color:#fff;font-size:9px;border-radius:8px;padding:0 5px;line-height:14px}
.oo-cfoot{border-top:1px solid #eef3f8;padding:6px 12px;color:#8a94a2;font-size:13px}
.oo-tb-nav{font-size:10.5px;background:rgba(255,255,255,.18);padding:3px 8px;border-radius:8px;color:#fff}
.oo-tb-left .oo-tb-home{background:#ffb21c;color:#172b43;font-size:12px;font-weight:800;padding:5px 12px;border-radius:9px;box-shadow:0 2px 8px rgba(12,45,78,.25);letter-spacing:.04em}
.oo-tb-left .oo-tb-home:hover{background:#ffc24b}

/* ---- OO 群消息 ---- */
/* 群成员抽屉（宽 240，覆盖在聊窗右侧，点 👥 展开/收起） */
.md-node[data-type="ooGroupMembers"]{z-index:4}
.oo-group-members{box-shadow:-10px 0 24px rgba(30,70,120,.12);border-radius:0 6px 6px 0}
.oo-group-members .oo-gm-card{padding:14px 10px 12px}
.oo-group-members .oo-gm-ava{width:44px;height:44px;border-radius:12px}
.oo-group-members .oo-gm-card b{font-size:12.5px}
.oo-group-members .oo-gm-card p{font-size:10px}
.oo-group-members .oo-gm-sec{padding:9px 10px}
.oo-group-members .oo-gm-row{gap:6px;padding:5px 0}
.oo-group-members .oo-gm-row>div{min-width:0;flex:1}
.oo-group-members .oo-gm-row img{width:24px;height:24px}
.oo-group-members .oo-gm-row b{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.oo-group-members .oo-gm-row span{font-size:9.5px;max-width:100%}
.oo-group-members .oo-gm-row em{font-size:8.5px;padding:0 4px}
.oo-group-members .oo-gm-title b{font-size:11px}
.oo-group-members .oo-gm-announce{font-size:10px}
.oo-contacts.oo-contacts-narrow .oo-me{padding:12px 10px 10px;gap:8px}
.oo-contacts.oo-contacts-narrow .oo-me-ava{width:38px;height:38px}
.oo-contacts.oo-contacts-narrow .oo-conv{padding:8px 10px;gap:8px}
.oo-contacts.oo-contacts-narrow .oo-conv-ava{width:32px;height:32px}
.oo-contacts.oo-contacts-narrow .oo-search{margin:8px 10px}
.oo-contacts.oo-contacts-narrow .oo-contact-tabs{gap:10px;padding:0 10px 8px;font-size:11px}
.oo-gchat-title{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;min-width:0}
.oo-gchat-title b{font-size:14px;color:#1f2a37;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:260px}
.oo-gchat-title em{font-style:normal;font-size:10.5px;color:#98a3b1}
.oo-gchat-no{font-size:10px;color:#b3bcc8}
.oo-gannounce{flex:0 0 auto;margin:10px 14px 0;background:#f5f9ff;border:1px solid #dbeafc;border-radius:8px;padding:8px 12px;font-size:11px;color:#41505f;line-height:1.7}
.oo-gannounce[hidden]{display:none}
.oo-gannounce b{display:block;color:#3d9df0;font-size:10.5px;margin-bottom:3px}
.oo-gannounce p{margin:0}
.oo-gname{display:flex;align-items:center;gap:4px;font-size:10px;color:#98a3b1;margin:0 0 3px 2px}
.oo-grole{display:inline-block;font-style:normal;font-size:9px;color:#3d9df0;background:#eaf4ff;border-radius:6px;padding:0 5px;line-height:14px}
.oo-msg.me .oo-gname{justify-content:flex-end;margin-right:2px}
.oo-h-ava{width:22px;height:22px;border-radius:50%;background:#e7f1fd;color:#1a6fb5;font-size:10px;display:flex;align-items:center;justify-content:center;flex:0 0 auto}

.oo-group-members{background:#fff;border:1px solid #dfe8f2;border-top:0;display:flex;flex-direction:column;height:660px;overflow-y:auto}
.oo-gm-card{display:flex;flex-direction:column;align-items:center;gap:4px;padding:18px 14px 14px;background:linear-gradient(135deg,#eaf4ff,#f7fbff);text-align:center}
.oo-gm-ava{width:52px;height:52px;border-radius:14px;object-fit:cover;margin-bottom:4px}
.oo-gm-card b{font-size:13.5px;color:#1f2a37}
.oo-gm-card>span{font-size:10px;color:#98a3b1}
.oo-gm-card p{margin:6px 0 0;font-size:10.5px;color:#6b7887;line-height:1.7}
.oo-gm-sec{padding:10px 14px;border-top:1px solid #eef3f8}
.oo-gm-title{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
.oo-gm-title b{font-size:11.5px;color:#41505f}
.oo-gm-title span{font-size:10px;color:#3d9df0}
.oo-gm-announce{margin:0;font-size:10.5px;color:#6b7887;line-height:1.7}
.oo-gm-rows{display:flex;flex-direction:column}
.oo-gm-row{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #f4f8fc}
.oo-gm-row:hover{background:#f7fbff}
.oo-gm-row img{width:28px;height:28px;border-radius:50%;object-fit:cover;flex:0 0 auto}
.oo-gm-row b{font-size:11.5px;color:#26313d;display:block}
.oo-gm-row span{display:block;font-size:10px;color:#98a3b1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:180px}
.oo-gm-row em{font-style:normal;margin-left:auto;font-size:9px;color:#3d9df0;background:#eaf4ff;border-radius:6px;padding:0 5px;line-height:14px;flex:0 0 auto}

.oo-gate{position:absolute;left:50%;transform:translateX(-50%);width:420px;background:#fff;border-radius:12px;border:1px solid #dfe8f2;border-top:4px solid #3d9df0;padding:30px 24px;text-align:center;box-shadow:0 10px 30px rgba(30,70,120,.12);z-index:6}
.oo-gate b{display:block;font-size:16px;color:#1f2a37;margin-bottom:8px}
.oo-gate span{display:block;font-size:11.5px;color:#8a94a2;margin-bottom:14px}
.oo-gate-btn{background:#3d9df0;color:#fff;border:0;border-radius:6px;padding:8px 22px;font-size:12px}

/* ================= 学校官网（official） ================= */
.mc-header{background:#fff;border-bottom:3px solid #8b1a1a}
.mc-top{background:#8b1a1a;color:#f3e6d8;display:flex;align-items:center;justify-content:space-between;padding:7px 18px;font-size:10.5px}
.mc-top-right{display:flex;align-items:center;gap:14px}
.mc-top-right b{color:#ffd9a0;font-weight:500}
.mc-main{display:flex;align-items:center;gap:18px;padding:14px 18px 10px}
.mc-brand{display:flex;align-items:center;gap:10px;min-width:0}
.mc-mark{width:44px;height:44px;border-radius:50%;background:#8b1a1a;color:#f6e7cf;display:flex;align-items:center;justify-content:center;font-size:22px;flex:0 0 auto}
.mc-brand-text{display:flex;flex-direction:column}
.mc-brand-text b{font-family:"STKaiti","KaiTi",serif;font-size:24px;color:#7a1717;letter-spacing:2px;white-space:nowrap}
.mc-brand-text em{font-style:normal;font-size:11px;color:#8b1a1a;letter-spacing:4px}
.mc-nav{display:flex;gap:2px;margin-left:auto;flex-wrap:wrap}
.mc-nav-item{padding:8px 12px;font-size:12.5px;color:#3a3a3a;white-space:nowrap}
.mc-nav-item.on{color:#8b1a1a;font-weight:700;border-bottom:2px solid #8b1a1a}
.mc-search{width:30px;height:30px;border-radius:50%;background:#e9d9c6;display:flex;align-items:center;justify-content:center;font-size:13px;flex:0 0 auto}

.mc-hero{position:relative;height:360px;overflow:hidden;background:#222}
.mc-slides{position:absolute;inset:0}
.mc-slide{position:absolute;inset:0}
.mc-slide[hidden]{display:none}
.mc-slide img{width:100%;height:100%;object-fit:cover}
.mc-slide::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.08),rgba(0,0,0,.45))}
.mc-slide-cap{position:absolute;left:40px;bottom:36px;color:#fff;font-size:22px;font-weight:700;letter-spacing:1px;z-index:1;text-shadow:0 2px 8px rgba(0,0,0,.5)}
.mc-arrow{position:absolute;top:50%;transform:translateY(-50%);width:36px;height:56px;background:rgba(0,0,0,.28);color:#fff;display:flex;align-items:center;justify-content:center;font-size:26px;z-index:2}
.mc-arrow.prev{left:0}
.mc-arrow.next{right:0}
.mc-dots{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:8px;z-index:2}
.mc-dot{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.45)}
.mc-dot.on{background:#f0c46a;width:20px;border-radius:4px}

.mc-pagehead{background:linear-gradient(90deg,#8b1a1a,#b23a2f);color:#fff;padding:22px 30px;border-radius:2px}
.mc-pagehead h1{margin:0;font-size:26px;font-family:"STKaiti","KaiTi",serif;letter-spacing:3px}
.mc-crumb{margin-top:6px;font-size:11px;color:#f0dcc8}
.mc-crumb em{font-style:normal;color:#ffd9a0}

.mc-tabs{background:#fff;border:1px solid #e5e0d8;border-radius:2px}
.mc-tabbar{display:flex;gap:4px;border-bottom:1px solid #e5e0d8;padding:0 18px}
.mc-tab{padding:13px 18px;font-size:13px;color:#555;border-bottom:2px solid transparent;white-space:nowrap}
.mc-tab.on{color:#8b1a1a;font-weight:700;border-bottom-color:#8b1a1a}
.mc-panels{padding:22px 26px}
.mc-panel{display:flex;gap:24px;align-items:flex-start}
.mc-panel[hidden]{display:none}
.mc-panel-text{flex:1;min-width:0}
.mc-panel-text h3{margin:0 0 10px;font-size:17px;color:#3a2a1a}
.mc-panel-text p{margin:0;font-size:13px;line-height:1.95;color:#5c5147;white-space:pre-wrap}
.mc-panel-img{width:280px;flex:0 0 auto;border-radius:3px;object-fit:cover}

.mc-timeline{position:relative;background:#fff;border:1px solid #e5e0d8;padding:10px 24px}
.mc-timeline::before{content:"";position:absolute;left:150px;top:0;bottom:0;width:1px;background:#e3dcd2}
.mc-tl-item{display:grid;grid-template-columns:110px 220px minmax(0,1fr) 24px;gap:16px;align-items:center;padding:16px 0;border-bottom:1px dashed #eee3d6}
.mc-tl-item:last-child{border-bottom:0}
.mc-tl-date{text-align:right;color:#8b1a1a}
.mc-tl-date b{display:block;font-size:20px}
.mc-tl-date span{font-size:12px;color:#8a7c6d}
.mc-tl-img img{display:block;width:100%;height:96px;object-fit:cover;border-radius:3px}
.mc-tl-body h4{margin:0 0 6px;font-size:14px;color:#3a2a1a;line-height:1.5}
.mc-tl-body p{margin:0;font-size:11.5px;line-height:1.7;color:#7b6f63;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.mc-tl-clue{display:inline-block;margin-top:6px;font-size:9.5px;color:#8b1a1a;border:1px solid #8b1a1a;border-radius:2px;padding:0 4px}
.mc-tl-arrow{color:#b9a894;font-size:16px;text-align:right}

.mc-attach{background:#fff;border:1px solid #e5e0d8;padding:20px 26px}
.mc-attach-head{display:flex;align-items:baseline;gap:10px;border-bottom:2px solid #8b1a1a;padding-bottom:10px;margin-bottom:12px}
.mc-attach-head b{font-size:18px;color:#3a2a1a}
.mc-attach-head em{font-style:normal;font-size:12px;color:#8b1a1a}
.mc-attach-head span{font-size:11px;color:#8a7c6d}
.mc-table{width:100%;border-collapse:collapse;font-size:12px;color:#4a4036}
.mc-table th,.mc-table td{border:1px solid #e7dfd4;padding:9px 10px;text-align:left}
.mc-table th{background:#faf5ee;color:#6b5a48;font-weight:600}

/* 热点（导出时透明） */
.wj-hotspot{width:100%;height:100%;border-radius:6px}
.wj-btn.square{width:104px;height:104px;padding:0;border-radius:6px;background:#0f6b5c;color:#f6f1e2;font-size:15px;font-weight:700;line-height:1.45;white-space:normal;box-shadow:0 6px 16px rgba(15,107,92,.22)}
.wj-btn.square:hover{background:#0b5347;color:#fff}
.fm-userchip{display:flex;align-items:center;gap:10px;color:#fff;font-size:14px}
.fm-userchip b{font-size:15px}
.fm-logout{font-size:12px;color:#d8e8e0;cursor:pointer;border:1px solid rgba(255,255,255,.45);border-radius:3px;padding:2px 8px}
.fm-logout:hover{background:rgba(255,255,255,.15);color:#fff}
.fm-userchip[hidden]{display:none}
.fm-login[hidden]{display:none}
.md-node a[data-reward]{color:inherit;cursor:default;text-decoration:none;border-bottom:0}
.md-node a[data-reward]:hover{text-decoration:none;color:inherit}
`;

  MD.EDITOR_CSS = `
.md-node[data-type="hotspot"]{outline:1.5px dashed #ff8200;background:rgba(255,130,0,.07)}
.md-node[data-type="hotspot"]::after{
  content:attr(data-label);position:absolute;left:0;top:-19px;
  font:500 10px/1.4 system-ui,"Microsoft YaHei",sans-serif;color:#ffb25e;
  background:rgba(20,22,28,.92);padding:1px 5px;border-radius:3px;white-space:nowrap;pointer-events:none;
}
.md-node:hover{outline:1px solid rgba(255,130,0,.30)}
.md-node[data-type="hotspot"]:hover{outline:1.5px dashed #ff8200}
.md-editing{outline:2px solid #ff8200 !important;background:#fffaf2;border-radius:3px;cursor:text;min-width:20px}
.md-empty-section{
  position:absolute;left:0;top:0;width:100%;height:420px;
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;
  color:#8a919c;font-family:system-ui,-apple-system,"Segoe UI","Microsoft YaHei","PingFang SC",sans-serif;
  text-align:center;background:repeating-linear-gradient(45deg,#f7f8fa,#f7f8fa 12px,#f2f3f5 12px,#f2f3f5 24px);
}
.md-empty-section b{font-size:17px;color:#4e5969;font-weight:700}
.md-empty-section p{margin:0;font-size:12px;color:#8a919c}
.md-node ::selection{background:rgba(255,130,0,.28)}
.md-post-tools{position:absolute;right:8px;bottom:8px;display:none;gap:4px;z-index:9;background:rgba(20,22,28,.94);border:1px solid #343846;border-radius:7px;padding:3px;box-shadow:0 6px 18px rgba(0,0,0,.35)}
.md-node[data-type="post"]:hover .md-post-tools{display:flex}
.md-post-tools button{border:0;background:transparent;color:#cfd3dc;font:500 11px system-ui,"Microsoft YaHei",sans-serif;padding:3px 7px;border-radius:4px;cursor:pointer}
.md-post-tools button:hover{background:#2a2e38;color:#fff}
.md-post-tools button.del:hover{color:#ff8b8b}
html,body{overflow-x:hidden}
body.md-dragging{user-select:none;cursor:grabbing}
body.md-dragging *{cursor:grabbing !important}
.md-pick-hover{outline:2px dashed #ff8200 !important;outline-offset:2px;background:rgba(255,130,0,.06);cursor:crosshair}
`;

  MD.GAME_CSS = `
html,body{width:100%;height:100%;min-height:0;margin:0;overflow:hidden}
body{background:#0d131d}

/* 16:9 游戏舞台：外层铺满主题环境，内层保持固定逻辑尺寸并等比缩放 */
.md-stage-shell{
  --stage-bg:linear-gradient(145deg,#101722,#182337 55%,#0b111b);
  --stage-art:none;
  --stage-accent:rgba(201,163,106,.24);
  --stage-paper:#f2f3f5;
  position:fixed;inset:0;z-index:1;display:flex;align-items:center;justify-content:center;
  box-sizing:border-box;overflow:hidden;isolation:isolate;background:var(--stage-bg);
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
}
.md-stage-shell::before,.md-stage-shell::after{content:"";position:absolute;inset:-12%;pointer-events:none}
.md-stage-shell::before{background:var(--stage-bg);filter:saturate(1.08) blur(18px);transform:scale(1.12);z-index:-2}
.md-stage-shell::after{background:var(--stage-art);opacity:.85;filter:blur(2px);transform:scale(1.02);z-index:-1}
.md-stage-wrap{position:relative;z-index:2;flex:none;overflow:hidden;background:var(--stage-paper);box-shadow:0 24px 80px rgba(4,9,17,.38),0 0 0 1px rgba(255,255,255,.12)}
.md-stage{position:absolute;left:0;top:0;width:1000px;height:562.5px;transform-origin:0 0;overflow:hidden;background:var(--stage-bg);isolation:isolate}
.md-stage::before,.md-stage::after{content:"";position:absolute;inset:0;pointer-events:none}
.md-stage::before{background:var(--stage-art);z-index:0}
.md-stage::after{z-index:1;background:linear-gradient(180deg,rgba(255,255,255,.08),transparent 22%,transparent 78%,rgba(9,14,24,.07))}
.md-stage-scroll{position:absolute;inset:0;z-index:2;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;scrollbar-width:thin;scrollbar-color:rgba(100,112,132,.55) transparent}
.md-stage-scroll::-webkit-scrollbar{width:7px}
.md-stage-scroll::-webkit-scrollbar-track{background:transparent}
.md-stage-scroll::-webkit-scrollbar-thumb{border-radius:99px;background:rgba(100,112,132,.48);border:2px solid transparent;background-clip:padding-box}
.md-stage-scroll::-webkit-scrollbar-thumb:hover{background:rgba(82,94,113,.72);border:1px solid transparent;background-clip:padding-box}
#game{position:relative;width:1000px;min-height:562.5px;margin:0;background:transparent}
#game.page-in{animation:md-page-in .18s ease}
@keyframes md-page-in{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
#md-toast-host{position:fixed;left:50%;bottom:42px;transform:translateX(-50%);z-index:20000;display:flex;flex-direction:column;gap:8px;align-items:center;pointer-events:none}
.md-toast{
  max-width:520px;background:rgba(18,20,26,.94);color:#fff;padding:10px 18px;border-radius:22px;
  font:13px/1.5 system-ui,"Microsoft YaHei",sans-serif;box-shadow:0 10px 34px rgba(0,0,0,.28);
  animation:md-toast-in .22s ease;
}
.md-toast.out{opacity:0;transform:translateY(6px);transition:opacity .25s,transform .25s}
@keyframes md-toast-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}

/* 只有配置了动作的红框区域才可点击 */
.md-hot{cursor:pointer}
.wj-act.md-hot:hover{color:var(--brand)}
.wj-supertopic.md-hot:hover{background:#ffe7cc}
.wj-logo.md-hot:hover,.wj-search.md-hot:hover,.wj-avatar.md-hot:hover{opacity:.92}
.wj-t-list li.md-hot:hover .wj-t-tag{color:var(--brand)}
.wj-profile-bio.md-hot:hover{color:var(--brand);text-decoration:underline}
.wj-profile-search.md-hot:hover{border-color:var(--brand);color:var(--brand)}
.wj-profile-logout.md-hot:hover{border-color:var(--brand);color:var(--brand)}
.wj-act-locked.md-hot{cursor:not-allowed}
.wj-act-locked.md-hot:hover{color:#c2c7d0}
.wj-post-media.md-hot:hover img{opacity:.96}
.wj-btn.md-hot:hover{text-decoration:none}

/* 搜索弹层 */
.md-search-overlay{position:fixed;inset:0;background:rgba(15,17,22,.55);z-index:10000;display:flex;align-items:flex-start;justify-content:center;padding-top:12vh}
.md-search-card{width:520px;max-width:calc(100vw - 40px);background:#fff;border-radius:14px;padding:18px;box-shadow:0 30px 90px rgba(0,0,0,.32);font-family:system-ui,"Microsoft YaHei","PingFang SC",sans-serif}
.md-search-card h3{margin:0 0 10px;font-size:16px;color:#1f2329}
.md-search-input{width:100%;height:40px;border:1px solid #e5e6eb;border-radius:20px;padding:0 16px;font-size:14px;outline:none;color:#1f2329;background:#f7f8fa;box-sizing:border-box}
.md-search-input:focus{border-color:#ff8200;background:#fff;box-shadow:0 0 0 3px #fff3e6}
.md-search-hint{margin:8px 2px 0;color:#8a919c;font-size:11px;line-height:1.6}
.md-search-msg{margin:8px 2px 0;color:#eb7350;font-size:12px;min-height:16px}
.md-search-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}
.md-search-btn{height:32px;padding:0 16px;border-radius:16px;border:1px solid #e5e6eb;background:#fff;color:#4e5969;font-size:13px;cursor:pointer}
.md-search-btn.primary{background:#ff8200;border-color:#ff8200;color:#fff;font-weight:600}

/* 图片放大 */
.md-lightbox{position:fixed;inset:0;background:rgba(0,0,0,.88);z-index:10001;display:flex;align-items:center;justify-content:center;padding:40px}
.md-lightbox img{max-width:92vw;max-height:88vh;border-radius:6px;box-shadow:0 20px 80px rgba(0,0,0,.5)}
.md-lightbox-close{position:absolute;top:18px;right:22px;width:36px;height:36px;border-radius:50%;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:20px;cursor:pointer}

/* 返回上一页 */
#md-back-btn{position:absolute;left:14px;bottom:14px;z-index:100;height:34px;padding:0 15px;border-radius:999px;border:1px solid rgba(222,226,234,.9);background:rgba(255,255,255,.94);color:#1d2129;font-size:13px;font-family:inherit;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.16);backdrop-filter:blur(8px)}
#md-back-btn:hover{border-color:#ff8200;color:#ff8200}
#md-back-btn[hidden]{display:none}

/* 噼哩登录态头像菜单 */
.md-bili-menu{position:fixed;z-index:20050;width:136px;box-sizing:border-box;padding:6px;border:1px solid #e5e6eb;border-radius:10px;background:#fff;box-shadow:0 10px 30px rgba(16,24,40,.18);font-family:var(--font)}
.md-bili-menu button{display:block;width:100%;padding:8px 12px;border:0;border-radius:7px;background:transparent;color:#18191c;font:13px/1.4 var(--font);text-align:left;cursor:pointer}
.md-bili-menu button:hover{background:#f4f6f9;color:#fb7299}

/* 底部应用任务栏：五个等宽位置；未解锁显示灰底问号，解锁后换成母网页风格图标与应用名 */
.md-app-dock{
  position:fixed;left:50%;bottom:max(10px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9000;
  display:block;box-sizing:border-box;padding:6px 9px 5px;border-radius:22px;
  border:1px solid rgba(255,255,255,.2);
  background:linear-gradient(180deg,rgba(27,35,47,.94),rgba(13,19,29,.95));
  box-shadow:0 14px 34px rgba(3,8,16,.38),inset 0 1px 0 rgba(255,255,255,.13);
  -webkit-backdrop-filter:blur(16px) saturate(1.18);backdrop-filter:blur(16px) saturate(1.18);
  font-family:system-ui,"Microsoft YaHei","PingFang SC",sans-serif;user-select:none;-webkit-user-select:none;
}
.md-app-dock[hidden]{display:none}
.md-app-row{display:flex;align-items:flex-end;gap:2px}
html.md-dock-on #md-toast-host{bottom:104px}
html.md-dock-collapsed #md-toast-host{bottom:52px}
.md-app-toggle{
  appearance:none;-webkit-appearance:none;box-sizing:border-box;margin:0;padding:0;border:0;font:inherit;
  color:#f7faff;cursor:pointer;align-items:center;justify-content:center;outline:none;
  -webkit-tap-highlight-color:transparent;touch-action:manipulation;transition:transform .12s ease,filter .12s ease,background .12s ease;
}
.md-app-toggle:focus-visible{box-shadow:0 0 0 2px rgba(116,196,255,.95)}
.md-app-toggle:active{transform:scale(.92);filter:brightness(.72)}
.md-app-toggle svg{display:block;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round}
.md-app-collapse{
  position:absolute;right:-11px;top:-13px;z-index:3;width:26px;height:26px;display:flex;border-radius:50%;
  border:1px solid rgba(255,255,255,.26);
  background:linear-gradient(180deg,#34435a,#1a2637);
  box-shadow:0 4px 12px rgba(0,0,0,.32),inset 0 1px 0 rgba(255,255,255,.15);
}
.md-app-collapse svg{width:14px;height:14px;stroke-width:2.8}
.md-app-expand{
  width:68px;height:34px;display:none;border-radius:14px 14px 0 0;
  background:linear-gradient(180deg,rgba(27,35,47,.86),rgba(13,19,29,.96));
  box-shadow:inset 0 1px 0 rgba(255,255,255,.14);
}
.md-app-expand svg{width:19px;height:19px;stroke-width:2.8}
.md-app-dock.is-collapsed{
  bottom:0;padding:0;border-bottom:0;border-radius:14px 14px 0 0;
  background:linear-gradient(180deg,rgba(27,35,47,.9),rgba(13,19,29,.97));
  box-shadow:0 -8px 24px rgba(3,8,16,.3),inset 0 1px 0 rgba(255,255,255,.13);
}
.md-app-dock.is-collapsed .md-app-row,.md-app-dock.is-collapsed .md-app-collapse{display:none}
.md-app-dock.is-collapsed .md-app-expand{display:flex}
.md-app-btn{
  position:relative;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:2px;
  width:66px;height:58px;box-sizing:border-box;padding:0 2px;border:0;border-radius:14px;background:transparent;
  color:#f6f8fb;font:inherit;cursor:pointer;outline:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;
  transition:background .16s ease,transform .12s ease,opacity .14s ease;
}
.md-app-btn:hover{background:rgba(255,255,255,.075)}
.md-app-btn:focus-visible{box-shadow:0 0 0 2px rgba(116,196,255,.95);background:rgba(255,255,255,.08)}
.md-app-slot{
  width:40px;height:40px;flex:0 0 40px;display:flex;align-items:center;justify-content:center;border-radius:12px;
  transition:transform .16s ease,filter .14s ease,opacity .14s ease,box-shadow .16s ease;
}
.md-app-slot svg{display:block;width:40px;height:40px;border-radius:12px;box-shadow:0 4px 12px rgba(0,0,0,.3)}
.md-app-lock{
  width:40px;height:40px;flex:0 0 40px;display:flex;align-items:center;justify-content:center;border-radius:12px;
  background:linear-gradient(145deg,#9ca6b3,#6c7786);border:1px solid rgba(255,255,255,.22);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.23),0 4px 12px rgba(0,0,0,.25);
  color:#f8fafc;font:900 25px/1 Arial,sans-serif;text-shadow:0 1px 2px rgba(20,29,40,.35);
}
.md-app-name{
  display:block;width:100%;height:14px;min-height:14px;line-height:14px;text-align:center;white-space:nowrap;
  font-size:11px;font-weight:750;letter-spacing:.05px;color:rgba(247,250,255,.9);
  text-shadow:0 1px 2px rgba(0,0,0,.45);transition:opacity .14s ease,color .14s ease;
}
.md-app-btn.is-locked .md-app-name{color:rgba(225,232,241,.72);font-weight:650;letter-spacing:1px}
.md-app-btn:not(.is-locked):hover .md-app-slot{transform:translateY(-2px) scale(1.035);filter:saturate(1.08) brightness(1.05)}
.md-app-btn.is-active::after{
  content:"";position:absolute;left:50%;bottom:-2px;width:4px;height:4px;margin-left:-2px;border-radius:50%;
  background:#7fdcff;box-shadow:0 0 7px rgba(127,220,255,.9);
}
.md-app-btn:active{transform:translateY(1px)}
.md-app-btn.is-pressed{transform:translateY(1px)}
.md-app-btn.is-pressed .md-app-slot{filter:brightness(.56) saturate(.68);opacity:.74;transform:scale(.93)}
.md-app-btn.is-pressed .md-app-name{opacity:.5}
.md-app-btn.just-unlocked .md-app-slot{animation:md-app-unlock .42s cubic-bezier(.2,.85,.3,1.25)}
@keyframes md-app-unlock{
  0%{transform:scale(.82);filter:brightness(1.35) saturate(.6);opacity:.45}
  62%{transform:scale(1.08);filter:brightness(1.1) saturate(1.15);opacity:1}
  100%{transform:scale(1);filter:none;opacity:1}
}

/* 评论 / 转发 / 视频评论 / 论坛楼层：每页最多 10 条 */
.md-paginated{display:block}
.md-page-group[hidden]{display:none!important}
.md-pager{
  display:flex;align-items:center;justify-content:center;gap:10px;margin-top:8px;padding:9px 4px 2px;
  border-top:1px solid rgba(126,137,151,.2);font:12px/1.4 system-ui,"Microsoft YaHei","PingFang SC",sans-serif;
}
.md-pager-btn{
  min-width:58px;height:28px;padding:0 10px;border-radius:14px;border:1px solid #d9dee6;
  background:#f7f9fc;color:#45505d;font:600 12px/1 inherit;cursor:pointer;transition:background .12s,border-color .12s,color .12s;
}
.md-pager-btn:hover:not([disabled]){background:#fff;border-color:#8ea4bf;color:#213247}
.md-pager-btn:active:not([disabled]){background:#e8edf5}
.md-pager-btn[disabled]{opacity:.38;cursor:default}
.md-pager-info{color:#677383;font-weight:700;white-space:nowrap}
.md-pager-num,.md-pager-jump{
  min-width:32px;height:30px;padding:0 9px;border-radius:15px;border:1px solid #d6dde8;
  background:#fff;color:#42536a;font:700 13px/1 system-ui,"Microsoft YaHei","PingFang SC",sans-serif;
  cursor:pointer;transition:background .12s,border-color .12s,color .12s,transform .1s;
}
.md-pager-num:hover,.md-pager-jump:hover{background:#edf4ff;border-color:#7faaf0;color:#1e5bb8}
.md-pager-num:active,.md-pager-jump:active{transform:scale(.94)}
.md-pager-num.on{background:#3478e5;border-color:#3478e5;color:#fff;cursor:default;font-weight:800;box-shadow:0 3px 9px rgba(52,120,229,.28)}
.md-pager-jump{padding:0 12px;background:#f2f6fb;color:#38506d;font-weight:600}
.md-pager-ellipsis{color:#7b8797;font-weight:800;letter-spacing:1px;padding:0 2px;user-select:none}
.md-forum-pager{position:absolute;z-index:20;padding:8px 0 10px;background:transparent}
.md-forum-pager .md-pager{border-top:1px dashed rgba(46,121,85,.28)}

/* 分区主题：背景只作氛围层，不盖住正文、卡片和点击区 */
.md-theme-start,.md-theme-finale{
  --stage-bg:radial-gradient(circle at 50% 34%,#263a58 0,#131e31 34%,#090e18 76%,#060a11 100%);
  --stage-art:
    radial-gradient(circle at 16% 24%,rgba(224,173,95,.24) 0 2px,transparent 3px),
    radial-gradient(circle at 81% 28%,rgba(169,190,230,.25) 0 1.5px,transparent 3px),
    radial-gradient(circle at 72% 76%,rgba(224,173,95,.2) 0 2px,transparent 4px),
    radial-gradient(circle at 27% 72%,rgba(167,192,236,.16) 0 1px,transparent 3px),
    radial-gradient(ellipse at 50% 42%,rgba(92,127,180,.26),transparent 42%),
    repeating-linear-gradient(112deg,transparent 0 52px,rgba(229,201,152,.055) 53px,transparent 54px 110px),
    linear-gradient(90deg,rgba(255,255,255,.025) 1px,transparent 1px);
  --stage-accent:rgba(222,181,112,.38);
  --stage-paper:#101722;
}
.md-theme-finale{
  --stage-bg:radial-gradient(circle at 50% 42%,#3a2d39 0,#1d2032 35%,#0c111c 78%);
  --stage-art:
    radial-gradient(circle at 50% 50%,rgba(226,174,101,.2),transparent 34%),
    linear-gradient(135deg,transparent 47%,rgba(226,174,101,.09) 48%,rgba(226,174,101,.09) 48.4%,transparent 48.6%),
    linear-gradient(45deg,transparent 47%,rgba(226,174,101,.07) 48%,rgba(226,174,101,.07) 48.4%,transparent 48.6%),
    repeating-linear-gradient(0deg,rgba(255,255,255,.022) 0 1px,transparent 1px 40px);
  --stage-paper:#151725;
}
.md-theme-weijie{
  --stage-bg:linear-gradient(145deg,#f7f2e8 0,#eef1f5 48%,#ece5da 100%);
  --stage-art:
    radial-gradient(circle at 8% 18%,rgba(255,198,126,.32),transparent 24%),
    radial-gradient(circle at 91% 76%,rgba(255,220,176,.32),transparent 27%),
    linear-gradient(115deg,transparent 0 61%,rgba(255,255,255,.5) 61.2% 61.8%,transparent 62%),
    linear-gradient(115deg,transparent 0 68%,rgba(235,166,92,.08) 68.2% 68.9%,transparent 69.1%),
    repeating-linear-gradient(0deg,rgba(105,92,75,.035) 0 1px,transparent 1px 42px);
  --stage-accent:rgba(255,130,0,.28);
  --stage-paper:#f4f1eb;
}
.md-theme-oo{
  --stage-bg:linear-gradient(145deg,#e9f0f8 0,#cfddec 48%,#b8cce0 100%);
  --stage-art:
    radial-gradient(circle at 12% 20%,rgba(255,255,255,.9) 0 2px,transparent 5px),
    radial-gradient(ellipse at 18% 24%,rgba(255,255,255,.62),transparent 27%),
    radial-gradient(ellipse at 84% 78%,rgba(105,158,215,.28),transparent 30%),
    linear-gradient(135deg,transparent 0 67%,rgba(255,255,255,.28) 67.2% 67.5%,transparent 67.7%),
    repeating-linear-gradient(90deg,rgba(69,108,151,.045) 0 1px,transparent 1px 64px);
  --stage-accent:rgba(71,133,196,.35);
  --stage-paper:#dbe7f3;
}
.md-theme-bili{
  --stage-bg:linear-gradient(145deg,#fce8f0 0,#eaf6fb 48%,#dbe9ff 100%);
  --stage-art:
    radial-gradient(circle at 9% 22%,rgba(251,114,153,.23),transparent 23%),
    radial-gradient(circle at 91% 20%,rgba(0,174,236,.21),transparent 25%),
    radial-gradient(circle at 78% 82%,rgba(251,114,153,.18),transparent 25%),
    linear-gradient(118deg,transparent 0 60%,rgba(255,255,255,.56) 60.3% 62%,transparent 62.4%),
    linear-gradient(62deg,transparent 0 73%,rgba(0,174,236,.07) 73.2% 75%,transparent 75.3%);
  --stage-accent:rgba(251,114,153,.38);
  --stage-paper:#f5f8fb;
}
.md-theme-forum{
  --stage-bg:linear-gradient(145deg,#f0f3eb 0,#e5eee3 50%,#d8e4d7 100%);
  --stage-art:
    linear-gradient(90deg,rgba(48,107,81,.075) 1px,transparent 1px),
    linear-gradient(0deg,rgba(48,107,81,.06) 1px,transparent 1px),
    radial-gradient(ellipse at 12% 12%,rgba(255,255,255,.74),transparent 30%),
    radial-gradient(ellipse at 88% 80%,rgba(93,152,120,.18),transparent 32%);
  --stage-accent:rgba(46,121,85,.35);
  --stage-paper:#eef2eb;
}
.md-theme-official{
  --stage-bg:linear-gradient(145deg,#f3ece1 0,#e8d8c7 48%,#d5b9a6 100%);
  --stage-art:
    radial-gradient(ellipse at 14% 18%,rgba(255,247,229,.86),transparent 31%),
    radial-gradient(ellipse at 87% 76%,rgba(125,38,45,.21),transparent 32%),
    repeating-linear-gradient(135deg,transparent 0 38px,rgba(122,43,48,.05) 39px 40px),
    linear-gradient(90deg,transparent 0 87%,rgba(255,248,230,.45) 87.2% 87.5%,transparent 87.7%);
  --stage-accent:rgba(133,45,50,.36);
  --stage-paper:#efe7dc;
}
.md-theme-search{
  --stage-bg:linear-gradient(145deg,#e9eef4 0,#d8e1eb 48%,#c8d5e2 100%);
  --stage-art:
    repeating-linear-gradient(0deg,rgba(46,65,88,.055) 0 1px,transparent 1px 34px),
    radial-gradient(ellipse at 17% 20%,rgba(255,255,255,.78),transparent 28%),
    radial-gradient(ellipse at 84% 80%,rgba(93,133,177,.24),transparent 31%),
    linear-gradient(125deg,transparent 0 66%,rgba(255,255,255,.4) 66.2% 67%,transparent 67.2%);
  --stage-accent:rgba(75,120,170,.35);
  --stage-paper:#edf1f6;
}
.md-stage-wrap .md-search-overlay,.md-stage-wrap .md-lightbox{padding-top:8vh}
.md-stage-wrap #md-reward{padding:18px}
@media (prefers-reduced-motion:reduce){
  #game.page-in{animation:none}
  .md-toast,.md-toast.out{animation:none;transition:none}
  .md-app-btn,.md-app-slot,.md-app-name{transition:none;animation:none!important}
}

/* 省钱兼容模式：只有带 stage16x9 / stage:"16x9" 的新页面进入舞台，旧页面保持原布局。 */
html:not(.md-stage-active),html:not(.md-stage-active) body{width:auto;height:auto;min-height:100%;overflow:auto}
html:not(.md-stage-active) body{background:#e9ebee}
html:not(.md-stage-active) .md-stage-shell{position:static;display:block;padding:0;overflow:visible;background:transparent}
html:not(.md-stage-active) .md-stage-shell::before,
html:not(.md-stage-active) .md-stage-shell::after,
html:not(.md-stage-active) .md-stage::before,
html:not(.md-stage-active) .md-stage::after{display:none}
html:not(.md-stage-active) .md-stage-wrap{display:block;width:auto!important;height:auto!important;overflow:visible;border-radius:0!important;background:transparent;box-shadow:none}
html:not(.md-stage-active) .md-stage{position:relative;width:auto;height:auto;overflow:visible;transform:none!important;background:transparent}
html:not(.md-stage-active) .md-stage-scroll{position:static;overflow:visible}
html:not(.md-stage-active) #game{margin:0 auto;min-height:100vh}
html:not(.md-stage-active) #md-back-btn{position:fixed;left:18px;bottom:18px;z-index:10000}

.md-userlink{cursor:pointer}
.md-userlink:hover{color:#eb7350;text-decoration:underline}

/* 推理奖励弹窗 */
#md-reward{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10001;display:flex;align-items:center;justify-content:center;padding:24px}
.md-reward-card{background:#fff;border-radius:14px;padding:26px 28px;max-width:420px;width:100%;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.25)}
.md-reward-text{font-size:16px;line-height:1.8;color:#1d2129;margin-bottom:18px}
.md-reward-btn{border:0;background:#ff8200;color:#fff;font-size:14px;padding:10px 20px;border-radius:999px;cursor:pointer;font-family:inherit}
.md-reward-btn:hover{background:#e87700}













@media (max-width:1040px){html,body{overflow-x:auto}}
`;
})();
