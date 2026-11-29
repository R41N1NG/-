import os, json
from PIL import Image

ECHO_DIR = r"E:\ComfyUI-aki-v3_password_bilibili-秋葉aaaki\ComfyUI-aki-v3\ComfyUI\output\水晶球异象回响"
OUT_DIR = r"E:\角色卡制作\ntr妹妹\奥森德\回忆相册\资源"
CATALOG_PATH = r"E:\角色卡制作\ntr妹妹\奥森德\回忆相册\目录.json"

VARIANTS = [
  ("1②.png", "echo-gulan-nightmare-v2.webp", "cg_gulan_hypnosis_1_v2", "gulan", "深夜客房的太古梦魇 · 终景", "echo_gulan_ed_hypnosis"),
  ("3②.png", "echo-gulan-final-fall-virgin-v2.webp", "cg_gulan_final_fall_virgin_v2", "gulan", "初夜失守的黑龙烙印 · 终景", "echo_gulan_final_fall_virgin"),
  ("4②.png", "echo-gulan-arena-fall-v2.webp", "cg_gulan_arena_fall_v2", "gulan", "午后演武场的猎龙异香 · 终景", "echo_gulan_arena_fall"),
  ("5②.png", "echo-gulan-arena-fallen-v2.webp", "cg_gulan_arena_fallen_v2", "gulan", "演武场阴影中的反客为主 · 终景", "echo_gulan_arena_fallen"),
  ("6②.png", "echo-isna-camp-torture-v2.webp", "cg_isna_camp_torture_v2", "isna", "黑兽人地牢的拷问初夜 · 终景", "echo_isna_camp_torture"),
  ("7②.png", "echo-isna-mud-spy-v2.webp", "cg_isna_mud_spy_v2", "isna", "三日归巢的汇报与赏赐 · 终景", "echo_isna_mud_spy"),
  ("12②.png", "echo-aurora-manor-hush-v2.webp", "cg_aurora_manor_hush_v2", "aurora", "书房里的“涨薪”试探 · 终景", "echo_aurora_manor_hush"),
  ("14②.png", "echo-aurora-baron-mistress-v2.webp", "cg_aurora_baron_mistress_v2", "aurora", "清空千金的契约签名 · 终景", "echo_aurora_baron_mistress"),
]

with open(CATALOG_PATH, "r", encoding="utf-8") as f:
    catalog = json.load(f)

existing_ids = {item["id"] for item in catalog}
added_bytes = 0
for src_name, dst_name, item_id, npc, title, echo_id in VARIANTS:
    src_path = os.path.join(ECHO_DIR, src_name)
    dst_path = os.path.join(OUT_DIR, dst_name)
    im = Image.open(src_path)
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGB")
    im.thumbnail((1200, 1200), Image.Resampling.LANCZOS)
    im.save(dst_path, "WEBP", quality=82, method=4)
    added_bytes += os.path.getsize(dst_path)
    if item_id not in existing_ids:
        catalog.append({
            "id": item_id,
            "npc": npc,
            "kind": "cg",
            "title": title,
            "file": "资源/" + dst_name,
            "unlock": [{"type": "echo", "id": echo_id}]
        })

with open(CATALOG_PATH, "w", encoding="utf-8") as f:
    json.dump(catalog, f, ensure_ascii=False, indent=2)
    f.write("\n")

print(f"Converted {len(VARIANTS)} variant images ({added_bytes} bytes), catalog now has {len(catalog)} entries")
