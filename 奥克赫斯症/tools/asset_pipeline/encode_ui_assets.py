# -*- coding: utf-8 -*-
"""
@module      encode_ui_assets
@updated     2026-12-24 20:06
@status      active
@reason      为四位角色补齐设定07/08与W02原图锚定的开局好感基准、常服配饰、魔力体感与已公开记录元数据，供剧场怀表状态栏完整展示角色状态
"""
from __future__ import annotations

import base64
import io
import json
import sys
from pathlib import Path
from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parents[2]
ASSETS = PROJECT_ROOT / "assets"
FOUR_SCENES_PREVIEW = PROJECT_ROOT / "讨论归档" / "对白演出" / "第一幕四景" / "preview"
ZERO_FLOOR_SRC = PROJECT_ROOT / "讨论归档" / "零楼" / "src"
DEFAULT_OUT = PROJECT_ROOT / "dist-tmp" / "v03_ui"

CHARS = [
    # code, 索引名, 显示名, 对白可用称呼, 职阶显示, 彩名色, 默认神情, 双人身高比, 初始已知关系, 私人记录载体名(W06 06.04)
    ("c1", "妮丝", "妮丝", ["阿格莉·妮丝", "阿格莉", "妮丝", "妮娅"], "二阶正规法师", "#f7cf96", "smile", 0.92, "义妹 · 同行旅伴", "随身笔记与术式草稿"),
    ("c2", "伊丝娜", "伊丝娜", ["伊丝娜"], "三阶精锐斥候", "#ffaca5", "smirk", 1.0, "同行伙伴 · 探路斥候", "抓拍留影与随手短注"),
    ("c3", "奥罗拉", "奥罗拉", ["奥罗拉"], "二阶正规牧师", "#a6d6ff", "smile", 1.0, "同行伙伴 · 随行牧师", "日程账目与布样手账"),
    ("c4", "古兰", "古兰", ["古兰"], "四阶重剑宗师", "#d8bfff", "neutral", 1.035, "养母 · 剑术师傅", "旅途与剑术研习页边"),
]

# 四人开局真源状态基准（严格对齐设定07/08与W02原图常服锚点；纯北境旅途语境，零跨期剧透词）
CHAR_BASELINES = {
    "c1": {
        "fullName": "阿格莉·妮丝",
        "figure": "20 岁 · 约 150 cm",
        "initBond": 85,
        "bondTrack": "kin",
        "outfit": "纯象牙白立领长袖连衣裙、白色双层荷叶短披肩、暗红蝴蝶结、棕皮腰带、纯白连裤袜与白色低跟短靴",
        "gear": "红晶石细长法杖、法术笔记、旧黄铜怀表",
        "vitalLabel": "魔力与体感",
        "vitalState": "魔力充盈",
        "vitalDesc": "奥术回路运转平稳，初雪山风微凉。",
        "initRecords": [
            "延时留影构想：钻研让留影术脱离施法者后仍维持片刻再自行触发，好留出工夫跑回哥哥身边一起留在画面里。"
        ],
    },
    "c2": {
        "fullName": "伊丝娜",
        "figure": "猫族半兽人 · 约 165 cm",
        "initBond": 62,
        "bondTrack": "peer",
        "outfit": "浅毛领深棕色长皮风衣、象牙白系带短胸衣、深棕皮短裤、右腿三道铜扣皮带与深棕短皮靴",
        "gear": "右腰小皮包、金属扁酒壶",
        "vitalLabel": "体能与感知",
        "vitalState": "轻捷敏锐",
        "vitalDesc": "耳目感知灵便，只是天生怕冷不爱吹寒风。",
        "initRecords": [
            "沿途见闻收藏：习惯留意街市行情与旅途趣闻，只按自己愿意透露的分寸拿出来分享。"
        ],
    },
    "c3": {
        "fullName": "奥罗拉",
        "figure": "人类 · 约 168 cm",
        "initBond": 65,
        "bondTrack": "peer",
        "outfit": "淡雾蓝滚边象牙白立领及踝长裙、浅薰衣草紫短披肩、太阳纹圆胸针、深灰褐连裤袜与深棕圆头皮鞋",
        "gear": "金丝小圆眼镜、十字纹棕皮方药包、手账与针线包",
        "vitalLabel": "神术与气息",
        "vitalState": "温和充沛",
        "vitalDesc": "气息从容平稳，随身草药与绷带备品齐全。",
        "initRecords": [
            "生活与账目手账：分门别类记着日程备忘、草药配比与裁衣布样，也留着属于自己的清闲时段。"
        ],
    },
    "c4": {
        "fullName": "古兰",
        "figure": "半龙族 · 约 178 cm",
        "initBond": 82,
        "bondTrack": "mentor",
        "outfit": "黑底金边高领双排扣双高衩长战裙、黑皮腰封、左肩雕花金属肩甲、黑皮手套与黑色过膝高筒长靴",
        "gear": "黑鞘阔刃重剑",
        "vitalLabel": "体魄与剑息",
        "vitalState": "沉凝渊渟",
        "vitalDesc": "半龙体魄强健耐寒暑，重剑气息沉稳内敛。",
        "initRecords": [
            "旅途与授剑批注：严谨的剑理页边偶尔夹着一两句生活琐事与旧地见闻。"
        ],
    },
}

