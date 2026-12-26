# -*- coding: utf-8 -*-
"""
@module      encode_ui_assets
@updated     2026-12-25 19:45
@status      active
@reason      升级 v0.9 管线：在 okh_sp2 密封包中补充现代 4 件默认随身物品（defaultItems），继续按需兼容现代气泡头像与双侧资金元数据，卡面明文零剧透零现代货币词
"""
from __future__ import annotations

import base64
import io
import hashlib
import json
import sys
from pathlib import Path
from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parents[2]
ASSETS = PROJECT_ROOT / "assets"
FOUR_SCENES_PREVIEW = PROJECT_ROOT / "讨论归档" / "对白演出" / "第一幕四景" / "preview"
ZERO_FLOOR_SRC = PROJECT_ROOT / "讨论归档" / "零楼" / "src"
DEFAULT_OUT = PROJECT_ROOT / "dist-tmp" / "v03_ui"

# 固定流掩码种子：确保连续两次构建字节完全一致（V01 确定性构建）
R2_SEAL_PREFIX = "okh_sp2:"
R2_STREAM_SEED = 0x6F6B6835
OKHP_MAGIC = b"OKHP1\x00"
OKHP_STREAM_SEED = 0x6F6B6836

CHARS = [
    ("c1", "妮丝", "妮丝", ["阿格莉·妮丝", "阿格莉", "妮丝", "妮娅"], "二阶正规法师", "#f7cf96", "smile", 0.92, "义妹 · 同行旅伴", "随身笔记与术式草稿"),
    ("c2", "伊丝娜", "伊丝娜", ["伊丝娜"], "三阶精锐斥候", "#ffaca5", "smirk", 1.0, "同行伙伴 · 探路斥候", "抓拍留影与随手短注"),
    ("c3", "奥罗拉", "奥罗拉", ["奥罗拉"], "二阶正规牧师", "#a6d6ff", "smile", 1.0, "同行伙伴 · 随行牧师", "日程账目与布样手账"),
    ("c4", "古兰", "古兰", ["古兰"], "四阶重剑宗师", "#d8bfff", "neutral", 1.035, "养母 · 剑术师傅", "旅途与剑术研习页边"),
]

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

WATCH_PARTS = ["shell", "numbers", "second", "hour", "minute", "pin", "lid_front", "window", "hinge"]
WATCH_SCALE_WIDTH = 648
INLAY_SCALE_WIDTH = 440
INLAY_EXT_WIDTH = 360
TILE_SCALE_WIDTH = 360
Q_WATCH = 92
Q_INLAY = 92
Q_INLAY_EXT = 92
Q_TILE = 90
Q_POSE = 84
Q_POSE_ALPHA = 96
# 640 = r2 全画幅竖图缩放宽度（640×960），兼顾肖像卡高清细腻度与整卡/图包轻量化
R2_PORTRAIT_WIDTH = 640
Q_R2_PORTRAIT = 82

SCENE_BG_FILES = {
    "s01": "bg_p01_昼.webp",
    "s02": "bg_p07_大堂_夜.webp",
    "s03": "bg_p07_客房_夜.webp",
    "s04": "bg_p13_驿镇_昼.webp",
    "s05": "home.webp",
}

# 第一生活侧全部 13 幅怀表内盖真源（D78：p01—p13）
R1_INLAY_FILES = {
    "i01": ("p01.png", "p01_霜叶谷.png", True),
    "i02": ("", "p02_街角面包铺.png", False),
    "i03": ("", "p03_松林溪木桥.png", False),
    "i04": ("", "p04_雪夜温泉.png", False),
    "i05": ("", "p05_冬日庆典.png", False),
    "i06": ("", "p06_魔法学院.png", False),
    "i07": ("p07.png", "p07_北境旅店.png", True),
    "i08": ("", "p08_海边灯塔.png", False),
    "i09": ("", "p09_术式研究室.png", False),
    "i10": ("", "p10_冒险者公会.png", False),
    "i11": ("", "p11_教堂.png", False),
    "i12": ("", "p12_林间营地.png", False),
    "i13": ("p13.png", "p13_城镇集市.png", True),
}

