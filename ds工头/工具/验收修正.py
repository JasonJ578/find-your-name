"""按只读验收报告做最小修复；只修改工作工程 JSON，可重复运行。"""
from __future__ import annotations

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
PROJECT = ROOT / "微界 · 交互界面.mdproj.json"


def button(node_id, label, target, *, x=140, w=600, y=90, style="primary"):
    return {
        "id": node_id,
        "type": "button",
        "x": x,
        "y": y,
        "w": w,
        "props": {"label": label, "style": style, "align": "center"},
        "actions": [],
        "regionActions": {"button": [{"type": "goto", "page": target}]},
    }


def ensure_button(page, node_id, label, target, **kwargs):
    if any(n.get("id") == node_id for n in page["nodes"]):
        return 0
    page["nodes"].append(button(node_id, label, target, **kwargs))
    return 1


def main():
    state = json.loads(PROJECT.read_text(encoding="utf-8"))
    pages = state["pages"]
    by_id = {p["id"]: p for p in pages}
    changes = []

    # 开始页压进 562.5 首屏
    start = by_id["p_start"]
    style = {
        "n_start_eyebrow": (13, 1.7),
        "n_start_title": (68, 1.15),
        "n_start_accent": (16, 1.3),
        "n_start_tagline": (22, 1.7),
        "n_start_synopsis": (15, 1.8),
        "n_start_notice": (13, 1.65),
        "n_start_helper": (12, 1.5),
    }
    for n in start["nodes"]:
        if n["id"] in style:
            size, lh = style[n["id"]]
            n["y"] = 58
            n["props"]["size"] = size
            n["props"]["lineHeight"] = lh
        elif n["id"] == "n_start_button":
            n.update({"x": 420, "y": 503, "w": 160})
    changes.append("开始页首屏布局")

    # 应悠私密页按钮并入动态卡同一列
    private = by_id["b_elephant_private"]
    for n in private["nodes"]:
        if n["type"] == "button" and any(
            a.get("page") == "p_lactyh"
            for acts in (n.get("regionActions") or {}).values()
            for a in acts or []
        ):
            n.update({"x": 140, "w": 600})
    for n in private["nodes"]:
        if n["type"] == "biliSpaceTabs":
            n.setdefault("regionActions", {})["tab.dynamic"] = [
                {"type": "goto", "page": "b_elephant_private"}
            ]
    changes.append("私密页按钮归属与动态标签")

    # 给超话一个显式入口，并让私密内容出现“谷螟Fake”称呼
    we_lin = by_id["we_linmu"]
    if not any(
        a.get("page") == "p_nhngb"
        for n in we_lin["nodes"]
        for acts in (n.get("regionActions") or {}).values()
        for a in acts or []
    ):
        btn = button(
            "n_linmu_supertopic_entry",
            "进入「赠一诗笺」超话  →",
            "p_nhngb",
            x=140,
            w=600,
            style="primary",
        )
        insert_at = 1 + next(
            i for i, n in enumerate(we_lin["nodes"]) if n["id"] == "n_linmu_pwd_hint"
        )
        we_lin["nodes"].insert(insert_at, btn)
        changes.append("赠一诗笺入口")
    for n in we_lin["nodes"]:
        if n["id"] == "n_vf3linmu":
            content = n["props"].get("content", "")
            if "谷螟Fake" not in content:
                n["props"]["content"] = content.replace(
                    "我不知道还能不能继续写。",
                    "他们甚至给那个话题起了个名字：“谷螟Fake”。 我不知道还能不能继续写。",
                )
                changes.append("谷螟Fake 线索来源")

    # 论坛关键帖到曲岩资料页的显式入口
    for pid, nid in (
        ("f_thread_c", "n_ftc_profile_entry"),
        ("f_thread_d", "n_ftd_profile_entry"),
    ):
        page = by_id[pid]
        added = ensure_button(
            page,
            nid,
            "查看曲岩的论坛资料  →",
            "f_user_quyan",
            x=140,
            w=600,
            style="ghost",
        )
        if added:
            changes.append(f"{pid} 资料入口")

    # 曲岩 OO 身份一致
    for pid in ("o_c_main", "o_chat_c_lin"):
        for n in by_id[pid]["nodes"]:
            if n["type"] == "ooTitlebar":
                n["props"]["user"] = "赤地独行"
            elif n["type"] == "ooChat":
                n["props"]["meSign"] = "无病呻吟是苦口良药 一口饮下"
    changes.append("曲岩 OO 用户身份")

    # 应悠登录页小修
    for n in by_id["b_elephant_login"]["nodes"]:
        if n["type"] == "weiboLogin":
            n["props"]["brand"] = "噼哩噼哩"
    changes.append("应悠登录页品牌名")

    PROJECT.write_text(
        json.dumps(state, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(json.dumps({"changes": changes, "pages": len(pages)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
