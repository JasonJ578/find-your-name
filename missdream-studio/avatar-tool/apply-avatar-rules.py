# -*- coding: utf-8 -*-
"""
按最终规则重排头像，可反复运行：
1. 特殊 NPC（按平台 + 账号别名，忽略大小写）使用专属头像；以后新增同名特殊图可自动识别。
2. 普通 NPC 使用对应平台的已裁剪普通池；同一账号永久固定同一张。
3. 已经正确命中对应素材的记录不换图；以后新增评论只给新账号补图，不打乱旧账号。
4. 空间横幅（biliSpaceBanner / profileHeader）的普通账号保持纯色占位，不抽普通池。
5. 人物卡、创作团队按普通 NPC 规则处理；群聊不是 NPC，保持不变。

默认只做预演；加 --apply 才会先备份、再写回主工程。
"""
import argparse
import base64
import collections
import datetime
import hashlib
import io
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")

parser = argparse.ArgumentParser(description="按平台/特殊NPC规则稳定分配捕梦网头像")
parser.add_argument("--apply", action="store_true", help="真正写回工程（默认只预演）")
parser.add_argument("--check", action="store_true", help="只检查；仍有待改头像时退出码为 1")
parser.add_argument("--project", help="工程 JSON 路径；默认用仓库根目录的 微界 · 交互界面.mdproj.json")
parser.add_argument("--report", help="改动报告 JSON 路径；默认写到系统临时目录")
parser.add_argument("--backup", help="--apply 时的备份路径；默认写到系统临时目录")
args = parser.parse_args()

TOOL_DIR = Path(__file__).resolve().parent
STUDIO_DIR = TOOL_DIR.parent
ROOT = STUDIO_DIR.parent
PROJECT = Path(args.project).resolve() if args.project else ROOT / "微界 · 交互界面.mdproj.json"
AVATAR_ROOT = STUDIO_DIR / "头像"
POOL_ROOT = AVATAR_ROOT / "已经裁剪的头像"
SPECIAL_ROOT = AVATAR_ROOT / "已裁剪的特殊npc头像"
REPORT = Path(args.report).resolve() if args.report else Path(tempfile.gettempdir()) / "find-your-name-avatar-report.json"

PLATFORM_MAP = {"微界": "微博", "噼哩噼哩": "b站", "OO": "qq", "论坛": "论坛"}
ORDINARY_DIRS = {"微博": "微博", "b站": "B站", "qq": "qq", "论坛": "论坛"}

# 文件名 -> 工程里实际显示名。比较时统一 strip().casefold()。
SPECIAL_ACCOUNTS = {
    "微博": {
        "李林夕_油咩_油咩": ["油咩_油咩"],
        "谷螟Kafe": ["谷螟Kafe"],
        "曲岩群居动物": ["群居动物"],
        "曲岩神仙鱼": ["神仙鱼"],
        "应悠柚子皮会晒干": ["柚子皮晒干会变硬"],
    },
    "b站": {
        "李林夕_多林木p": ["多林木p"],
        "谷螟Kafe": ["谷螟Kafe"],
        "江野北纬三十度": ["北纬三十度"],
        "曲岩赤地独行": ["赤地独行"],
        "应悠Hotaru": ["HotAru"],
        "应悠我怕被人暗地笑话": ["我怕被人暗地笑话"],
    },
    "qq": {
        "谷螟Kafe": ["谷螟kafe"],
        "李林夕": ["李林夕"],
        "李林夕父母qq": ["李林夕爸爸"],
        "曲岩qq": ["曲岩", "赤地独行"],
    },
    "论坛": {
        "江野论坛": ["江野"],
        "曲岩论坛": ["曲岩"],
    },
}

def norm_name(s):
    return str(s or "").strip().casefold()

def natural_key(p):
    # 所有普通池文件名都是 固定前缀两位以上编号，可直接按 stem 排序。
    return p.stem

ordinary_files = {}
for plat, dirname in ORDINARY_DIRS.items():
    ordinary_files[plat] = sorted((POOL_ROOT / dirname).glob("*.png"), key=natural_key)

special_files = {}
special_alias = {}
for plat, mapping in SPECIAL_ACCOUNTS.items():
    special_files[plat] = {}
    special_alias[plat] = {}
    plat_dir = SPECIAL_ROOT / ("b站" if plat == "b站" else plat)
    discovered = sorted(p.stem for p in plat_dir.glob("*.png"))
    for fname in list(mapping.keys()):
        if fname not in discovered:
            raise FileNotFoundError(f"特殊头像不存在: {plat_dir / (fname + '.png')}")
    for fname in discovered:
        # 旧表里的别名优先；以后新放入、与账号同名的特殊图自动生效。
        aliases = mapping.get(fname, [fname])
        p = plat_dir / (fname + ".png")
        special_files[plat][fname] = p
        for alias in aliases:
            k = norm_name(alias)
            if k in special_alias[plat]:
                raise ValueError(f"特殊别名重复: {plat}/{alias}")
            special_alias[plat][k] = fname

