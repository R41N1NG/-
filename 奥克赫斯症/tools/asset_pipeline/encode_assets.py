# -*- coding: utf-8 -*-
"""
module: encode_assets
updated: 2026-12-23 22:56
status: active
reason: 将 135 张衣橱原画（自动过滤备选与限定参考）、24 张常服姿态、107 张气泡头像及可选怀表 21 景压缩为去语义短哈希 WebP，并按 D27/D28 五级可见域封装单文件防预览图包与 CDN 扁平目录
"""
from __future__ import annotations

import hashlib
import json
import struct
import sys
from pathlib import Path
from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parents[2]
ASSETS_ROOT = PROJECT_ROOT / "assets"
DEFAULT_OUT_DIR = PROJECT_ROOT / "dist-tmp" / "v02_art_pack"

# OKHPK001 = 8 字节自定义二进制图包魔数头，使系统相册与看图软件不会将其当作普通图片目录扫描剧透
PACK_MAGIC = b"OKHPK001"
# 1152 = 衣橱立绘运行期长边像素上限：兼顾桌面端《第五个人》左栏高分屏清晰度与整体 20MB 级包体控制
WARDROBE_MAX_EDGE = 1152
# 82 = WebP 有损压缩质量水位：日漫平涂与渐变阴影无肉眼可见色带，单张约 75~140KB
WARDROBE_WEBP_QUALITY = 82
# (600, 900) = 角色卡封面 PNG 尺寸：保证酒馆角色列表与聊天小头像清晰，单卡体积控制在 600KB 左右
COVER_TARGET_SIZE = (600, 900)

CHAR_CODE = {"妮丝": "c1", "阿格莉·妮丝": "c1", "伊丝娜": "c2", "奥罗拉": "c3", "古兰": "c4"}
WORLD_CODE = {"西幻": "w0", "现代": "w1"}
# 第五级核心保密槽位：古兰母亲与童年 H01-H05、妮丝康复照 M22、伊丝娜康复留影 M18、古兰跨界装扮 M09
TIER5_WARDROBE_IDS = {("c4", "H01"), ("c4", "H02"), ("c4", "H03"), ("c4", "H04"), ("c4", "H05"), ("c1", "M22"), ("c2", "M18"), ("c4", "M09")}
# 第四级深层约会/泳装/晚宴槽位
TIER4_WARDROBE_IDS = {("c1", "M15"), ("c1", "M17"), ("c2", "M11"), ("c2", "M12"), ("c3", "M10"), ("c3", "M11"), ("c3", "M12"), ("c4", "M13"), ("c4", "M14")}
# 第一幕开场即公开的西幻基础常服槽位
TIER1_WARDROBE_IDS = {("c1", "W01"), ("c1", "W13"), ("c2", "W01"), ("c3", "W01"), ("c4", "W01")}


def _sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _opaque_token(slot_key: str) -> str:
    digest = hashlib.sha256(("okh-art-v1::" + slot_key).encode("utf-8")).hexdigest()
    return "k_" + digest[:12]


def _classify_wardrobe_tier(char_code: str, world_code: str, item_id: str) -> int:
    pair = (char_code, item_id)
    if pair in TIER5_WARDROBE_IDS or item_id.startswith("H"):
        return 5
    if pair in TIER4_WARDROBE_IDS:
        return 4
    if world_code == "w1":
        return 3
    if pair in TIER1_WARDROBE_IDS:
        return 1
    return 2


def _resize_keep_aspect(img: Image.Image, max_edge: int) -> Image.Image:
    w, h = img.size
    longest = max(w, h)
    if longest <= max_edge:
        return img
    scale = max_edge / float(longest)
    new_size = (max(1, round(w * scale)), max(1, round(h * scale)))
    return img.resize(new_size, Image.Resampling.LANCZOS)


