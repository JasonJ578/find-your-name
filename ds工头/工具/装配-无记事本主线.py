"""一次性的受控装配脚本：只修改工作工程 JSON，不碰源码和其他文件。"""
from __future__ import annotations

import copy
import json
import time
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
PROJECT = ROOT / "微界 · 交互界面.mdproj.json"


def txt(node_id, content, *, y=100, x=140, w=720, size=16, color="#1f2329",
        weight="400", align="center", lh=1.8):
    return {
        "id": node_id, "type": "text", "x": x, "y": y, "w": w,
        "props": {
            "content": content, "size": size, "color": color,
            "weight": weight, "align": align, "lineHeight": lh, "rich": False,
        },
        "actions": [], "regionActions": {},
    }


def btn(node_id, label, target, *, y=100, x=140, w=720, style="ghost"):
    return {
        "id": node_id, "type": "button", "x": x, "y": y, "w": w,
        "props": {"label": label, "style": style, "align": "center"},
        "actions": [],
        "regionActions": {"button": [{"type": "goto", "page": target}]},
    }


def msg(kind, **kw):
    base = {
        "kind": kind, "side": "other", "name": "", "role": "", "time": "",
        "text": "", "image": "", "fileName": "", "fileMeta": "",
    }
    base.update(kw)
    return base


def remap_nodes(page, prefix):
    for i, n in enumerate(page["nodes"], 1):
        n["id"] = f"n_{prefix}_{i:02d}"
    return page


def find_node(page, node_id):
    for n in page["nodes"]:
        if n["id"] == node_id:
            return n
    raise KeyError(f"{page['id']} 缺少节点 {node_id}")


def find_page(pages, page_id):
    for p in pages:
        if p["id"] == page_id:
            return p
    raise KeyError(f"缺少页面 {page_id}")


def set_goto(node, region, target):
    node.setdefault("regionActions", {})[region] = [{"type": "goto", "page": target}]


def set_home_to_ending(page):
    bar = next(n for n in page["nodes"] if n["type"] == "ooTitlebar")
    bar["props"]["homeText"] = "整理经过"
    set_goto(bar, "home", "ending_truth")


def set_unified_contacts(node):
    targets = ["o_group_fans", "o_group_class", "o_c_main", "o_chat_c_lin"]
    node.setdefault("regionActions", {})
    for i, target in enumerate(targets):
        node["regionActions"][f"conv.{i}"] = [{"type": "goto", "page": target}]
    return node


def replace_plain(value, old, new):
    if isinstance(value, str):
        return value.replace(old, new)
    if isinstance(value, list):
        return [replace_plain(x, old, new) for x in value]
    if isinstance(value, dict):
        return {k: replace_plain(v, old, new) for k, v in value.items()}
    return value