# 群会话不是 NPC，不参与普通头像随机。
GROUP_NAMES = {"反林party", "谷螟kafe的粉丝群", "旧高三14班同学群", "昨日圆车尾数血疫游戏群"}

def is_group_contact(r):
    if r["nodeType"] != "ooContacts" or r["property"] != "items":
        return False
    k = norm_name(r["name"])
    return k in {norm_name(x) for x in GROUP_NAMES} or k.endswith("群") or k.endswith("party") or k.endswith("组")

def parse_image(data_url):
    if not isinstance(data_url, str) or not data_url.startswith("data:image/"):
        return None
    try:
        if ";base64," in data_url:
            raw = base64.b64decode(data_url.split(",", 1)[1])
        else:
            return None
        return Image.open(io.BytesIO(raw)).convert("RGBA")
    except Exception:
        return None

def thumb_of_image(img, size=32):
    bg = Image.new("RGBA", img.size, (255, 255, 255, 255))
    bg.alpha_composite(img)
    return list(bg.convert("RGB").resize((size, size), Image.Resampling.LANCZOS).getdata())

def thumb_of_path(path, size=32):
    return thumb_of_image(Image.open(path).convert("RGBA"), size)

def mean_diff(a, b):
    total = 0
    for (r1, g1, b1), (r2, g2, b2) in zip(a, b):
        total += abs(r1 - r2) + abs(g1 - g2) + abs(b1 - b2)
    return total / (len(a) * 3)

pool_thumbs = {}
for plat, paths in ordinary_files.items():
    pool_thumbs[plat] = {p.name: thumb_of_path(p) for p in paths}
special_thumbs = {}
for plat, mapping in special_files.items():
    special_thumbs[plat] = {fname + ".png": thumb_of_path(p) for fname, p in mapping.items()}

project = json.loads(PROJECT.read_text(encoding="utf-8"))
records = []

def pick_name(obj):
    for k in ("name", "user", "username", "userName", "author", "nick", "nickname", "account", "from", "sender", "displayName"):
        v = obj.get(k)
        if isinstance(v, str) and v.strip():
            return v.strip()
    return ""

def platform_for(node_type, section):
    if node_type.startswith("bili"):
        return "b站"
    if node_type.startswith("oo"):
        return "qq"
    if node_type.startswith("forum"):
        return "论坛"
    if node_type == "post":
        return "微博"
    return PLATFORM_MAP.get(section, "微博")

def walk(obj, path, meta, parent_key):
    if isinstance(obj, list):
        for i, v in enumerate(obj):
            walk(v, f"{path}[{i}]", meta, parent_key)
        return
    if not isinstance(obj, dict):
        return
    avatar_keys = [k for k in obj if k.lower() in ("avatar", "avatarurl", "avatarsrc") and isinstance(obj[k], str) and obj[k]]
    if avatar_keys:
        rec = {
            "obj": obj,
            "avatar_key": avatar_keys[0],
            "path": path,
            "page": meta["page"],
            "pageName": meta["pageName"],
            "section": meta["section"],
            "nodeId": meta["nodeId"],
            "nodeType": meta["nodeType"],
            "property": parent_key,
            "name": pick_name(obj),
            "platform": platform_for(meta["nodeType"], meta["section"]),
            "old_avatar": obj[avatar_keys[0]],
        }
        records.append(rec)
    avset = set(avatar_keys)
    for k, v in obj.items():
        if k in avset:
            continue
        walk(v, f"{path}.{k}", meta, k)

for pg in project["pages"]:
    for node in pg.get("nodes", []):
        walk(node.get("props") or {}, "props", {
            "page": pg["id"],
            "pageName": pg.get("name", ""),
            "section": pg.get("section", ""),
            "nodeId": node.get("id", ""),
            "nodeType": node.get("type", ""),
        }, "props")

# 缓存每条旧头像与素材的匹配，防止重复解码。
match_cache = {}
def classify_record(r):
    data = r["old_avatar"]
    if data.startswith("data:image/svg+xml"):
        return {"kind": "svg", "file": "", "diff": None}
    h = hashlib.sha256(data.encode("utf-8")).hexdigest()
    if h in match_cache:
        return match_cache[h]
    img = parse_image(data)
    if img is None:
        ans = {"kind": "unknown", "file": "", "diff": None}
        match_cache[h] = ans
        return ans
    t = thumb_of_image(img)
    plat = r["platform"]
    best = None
    for fname, ft in pool_thumbs.get(plat, {}).items():
        d = mean_diff(t, ft)
        if best is None or d < best[0]:
            best = (d, "pool", fname)
    for fname, ft in special_thumbs.get(plat, {}).items():
        d = mean_diff(t, ft)
        if best is None or d < best[0]:
            best = (d, "special", fname)
    ans = {"kind": best[1], "file": best[2], "diff": round(best[0], 3)}
    match_cache[h] = ans
    return ans

