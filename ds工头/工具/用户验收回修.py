"""处理用户 2026-12-19 验收意见；只修改工作工程 JSON，可重复运行。"""
from __future__ import annotations

import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
PROJECT = ROOT / "微界 · 交互界面.mdproj.json"

TREND_TARGETS = {
    "赠一诗笺": "p_nhngb",
    "谷螟Kafe回南天": "we_mist",
    "创作观之争": "we_tag",
    "神仙鱼": "we_leak",
    "雾岛独行": "b_chidi",
}


def clean_toast(text: str):
    """返回替换后的 action；返回 None 表示静默无效果。"""
    text = str(text or "")
    m = re.search(r"进入\s*#([^#]+)#\s*词条", text)
    if m and m.group(1) in TREND_TARGETS:
        return {"type": "goto", "page": TREND_TARGETS[m.group(1)]}
    if "播放" in text:
        return {"type": "toast", "text": "视频暂时无法播放"}
    replacements = {
        "已关注（示例）": "已关注",
        "发消息（示例）": "私信功能暂未开放",
        "弹幕已发送（示例）": "弹幕已发送",
        "弹幕设置（示例）": "弹幕设置暂未开放",
        "只看视频（示例）": "筛选功能暂未开放",
        "已点赞（示例）": "已点赞",
        "已投币（示例）": "已投币",
        "已收藏（示例）": "已收藏",
        "已转发（示例）": "已转发",
    }
    if text in replacements:
        return {"type": "toast", "text": replacements[text]}
    if "（示例）" in text:
        return {"type": "toast", "text": text.replace("（示例）", "")}
    if "示例：" in text or "示例:" in text:
        return None
    return {"type": "toast", "text": text}


def clean_action_list(actions):
    out = []
    for action in actions or []:
        if action.get("type") == "toast":
            cleaned = clean_toast(action.get("text", ""))
            if cleaned is not None:
                out.append(cleaned)
        else:
            out.append(action)
    return out


def clean_node_actions(node):
    if node.get("actions"):
        node["actions"] = clean_action_list(node["actions"])
    regions = node.get("regionActions")
    if isinstance(regions, dict):
        for key in list(regions):
            cleaned = clean_action_list(regions[key])
            if cleaned:
                regions[key] = cleaned
            else:
                del regions[key]


def clean_props_strings(value):
    if isinstance(value, dict):
        for key, item in value.items():
            if key == "note" and item == "示例":
                value[key] = ""
            elif key == "subtitle" and isinstance(item, str) and "（示例）" in item:
                value[key] = "以下为本届公开资料"
            elif key == "hint" and isinstance(item, str) and "示例播放器" in item:
                value[key] = "当前未配置视频源"
            else:
                clean_props_strings(item)
    elif isinstance(value, list):
        for item in value:
            clean_props_strings(item)


def main():
    state = json.loads(PROJECT.read_text(encoding="utf-8"))
    pages = state["pages"]

    # 1. 搜索“李林夕的网名”页由用户确认不需要，直接恢复委托→多林木p主页。
    pages[:] = [p for p in pages if p["id"] != "search_linxi_name"]
    state["searchKeywords"] = [
        k for k in state.get("searchKeywords", []) if k.get("page") != "search_linxi_name"
    ]
    by_id = {p["id"]: p for p in pages}
    opening = by_id["p_tcnr7h"]
    for node in opening["nodes"]:
        if node["type"] == "ooChat":
            node.setdefault("regionActions", {})["pick_8wxfm"] = [
                {"type": "goto", "page": "b_space"}
            ]
        elif node["type"] == "ooContacts":
            items = node.setdefault("props", {}).setdefault("items", [])
            items[:] = [it for it in items if it.get("name") != "旧高三14班同学群"]
            if items and items[0].get("name") == "李林夕爸爸":
                items[0]["badge"] = ""
            # 默认已打开父亲对话；其他会话本轮均为占位，点击无反应。
            node["regionActions"] = {}

    # 2. b_video 不再放微界主页跳转（用户在工坊先删过，磁盘工程同步删除）。
    video = by_id["b_video"]
    video["nodes"] = [n for n in video["nodes"] if n.get("id") != "n_video_to_weibo"]

    # 3. 多林木p空间右上角头像当前页自跳转无意义，取消该动作。
    space = by_id["b_space"]
    for node in space["nodes"]:
        if node["type"] == "biliHeader":
            node.setdefault("regionActions", {}).pop("avatar", None)

    # 4. 全工程清理“示例”飘字；热门词条改成真实跳转，视频无源统一提示。
    for page in pages:
        for node in page["nodes"]:
            clean_node_actions(node)
            clean_props_strings(node.get("props", {}))

    # 5. 删除首页残留的不存在旧搜索关键词后保持开始页不变。
    state["activePage"] = "p_start"
    state["activeSection"] = "weijie"
    PROJECT.write_text(
        json.dumps(state, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(json.dumps({"pages": len(pages), "removed": "search_linxi_name"}, ensure_ascii=False))


if __name__ == "__main__":
    main()
