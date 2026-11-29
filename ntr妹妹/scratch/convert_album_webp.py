import os, json
from PIL import Image

ECHO_DIR = r"E:\ComfyUI-aki-v3_password_bilibili-秋葉aaaki\ComfyUI-aki-v3\ComfyUI\output\水晶球异象回响"
PORTRAIT_DIR = r"E:\ComfyUI-aki-v3_password_bilibili-秋葉aaaki\ComfyUI-aki-v3\ComfyUI\output\基础立绘"
OUT_DIR = r"E:\角色卡制作\ntr妹妹\奥森德\回忆相册\资源"
CATALOG_PATH = r"E:\角色卡制作\ntr妹妹\奥森德\回忆相册\目录.json"
os.makedirs(OUT_DIR, exist_ok=True)

ITEMS = [
  # 14 Crystal Orb Echo CGs
  (ECHO_DIR, "1.png", "echo-gulan-nightmare.webp", "cg_gulan_hypnosis_1", "gulan", "cg", "深夜客房的太古梦魇", [{"type": "echo", "id": "echo_gulan_ed_hypnosis"}]),
  (ECHO_DIR, "2.png", "echo-gulan-final-fall.webp", "cg_gulan_final_fall", "gulan", "cg", "血脉深处的黑龙烙印", [{"type": "echo", "id": "echo_gulan_final_fall"}]),
  (ECHO_DIR, "3.png", "echo-gulan-final-fall-virgin.webp", "cg_gulan_final_fall_virgin", "gulan", "cg", "初夜失守的黑龙烙印", [{"type": "echo", "id": "echo_gulan_final_fall_virgin"}]),
  (ECHO_DIR, "4.png", "echo-gulan-arena-fall.webp", "cg_gulan_arena_fall", "gulan", "cg", "午后演武场的猎龙异香", [{"type": "echo", "id": "echo_gulan_arena_fall"}]),
  (ECHO_DIR, "5.png", "echo-gulan-arena-fallen.webp", "cg_gulan_arena_fallen", "gulan", "cg", "演武场阴影中的反客为主", [{"type": "echo", "id": "echo_gulan_arena_fallen"}]),
  (ECHO_DIR, "6.png", "echo-isna-camp-torture.webp", "cg_isna_camp_torture", "isna", "cg", "黑兽人地牢的拷问初夜", [{"type": "echo", "id": "echo_isna_camp_torture"}]),
  (ECHO_DIR, "7.png", "echo-isna-mud-spy.webp", "cg_isna_mud_spy", "isna", "cg", "三日归巢的汇报与赏赐", [{"type": "echo", "id": "echo_isna_mud_spy"}]),
  (ECHO_DIR, "8.png", "echo-isna-fallen-pet.webp", "cg_isna_fallen_pet", "isna", "cg", "千夫长帐下的忠犬与诱饵", [{"type": "echo", "id": "echo_isna_fallen_pet"}]),
  (ECHO_DIR, "9.png", "echo-nise-casino-dealer.webp", "cg_nise_casino_dealer", "nise", "cg", "金碧赌场的荷官暗影", [{"type": "echo", "id": "echo_nise_casino_dealer"}]),
  (ECHO_DIR, "10.png", "echo-nise-casino-secretary.webp", "cg_nise_casino_secretary", "nise", "cg", "账房长桌的屈辱抵债", [{"type": "echo", "id": "echo_nise_casino_secretary"}]),
  (ECHO_DIR, "11.png", "echo-nise-casino-contract.webp", "cg_nise_casino_contract", "nise", "cg", "金箔契约与血指印", [{"type": "echo", "id": "echo_nise_casino_contract"}]),
  (ECHO_DIR, "12.png", "echo-aurora-manor-hush.webp", "cg_aurora_manor_hush", "aurora", "cg", "书房里的“涨薪”试探", [{"type": "echo", "id": "echo_aurora_manor_hush"}]),
  (ECHO_DIR, "13.png", "echo-aurora-night-service.webp", "cg_aurora_night_service", "aurora", "cg", "厚重橡木门后的夜侍", [{"type": "echo", "id": "echo_aurora_night_service"}]),
  (ECHO_DIR, "14.png", "echo-aurora-baron-mistress.webp", "cg_aurora_baron_mistress", "aurora", "cg", "清空千金的契约签名", [{"type": "echo", "id": "echo_aurora_baron_mistress"}]),
  # Base & Stage Portraits + Extra CGs
  (PORTRAIT_DIR, "古兰.png", "portrait-gulan-normal.webp", "portrait_gulan_normal", "gulan", "portrait", "古兰 · 常态立绘", [{"type": "introduced"}]),
  (PORTRAIT_DIR, "古兰堕落.png", "portrait-gulan-fallen.webp", "portrait_gulan_fallen", "gulan", "portrait", "古兰 · 龙血堕落", [{"type": "metric", "key": "blood_density", "min": 100}]),
  (PORTRAIT_DIR, "古兰血战兽人营地.png", "cg-gulan-camp-battle.webp", "cg_gulan_camp_battle", "gulan", "cg", "古兰 · 血战兽人营地", [{"type": "event", "id": "gulan_rescue_player_rush_camp"}]),
  (PORTRAIT_DIR, "伊丝娜.png", "portrait-isna-normal.webp", "portrait_isna_normal", "isna", "portrait", "伊丝娜 · 常态立绘", [{"type": "introduced"}]),
  (PORTRAIT_DIR, "伊丝娜堕落.png", "portrait-isna-fallen.webp", "portrait_isna_fallen", "isna", "portrait", "伊丝娜 · 黑兽人归附", [{"type": "event", "id": "isna_stage_3"}]),
  (PORTRAIT_DIR, "妮丝.png", "portrait-nise-normal.webp", "portrait_nise_normal", "nise", "portrait", "妮丝 · 常态立绘", [{"type": "introduced"}]),
  (PORTRAIT_DIR, "妮丝荷官.png", "portrait-nise-dealer.webp", "portrait_nise_dealer", "nise", "portrait", "妮丝 · 赌场荷官", [{"type": "event", "id": "nise_stage_1"}]),
  (PORTRAIT_DIR, "妮丝秘书.png", "portrait-nise-secretary.webp", "portrait_nise_secretary", "nise", "portrait", "妮丝 · 私人秘书", [{"type": "event", "id": "nise_stage_2"}]),
  (PORTRAIT_DIR, "妮丝堕落.png", "portrait-nise-fallen.webp", "portrait_nise_fallen", "nise", "portrait", "妮丝 · 金箔契约", [{"type": "event", "id": "nise_stage_3"}]),
  (PORTRAIT_DIR, "妮丝，身处赌场.png", "cg-nise-casino-taste.webp", "cg_nise_casino_taste", "nise", "cg", "妮丝 · 初尝赌局", [{"type": "event", "id": "nise_first_taste"}]),
  (PORTRAIT_DIR, "妮丝口交.png", "cg-nise-oral.webp", "cg_nise_oral", "nise", "cg", "妮丝 · 账房屈辱", [{"type": "event", "id": "nise_stage_2"}]),
  (PORTRAIT_DIR, "奥罗拉女仆装.png", "portrait-aurora-normal.webp", "portrait_aurora_normal", "aurora", "portrait", "奥萝拉 · 女仆常服", [{"type": "introduced"}]),
  (PORTRAIT_DIR, "奥罗拉堕落.png", "portrait-aurora-fallen.webp", "portrait_aurora_fallen", "aurora", "portrait", "奥萝拉 · 山庄堕落", [{"type": "event", "id": "aurora_stage_3"}]),
  (PORTRAIT_DIR, "奥罗拉sex.png", "cg-aurora-sex.webp", "cg_aurora_sex", "aurora", "cg", "奥萝拉 · 书房侍奉", [{"type": "event", "id": "aurora_stage_2"}]),
  (PORTRAIT_DIR, "奥罗拉后入.png", "cg-aurora-doggy.webp", "cg_aurora_doggy", "aurora", "cg", "奥萝拉 · 橡木门后", [{"type": "event", "id": "aurora_stage_3"}]),
  (PORTRAIT_DIR, "艾琳.png", "portrait-eileen-normal.webp", "portrait_eileen_normal", "eileen", "portrait", "艾琳 · 常态立绘", [{"type": "introduced"}]),
  (PORTRAIT_DIR, "塞西莉亚.png", "portrait-cecilia-normal.webp", "portrait_cecilia_normal", "cecilia", "portrait", "塞西莉亚 · 常态立绘", [{"type": "introduced"}]),
  (PORTRAIT_DIR, "爱德.png", "portrait-ed-normal.webp", "portrait_ed_normal", "ed", "portrait", "爱德 · 常态立绘", [{"type": "introduced"}]),
]

catalog = []
total_bytes = 0
for src_dir, src_name, dst_name, item_id, npc, kind, title, unlock in ITEMS:
    src_path = os.path.join(src_dir, src_name)
    dst_path = os.path.join(OUT_DIR, dst_name)
    im = Image.open(src_path)
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGB")
    im.thumbnail((1200, 1200), Image.Resampling.LANCZOS)
    im.save(dst_path, "WEBP", quality=82, method=4)
    sz = os.path.getsize(dst_path)
    total_bytes += sz
    catalog.append({
        "id": item_id,
        "npc": npc,
        "kind": kind,
        "title": title,
        "file": "资源/" + dst_name,
        "unlock": unlock
    })

with open(CATALOG_PATH, "w", encoding="utf-8") as f:
    json.dump(catalog, f, ensure_ascii=False, indent=2)
    f.write("\n")

print(f"Converted {len(catalog)} images, total WebP bytes: {total_bytes}")