for r in records:
    r["match"] = classify_record(r)

def exact_match(r):
    m = r["match"]
    return m["kind"] in ("pool", "special") and m["diff"] is not None and m["diff"] <= 10

def png_to_data_url(path):
    img = Image.open(path).convert("RGBA")
    buf = io.BytesIO()
    # 256x256 WebP，保留透明通道，80 质量与既有内嵌数据体量接近。
    img.save(buf, format="WEBP", quality=80, method=6)
    return "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii")

# 为每张池/特殊素材找现有可复用的内嵌值；没有才从 PNG 生成 WebP。
pool_data = {}
for plat, paths in ordinary_files.items():
    for p in paths:
        candidates = []
        for r in records:
            m = r["match"]
            if r["platform"] == plat and m["kind"] == "pool" and m["file"] == p.name and m["diff"] <= 10:
                candidates.append(r["old_avatar"])
        pool_data[(plat, p.name)] = collections.Counter(candidates).most_common(1)[0][0] if candidates else png_to_data_url(p)

special_data = {}
for plat, mapping in special_files.items():
    for fname, p in mapping.items():
        candidates = []
        for r in records:
            m = r["match"]
            if r["platform"] == plat and m["kind"] == "special" and m["file"] == fname + ".png" and m["diff"] <= 10:
                candidates.append(r["old_avatar"])
        special_data[(plat, fname)] = collections.Counter(candidates).most_common(1)[0][0] if candidates else png_to_data_url(p)

# 普通账号：已有正确普通池图的，先收集为固定映射；其余用稳定随机并按使用次数均衡。
ordinary_groups = collections.defaultdict(list)
for r in records:
    if not r["name"]:
        continue
    if is_group_contact(r):
        r["disposition"] = "group_skipped"
        continue
    key = norm_name(r["name"])
    if key in special_alias[r["platform"]]:
        r["special_file"] = special_alias[r["platform"]][key]
        r["disposition"] = "special"
        continue
    if r["nodeType"] in ("biliSpaceBanner", "profileHeader") and r["property"] == "props":
        r["disposition"] = "space_banner_placeholder"
        continue
    r["disposition"] = "ordinary"
    ordinary_groups[(r["platform"], key)].append(r)

chosen = {}
usage = {plat: collections.Counter() for plat in ordinary_files}
group_votes = {}
for key, arr in ordinary_groups.items():
    plat, namekey = key
    votes = collections.Counter(
        r["match"]["file"] for r in arr
        if exact_match(r) and r["match"]["kind"] == "pool"
    )
    group_votes[key] = votes
    if votes:
        # 票数最多；平票取文件名较早，保证结果稳定。
        fname = sorted(votes.items(), key=lambda kv: (-kv[1], kv[0]))[0][0]
        chosen[key] = fname
        usage[plat][fname] += 1

remaining = [k for k in ordinary_groups if k not in chosen]
remaining.sort(key=lambda k: hashlib.sha256((k[0] + "|" + k[1] + "|find-your-name-20261220").encode("utf-8")).digest())
for key in remaining:
    plat, namekey = key
    names = [p.name for p in ordinary_files[plat]]
    seed = hashlib.sha256((plat + "|" + namekey + "|avatar-pool-20261220").encode("utf-8")).digest()
    def rank(n):
        h = hashlib.sha256(seed + ("|" + n).encode("utf-8")).digest()
        return (usage[plat][n], h)
    fname = min(names, key=rank)
    chosen[key] = fname
    usage[plat][fname] += 1

# 无名字的顶栏头像：B 站保留已经正确的李林夕专属；其余（微博/B站顶栏）按平台固定一个普通随机人选。
header_default = {}
header_records = collections.defaultdict(list)
for r in records:
    if r["name"] or r.get("disposition") in ("group_skipped",):
        continue
    if r["nodeType"] in ("header", "biliHeader") and r["property"] == "props":
        if exact_match(r) and r["match"]["kind"] == "special":
            r["disposition"] = "unnamed_special_preserved"
            continue
        r["disposition"] = "header_default"
        header_records[r["platform"]].append(r)

