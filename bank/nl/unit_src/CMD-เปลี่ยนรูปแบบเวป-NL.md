# คำสั่ง "เปลี่ยนรูปแบบเวป NL" (ผู้ใช้สั่ง 12 ธ.ค. 2026)

> เมื่อผู้ใช้พิมพ์ **"เปลี่ยนรูปแบบเวป NL"** (หรือข้อความทำนองเดียวกัน เช่น "เปลี่ยนรูปแบบเว็บ NL", "รวม NL1 NL2") ในแชทใดก็ได้ของ Project นี้
> ให้ทำงานด้านล่างนี้ทั้งหมดทันที ไม่ต้องถามรายละเอียดซ้ำ (ยังต้องบอก model + effort ก่อนเริ่มตามกติกาโปรเจกต์: Opus 5.5 · High)
> ถ้างานนี้ทำเสร็จไปแล้ว (เช็กว่า nl1/nl2 ใน `bank/nl/config.json` และหน้าเว็บรวมเป็นหน้าเดียวหรือยัง) ให้รายงานสถานะแทนการทำซ้ำ

## สิทธิ์และ repo
- ผู้ใช้อนุญาต push ทุก repo ของเขา (ยกเว้น repo กลาง playerplayrh/surgery-year-4 = ดาวน์โหลดอย่างเดียว) · Google Drive/Docs/Sheets อ่านอย่างเดียว
- Repo: **BankyPP/doc-script** (เว็บโพยหมอ · bank อยู่ `bank/` · NL อยู่ `bank/nl`) และ **BankyPP/ac-mdcu** (engine ต้นทาง) → add_repo (access push) แล้ว clone ทั้งสอง
- อ่านก่อนเริ่ม: `bank/nl/config.json` · `bank/nl/unit_src/PLAN.md` · Project doc `poymor/กติกา-NL-Compre.md` (ส่วน "🆕 คำสั่ง 12 ธ.ค. 2026")

## สิ่งที่ต้องทำ
1. **รวม nl1 กับ nl2 เป็นหน้าเดียว** มีปุ่มสลับ **Part 1 / Part 2** ด้านบน — ข้อสอบ หัวข้อ และ progress แยกตาม Part · ใช้คำว่า **Part** แทน Phase ทุกที่ของ NL
2. **Grand round**: มีตัวเลือกเดียว คือ NL1 / NL2 / ทั้งหมด
3. **Service round**: แยก ปี → เดือน (เช่น "2026 Apr" — เทียบได้กับ ปี = 79/78 และ เดือน = Ro A/B) · ด้านบนสุดมี filter 3 อัน: **ทั้งหมด / NL1 / NL2** แสดงเฉพาะปีเดือนตามที่เลือก (ทั้งหมด = แยก NL1/NL2 ใต้แต่ละปี) · ตัวเลือกหัวข้อ + ปุ่มเริ่มอยู่ด้านบนสุด และด้านล่างเหมือนเดิม (link กัน) → ทำโครงให้พร้อมเลยแม้ยังไม่มีข้อสอบเก่า
4. MEQ/OSCE ของ Part 1 ต้องยังขึ้นว่าไม่มีสอบ (nl1 `noExam` = MEQ, OSCE)
5. Unit round ของ NL ตาม blueprint (หัวข้อ BP* 29 หัวข้อ) อยู่ใต้ Part 1 ครบเหมือนเดิม
6. High-yield: ทำทันทีหลังส่ง AC (ไม่มีแยก phase แล้ว) · ข้อสอบเก่า (Step 1/2/3) ติด tag ตาม blueprint ย่อยที่สุด + tag แม่ครบ — ทำเมื่อผู้ใช้อัพข้อสอบ

## วิธีทำ
- แก้ engine ที่ **ac-mdcu ก่อน** แล้ว sync มา doc-script (`bank/site/app.js`, `build_site.py`) · ห้ามกระทบวอร์ดอื่นทุกเว็บ
- **feature อื่นเหมือนเดิมเป๊ะ** แก้เฉพาะที่สั่ง ถ้าต้องแตะอย่างอื่นหรือเจอคำผิด/จุดไม่ตรงเงื่อนไขให้แจ้งผู้ใช้
- build แล้วเปิดดูจริงทั้งสอง Part ทุก tab (Service / Grand / Unit / High-yield / MEQ / OSCE) → push (`git -c push.negotiate=true push origin HEAD:main`)
- แจ้งวันเวลา last update ของทุกเว็บที่เปลี่ยน (ac-mdcu และ doc-script) · ถ้าเว็บไฟล์เดียวใหญ่เกินจนต้องแยกไฟล์ ให้บอกก่อน
- เสร็จแล้วอัปเดตสถานะใน `bank/nl/unit_src/PLAN.md` และบอกว่างานในแชทครบหรือยัง

## ✅ สถานะ — ทำแล้ว 12 ธ.ค. 2026 (21:04 + 21:25)
- ผู้ใช้สั่งเพิ่ม 12 ธ.ค. 21:22–21:23: **ห้ามแตะ ac-mdcu เด็ดขาด — แก้เฉพาะ NL เท่านั้น** (ข้อ "แก้ engine ที่ ac-mdcu ก่อน" ด้านบนยกเลิก) · commit ที่เผลอ push ไป ac-mdcu (d944918e) revert แล้ว (daefda98) ไฟล์กลับเหมือนเดิมทุกไฟล์
- การ์ด NL ใบเดียว: หน้า "ข้อสอบ" ของโพยหมอ (docs/data/config.js group 'nl') + หน้า #/nl/x/nl มีปุ่มสลับ Part (?p=2) · ลิงก์เก่า #/nl/x/nl1, nl2 ใช้ได้
- คลัง NL: config `groups` → การ์ด NL ใบเดียวในหน้าเลือกวอร์ด · ปุ่มสลับ Part 1/Part 2 แทน Phase · วอร์ดกลุ่มไม่มี phase (เครื่องมือทบทวน High-yield/Keyword/ข้อผิด… ขึ้นตลอด) · วอร์ด nl1/nl2 คงเดิม (id = uid progress)
- `steps` ของ nl1 = NL1, NL2 (ข้อสอบเก่าใส่ `step:"NL1"|"NL2"` ทุกข้อ · set = ปี เช่น "2026", ro = เดือน เช่น "Apr") → Service round มี filter ทั้งหมด/NL1/NL2 บนสุด (ทั้งหมด = แยก NL1/NL2 ใต้แต่ละปี) + เลือกหัวข้อ (Tag) และปุ่มเริ่มทั้งบนและล่าง (link กัน) · Grand round เลือก NL1/NL2/รวมทั้งหมด
- **โค้ดอยู่ที่ doc-script เท่านั้น:** `bank/nl_engine_patch.json` (แก้ app.js ของ engine ตอน build เฉพาะคลัง NL — bank/build.py) · sync engine ครั้งหน้าถ้า build หยุดที่ "engine changed (nl_engine_patch.json)" ให้ทำ patch ใหม่ให้เข้ากับ engine ใหม่ ห้ามไปแก้ ac-mdcu