# 常见自然语言神情近义词宽进回退表：不向模型提示词增加记忆负担，仅在前端宽容承接自由发挥的方括号神情词
COMMON_EMO_SYNONYMS = {
    "温柔": "smile", "浅笑": "smile", "轻笑": "smile", "柔和": "smile", "欣慰": "smile",
    "大笑": "laugh", "欢快": "laugh", "高兴": "laugh", "喜悦": "laugh", "雀跃": "laugh",
    "自信": "proud", "骄傲": "proud", "神气": "proud", "扬眉": "proud",
    "调侃": "smirk", "促狭": "smirk", "戏谑": "smirk", "狡黠": "smirk",
    "羞涩": "embarrassed", "脸红": "embarrassed", "耳红": "embarrassed", "不好意思": "embarrassed", "窘迫": "embarrassed",
    "专注": "focus", "严肃": "focus", "凝重": "focus", "正色": "focus", "思索": "focus",
    "疑惑": "confused", "不解": "confused", "茫然": "confused", "好奇": "confused", "歪头": "confused",
    "吃惊": "surprise", "愕然": "surprise", "怔住": "surprise", "意外": "surprise",
    "抱怨": "displeasure", "撇嘴": "displeasure", "不服": "displeasure", "嗔怪": "displeasure",
    "生气": "anger", "恼火": "anger", "冷脸": "anger", "斥责": "anger",
    "失落": "sad", "低落": "sad", "沮丧": "sad", "黯然": "sad", "委屈": "sad",
    "眼红": "holding_tears", "哽咽": "holding_tears", "强忍": "holding_tears",
    "流泪": "cry", "落泪": "cry",
    "叹气": "tired", "无奈": "tired", "困倦": "tired", "乏力": "tired",
    "害怕": "fear", "慌张": "fear", "紧张": "fear", "心慌": "fear",
    "无语": "disgust", "鄙夷": "disgust",
    "淡然": "neutral", "沉静": "neutral", "面无表情": "neutral",
}
CHAR_EMO_SYNONYMS = {
    "c1": {"赌气": "pout", "鼓脸": "pout", "撅嘴": "pout", "调皮": "teasing", "鬼脸": "teasing", "吐舌": "teasing", "期待": "starry_eyes", "崇拜": "starry_eyes", "撒娇": "pleading"},
    "c2": {"竖耳": "listen", "警觉": "listen", "眨眼": "wink", "慌乱": "flustered", "怕冷": "cold", "放松": "relieved"},
    "c3": {"安抚": "reassure", "温和": "reassure", "警告": "quiet_warning", "藏锋": "quiet_warning", "胡闹": "mischief", "打趣": "mischief", "心动": "romance"},
    "c4": {"认可": "approval", "点头": "approval", "颔首": "approval", "安心": "safe_return", "冷幽默": "deadpan", "正经": "deadpan", "求夸": "await_praise"},
}

# 648 = D78 怀表分层逻辑画布 432×550 的 1.5 倍采样，兼顾全屏特写锐度与单卡体积
WATCH_PARTS = ["shell", "numbers", "second", "hour", "minute", "pin", "lid_front", "window", "hinge"]
WATCH_SCALE_WIDTH = 648
# 440 = 内盖圆画与右栏底部暗纹采样宽度（全屏特写内盖实际渲染直径约 340px，440px 留足高分屏余量）
INLAY_SCALE_WIDTH = 440
TILE_SCALE_WIDTH = 440
# 86/88 = 金属高光与圆形金叶边缘使用较高 WebP 质量防色带；78 = 10% 不透明度底部暗纹低体积质量
Q_WATCH = 88
Q_INLAY = 86
Q_TILE = 78
# 84 + alpha 96 = 1024×1536 原尺寸立绘压缩参数：高透明通道质量保留发丝与衣领硬边线稿，避免放大发糊
Q_POSE = 84
Q_POSE_ALPHA = 96