R1_TILE_FILES = {
    "t02": "p02_街角面包铺.png",
    "t03": "p03_松林溪木桥.png",
    "t04": "p04_雪夜温泉.png",
    "t05": "p05_冬日庆典.png",
    "t06": "p06_魔法学院.png",
    "t07": "p07_北境旅店.png",
    "t08": "p08_海边灯塔.png",
    "t09": "p09_术式研究室.png",
    "t10": "p10_冒险者公会.png",
    "t11": "p11_教堂.png",
    "t12": "p12_林间营地.png",
    "t13": "p13_城镇集市.png",
}

# 第二生活侧（全部经 okh_sp2 流掩码密封，卡面 JSON 零明文）
R2_SCENE_SPECS = [
    ("s14", "i14", "t14", "p14_第七特护病房.png", "第七特护病房", "深秋", "圣白桦特护区", "10:15", False, False, False, 48, "rgba(22,34,52,.28)", "陪在妮丝病床边回应她眼下在意的事。", "深秋微凉", "核对妮丝写在本子上的问题", "第七特护病房|特护病房|病床|病房"),
    ("s15", "i15", "t15", "p15_家中餐桌.png", "家中餐桌", "晚间", "老城区家中", "19:20", False, False, True, 48, "rgba(18,24,38,.42)", "在老城区家中暖灯餐桌旁准备热饭。", "秋夜静谧", "在老城区家中吃晚饭歇口气", "家中餐桌|老城区家|客厅餐桌|家里餐桌"),
    ("s16", "i16", "t16", "p16_圣白桦临床医学中心.png", "圣白桦临床医学中心", "工作时段", "院区与科室", "14:30", False, False, False, 50, "rgba(20,34,52,.26)", "在圣白桦临床医学中心走廊与科室间处理随访与资料。", "晴朗微冷", "跟进科室会诊与检验记录", "圣白桦|临床医学中心|值班室|检验科|实验室|科室走廊"),
    ("s17", "i17", "t17", "p17_医院庭院.png", "医院庭院", "午后", "梧桐长椅", "15:10", True, False, False, 46, "rgba(24,40,56,.22)", "陪妮丝在院区阳光庭院的树下慢慢散步透风。", "晴间微风", "趁午后暖阳在院区庭院散步", "医院庭院|院区庭院|梧桐树下|长椅散步"),
    ("s18", "i18", "t18", "p18_雨夜车站.png", "雨夜车站", "夜雨", "老城站台", "21:40", True, False, True, 52, "rgba(10,18,34,.52)", "站在雨夜车站的屋檐灯下等末班车。", "细雨夜寒", "趁雨势稍歇坐车回家", "雨夜车站|站台|末班车|公交站|地铁站"),
    ("s19", "i19", "t19", "p19_街角咖啡厅.png", "街角咖啡厅", "午后", "临窗卡座", "16:05", False, False, False, 48, "rgba(28,22,20,.30)", "在街角咖啡厅临窗桌边点杯热饮歇脚闲谈。", "午后晴凉", "在街角咖啡厅稍作歇息", "咖啡厅|咖啡馆|甜品店|卡座"),
    ("s20", "i20", "t20", "p20_旧书店.png", "旧书店", "周末", "老街书架间", "14:15", False, False, False, 48, "rgba(26,20,18,.34)", "在老街旧书店木架之间翻看旧书与笔记。", "多云清朗", "在老街旧书店慢慢淘书", "旧书店|旧书市|二手书店"),
    ("s21", "i21", "t21", "p21_校园教室.png", "校园教室", "白天", "临海大学", "09:40", False, False, False, 48, "rgba(22,36,52,.24)", "走进临海大学明亮安静的阶梯教室与走廊。", "晴朗清冽", "核对校园课表与自习安排", "校园教室|临海大学|数理学院|教学楼|阶梯教室|自习室"),
]

# 现代透明立绘与现代气泡头像索引真源
R2_SPRITE_DIR = ASSETS / "运行美术" / "r2" / "poses"
R2_BUB_DIR = ASSETS / "运行美术" / "r2" / "faces"
R2_NAME_TO_CODE = {"妮丝": "c1", "伊丝娜": "c2", "奥罗拉": "c3", "古兰": "c4"}

