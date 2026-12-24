# Team Side™ – Common Survival Guide For GP → โพยหมอ (Medical Soil › Survival Guide GP)

ไฟล์ต้นฉบับ: Team_Side__-_Common_Survival_Guide_For_GP_310524_1720.pdf (109 หน้า, Google Docs export, last updated 29/5/23 · ไม่อยู่ใน repo)
ผู้เขียน Saxsax 205 (ศิริราช รุ่น 126) → แท็ก ศิริราช (ผู้ใช้เลือก 23 ธ.ค. 2026)

```
python3 -I tools/gp/extract.py <pdf> docs     # → docs/gp/<id>.json, docs/gp/img/*.webp, docs/gp/search.json, docs/data/gp.js
```

- เรื่อง = ลิงก์ในสารบัญหน้า 2 (ชี้หน้า + y) · เรื่องที่สารบัญเยื้องเข้า = เรื่องย่อย (`sub:1`: HT, DLP, T2DM, CKD ใต้ NCD · HIV, Other STDs ใต้ Common STD)
- บท: intro (Disclaimer) · opd (Common OPD GP Settings) · er (Common ER / IPD Setting — ข้อความใต้หัวบทเก็บเป็น `note`)
- บล็อก `['h2',html]` · `['p',html,ระดับ,bullet]` · `['tbl',[[[html,colspan]]],แถวหัว]` · `['img',ไฟล์,w,h,OCR,สัดส่วนกว้าง]`
- h2 = แถวที่ขึ้นต้นด้วยตัวหนาชิดซ้าย (x=36) ส่วนที่ไม่หนาต่อท้ายกลายเป็นย่อหน้าแรกของส่วน
- บรรทัดต่อ (wrap) รวมเป็นบรรทัดเดียวเฉพาะเมื่อคำแรกวางต่อบรรทัดก่อนไม่พอ · ตาราง ≥3 คอลัมน์ไม่รวม (ให้แถวตรงกัน)
- ตาราง = `page.find_tables()` · "O " ใน order sheet → `<span class="gpck">` (ช่องติ๊ก) · ตัวห้อย/ยก (7.2pt) → sub/sup · สีแดง → `.r` · ลิงก์ Drive คงไว้
- รูป 19 รูป (วัคซีน, DM, GINA/GOLD, AHA 2020 algorithm) = ภาพจากเล่ม + ข้อความ OCR (eng+tha) ไว้ค้น/ให้ AI ออกข้อสอบ
- ตัดออก: [Top], ภาพปก (ภาพอัลบั้ม ไม่ใช่เนื้อหา), หน้า 108 (TH3 3ND + ภาพบุคคล), หน้า 109 (รายการ emoticon)
- ตรวจครบ: ตัวอักษรทุกตัวในหน้า 3–107 (ยกเว้น [Top] และขีด bullet ที่กลายเป็น CSS) อยู่ในเว็บครบ ไม่มีเกิน
- หน้าเว็บ: `gpHub`/`gpTopicPage` ใน docs/app.js (ใช้คลาสของ Pocket Medicine + `.gpdoc`) · โน้ต/แก้เนื้อหา key `gp:<เรื่อง>:<ส่วน>` · ห้องสอบ `src=v:<เรื่อง>` · ค้นทั้งเว็บรวมแล้ว

## แผนภาพ interactive (23 ธ.ค. 2026 — ผู้ใช้สั่ง "interactive")
- tools/gp/flows.py = algorithm 14 แผนภาพ พิมพ์จากรูปทีละกล่อง (AHA 2020 ×8, Thai DM 2023 แผนภูมิที่ 1–2, GINA ×2, GOLD ×2) ใช้ engine FLOW ตัวเดียวกับ Symptomatology (แผนภาพ / ทีละขั้น / พอดี / เต็มจอ / รูปต้นฉบับ)
- เส้นวนกลับในรูป → กล่อง note ที่มี `go` (ปุ่ม "ไปที่ …" ทั้งในแผนภาพและโหมดทีละขั้น) · กล่องข้างรูป (CPR Quality, Doses/Details ฯลฯ) → บล็อก `['side',หัว,html]` ใต้แผนภาพ + แนบใน `d` ของกล่องที่เกี่ยวข้อง
- กราฟ insulin (p035) → `['chart',…]` เส้นถอดจากสีในรูปด้วย tools/gp/digitize_insulin.py · กดชื่อยา/เส้น ดู onset/peak/duration (ข้อความใต้รูป) · แตะกราฟดูเวลา
- รูปที่ยังเป็นภาพ (เป็นตาราง ไม่ใช่แผนภาพ): ตารางวัคซีน 2 รูป (p028), ICS dose (p047), mMRC (p048)
- engine FLOW ใน app.js เพิ่ม 2 อย่าง (ไม่กระทบ Symptomatology): `f.imgp` = โฟลเดอร์ของรูปต้นฉบับ, `n.go` = กล่องกระโดด