SCENE_BG_FILES = {
    "s01": "bg_p01_昼.webp",
    "s02": "bg_p07_大堂_夜.webp",
    "s03": "bg_p07_客房_夜.webp",
    "s04": "bg_p13_驿镇_昼.webp",
    "s05": "home.webp",
}
INLAY_PNG_FILES = {
    "i01": ("p01.png", "p01_霜叶谷.png"),
    "i07": ("p07.png", "p07_北境旅店.png"),
    "i13": ("p13.png", "p13_城镇集市.png"),
}
TILE_WEBP_FILES = {
    "t07": "t07.webp",
    "t13": "t13.webp",
}


def _webp_uri(img: Image.Image, quality: int, alpha_quality: int = 90) -> str:
    buf = io.BytesIO()
    img.save(buf, format="WEBP", quality=quality, alpha_quality=alpha_quality, method=4)
    return "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def _raw_uri(path: Path, mime: str) -> str:
    raw = path.read_bytes()
    return f"data:{mime};base64," + base64.b64encode(raw).decode("ascii")


def _webp_file_uri(path: Path) -> str:
    raw = path.read_bytes()
    assert raw[:4] == b"RIFF" and raw[8:12] == b"WEBP", f"非 WebP 文件: {path}"
    return "data:image/webp;base64," + base64.b64encode(raw).decode("ascii")


def _resized(path: Path, width: int, mode: str = "RGBA") -> Image.Image:
    with Image.open(path) as im:
        converted = im.convert(mode)
        height = round(converted.height * width / converted.width)
        return converted.resize((width, height), Image.Resampling.LANCZOS)