R2_DEFAULT_ITEMS = [
    {
        "key": "watch",
        "name": "床头小黄铜怀表",
        "kind": "随身",
        "holder": "妮丝",
        "state": "走针平稳",
        "desc": "放在特护病房床头柜上的旧黄铜怀表，表盖右下缘留有一道月牙形旧磕痕。",
    },
    {
        "key": "notebook",
        "name": "数理演算活页本与自动铅笔",
        "kind": "随身",
        "holder": "妮丝",
        "state": "随身携带",
        "desc": "夹满数理推导草稿、住院日程与随手批注的活页演算本。",
    },
    {
        "key": "purse",
        "name": "个人生活费账户",
        "kind": "资金",
        "holder": "个人日常",
        "state": "8,600 元",
        "desc": "个人日常可用生活费账户（人民币元），用于三餐、通勤与病房日常添置。",
    },
    {
        "key": "gear",
        "name": "医院工作证与随身便签",
        "kind": "证件",
        "holder": "随身",
        "state": "齐备",
        "desc": "圣白桦临床医学中心管床医师工作证、值班卡与随身记事便签。",
    },
]

R2_CHAR_OVERRIDES = {
    "c1": {
        "rank": "数理系休学优等生",
        "relation": "妹妹 · 第七特护病房",
        "recordTitle": "演算草稿本与日记夹页",
        "outfit": "蓝白条纹病号服与低侧马尾",
        "gear": "数理演算本、签字笔、床头小黄铜怀表",
        "vitalLabel": "住院与精力",
        "vitalState": "神智清醒 · 留意作息",
        "vitalDesc": "已度过早期危险期，日常可自理，多步演算与长时专注易感疲惫。",
    },
    "c2": {
        "rank": "夜班检验技师",
        "relation": "院区同事 · 检验科",
        "recordTitle": "手机私密相册与随手便签",
        "outfit": "检验科白大褂、深色高领针织衫与长裤",
        "gear": "检验科工牌、热咖啡纸杯、随身手机",
        "vitalLabel": "作息与班次",
        "vitalState": "夜班机敏",
        "vitalDesc": "习惯昼伏夜出的排班节奏，熟悉院区档案窗口与夜宵铺子。",
    },
    "c3": {
        "rank": "特护病区护士长",
        "relation": "院区同事 · 特护病区",
        "recordTitle": "排班手账与生活随记",
        "outfit": "浅雾蓝滚边洁白护士长制服、金丝小圆眼镜与排班夹板",
        "gear": "护理排班夹板、钢笔、温水杯",
        "vitalLabel": "照护与节奏",
        "vitalState": "从容细致",
        "vitalDesc": "熟悉病区日常照护与作息安排，温和细致且做事有条理。",
    },
    "c4": {
        "rank": "课题组主任 · 医学教授",
        "relation": "导师 · 课题组上司",
        "recordTitle": "临床研究笔记与页边批注",
        "outfit": "深色修身西装套裙、剪裁端正的白大褂与简洁腕表",
        "gear": "课题组档案夹、签字笔、海豹壳手机",
        "vitalLabel": "精力与日程",
        "vitalState": "沉稳干练",
        "vitalDesc": "兼顾教学与临床课题研究，判断利落而重实据。",
    },
}


def _stream_mask_bytes(raw: bytes, seed: int) -> bytes:
    out = bytearray(len(raw))
    s = seed & 0xFFFFFFFF
    for i, b in enumerate(raw):
        s ^= (s << 13) & 0xFFFFFFFF
        s ^= (s >> 17) & 0xFFFFFFFF
        s ^= (s << 5) & 0xFFFFFFFF
        out[i] = b ^ (s & 0xFF)
    return bytes(out)


def _seal_json_str(obj: dict, prefix: str, seed: int) -> str:
    raw = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    masked = _stream_mask_bytes(raw, seed)
    return prefix + base64.b64encode(masked).decode("ascii")