def _encode_png_to_webp(src_path: Path, src_sha: str, cache_dir: Path) -> tuple[bytes, int, int]:
    cache_file = cache_dir / f"{src_sha[:24]}_{WARDROBE_MAX_EDGE}_q{WARDROBE_WEBP_QUALITY}.webp"
    if cache_file.exists():
        raw = cache_file.read_bytes()
        with Image.open(cache_file) as cached_im:
            return raw, cached_im.width, cached_im.height

    with Image.open(src_path) as im:
        mode_im = im.convert("RGBA") if ("A" in im.getbands()) else im.convert("RGB")
        resized = _resize_keep_aspect(mode_im, WARDROBE_MAX_EDGE)
        w, h = resized.size
        cache_dir.mkdir(parents=True, exist_ok=True)
        resized.save(cache_file, format="WEBP", quality=WARDROBE_WEBP_QUALITY, method=4)
    return cache_file.read_bytes(), w, h


def _build_cover_png(out_dir: Path) -> dict:
    cover_src = ASSETS_ROOT / "立绘" / "妮丝" / "西幻" / "W13_霜叶谷.png"
    cover_out = out_dir / "_cover_base.png"
    with Image.open(cover_src) as im:
        rgb = im.convert("RGB").resize(COVER_TARGET_SIZE, Image.Resampling.LANCZOS)
        rgb.save(cover_out, format="PNG", optimize=True)
    raw = cover_out.read_bytes()
    return {"file": "_cover_base.png", "bytes": len(raw), "sha256": _sha256_bytes(raw), "width": COVER_TARGET_SIZE[0], "height": COVER_TARGET_SIZE[1]}


def _collect_poses_and_bubbles() -> list[dict]:
    records: list[dict] = []
    pose_dir = ASSETS_ROOT / "立绘" / "常服情绪" / "西幻"
    pose_idx = json.loads((pose_dir / "四人索引.json").read_text(encoding="utf-8"))
    for ch in pose_idx["characters"]:
        c_code = CHAR_CODE[ch["name"]]
        for pose in ch["poses"]:
            webp_path = pose_dir / pose["webp"]
            raw = webp_path.read_bytes()
            with Image.open(webp_path) as im:
                w, h = im.size
            slot = f"pose.w0.{c_code}.{pose['key']}"
            records.append({
                "slot": slot,
                "kind": "pose",
                "world": "w0",
                "char": c_code,
                "key": pose["key"],
                "tier": 1,
                "bubbles": pose.get("suggestedBubbleKeys", []),
                "bytes_data": raw,
                "w": w,
                "h": h,
                "author_ref": f"常服情绪/西幻/{pose['webp']}"
            })

    bub_dir = ASSETS_ROOT / "气泡头像" / "西幻"
    bub_idx = json.loads((bub_dir / "四人索引.json").read_text(encoding="utf-8"))
    for ch in bub_idx["characters"]:
        c_code = CHAR_CODE[ch["name"]]
        for exp in ch["expressions"]:
            webp_path = bub_dir / exp["webp"]
            raw = webp_path.read_bytes()
            with Image.open(webp_path) as im:
                w, h = im.size
            # 19A-19C 特殊近景归入 tier 2，不在第一幕默认常规表情池中预热
            tier = 2 if exp["group"] == "特殊" else 1
            slot = f"avatar.w0.{c_code}.{exp['key']}"
            records.append({
                "slot": slot,
                "kind": "avatar",
                "world": "w0",
                "char": c_code,
                "key": exp["key"],
                "tier": tier,
                "bytes_data": raw,
                "w": w,
                "h": h,
                "author_ref": f"气泡头像/西幻/{exp['webp']}"
            })
    return records