def main():
    state = json.loads(PROJECT.read_text(encoding="utf-8"))
    pages = state["pages"]
    before_ids = [p["id"] for p in pages]
    new_ids = [
        "search_linxi_name", "search_elephant_bili", "search_mistfake",
        "we_ad_compare", "f_user_quyan", "b_elephant_login",
        "b_elephant_private", "o_group_fans", "o_c_main",
        "o_chat_c_lin", "ending_truth",
    ]
    already = sorted(set(before_ids) & set(new_ids))
    if already:
        raise SystemExit(f"拒绝重复装配，以下新页面已存在：{already}")
    if len(pages) != 46 or pages[0]["id"] != "p_start":
        raise SystemExit(f"基线不符：页数={len(pages)}，首页={pages[0]['id']}")

    by_id = {p["id"]: p for p in pages}
    template_contacts = copy.deepcopy(find_page(pages, "o_group_class"))
    contacts_template = next(n for n in template_contacts["nodes"] if n["type"] == "ooContacts")
    me_avatar = contacts_template["props"]["meAvatar"]
    friend_d = copy.deepcopy(contacts_template["props"]["items"][2]["avatar"])
    friend_lin = copy.deepcopy(contacts_template["props"]["items"][3]["avatar"])

    # ---------- 新页面：三个搜索页 ----------
    pages.append({
        "id": "search_linxi_name", "section": "weijie", "name": "搜索 · 李林夕的网名",
        "url": "weijie/search-linxi-name.html", "background": "#edf1f6",
        "stage16x9": True, "stageTheme": "search", "nodes": [
            txt("n_sln_1", "浏览器搜索", size=13, color="#64748b", weight="600", lh=1.6),
            txt("n_sln_2", "“李林夕的网名”", size=34, weight="700", lh=1.35),
            txt("n_sln_3", "找到一条与调查有关的公开主页", size=15, color="#64748b", lh=1.7),
            txt("n_sln_4", "多林木p · 噼哩空间\n原创音乐人，代表作《捕梦网》。\n这条首页也出现在李林夕父亲的委托消息中。", size=18, weight="600", lh=1.8),
            btn("n_sln_5", "查看噼哩空间  →", "b_space", style="primary"),
            btn("n_sln_6", "返回委托", "p_tcnr7h"),
        ],
    })
    pages.append({
        "id": "search_elephant_bili", "section": "weijie", "name": "搜索 · 我怕被人暗地笑话",
        "url": "weijie/search-elephant-bili.html", "background": "#edf1f6",
        "stage16x9": True, "stageTheme": "search", "nodes": [
            txt("n_seb_1", "浏览器搜索", size=13, color="#64748b", weight="600", lh=1.6),
            txt("n_seb_2", "“我怕被人暗地笑话”", size=34, weight="700", lh=1.35),
            txt("n_seb_3", "噼哩用户线索\n这条昵称出现在“柚子皮晒干会变硬”的评论区截图中。", size=15, color="#64748b", lh=1.8),
            txt("n_seb_4", "我怕被人暗地笑话 · 噼哩空间\n近期连续发布多条争议动态。", size=18, weight="600", lh=1.8),
            btn("n_seb_5", "进入小号主页  →", "b_elephant", style="primary"),
            btn("n_seb_6", "回到微界线索", "w_elephant"),
        ],
    })
    pages.append({
        "id": "search_mistfake", "section": "weijie", "name": "搜索 · 谷螟Fake",
        "url": "weijie/search-mistfake.html", "background": "#edf1f6",
        "stage16x9": True, "stageTheme": "search", "nodes": [
            txt("n_smf_1", "微界搜索", size=13, color="#64748b", weight="600", lh=1.6),
            txt("n_smf_2", "“谷螟Fake”", size=34, weight="700", lh=1.35),
            txt("n_smf_3", "先读原话，再看转述与截图。", size=15, color="#64748b", lh=1.7),
            txt("n_smf_4", "油咩_油咩回应\n“只针对创作理念，不否定作品。”", size=18, weight="600", lh=1.8),
            btn("n_smf_5", "看原回应", "we_tag", style="primary"),
            txt("n_smf_6", "谷螟Kafe 回应及争议\n相关讨论集中在创作观、流量和圈内站位。", size=18, weight="600", lh=1.8),
            btn("n_smf_7", "看谷螟Kafe主页", "we_mist"),
            txt("n_smf_8", "热评：“我主页有全套。”\n发言账号：神仙鱼。", size=18, weight="600", lh=1.8),
            btn("n_smf_9", "看爆料账号", "we_leak", style="primary"),
            btn("n_smf_10", "查看上下文对照", "we_ad_compare"),
        ],
    })

    # ---------- 新页面：AD 论战上下文 ----------
    pages.append({
        "id": "we_ad_compare", "section": "weijie", "name": "论战上下文对照",
        "url": "weijie/ad-compare.html", "background": "#f4f1eb",
        "stage16x9": True, "stageTheme": "weijie", "nodes": [
            txt("n_adc_1", "微界 · 话题档案", size=13, color="#8a6a3d", weight="600", lh=1.6),
            txt("n_adc_2", "“只针对创作观，不否定作品。”", size=32, weight="700", lh=1.4),
            txt("n_adc_3", "李林夕原话\n“我不认同的是那套‘什么火就做什么’的创作观，不否定他写过的任何一首歌。作品是作品，人是人。”", size=17, lh=1.85),
            txt("n_adc_4", "谷螟Kafe 回应\n“不想再被一个连编曲都不署名的人，教我怎么做音乐。”", size=17, lh=1.85),
            txt("n_adc_5", "曲岩小号放出的截取文字\n“这种水平也配叫作品。”\n原截图只保留了零散几句，省略了前面的限定和后面的补充。", size=17, color="#8b3a35", lh=1.85),
            txt("n_adc_6", "结论\n被截掉的上下文，改变了原话的意思。", size=20, weight="700", lh=1.7),
            btn("n_adc_7", "看李林夕原回应", "we_tag", style="primary"),
            btn("n_adc_8", "看谷螟Kafe主页", "we_mist"),
            btn("n_adc_9", "看爆料账号“神仙鱼”", "we_leak"),
            btn("n_adc_10", "返回搜索结果", "search_mistfake"),
        ],
    })

    # ---------- 新页面：曲岩论坛资料（复制江野资料页的母本结构） ----------
    f_user = copy.deepcopy(find_page(pages, "f_me"))
    f_user["id"] = "f_user_quyan"
    f_user["name"] = "曲岩 · 论坛资料"
    f_user["url"] = "forum/user-quyan.html"
    f_user["stage16x9"] = True
    f_user["stageTheme"] = "forum"
    remap_nodes(f_user, "fuq")
    for n in f_user["nodes"]:
        if n["type"] == "text" and "江野" in n["props"].get("content", ""):
            n["props"]["content"] = "曲岩\nLv.4 · 注册于 2014-09-01 · 发帖 18 · 积分 960"
        elif n["type"] == "text":
            n["props"]["content"] = "他参与过的帖子"
        elif n["type"] == "forumSide":
            n["props"]["modName"] = ""
            n["props"]["modNote"] = ""
        elif n["type"] == "forumTopicList":
            items = n["props"]["items"]
            items[:] = items[:2]
            for i, item in enumerate(items):
                item["weight"] = "700"
                item["targetPage"] = "f_thread_c" if i == 0 else "f_thread_d"
                item["link"] = True
            n["props"]["items"] = items
            n.setdefault("regionActions", {})
            n["regionActions"]["topic.0"] = [{"type": "goto", "page": "f_thread_c"}]
            n["regionActions"]["topic.1"] = [{"type": "goto", "page": "f_thread_d"}]
            for k in list(n["regionActions"]):
                if k.startswith("topic.") and k not in ("topic.0", "topic.1"):
                    del n["regionActions"][k]
    pages.append(f_user)

    # ---------- 应悠噼哩小号：登录与私密动态 ----------
    login_src = find_page(pages, "b_elephant")
    login_page = {
        "id": "b_elephant_login", "section": "bili", "name": "登录 · 我怕被人暗地笑话",
        "url": "bili/elephant-login.html", "background": "#f5f8fb",
        "stage16x9": True, "stageTheme": "bili", "nodes": [],
    }
    header = copy.deepcopy(next(n for n in login_src["nodes"] if n["type"] == "biliHeader"))
    header["id"] = "n_bel_header"
    header["regionActions"]["logo"] = [{"type": "goto", "page": "b_elephant"}]
    login_page["nodes"].append(header)
    wl = copy.deepcopy(find_node(find_page(pages, "w_login_linxi"), "n_wlg_linxi"))
    wl["id"] = "n_bel_login"
    wl["props"].update({
        "brand": "噼哩哩", "accountTab": "账号登录", "phoneTab": "暂不支持验证码",
        "account": "我怕被人暗地笑话", "password": "OBZZIZOE", "userName": "我怕被人暗地笑话",
        "accountLabel": "噼哩账号", "passwordLabel": "密码", "forgotText": "忘记密码",
        "loginText": "登录", "agreeText": "登录即代表同意", "termsText": "用户协议",
        "privacyText": "隐私政策", "backText": "返回公开主页",
    })
    wl["regionActions"] = {
        "login": [{"type": "weibologin", "page": "b_elephant_private"}],
        "phoneTab": [{"type": "toast", "text": "暂不支持验证码登录"}],
        "forgot": [{"type": "toast", "text": "提示：先看上榜日期，再看生日"}],
        "terms": [{"type": "toast", "text": "示例：用户协议"}],
        "privacy": [{"type": "toast", "text": "示例：隐私政策"}],
        "back": [{"type": "goto", "page": "b_elephant"}],
    }
    login_page["nodes"].extend([
        wl,
        txt("n_bel_hint", "密码提示\n先把最近一次上榜日期 08-22 按密码本换成字母，\n再接上生日 12-03 换成的字母。\n密码共 8 个大写字母。", y=110, x=270, w=460, size=14, color="#475569", lh=1.85),
        btn("n_bel_back", "返回公开主页", "b_elephant", y=110, x=270, w=460),
    ])
    pages.append(login_page)

    private_src = find_page(pages, "b_elephant")
    private = copy.deepcopy(private_src)
    private["id"] = "b_elephant_private"
    private["name"] = "小号私密动态"
    private["url"] = "bili/elephant-private.html"
    private["stage16x9"] = True
    private["stageTheme"] = "bili"
    keep_types = {"biliHeader", "biliSpaceBanner", "biliSpaceTabs", "biliFeedFilter", "biliSpaceSidebar"}
    cards = [n for n in private["nodes"] if n["type"] == "biliDynamicCard"]
    card_template = copy.deepcopy(cards[0])
    kept = [n for n in private["nodes"] if n["type"] in keep_types]
    private["nodes"] = kept
    remap_nodes(private, "bepriv")
    private_texts = [
        ("2026年12月3日 01:06", "写了十一年。\n又看见别人的第一首歌被所有人听见。"),
        ("2026年12月3日 00:42", "如果她没出现，原本该轮到我了吧。"),
        ("2026年12月2日 23:58", "我不会再装得不在乎。至少这一次，要让所有人看见她是什么样的人。"),
    ]
    for i, (date, content) in enumerate(private_texts, 1):
        c = copy.deepcopy(card_template)
        c["id"] = f"n_bepriv_post_{i}"
        c["props"].update({
            "name": "我怕被人暗地笑话", "date": date, "content": content,
            "contentFormat": "text", "image": "", "reposts": "0", "comments": "0",
            "likes": "0", "commentList": [], "repostList": [], "pinned": False,
        })
        c.setdefault("regionActions", {})
        c["regionActions"]["avatar"] = [{"type": "goto", "page": "b_elephant"}]
        private["nodes"].append(c)
    private["nodes"].append(btn("n_bepriv_next", "继续调查曲岩  →", "p_lactyh", style="primary"))
    pages.append(private)

    # ---------- OO 四页统一联系人 ----------
    def make_contacts():
        c = copy.deepcopy(contacts_template)
        c["id"] = "n_contacts_placeholder"
        return set_unified_contacts(c)

    # 谷螟Kafe 粉丝群：复制现有反林party群页母本
    fans = copy.deepcopy(find_page(pages, "o_group_class"))
    fans["id"] = "o_group_fans"
    fans["name"] = "群聊 · 谷螟kafe的粉丝群"
    fans["url"] = "oo/group-fans.html"
    fans["stage16x9"] = True
    fans["stageTheme"] = "oo"
    remap_nodes(fans, "gfans")
    set_home_to_ending(fans)
    group = next(n for n in fans["nodes"] if n["type"] == "ooGroupChat")
    group.get("regionActions", {}).pop("pick_m8lma", None)
    group["props"].update({
        "title": "谷螟kafe的粉丝群", "groupNo": "728315904", "memberCount": "128 人",
        "announce": "维护谷螟老师，遇到黑帖统一转发。", "historyTitle": "谷螟kafe的粉丝群 · 消息记录", "history": [],
        "items": [
            msg("time", time="2026/11/30 20:10"),
            msg("text", name="谷螟kafe", role="群主", text="谷螟老师才是真正懂创作的人。", side="other", time="20:10"),
            msg("text", name="咖啡不加糖", role="管理员", text="多林木p也配和老师比？", side="other", time="20:11"),
            msg("text", name="半夏", text="她最近又在卖惨。", side="other", time="20:12"),
            msg("text", name="键盘手N", text="看到黑帖就转发，别给她洗白。", side="other", time="20:12"),
            msg("text", name="迟到的风", text="收到，看到就转。", side="other", time="20:13"),
            msg("text", name="赤地独行", text="嗯，我知道了。", side="me", time="20:14"),
        ],
    })
    members = next(n for n in fans["nodes"] if n["type"] == "ooGroupMembers")
    members["props"].update({
        "groupName": "谷螟kafe的粉丝群", "groupNo": "728315904", "count": "128",
        "intro": "谷螟Kafe 的粉丝聚集地", "announce": "维护谷螟老师，遇到黑帖统一转发。",
        "allText": "查看全部 128 人",
    })
    contacts = next(n for n in fans["nodes"] if n["type"] == "ooContacts")
    properties = contacts["props"]
    contacts = make_contacts()
    contacts["id"] = next(n["id"] for n in fans["nodes"] if n["type"] == "ooContacts")
    contacts["props"] = properties
    fans["nodes"] = [contacts if n["type"] == "ooContacts" else n for n in fans["nodes"]]
    pages.append(fans)

    # 曲岩 OO 主界面：沿用现有单聊母本，只保留标题栏、单聊窗、联系人栏
    c_main = copy.deepcopy(find_page(pages, "p_tcnr7h"))
    c_main["id"] = "o_c_main"
    c_main["name"] = "OO · 曲岩"
    c_main["url"] = "oo/c-main.html"
    c_main["stage16x9"] = True
    c_main["stageTheme"] = "oo"
    remap_nodes(c_main, "cmain")
    set_home_to_ending(c_main)
    chat = next(n for n in c_main["nodes"] if n["type"] == "ooChat")
    chat.pop("customRegions", None)
    chat.get("regionActions", {}).pop("pick_8wxfm", None)
    chat["props"].update({
        "title": "谷螟kafe", "myAvatar": me_avatar, "friendAvatar": friend_d,
        "inputPlaceholder": "按住 Win + Alt，使用语音输入文字", "sendText": "发送", "closeText": "关闭",
        "historyTitle": "谷螟kafe", "historySearch": "搜索", "dateLabel": "发送日期", "history": [],
        "items": [
            msg("time", time="2026/11/26 20:40"),
            msg("text", side="me", time="20:40", text="我想让你知道我站在你这边。她的那些私人信息，我可以发出去。"),
            msg("text", side="other", time="20:42", text="你自己决定，别说是我让你发的。"),
            msg("time", time="2026/11/27 21:40"),
            msg("text", side="other", time="21:40", text="这样吧，你最近正常发发动态就行，有什么事随时联系。"),
            msg("text", side="me", time="21:42", text="好的，我知道了。"),
            msg("time", time="2026/11/28 14:05"),
            msg("text", side="other", time="14:05", text="提供的消息不错，但这两天超话那边你就别再回了。"),
            msg("text", side="other", time="14:06", text="她那几个粉丝还在到处翻以前的聊天记录。"),
            msg("text", side="other", time="14:07", text="群里有些人说话也没个分寸，回头别把你再扯进去了。"),
            msg("text", side="me", time="14:10", text="那之前发的那些东西要删掉吗？"),
            msg("text", side="other", time="14:12", text="不用，突然删了反而显得心虚。"),
        ],
    })
    old_contacts = next(n for n in c_main["nodes"] if n["type"] == "ooContacts")
    new_contacts = make_contacts()
    new_contacts["id"] = old_contacts["id"]
    new_contacts["props"] = contacts_template["props"]
    c_main["nodes"] = [new_contacts if n["type"] == "ooContacts" else n for n in c_main["nodes"]]
    pages.append(c_main)

    # 曲岩与李林夕：真正单聊
    c_lin = copy.deepcopy(c_main)
    c_lin["id"] = "o_chat_c_lin"
    c_lin["name"] = "OO · 李林夕"
    c_lin["url"] = "oo/chat-c-lin.html"
    remap_nodes(c_lin, "clin")
    set_home_to_ending(c_lin)
    chat = next(n for n in c_lin["nodes"] if n["type"] == "ooChat")
    chat["id"] = "n_clin_chat"
    chat["props"].update({
        "title": "李林夕", "myAvatar": me_avatar, "friendAvatar": friend_lin,
        "historyTitle": "李林夕", "history": [],
        "items": [
            msg("time", time="2021/08/14 22:30"),
            msg("text", side="other", time="22:30", text="和曲岩一起做歌好开心。他是我在圈里最信任的人。"),
            msg("text", side="me", time="22:32", text="谢谢你愿意带我一起做歌。混音我再磨一版。"),
            msg("text", side="other", time="22:35", text="有人认真听完我的歌，真好。"),
            msg("time", time="2025/09/16"),
            msg("text", side="me", time="21:14", text="我真的不明白，我们认识这么久了，有什么话是不能说明白的？你非要把事情闹成这样吗？"),
            msg("time", time="2025/11/14"),
            msg("text", side="me", time="21:08", text="你有没有想过我的感受？你真的明白过一个力求体面的人的难处吗？"),
            msg("time", time="2026/01/01"),
            msg("text", side="me", time="00:02", text="元旦快乐。"),
            msg("time", time="2026/03/05"),
            msg("text", side="me", time="20:16", text="我们就不能好好说一次话吗？哪怕你骂我几句也行。"),
            msg("time", time="2026/06/23"),
            msg("text", side="me", time="23:31", text="我求你了，回我一下吧。"),
        ],
    })
    contacts = next(n for n in c_lin["nodes"] if n["type"] == "ooContacts")
    contacts["id"] = "n_clin_contacts"
    set_unified_contacts(contacts)
    pages.append(c_lin)

    # 反林party 只修动作和“整理经过”
    set_home_to_ending(by_id["o_group_class"])
    old_cls_contacts = next(n for n in by_id["o_group_class"]["nodes"] if n["type"] == "ooContacts")
    old_cls_contacts["props"]["account"] = contacts_template["props"]["account"]
    set_unified_contacts(old_cls_contacts)

    # ---------- OO 登录修正 ----------
    oo_login = by_id["o_login"]
    login_node = next(n for n in oo_login["nodes"] if n["type"] == "ooLogin")
    login_node["props"]["targetName"] = "赤地独行"
    login_node["regionActions"]["login"] = [{"type": "oologin", "page": "o_c_main"}]
    login_node["regionActions"]["useInitial"] = [{"type": "ooenter", "page": "p_tcnr7h"}]

    # ---------- 结案页 ----------
    pages.append({
        "id": "ending_truth", "section": "weijie", "name": "真相 · 捕梦网",
        "url": "weijie/ending-truth.html", "background": "#151725",
        "stage16x9": True, "stageTheme": "finale", "nodes": [
            txt("n_end_1", "档案 · 结案", size=13, color="#c9a36a", weight="600", lh=1.6),
            txt("n_end_2", "屏幕背后的真相", size=38, color="#f4efe6", weight="700", lh=1.35),
            txt("n_end_3", "第一起网暴\n应悠因多年陪跑、嫉妒与创作观矛盾，使用微界小号造谣，并借噼哩小号呼应。李林夕曾公开澄清，风波一度平息。", size=17, color="#d8dde6", lh=1.85),
            txt("n_end_4", "第二起网暴\n曲岩由站队与表忠心转为主动泄露李林夕的隐私，是直接推波助澜的人。谷螟Kafe 与其小团体提供了围攻氛围，并默许了这一切。", size=17, color="#d8dde6", lh=1.85),
            txt("n_end_5", "谁按下了最后一步\n两起网暴不是同一批人，也不是同一个主谋。每一句被默认、被转发、被围观的恶意，最后一起压在了一个人身上。", size=17, color="#e3d4b8", lh=1.85),
            txt("n_end_6", "网络会遗忘，但被留在屏幕上的名字不会。", size=20, color="#f4efe6", weight="600", lh=1.75),
            btn("n_end_7", "重新调查", "p_start", style="ghost"),
            btn("n_end_8", "回看应悠线", "b_elephant_private"),
            btn("n_end_9", "回看曲岩线", "o_c_main"),
        ],
    })

    # ---------- 现有页最小修复 ----------
    # 开场第一次搜索
    opening = by_id["p_tcnr7h"]
    set_goto(next(n for n in opening["nodes"] if n["type"] == "ooChat"), "pick_8wxfm", "search_linxi_name")

    # b_video：在视频信息后加到微界的明确入口
    video = by_id["b_video"]
    idx = next(i for i, n in enumerate(video["nodes"]) if n["id"] == "n_kl0qg45pd") + 1
    video["nodes"].insert(idx, btn("n_video_to_weibo", "查看她的微界主页  →", "we_linmu", y=90, x=140, w=600, style="primary"))

    # 微界小号：统一 UID，增加搜索结果入口
    elephant = by_id["w_elephant"]
    elephant["nodes"] = replace_plain(elephant["nodes"], "66120934", "398721054")
    idx = next(i for i, n in enumerate(elephant["nodes"]) if n["type"] == "profileHeader") + 1
    elephant["nodes"].insert(idx, btn("n_eleph_search_clue", "沿着截图线索继续调查  →", "search_elephant_bili", y=90, x=140, w=600, style="primary"))

    # 噼哩小号：从公开动态进入登录
    elephant_b = by_id["b_elephant"]
    idx = next(i for i, n in enumerate(elephant_b["nodes"]) if n["type"] == "biliSpaceTabs") + 1
    elephant_b["nodes"].insert(idx, btn("n_be_private_entry", "登录小号查看完整动态  →", "b_elephant_login", y=90, x=140, w=600, style="primary"))

    # 李林夕公开线索：UID + 账号名组合
    we_lin = by_id["we_linmu"]
    post_tpl = copy.deepcopy(find_node(we_lin, "n_linmu_ext_31"))
    post_tpl["id"] = "n_linmu_pwd_hint"
    post_tpl["props"].update({
        "name": "油咩_油咩", "time": "1 小时前 · 来自 微界网页版", "visibility": "public",
        "content": "记性越来越差了。账号一多就记不住密码，最后干脆把噼哩那串数字 ID 和站内名字拼在一起，省得再写本子上。",
        "contentFormat": "text", "image": "", "reposts": "0", "comments": "0", "likes": "12",
        "commentList": [], "repostList": [], "pinned": False,
    })
    post_tpl["regionActions"] = {"repost": [{"type": "toggle", "panel": "repost"}], "comment": [{"type": "toggle", "panel": "comment"}]}
    idx = next(i for i, n in enumerate(we_lin["nodes"]) if n["id"] == "n_tmn3vkncw") + 1
    we_lin["nodes"].insert(idx, post_tpl)

    # 论坛账号统一
    for page in pages:
        for n in page["nodes"]:
            if n["type"] == "forumHeader":
                n["props"]["account"] = "20160529"
                n["props"]["password"] = "moyan0529"

    # 赤地独行两份资料统一：采用 p_lactyh 的较新资料，并修账号标识/密码线索
    b_chidi = by_id["b_chidi"]
    p_la = by_id["p_lactyh"]
    newer = next(n for n in p_la["nodes"] if n["type"] == "biliSpaceBanner")["props"]
    for n in b_chidi["nodes"]:
        if n["type"] == "biliSpaceBanner":
            for k in ("level", "sign", "statFollow", "statFans", "statLikes", "statPlays"):
                n["props"][k] = newer.get(k, n["props"].get(k))
            n["props"]["space"] = "chidi"
        elif n["type"] == "biliSpaceTabs":
            n["props"]["space"] = "chidi"
            n["props"]["videosCount"] = "32"
            n["props"]["collectionsCount"] = "3"
            n["props"]["favoritesCount"] = "3"
            set_goto(n, "tab.dynamic", "p_lactyh")
        elif n["type"] == "biliSpaceSidebar":
            newer_side = next(x for x in p_la["nodes"] if x["type"] == "biliSpaceSidebar")["props"]
            for k in ("uid", "birthday", "school", "noticeTitle", "noticeText", "liveTitle", "liveText", "space"):
                n["props"][k] = newer_side.get(k)
            n["props"]["birthday"] = "2003-08-01"
    for n in p_la["nodes"]:
        if n["type"] == "biliSpaceBanner":
            n["props"]["space"] = "chidi"
        elif n["type"] == "biliSpaceTabs":
            n["props"]["space"] = "chidi"
            set_goto(n, "tab.videos", "b_chidi_video")
            set_goto(n, "tab.dynamic", "p_lactyh")
        elif n["type"] == "biliSpaceSidebar":
            n["props"].update({"space": "chidi", "birthday": "2003-08-01"})
        elif n["id"] == "n_pyw93bqp0":
            n["props"]["content"] = "今天登一个好久没用的网站，试了半天密码才想起来。我的生日是 2003 年 8 月 1 日；OO 的密码一直没换过，就是生日加上第一首原创《当我谈过去现在与未来》的名字首字母，想忘都难哈哈哈。"

    # 搜索关键词：保留旧规则，只追加主线入口
    kws = state.setdefault("searchKeywords", [])
    def add_kw(keys, page, label):
        if not any(k.get("page") == page and k.get("keys") == keys for k in kws):
            kws.append({"keys": keys, "page": page, "label": label, "section": "", "account": "", "loginOnly": False})
    add_kw(["李林夕的网名"], "search_linxi_name", "搜索：李林夕的网名")
    add_kw(["我怕被人暗地笑话"], "search_elephant_bili", "搜索：我怕被人暗地笑话")
    add_kw(["谷螟Fake", "谷螟fake"], "search_mistfake", "搜索：谷螟Fake")

    state["savedAt"] = int(time.time() * 1000)
    state["activePage"] = "p_start"
    state["activeSection"] = "weijie"

    # ---------- 保存前审计 ----------
    ids = [p["id"] for p in pages]
    if len(ids) != len(set(ids)) or ids[:46] != before_ids:
        raise SystemExit("页面 ID 审计失败：有重复或旧页面顺序被改变")
    if any(new_id not in set(ids) for new_id in new_ids):
        raise SystemExit("新页面装配不完整")
    idset = set(ids)
    missing = []
    for page in pages:
        for n in page["nodes"]:
            lists = []
            if n.get("actions"):
                lists.append(n["actions"])
            lists += list((n.get("regionActions") or {}).values())
            for acts in lists:
                for a in acts or []:
                    if a.get("page") and a["page"] not in idset:
                        missing.append((page["id"], n["id"], a.get("type"), a["page"]))
    if missing:
        raise SystemExit(f"仍有悬空目标：{missing}")

    PROJECT.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "before": len(before_ids), "after": len(ids), "added": len(new_ids),
        "old_pages_preserved": ids[:46] == before_ids,
        "first": ids[0], "dangling_targets": len(missing),
        "new_pages": new_ids,
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