def _webp_uri(img: Image.Image, quality: int, alpha_quality: int = 100) -> str:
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


ART = ASSETS / "运行美术"
PACK_ID = "frost_pack_v2"
ART_INDEX = json.loads((ART / "quality.json").read_text(encoding="utf-8"))

def _art_uri(realm, group, code, key):
    rel = f"{realm}/{group}/{code}/{key}.webp"
    file = ART / rel
    if hashlib.sha256(file.read_bytes()).hexdigest() != ART_INDEX[rel]["sha256"]:
        raise ValueError("美术文件与清单不一致 " + rel)
    return _webp_file_uri(file)

def _looks(realm):
    labels, variants = {}, {}
    for row in Path(__file__).with_name("looks.txt").read_text(encoding="utf-8").splitlines():
        if row.startswith("["):
            side, code = row[1:-1].split()
        elif row.strip() and side == realm:
            key, label, *aliases = row.split()
            if key in variants.get(code, {}):
                raise ValueError(key)
            labels.setdefault(code, {})[key] = [label, *aliases]
            variants.setdefault(code, {})[key] = {"daily": _art_uri(realm, "looks", code, key)}
    expected = {p for p in ART_INDEX if p.startswith(realm + "/looks/")}
    if expected != {f"{realm}/looks/{c}/{key}.webp" for c in labels for key in labels[c]}:
        raise ValueError("服装编号与实际图册不一致")
    return labels, variants


def _load_r2_avatars(bub_root: Path) -> dict:
    index_path = bub_root / "四人索引.json"
    if not index_path.exists():
        return {}
    bub_idx = json.loads(index_path.read_text(encoding="utf-8"))
    r2_avatars = {}
    for ch_item in bub_idx.get("characters", []):
        code = R2_NAME_TO_CODE.get(ch_item.get("name", ""))
        if not code:
            continue
        exprs = ch_item.get("expressions")
        if exprs is None and ch_item.get("index"):
            sub_idx = bub_root / ch_item["index"]
            if sub_idx.exists():
                exprs = json.loads(sub_idx.read_text(encoding="utf-8")).get("expressions", [])
        if not isinstance(exprs, list):
            continue
        char_map = {}
        for expr in exprs:
            if expr.get("group") == "特殊":
                continue
            key = expr.get("key")
            if not key:
                continue
            webp_rel = expr.get("webp", "")
            png_rel = expr.get("png", "")
            webp_path = (bub_root / webp_rel) if webp_rel else None
            png_path = (bub_root / png_rel) if png_rel else None
            if bub_root == R2_BUB_DIR:
                char_map[key] = _art_uri("r2", "faces", code, key)
            elif webp_path and webp_path.exists():
                char_map[key] = _webp_file_uri(webp_path)
            elif png_path and png_path.exists():
                char_map[key] = _webp_uri(_resized(png_path, 176, "RGB"), 82)
        if char_map:
            r2_avatars[code] = char_map
    return r2_avatars