def _collect_wardrobe(cache_dir: Path) -> tuple[list[dict], list[dict]]:
    records: list[dict] = []
    skipped: list[dict] = []
    ward_root = ASSETS_ROOT / "立绘"
    catalog = json.loads((ward_root / "图册索引.json").read_text(encoding="utf-8"))

    for entry in catalog["characters"]:
        char_dir = ward_root / entry["character"]
        manifest = json.loads((char_dir / "立绘清单.json").read_text(encoding="utf-8"))
        c_code = CHAR_CODE[entry["character"]]
        for img in manifest["images"]:
            src_file = char_dir / img["path"]
            actual_sha = _sha256_bytes(src_file.read_bytes())
            if actual_sha != img["sha256"]:
                raise ValueError(f"原图 SHA-256 与清单不符: {src_file}")
            # 备选与限定参考仅作作者画前对照，不混入玩家运行态图包（古兰“母亲与童年”属正式 tier 5 回忆图，正常编入）
            if img["role"] in ("备选", "限定参考"):
                skipped.append({"char": entry["character"], "id": img["id"], "role": img["role"], "path": img["path"]})
                continue
            w_code = WORLD_CODE[img["world"]]
            tier = _classify_wardrobe_tier(c_code, w_code, img["id"])
            webp_bytes, w, h = _encode_png_to_webp(src_file, actual_sha, cache_dir)
            slot = f"outfit.{w_code}.{c_code}.{img['id'].lower()}"
            records.append({
                "slot": slot,
                "kind": "outfit",
                "world": w_code,
                "char": c_code,
                "key": img["id"].lower(),
                "tier": tier,
                "bytes_data": webp_bytes,
                "w": w,
                "h": h,
                "author_ref": f"立绘/{entry['character']}/{img['path']}"
            })

    for sc in catalog.get("scenes", []):
        src_file = ward_root / sc["path"]
        actual_sha = _sha256_bytes(src_file.read_bytes())
        if actual_sha != sc["sha256"]:
            raise ValueError(f"场景图 SHA-256 与清单不符: {src_file}")
        w_code = WORLD_CODE[sc["world"]]
        webp_bytes, w, h = _encode_png_to_webp(src_file, actual_sha, cache_dir)
        slot = f"cg.{w_code}.{sc['id'].lower()}"
        records.append({
            "slot": slot,
            "kind": "cg",
            "world": w_code,
            "char": "pair",
            "key": sc["id"].lower(),
            "tier": 4,
            "bytes_data": webp_bytes,
            "w": w,
            "h": h,
            "author_ref": f"立绘/{sc['path']}"
        })
    return records, skipped


def _collect_optional_watch_scenes(cache_dir: Path) -> tuple[list[dict], list[str]]:
    """扫描 assets/怀表/（若作者后续拷入 21 景内盖原图则自动编入，未拷入时登记待接入插槽 p01-p21）"""
    watch_dir = ASSETS_ROOT / "怀表"
    records: list[dict] = []
    pending_slots = [f"p{i:02d}" for i in range(1, 22)]
    if not watch_dir.exists():
        return records, pending_slots

    found: set[str] = set()
    for p_file in sorted(watch_dir.rglob("*.png")):
        stem = p_file.stem.lower()
        match_id = next((pid for pid in pending_slots if stem.startswith(pid)), None)
        if not match_id or match_id in found:
            continue
        found.add(match_id)
        num = int(match_id[1:])
        w_code = "w0" if num <= 13 else "w1"
        tier = 1 if num == 1 else (2 if w_code == "w0" else 3)
        sha = _sha256_bytes(p_file.read_bytes())
        webp_bytes, w, h = _encode_png_to_webp(p_file, sha, cache_dir)
        records.append({
            "slot": f"watch.{w_code}.{match_id}",
            "kind": "watch",
            "world": w_code,
            "char": "env",
            "key": match_id,
            "tier": tier,
            "bytes_data": webp_bytes,
            "w": w,
            "h": h,
            "author_ref": str(p_file.relative_to(ASSETS_ROOT)).replace("\\", "/")
        })
    remaining = [pid for pid in pending_slots if pid not in found]
    return records, remaining