def build(out_dir: Path) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    pose_root = ASSETS / "立绘" / "常服情绪" / "西幻"
    bub_root = ASSETS / "气泡头像" / "西幻"
    pose_idx = json.loads((pose_root / "四人索引.json").read_text(encoding="utf-8"))
    bub_idx = json.loads((bub_root / "四人索引.json").read_text(encoding="utf-8"))
    pose_by_name = {c["name"]: c for c in pose_idx["characters"]}
    bub_by_name = {c["name"]: c for c in bub_idx["characters"]}

    meta_chars, poses, pose_actions, avatars, emo_alias, pose_of_emo = [], {}, {}, {}, {}, {}
    for code, idx_name, display, aliases, rank, color, default_emo, pair_scale, relation, record_title in CHARS:
        base_meta = CHAR_BASELINES.get(code, {})
        meta_chars.append({
            "code": code, "name": display, "aliases": aliases, "rank": rank,
            "color": color, "defaultEmo": default_emo, "pairScale": pair_scale,
            "relation": relation, "recordTitle": record_title,
            **base_meta,
        })
        poses[code] = {}
        pose_actions[code] = {}
        pose_of_emo[code] = {}
        for pose_item in pose_by_name[idx_name]["poses"]:
            png_rel = pose_item.get("png")
            if png_rel and (pose_root / png_rel).exists():
                with Image.open(pose_root / png_rel) as pim:
                    poses[code][pose_item["key"]] = _webp_uri(pim.convert("RGBA"), Q_POSE, Q_POSE_ALPHA)
            else:
                poses[code][pose_item["key"]] = _webp_file_uri(pose_root / pose_item["webp"])
            pose_actions[code][pose_item["key"]] = pose_item.get("action", "")
            for bubble_key in pose_item.get("suggestedBubbleKeys", []):
                pose_of_emo[code].setdefault(bubble_key, pose_item["key"])

        avatars[code] = {}
        emo_alias[code] = {}
        for expr in bub_by_name[idx_name]["expressions"]:
            # 19A—19C 特殊近景仅在明确调用时使用，不放进常规对白自动匹配池
            if expr["group"] == "特殊":
                continue
            avatars[code][expr["key"]] = _webp_file_uri(bub_root / expr["webp"])
            emo_alias[code][expr["key"]] = expr["key"]
            emo_alias[code][expr["name"]] = expr["key"]

        for syn, target in COMMON_EMO_SYNONYMS.items():
            if target in avatars[code]:
                emo_alias[code].setdefault(syn, target)
        for syn, target in CHAR_EMO_SYNONYMS.get(code, {}).items():
            if target in avatars[code]:
                emo_alias[code].setdefault(syn, target)

    wp_dir = FOUR_SCENES_PREVIEW / "wp"
    watch_root = ASSETS / "怀表" / "本体与分层"
    watch = {}
    for part in WATCH_PARTS:
        part_src = (wp_dir / f"{part}.png") if (wp_dir / f"{part}.png").exists() else (watch_root / "parts" / f"{part}.png")
        watch[part] = _webp_uri(_resized(part_src, WATCH_SCALE_WIDTH), Q_WATCH)
    charm_src = (wp_dir / "charm.png") if (wp_dir / "charm.png").exists() else (watch_root / "assets" / "charm.png")
    watch["charm"] = _webp_uri(_resized(charm_src, 260), Q_WATCH)
    fit_src = (wp_dir / "fit.json") if (wp_dir / "fit.json").exists() else (watch_root / "assets" / "fit.json")
    fit = json.loads(fit_src.read_text(encoding="utf-8"))

    scenes = {}
    for scene_id, filename in SCENE_BG_FILES.items():
        scenes[scene_id] = _webp_file_uri(FOUR_SCENES_PREVIEW / "bg" / filename)

    inlay_root = ASSETS / "怀表" / "内盖" / "西幻" / "inner"
    inlays = {}
    for inlay_id, (wp_name, full_name) in INLAY_PNG_FILES.items():
        inlay_src = (wp_dir / wp_name) if (wp_dir / wp_name).exists() else (inlay_root / full_name)
        inlays[inlay_id] = _webp_uri(_resized(inlay_src, INLAY_SCALE_WIDTH), Q_INLAY)

    tiles = {}
    for tile_id, filename in TILE_WEBP_FILES.items():
        tiles[tile_id] = _webp_uri(_resized(FOUR_SCENES_PREVIEW / "wp" / filename, TILE_SCALE_WIDTH, "RGB"), Q_TILE)

    decor = {
        "grain": _raw_uri(FOUR_SCENES_PREVIEW / "wp" / "grain.jpg", "image/jpeg"),
        "leaf": _raw_uri(FOUR_SCENES_PREVIEW / "wp" / "leaf.svg", "image/svg+xml"),
    }

    # 零楼隔离序幕资产：仅收录新增横幅封面与两款 SIL OFL 1.1 子集字体，妮丝三枚头像与怀表挂件在运行时直接复用 avatars.c1 与 watch.charm
    zero = {
        "html": (ZERO_FLOOR_SRC / "index.html").read_text(encoding="utf-8"),
        "css": (ZERO_FLOOR_SRC / "zero.css").read_text(encoding="utf-8"),
        "js": (ZERO_FLOOR_SRC / "zero.js").read_text(encoding="utf-8"),
        "opening": (ZERO_FLOOR_SRC / "opening.txt").read_text(encoding="utf-8").strip(),
        "cover": _webp_file_uri(ZERO_FLOOR_SRC / "art" / "cover.webp"),
        "titleFont": _raw_uri(ZERO_FLOOR_SRC / "art" / "title.woff2", "font/woff2"),
        "bookFont": _raw_uri(ZERO_FLOOR_SRC / "art" / "book.woff", "font/woff"),
        "license": (
            (ZERO_FLOOR_SRC / "art" / "OFL.txt").read_text(encoding="utf-8").strip()
            + "\n\n"
            + (ZERO_FLOOR_SRC / "art" / "OFL-Serif.txt").read_text(encoding="utf-8").strip()
        ),
    }

    cover_src = ASSETS / "立绘" / "妮丝" / "西幻" / "W13_霜叶谷.png"
    with Image.open(cover_src) as im:
        im.convert("RGB").resize((600, 900), Image.Resampling.LANCZOS).save(
            out_dir / "_cover.png", format="PNG", optimize=True
        )

    bundle = {
        "schema": "frost_ui_assets_v2",
        "chars": meta_chars,
        "emoAlias": emo_alias,
        "poseOfEmo": pose_of_emo,
        "poseActions": pose_actions,
        "poses": poses,
        "avatars": avatars,
        "watch": watch,
        "watchFit": fit,
        "scenes": scenes,
        "inlays": inlays,
        "tiles": tiles,
        "decor": decor,
        "zero": zero,
        "defaultScene": "s01",
    }
    raw = json.dumps(bundle, ensure_ascii=False, separators=(",", ":"))
    (out_dir / "ui_assets.json").write_text(raw, encoding="utf-8")
    return {
        "bytes": len(raw.encode("utf-8")),
        "poses": sum(len(v) for v in poses.values()),
        "avatars": sum(len(v) for v in avatars.values()),
        "scenes": len(scenes),
        "inlays": len(inlays),
        "tiles": len(tiles),
        "watchLayers": len(watch),
    }


if __name__ == "__main__":
    target = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else DEFAULT_OUT
    print(json.dumps(build(target), ensure_ascii=False))