def _build_r2_sealed_payload(r2_bub_dir: Path | None = None) -> tuple[str, dict]:
    inlay_dir = ASSETS / "怀表" / "内盖" / "现代" / "inner"
    tile_dir = ASSETS / "怀表" / "内盖" / "现代" / "tiles"
    r2_idx = json.loads((R2_SPRITE_DIR / "四人索引.json").read_text(encoding="utf-8"))

    r2_inlays, r2_scenes, r2_tiles, scene_defs = {}, {}, {}, {}
    for (sid, iid, tid, fname, place, period, label, dial, outdoor, snow, night, focus, tint, activity, weather, todo, pat) in R2_SCENE_SPECS:
        inlay_path = inlay_dir / fname
        tile_path = tile_dir / fname
        assert inlay_path.exists(), f"缺失现代怀表内盖: {inlay_path}"
        assert tile_path.exists(), f"缺失现代场景底画: {tile_path}"
        r2_inlays[iid] = _webp_uri(_resized(inlay_path, INLAY_EXT_WIDTH, "RGBA"), Q_INLAY_EXT)
        r2_scenes[sid] = _webp_uri(_resized(tile_path, 620, "RGB"), Q_INLAY_EXT)
        r2_tiles[tid] = _webp_uri(_resized(tile_path, TILE_SCALE_WIDTH, "RGB"), Q_TILE)
        rim = (
            "linear-gradient(180deg,rgba(195,212,240,.65),rgba(110,130,165,.28) 52%,rgba(22,34,58,.62))"
            if night else
            "linear-gradient(180deg,rgba(248,236,214,.62),rgba(175,185,205,.24) 50%,rgba(40,52,78,.48))"
        )
        scene_defs[sid] = {
            "id": sid, "realm": "r2", "place": place, "period": period, "label": label,
            "dialTime": dial, "outdoor": outdoor, "snow": snow, "night": night, "focus": focus,
            "inlay": iid, "tile": tid, "tint": tint, "rim": rim, "rimA": 0.36 if night else 0.28,
            "activity": activity, "weather": weather, "todo": todo, "glow": None, "pattern": pat,
        }

    r2_poses, r2_pose_actions = {}, {}
    for ch_item in r2_idx["characters"]:
        code = R2_NAME_TO_CODE[ch_item["name"]]
        r2_poses[code] = {}
        r2_pose_actions[code] = {}
        for pose_item in ch_item["poses"]:
            r2_poses[code][pose_item["key"]] = _art_uri("r2", "poses", code, pose_item["key"])
            r2_pose_actions[code][pose_item["key"]] = pose_item.get("action", "")

    r2_avatars = _load_r2_avatars(r2_bub_dir if r2_bub_dir is not None else R2_BUB_DIR)

    labels, variants = _looks("r2")
    payload = {
        "schema": "okh_r2_visual_v3",
        "looks": labels, "outfitPoses": variants,
        "transparentPoses": True,
        "defaultScene": "s14",
        "userRank": "管床医师 · 课题组成员",
        "moneyLabel": "个人生活费",
        "moneyUnit": "元",
        "moneySub": "个人日常可用生活费（人民币元）· 简餐约 25 元 / 两人便饭约 100 元",
        "defaultR2Money": 8600,
        "defaultItems": R2_DEFAULT_ITEMS,
        "charOverrides": R2_CHAR_OVERRIDES,
        "sceneDefs": scene_defs,
        "scenes": r2_scenes,
        "inlays": r2_inlays,
        "tiles": r2_tiles,
        "poses": r2_poses,
        "poseActions": r2_pose_actions,
    }
    if r2_avatars:
        payload["avatars"] = r2_avatars
    sealed = _seal_json_str(payload, R2_SEAL_PREFIX, R2_STREAM_SEED)
    stats = {
        "r2Scenes": len(r2_scenes),
        "r2Inlays": len(r2_inlays),
        "r2Poses": sum(len(v) for v in r2_poses.values()),
        "r2Avatars": sum(len(v) for v in r2_avatars.values()),
        "sealedR2Bytes": len(sealed.encode("ascii")),
    }
    return sealed, stats


