"""用户第二轮验收返修：撤新增按钮、统一噼哩头像登录态、打通跨账号搜索。"""
from __future__ import annotations

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
PROJECT = ROOT / "微界 · 交互界面.mdproj.json"

ADDED_BUTTON_IDS = {
    "n_eleph_search_clue",
    "n_be_private_entry",
    "n_linmu_supertopic_entry",
    "n_ftc_profile_entry",
    "n_ftd_profile_entry",
    "n_video_to_weibo",
}


def main():
    state = json.loads(PROJECT.read_text(encoding="utf-8"))
    pages = state["pages"]
    by_id = {p["id"]: p for p in pages}

    # 只撤掉后加进旧页面的引导按钮，不删除旧页面原有节点。
    removed = []
    for page in pages:
        kept = []
        for node in page["nodes"]:
            if node.get("id") in ADDED_BUTTON_IDS:
                removed.append((page["id"], node.get("id")))
            else:
                kept.append(node)
        page["nodes"] = kept

    # 论坛资料页改由原有楼层作者头像进入，不增加新按钮。
    for pid in ("f_thread_c", "f_thread_d"):
        for node in by_id[pid]["nodes"]:
            if node.get("type") == "forumFloor" and (node.get("props") or {}).get("author") == "曲岩":
                node.setdefault("regionActions", {})["avatar"] = [
                    {"type": "goto", "page": "f_user_quyan"}
                ]

    # 所有噼哩顶栏头像：未登录进登录页，登录后显示本人头像并回本人主页。
    bili_login = {"type": "biliavatar", "page": "b_elephant_private", "loginPage": "b_elephant_login"}
    for page in pages:
        if page.get("section") != "bili":
            continue
        for node in page["nodes"]:
            if node.get("type") == "biliHeader":
                node.setdefault("regionActions", {})["avatar"] = [dict(bili_login)]

    # 删除子代理后来塞进登录页的硬提示；不保留直接给出公式的文案。
    login_page = by_id["b_elephant_login"]
    login_page["nodes"] = [n for n in login_page["nodes"] if n.get("id") != "n_bel_hint"]
    for node in login_page["nodes"]:
        if node.get("type") == "weiboLogin":
            node.setdefault("regionActions", {})["forgot"] = [
                {"type": "toast", "text": "无法找回密码，请根据公开信息回忆"}
            ]

    # 噼哩是公开空间检索：主角调查需要跨账号查 HotAru/多林木p/赤地独行。
    for kw in state.get("searchKeywords", []):
        target = by_id.get(kw.get("page"))
        if target and target.get("section") == "bili":
            kw["account"] = "*"

    state["activePage"] = "p_start"
    state["activeSection"] = "weijie"
    PROJECT.write_text(
        json.dumps(state, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(json.dumps({"removed": removed, "pages": len(pages)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