for plat, arr in header_records.items():
    # 如果任何顶栏已经是普通池图，则沿用；否则均衡随机。
    votes = collections.Counter(r["match"]["file"] for r in arr if exact_match(r) and r["match"]["kind"] == "pool")
    if votes:
        fname = sorted(votes.items(), key=lambda kv: (-kv[1], kv[0]))[0][0]
    else:
        names = [p.name for p in ordinary_files[plat]]
        seed = hashlib.sha256(("header-default|" + plat).encode("utf-8")).digest()
        fname = min(names, key=lambda n: (usage[plat][n], hashlib.sha256(seed + ("|" + n).encode("utf-8")).digest()))
        usage[plat][fname] += 1
    header_default[plat] = fname

# 正式套用。
stats = collections.defaultdict(collections.Counter)
changes = []
for r in records:
    if r.get("disposition") == "group_skipped":
        stats[r["platform"]]["group_skipped"] += 1
        continue
    if r.get("disposition") == "space_banner_placeholder":
        stats[r["platform"]]["space_banner_placeholder_kept"] += 1
        continue
    new_data = None
    source = ""
    role = ""
    if r.get("disposition") == "special":
        fname = r["special_file"]
        role = "special"
        source = f"特殊NPC/{r['platform']}/{fname}.png"
        if exact_match(r) and r["match"]["kind"] == "special" and r["match"]["file"] == fname + ".png":
            new_data = r["old_avatar"]
            stats[r["platform"]]["special_kept"] += 1
        else:
            new_data = special_data[(r["platform"], fname)]
            stats[r["platform"]]["special_filled"] += 1
    elif r.get("disposition") == "unnamed_special_preserved":
        role = "unnamed_special"
        stats[r["platform"]]["unnamed_special_kept"] += 1
        continue
    elif r.get("disposition") == "header_default":
        fname = header_default[r["platform"]]
        role = "header_default"
        source = f"普通池/{r['platform']}/{fname}"
        new_data = pool_data[(r["platform"], fname)]
        if exact_match(r) and r["match"]["kind"] == "pool" and r["match"]["file"] == fname:
            stats[r["platform"]]["header_kept"] += 1
        else:
            stats[r["platform"]]["header_filled"] += 1
    elif r.get("disposition") == "ordinary":
        key = (r["platform"], norm_name(r["name"]))
        fname = chosen[key]
        role = "ordinary"
        source = f"普通池/{r['platform']}/{fname}"
        new_data = pool_data[(r["platform"], fname)]
        if exact_match(r) and r["match"]["kind"] == "pool" and r["match"]["file"] == fname:
            stats[r["platform"]]["ordinary_kept"] += 1
        else:
            stats[r["platform"]]["ordinary_filled"] += 1
    else:
        # 其他无名字的头像不动
        stats[r["platform"]]["other_untouched"] += 1
        continue

    if new_data and new_data != r["old_avatar"]:
        changes.append({
            "page": r["page"], "nodeId": r["nodeId"], "nodeType": r["nodeType"],
            "property": r["property"], "path": r["path"], "name": r["name"],
            "platform": r["platform"], "role": role, "source": source,
        })
        r["obj"][r["avatar_key"]] = new_data

project["savedAt"] = int(datetime.datetime.now().timestamp() * 1000)
updated_text = json.dumps(project, ensure_ascii=False, indent=2) + "\n"

report = {
    "records": len(records),
    "changes": len(changes),
    "stats": {plat: dict(counter) for plat, counter in stats.items()},
    "usage": {plat: dict(counter) for plat, counter in usage.items()},
    "headerDefault": header_default,
    "ordinaryAccounts": {plat: sum(1 for (p, _) in ordinary_groups if p == plat) for plat in ordinary_files},
    "ordinaryAssignedFromScratch": {plat: sum(1 for k in remaining if k[0] == plat) for plat in ordinary_files},
    "chosenSample": {f"{p}|{n}": f for (p, n), f in list(sorted(chosen.items()))[:30]},
    "changeSamples": changes[:50],
}
REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps({k: v for k, v in report.items() if k not in ("changeSamples", "chosenSample")}, ensure_ascii=False, indent=2))
if args.check:
    ok = len(changes) == 0
    print("CHECK=" + ("OK（头像已全部符合规则）" if ok else f"NEED_UPDATE（还有 {len(changes)} 处待处理）"))
    print("REPORT=", REPORT)
    sys.exit(0 if ok else 1)
elif args.apply:
    stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
    backup = Path(args.backup).resolve() if args.backup else Path(tempfile.gettempdir()) / f"find-your-name-avatar-backup-{stamp}.json"
    backup.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(PROJECT, backup)
    tmp = PROJECT.with_name(PROJECT.name + ".avatar-rules.tmp")
    tmp.write_text(updated_text, encoding="utf-8")
    os.replace(tmp, PROJECT)
    print("APPLIED=", PROJECT)
    print("BACKUP=", backup)
else:
    print("DRY_RUN=true（未写主工程；加 --apply 才会写回）")
print("REPORT=", REPORT)
