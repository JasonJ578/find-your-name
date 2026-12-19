"""撤掉不自然的引导按钮/说明文字，并保持自然跳转。可重复运行。"""
from __future__ import annotations

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
PROJECT = ROOT / "微界 · 交互界面.mdproj.json"

REMOVE_NODE_IDS = {
    "n_bepriv_next",
    "n_bel_back",
    "n_linmu_pwd_hint",
    "n_seb_3",
    "n_seb_6",
    "n_smf_3",
    "n_adc_6",
}

ORIGINAL_POST_TEXT = {
    ("p_lactyh", "n_pyw93bqp0"):
        "今天登一个好久没用的网站，试了半天密码才想起来。还好OO的密码一直没换过，生日加上第一首原创的名字首字母，想忘都难哈哈哈。",
    ("we_linmu", "n_vf3linmu"):
        "开始编我没说过的话了。\n三年前的微博被翻出来截图，扔进谷螟Kafe的粉丝群里。\n我不知道还能不能继续写。\n这个圈子好像只奖励最会喊的那一拨。",
}


def main():
    state = json.loads(PROJECT.read_text(encoding="utf-8"))
    pages = state["pages"]
    by_id = {p["id"]: p for p in pages}
    removed = []

    for page in pages:
        kept = []
        for node in page["nodes"]:
            if node.get("id") in REMOVE_NODE_IDS:
                removed.append((page["id"], node.get("id")))
            else:
                kept.append(node)
        page["nodes"] = kept

    # 恢复被代理塞入提示的原帖原文。
    for (pid, nid), text in ORIGINAL_POST_TEXT.items():
        for node in by_id[pid]["nodes"]:
            if node.get("id") == nid:
                node.setdefault("props", {})["content"] = text
                node["props"]["contentFormat"] = "text"

    # 曲岩原有微博里的歌名做成自然站内链接，不新增文字。
    for node in by_id["we_herd"]["nodes"]:
        if node.get("id") == "n_herd_ext_28":
            node["props"]["content"] = (
                '最近一直在听<a data-goto="b_chidi">《雾岛独行》</a>的旧 demo。\n'
                "有些东西当时觉得不好，现在听又觉得挺好。"
            )
            node["props"]["contentFormat"] = "html"

    # 学校入口原本就有点击动作，但小字不够明显；改同一字段的可见文案，不新增按钮。
    for pid in ("b_hotaru", "b_hotaru_dyn"):
        for node in by_id[pid]["nodes"]:
            if node.get("type") == "biliSpaceSidebar":
                node.setdefault("regionActions", {})["school"] = [
                    {"type": "goto", "page": "o_school"}
                ]
                node["props"]["school"] = "南城大学 · 进入官网 ›"

    # 把原本就存在的“谷螟Kafe”搜索接到结果页，去掉无来源的“谷螟Fake”硬设定。
    for kw in state.get("searchKeywords", []):
        if "谷螟Kafe" in (kw.get("keys") or []):
            kw["page"] = "search_mistfake"
            kw["label"] = "搜索：谷螟Kafe"
    state["searchKeywords"] = [
        kw for kw in state.get("searchKeywords", [])
        if not (kw.get("page") == "search_mistfake" and "谷螟Fake" in (kw.get("keys") or []))
    ]
    sm = by_id["search_mistfake"]
    sm["name"] = "搜索 · 谷螟Kafe"
    for node in sm["nodes"]:
        if node.get("id") == "n_smf_2":
            node["props"]["content"] = "“谷螟Kafe”"

    state["activePage"] = "p_start"
    state["activeSection"] = "weijie"
    PROJECT.write_text(
        json.dumps(state, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(json.dumps({"removed": removed, "pages": len(pages)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