def build_art_packages(out_dir: Path) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    cache_dir = out_dir / "_webp_cache"
    cdn_dir = out_dir / "cdn_webp"
    cdn_dir.mkdir(parents=True, exist_ok=True)

    cover_info = _build_cover_png(out_dir)
    records = _collect_poses_and_bubbles()
    ward_records, skipped_refs = _collect_wardrobe(cache_dir)
    watch_records, pending_watch_slots = _collect_optional_watch_scenes(cache_dir)
    all_records = sorted(records + ward_records + watch_records, key=lambda r: (r["tier"], r["slot"]))

    # 校验全部产物均为合法 RIFF....WEBP 字节流并写出扁平去语义 CDN 文件与单文件二进制包
    runtime_slots: dict[str, dict] = {}
    author_map: dict[str, dict] = {}
    payload_chunks: list[bytes] = []
    current_offset = 0
    seen_tokens: set[str] = set()

    for rec in all_records:
        raw = rec["bytes_data"]
        if len(raw) < 16 or raw[:4] != b"RIFF" or raw[8:12] != b"WEBP":
            raise ValueError(f"非法 WebP 魔数头: {rec['slot']}")
        token = _opaque_token(rec["slot"])
        if token in seen_tokens:
            raise ValueError(f"去语义短哈希碰撞: {token}")
        seen_tokens.add(token)

        (cdn_dir / f"{token}.webp").write_bytes(raw)
        length = len(raw)
        sha = _sha256_bytes(raw)

        slot_meta = {
            "token": token,
            "tier": rec["tier"],
            "world": rec["world"],
            "kind": rec["kind"],
            "w": rec["w"],
            "h": rec["h"],
            "offset": current_offset,
            "length": length
        }
        if "bubbles" in rec:
            slot_meta["bubbles"] = rec["bubbles"]
        runtime_slots[rec["slot"]] = slot_meta
        author_map[rec["slot"]] = {
            "token": token,
            "tier": rec["tier"],
            "source": rec["author_ref"],
            "bytes": length,
            "sha256": sha
        }
        payload_chunks.append(raw)
        current_offset += length

    # 二进制容器布局：8B 魔数 "OKHPK001" + 4B 无符号大端 JSON 目录长度 + UTF-8 目录字节 + 连续 WebP 数据区
    pack_header_toc = json.dumps(
        {"schema": "okh_pack_toc_v1", "count": len(runtime_slots), "slots": runtime_slots},
        ensure_ascii=False,
        separators=(",", ":")
    ).encode("utf-8")
    header_prefix = PACK_MAGIC + struct.pack(">I", len(pack_header_toc)) + pack_header_toc
    data_base_offset = len(header_prefix)

    # 修正 runtime_asset_index.json 中的绝对字节偏移（直接对齐 okh_media_v1.dat 文件头起算位置，方便前端 Blob.slice 一次直取）
    for meta in runtime_slots.values():
        meta["dataOffset"] = data_base_offset + meta["offset"]

    pack_path = out_dir / "okh_media_v1.dat"
    with pack_path.open("wb") as fp:
        fp.write(header_prefix)
        for chunk in payload_chunks:
            fp.write(chunk)

    runtime_index = {
        "schema": "okh_runtime_asset_index_v1",
        "packFile": "okh_media_v1.dat",
        "packBytes": pack_path.stat().st_size,
        "dataBaseOffset": data_base_offset,
        "assetCount": len(runtime_slots),
        "pendingWatchSlots": pending_watch_slots,
        "slots": runtime_slots
    }
    (out_dir / "runtime_asset_index.json").write_text(
        json.dumps(runtime_index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    summary = {
        "cover": cover_info,
        "packFile": "okh_media_v1.dat",
        "packBytes": pack_path.stat().st_size,
        "packSha256": _sha256_bytes(pack_path.read_bytes()),
        "totalCompiledAssets": len(runtime_slots),
        "byKind": {
            "pose": sum(1 for r in all_records if r["kind"] == "pose"),
            "avatar": sum(1 for r in all_records if r["kind"] == "avatar"),
            "outfit": sum(1 for r in all_records if r["kind"] == "outfit"),
            "cg": sum(1 for r in all_records if r["kind"] == "cg"),
            "watch": sum(1 for r in all_records if r["kind"] == "watch")
        },
        "byTier": {f"tier_{t}": sum(1 for r in all_records if r["tier"] == t) for t in range(1, 6)},
        "excludedReferenceAndAlternates": len(skipped_refs),
        "pendingWatchSlotsCount": len(pending_watch_slots)
    }
    (out_dir / "author_asset_audit.json").write_text(
        json.dumps({"summary": summary, "excluded": skipped_refs, "assets": author_map}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8"
    )
    return summary


if __name__ == "__main__":
    target = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else DEFAULT_OUT_DIR
    res = build_art_packages(target)
    print(json.dumps(res, ensure_ascii=False))