def build(out_dir: Path, r2_bub_dir: Path | None = None) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    pose_root = ART / "r1" / "poses"
    bub_root = ART / "r1" / "faces"
    pose_idx = json.loads((pose_root / "四人索引.json").read_text(encoding="utf-8"))
    bub_idx = json.loads((bub_root / "四人索引.json").read_text(encoding="utf-8"))
    pose_by_name = {c["name"]: c for c in pose_idx["characters"]}
    bub_by_name = {c["name"]: c for c in bub_idx["characters"]}
    outfit_pose_specs = [
        ("c1", "winter", ART / "r1" / "winter" / "索引.json"),
    ]

    meta_chars, poses, pose_actions, avatars, avatars_lite, emo_alias, pose_of_emo = [], {}, {}, {}, {}, {}, {}
    outfit_poses, outfit_pose_actions, outfit_descs = {}, {}, {}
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
            poses[code][pose_item["key"]] = _art_uri("r1", "poses", code, pose_item["key"])
            pose_actions[code][pose_item["key"]] = pose_item.get("action", "")
            for bubble_key in pose_item.get("suggestedBubbleKeys", []):
                pose_of_emo[code].setdefault(bubble_key, pose_item["key"])

        avatars[code] = {}
        avatars_lite[code] = {}
        emo_alias[code] = {}
        for expr in bub_by_name[idx_name]["expressions"]:
            if expr["group"] == "特殊":
                continue
            ava_path = ART / "r1" / "faces" / code / (expr["key"] + ".webp")
            avatars[code][expr["key"]] = _art_uri("r1", "faces", code, expr["key"])
            avatars_lite[code][expr["key"]] = _webp_uri(_resized(ava_path, 144, "RGB"), 76)
            emo_alias[code][expr["key"]] = expr["key"]
            emo_alias[code][expr["name"]] = expr["key"]

        for syn, target in COMMON_EMO_SYNONYMS.items():
            if target in avatars[code]:
                emo_alias[code].setdefault(syn, target)
        for syn, target in CHAR_EMO_SYNONYMS.get(code, {}).items():
            if target in avatars[code]:
                emo_alias[code].setdefault(syn, target)

    for code, outfit_key, idx_file in outfit_pose_specs:
        if not idx_file.exists():
            continue
        oidx = json.loads(idx_file.read_text(encoding="utf-8"))
        variant_poses, variant_actions = {}, {}
        for pose_item in oidx.get("poses", []):
            variant_poses[pose_item["key"]] = _art_uri("r1", "winter", code, pose_item["key"])
            variant_actions[pose_item["key"]] = pose_item.get("action", "")
        if variant_poses:
            outfit_poses.setdefault(code, {})[outfit_key] = variant_poses
            outfit_pose_actions.setdefault(code, {})[outfit_key] = variant_actions
            if oidx.get("outfitDesc"):
                outfit_descs.setdefault(code, {})[outfit_key] = oidx["outfitDesc"]

    labels, new_poses = _looks("r1")
    for code, variants in new_poses.items():
        outfit_poses.setdefault(code, {}).update(variants)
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
    for inlay_id, (wp_name, full_name, hi_res) in R1_INLAY_FILES.items():
        inlay_src = (wp_dir / wp_name) if (wp_name and (wp_dir / wp_name).exists()) else (inlay_root / full_name)
        assert inlay_src.exists(), f"缺失怀表内盖原图: {inlay_src}"
        w = INLAY_SCALE_WIDTH if hi_res else INLAY_EXT_WIDTH
        q = Q_INLAY if hi_res else Q_INLAY_EXT
        inlays[inlay_id] = _webp_uri(_resized(inlay_src, w), q)

    tile_root = ASSETS / "怀表" / "内盖" / "西幻" / "tiles"
    tiles = {}
    for tile_id, full_name in R1_TILE_FILES.items():
        wp_tile = wp_dir / f"{tile_id}.webp"
        tile_src = wp_tile if wp_tile.exists() else (tile_root / full_name)
        assert tile_src.exists(), f"缺失怀表底纹原图: {tile_src}"
        tiles[tile_id] = _webp_file_uri(wp_tile) if wp_tile.exists() else _webp_uri(_resized(tile_src, TILE_SCALE_WIDTH, "RGB"), Q_TILE)

    grain = io.BytesIO()
    with Image.open(wp_dir / "grain.jpg") as source:
        source.save(grain, format="WEBP", lossless=True)
    decor = {
        "grain": "data:image/webp;base64," + base64.b64encode(grain.getvalue()).decode("ascii"),
        "leaf": _webp_file_uri(ART / "leaf.webp"),
    }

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

    zero_lite = dict(zero)
    zero_lite["cover"] = _webp_uri(_resized(ZERO_FLOOR_SRC / "art" / "cover.webp", 960, "RGB"), 76)

    cover_src = ASSETS / "立绘" / "妮丝" / "西幻" / "W13_霜叶谷.png"
    with Image.open(cover_src) as im:
        im_rgb = im.convert("RGB")
        im_rgb.resize((600, 900), Image.Resampling.LANCZOS).save(
            out_dir / "_cover.png", format="PNG", optimize=True
        )
        im_rgb.resize((440, 660), Image.Resampling.LANCZOS).quantize(
            colors=256, method=Image.Quantize.MEDIANCUT
        ).save(out_dir / "_cover_lite.png", format="PNG", optimize=True)

    sealed_r2, r2_stats = _build_r2_sealed_payload(r2_bub_dir)

    if r2_bub_dir is None and r2_stats["r2Avatars"] != 95:
        raise ValueError("现代日常头像应为 95 张")

    # 1. 完整离线版资源包（全量内嵌 + 密封 r2）
    bundle_full = {
        "schema": "frost_ui_assets_v3",
        "packMode": "full",
        "packId": PACK_ID,
        "chars": meta_chars,
        "emoAlias": emo_alias,
        "poseOfEmo": pose_of_emo,
        "poseActions": pose_actions,
        "poses": poses,
        "looks": labels,
        "outfitPoses": outfit_poses,
        "outfitPoseActions": outfit_pose_actions,
        "outfitDescs": outfit_descs,
        "avatars": avatars,
        "watch": watch,
        "watchFit": fit,
        "scenes": scenes,
        "inlays": inlays,
        "tiles": tiles,
        "decor": decor,
        "zero": zero,
        "sealedR2": sealed_r2,
        "defaultScene": "s01",
    }
    raw_full = json.dumps(bundle_full, ensure_ascii=False, separators=(",", ":"))
    (out_dir / "ui_assets.json").write_text(raw_full, encoding="utf-8")

    # 2. 图包轻版核心资源（剥离大体积全身立绘、场景大图与密封包，保留全 95 张轻量头像、怀表本体与零楼序幕，轻装 PNG < 4.5MB）
    bundle_lite = {
        "schema": "frost_ui_assets_v3",
        "packMode": "lite",
        "packId": PACK_ID,
        "chars": meta_chars,
        "emoAlias": emo_alias,
        "poseOfEmo": pose_of_emo,
        "poseActions": pose_actions,
        "poses": {},
        "outfitPoses": {},
        "outfitPoseActions": outfit_pose_actions,
        "outfitDescs": outfit_descs,
        "avatars": avatars_lite,
        "watch": watch,
        "watchFit": fit,
        "scenes": {},
        "inlays": {},
        "tiles": {},
        "decor": decor,
        "zero": zero_lite,
        "sealedR2": "",
        "defaultScene": "s01",
    }
    raw_lite = json.dumps(bundle_lite, ensure_ascii=False, separators=(",", ":"))
    (out_dir / "ui_assets_lite.json").write_text(raw_lite, encoding="utf-8")

    # 3. 去语义加密单文件图包（frost_pack_v2.okhp：普通相册与文件管理器不可预览任何单图，供轻版一键导入持久化至 IndexedDB）
    ext_pack_obj = {
        "packId": PACK_ID,
        "schema": "okhp_v1",
        "poses": poses,
        "avatars": avatars,
        "looks": labels,
        "outfitPoses": outfit_poses,
        "scenes": scenes,
        "inlays": inlays,
        "tiles": tiles,
        "sealedR2": sealed_r2,
    }
    ext_raw = json.dumps(ext_pack_obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    okhp_bytes = OKHP_MAGIC + _stream_mask_bytes(ext_raw, OKHP_STREAM_SEED)
    (out_dir / "frost_pack_v2.okhp").write_bytes(okhp_bytes)

    return {
        "bytes": len(raw_full.encode("utf-8")),
        "liteBytes": len(raw_lite.encode("utf-8")),
        "okhpBytes": len(okhp_bytes),
        "poses": sum(len(v) for v in poses.values()),
        "outfitPoses": sum(len(p) for by_out in outfit_poses.values() for p in by_out.values()),
        "avatars": sum(len(v) for v in avatars.values()),
        "scenes": len(scenes),
        "inlays": len(inlays),
        "tiles": len(tiles),
        "watchLayers": len(watch),
        **r2_stats,
    }


if __name__ == "__main__":
    target = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else DEFAULT_OUT
    print(json.dumps(build(target), ensure_ascii=False))
