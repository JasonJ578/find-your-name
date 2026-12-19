"""修正多林木p动态页误用夜航星小样动态的问题；可重复运行。"""
from __future__ import annotations

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
PROJECT = ROOT / "微界 · 交互界面.mdproj.json"

COMMENTS = [
    "终于等到了，零点一定来听。",
    "这句“每一层都留得完整一点”好喜欢。",
    "从预告就开始等了，终于要发了！",
    "辛苦啦，明天准时来。",
    "封面和标题已经准备好了，蹲零点。",
    "《捕梦网》前面的片段就很喜欢，期待完整版。",
    "明天见。",
    "已经设好提醒了。",
    "最后一句好戳。",
    "上线就三连。",
]
REPOSTS = [
    "蹲零点！",
    "终于等到了。",
    "明天听完再来聊。",
    "期待完整版。",
    "定了闹钟。",
    "《捕梦网》终于来了。",
    "辛苦了。",
    "分享给朋友了。",
    "等完整版。",
    "先占个前排。",
]


def main():
    state = json.loads(PROJECT.read_text(encoding="utf-8"))
    page = next(p for p in state["pages"] if p["id"] == "b_dynamic")
    changed = 0
    for node in page["nodes"]:
        if node.get("type") == "biliDynamicCard":
            for kind in ("commentList", "repostList"):
                for item in (node.get("props") or {}).get(kind, []) or []:
                    if item.get("name") == "夜航星":
                        item["name"] = "和声老师"
                        changed = 1
        if node["id"] != "n_vi4y545pd":
            continue
        props = node["props"]
        before = json.dumps(props, ensure_ascii=False)
        props.update({
            "name": "多林木p",
            "date": "11月30日 20:36",
            "content": "《捕梦网》最后一段混音做完了。\n明天零点发。\n这次不赶了，想把每一层都留得完整一点。",
            "contentFormat": "text",
            "pinned": False,
        })
        for i, text in enumerate(COMMENTS):
            props["commentList"][i]["content"] = text
            props["commentList"][i]["contentFormat"] = "text"
            props["commentList"][i]["time"] = f"11月30日 {20 + (i * 7 + 3) // 60:02d}:{(i * 7 + 3) % 60:02d}"
        for i, text in enumerate(REPOSTS):
            props["repostList"][i]["content"] = text
            props["repostList"][i]["contentFormat"] = "text"
            props["repostList"][i]["time"] = f"11月30日 {20 + (i * 5 + 9) // 60:02d}:{(i * 5 + 9) % 60:02d}"
        if json.dumps(props, ensure_ascii=False) != before:
            changed += 1
    if not changed:
        print("no change needed")
        return
    state["activePage"] = "p_start"
    state["activeSection"] = "weijie"
    PROJECT.write_text(
        json.dumps(state, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print("updated n_vi4y545pd")


if __name__ == "__main__":
    main()
