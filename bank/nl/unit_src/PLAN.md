# Unit round ตาม blueprint NLE Part I — แผนและกติกา (ผู้ใช้สั่ง 12 ธ.ค. 2026)

## จำนวนข้อ
- แต่ละหัวข้อย่อย = **10 × จำนวนข้อใน blueprint** · 2.1 (blueprint ไม่กำหนดจำนวน) = 50 · รวม **2,550 ข้อ**
- ตาราง/เป้าอยู่ใน `build_bp.py` (TOPICS) · รัน `python3 bank/nl/unit_src/build_bp.py` → `bank/nl/data_nl1/unit_BP<code>.js` แล้ว `python3 bank/build.py`
- **ลำดับทำ = ตามน้ำหนักข้อสอบ มาก → น้อย** (500 → 140 → 120 → 100 → 80 → 60 → 50 → 40 → 30):
  - 2.2 → 2.3.1 → 2.3.9 → 2.3.10 → 2.3.6 → 2.3.11 → 2.3.14 → 2.3.15 → 2.3.4 → 2.3.3 → 2.3.5 → 2.3.13 → 2.3.18 → 2.3.19 → 1.1 → 1.8 → 2.3.16 → 2.1 → 2.3.2 → 2.3.7 → 2.3.8 → 2.3.12 → 2.3.17 → 1.2 → 1.3 → 1.4 → 1.5 → 1.6 → 1.7
- PDF ตัวอย่าง 10 ข้อแรกของ 2.2 — **ผู้ใช้อนุมัติแล้ว 12 ธ.ค. 2026 17:11: "โจทย์และเฉลยดูโอเคละ ขอแบบนี้ตลอดไปทุกข้อนะ"** → ทุกข้อต่อจากนี้ใช้รูปแบบและระดับเดียวกับ 2.2 ข้อ 1–10 · ส่ง PDF หลังจบแต่ละหัวข้อแต่ทำต่อเลยไม่ต้องรอ

## เนื้อหาและคุณภาพ
- เนื้อหาที่ปี 4–5 ต้องรู้ก่อนเป็น extern ปี 6 ~90% · ความรู้ปี 1–3 (สรีรวิทยา เภสัช พยาธิ กลไก) ~10% สอดเข้าไปในเคส
- โจทย์ case-based ภาษาอังกฤษแบบข้อสอบจริง 5 ช้อย · สุ่มยาว/สั้น ง่าย/ยาก · โจทย์หลอก 10–20% (หน่วย/เกณฑ์ที่เปลี่ยนตาม guideline ใหม่/ความรู้) · มีช้อยดักลืมแปลงหน่วยเมื่อเกี่ยว
- สัดส่วนภารกิจตาม blueprint: 2.2 = Dx 20% · Lab 10% · Tx 70% · 2.3 = Dx 25% · Lab 15% · Tx 40% · Patho 15% · Prognosis/risk 5%
- เฉลยรูปแบบต้นแบบ L28 (`kit/ตัวอย่างเฉลยมาตรฐาน-PDF-L28.md` ใน Project) ครบทุกช่อง: interp · why · wrong (ทุกช้อยผิด "จะถูกถ้า…" ผู้ป่วยอีกราย / "ไม่มีสถานการณ์ใด… เพราะ…") · trap · summary 5–7 · opinion · mnemonic · guide (ชื่อเต็ม + ปี) · variants 3–4 · src · tags
  - ไม่มีไฟล์ต้นทาง → ไม่มี notes/kimg · อ้างอิงอยู่ในช่อง guide (แสดงเป็นกล่อง 📘 อ้างอิง) และปิดท้าย why ด้วยสิ่งที่ guideline กำหนด (ตัวหนา ถอดความ ไม่ลอกคำ)
  - ห้าม: "ถ้าโจทย์" · "ผู้ป่วยรายนี้/คนนี้/รายเดียวกัน" · "นอกสไลด์" · "ดูข้อ N" — build_bp.py ตรวจให้
  - Reference ล่าสุดที่น่าเชื่อถือ (guideline ไทยถ้ามีและเป็นปัจจุบัน · สากลฉบับล่าสุด) · ไม่แน่ใจตัวเลข/ชื่อ → ค้นเว็บยืนยัน หรือเขียนเป็นหลักการ
- Tag: tag แรก = หัวข้อของบท · tag อื่นตามเรื่องที่เกี่ยว · **ต้องมี tag แม่ครบ**: 1.x → "1 Normal & general care" · 2.2/2.1 → "2 Organ-system disorders" · 2.3.x → "2 Organ-system disorders" + "2.3 Diseases by system"
- ผู้ตรวจอิสระ (agent general-purpose ใหม่) ทุก ~24 ข้อ สุ่ม 5 ข้อ (ชุดแรก 10 ข้อตรวจทั้งหมด) · prompt ใน `revprompt.md`

## 2.2 Emergency (500) — การกระจายเรื่อง (ปรับได้ ±)
| กลุ่ม | ข้อ | เรื่อง |
|---|---|---|
| Resuscitation/airway/shock | 60 | adult arrest/ACLS 9 · ped arrest 4 · neonatal resus 5 · choking 4 · airway/RSI 5 · anaphylaxis 7 · shock approach 5 · septic shock 8 · hemorrhagic shock/transfusion 6 · post-arrest 3 · acute resp failure/O₂/NIV 4 |
| Cardiovascular | 60 | ACS/STEMI 14 · tachyarrhythmia 10 · bradyarrhythmia/AV block 5 · acute HF 7 · hypertensive emergency 5 · aortic dissection 5 · PE 6 · tamponade 4 · acute limb ischemia 2 · ruptured AAA 2 |
| Respiratory | 35 | asthma 8 · COPD AE 6 · pneumothorax 6 · massive hemoptysis 3 · croup/epiglottitis 5 · severe pneumonia 4 · FB aspiration 3 |
| Neuro | 45 | status epilepticus 9 · acute stroke 12 · raised ICP 4 · meningitis/encephalitis 7 · SAH 4 · cord compression 3 · GBS/myasthenic crisis 4 · coma 2 |
| Endocrine/metabolic/renal | 50 | DKA 9 · HHS 4 · hypoglycemia 5 · adrenal crisis 4 · thyroid storm 3 · myxedema coma 2 · hyperK 6 · hypoK 3 · hypoNa 4 · Ca 4 · AKI/dialysis indication 4 · acid–base 2 |
| GI/surgical abdomen | 42 | UGIB/variceal 9 · LGIB 2 · pancreatitis 4 · cholangitis 4 · perforation 3 · appendicitis 3 · bowel obstruction 4 · mesenteric ischemia 2 · hepatic encephalopathy/SBP 3 · acute liver failure 2 · incarcerated hernia 2 · intussusception 2 · ped dehydration 2 |
| Infection | 35 | severe malaria 5 · dengue 7 · leptospirosis 4 · melioidosis 3 · nec fasc 3 · rabies PEP 4 · tetanus 3 · febrile neutropenia 3 · meningococcemia 3 |
| Toxicology | 50 | approach/decontamination 4 · OP/carbamate 7 · paracetamol 5 · salicylate 2 · TCA 3 · opioid 3 · benzo 2 · methanol 3 · paraquat 3 · CO 3 · cyanide 1 · digoxin 2 · β-blocker/CCB 2 · alcohol withdrawal 3 · iron/lithium 1 · snakebite 6 |
| Trauma & environmental | 58 | primary survey 6 · TBI 7 · C-spine/SCI 4 · chest trauma 6 · abdominal trauma/FAST 5 · pelvic fx 3 · massive transfusion 4 · burns 6 · open fx/compartment 5 · electrical 2 · heat stroke 3 · hypothermia 2 · drowning 2 · rhabdo/crush 2 · insect sting 1 |
| OB-GYN | 30 | PPH 6 · eclampsia/severe PE 6 · ruptured ectopic 4 · abruption/previa 4 · uterine rupture/cord prolapse 3 · shoulder dystocia 2 · AFE 1 · septic abortion 2 · ovarian torsion 2 |
| Uro/eye/ENT/psych/heme | 35 | testicular torsion 3 · urinary retention 2 · paraphimosis/priapism 2 · acute angle closure 3 · chemical eye 3 · CRAO 1 · orbital cellulitis/open globe 2 · epistaxis 3 · deep neck infection 2 · agitation/psychosis 3 · suicide risk 3 · NMS/serotonin 3 · tumor lysis/transfusion reaction/TTP 5 |

## บันทึกความคืบหน้า (เรื่องที่ใช้แล้ว — อย่าซ้ำมุมเดิม)
- 2.2 ข้อ 1–10 (12 ธ.ค. 2026): 1 anaphylaxis IM epi · 2 hyperK ECG → Ca · 3 septic shock NE peripheral · 4 tension PTX site · 5 OP atropine endpoint · 6 SE no IV → IM midazolam · 7 DKA K 3.4 (เกณฑ์ 2024) · 8 RV infarction (Dx) · 9 paracetamol 4-h level (Lab) · 10 dissection + inferior STE (Dx, หลอก)
- 2.2 ข้อ 11–20: 11 VF หลังช็อก → CPR ทันที · 12 neonatal PPV (AHA/AAP 2025: 30–60/นาที) · 13 variceal bleed vasoactive+ABx (Baveno VIII 2026) · 14 AIS BP > 185/110 → ลดก่อน lysis (AHA/ASA 2026, หลอก) · 15 hypoglycemia ไม่มีเส้น → glucagon (ADA 2026) · 16 epiglottitis (Dx) · 17 Mg toxicity → Ca gluconate · 18 Canadian CT head age ≥ 65 (Lab, หลอก) · 19 PE ความดันต่ำต่อเนื่อง → lysis (AHA/ACC 2026) · 20 testicular torsion TWIST (Dx)
- 2.2 ข้อ 21–30: 21 งูกะปะ 20WBCT → เซรุ่ม · 22 methanol (EXTRIP) · 23 asthma รุนแรง → MgSO₄ (GINA 2026) · 24 Na 112 ชัก → 3% 150 mL · 25 ruptured ectopic → ผ่าตัด · 26 acute angle closure (Dx) · 27 hs-cTnT 0/1h (Lab) · 28 heat stroke (Dx, WMS 2024) · 29 CO → COHb (Lab) · 30 adrenal crisis → hydrocortisone
- 2.2 ข้อ 31–40: 31 AF ไม่คงที่ → synchronized cardioversion · 32 SVT คงที่ → modified Valsalva · 33 complete heart block (Dx) · 34 SCAPE → NIV + nitrate · 35 trauma hemorrhage → TXA · 36 meningitis → ยาทันที · 37 cholangitis grade III → ERCP · 38 thyroid storm ลำดับยา · 39 intussusception (Dx) · 40 pancreatitis → lipase (Lab)
- 2.2 ข้อ 41–50: 41 PPH → MOTIVE bundle (WHO/FIGO/ICM 2025) · 42 severe malaria → IV artesunate · 43 rabies category III → RIG + vaccine · 44 opioid → naloxone titrate · 45 TCA → NaHCO₃ · 46 tamponade (Dx, ESC 2025) · 47 DT → benzodiazepine · 48 hypercalcemia → saline + zoledronate · 49 SAH CT ปกติหลัง 6 ชม. → LP (Lab, หลอก) · 50 GBS (Dx)
- **บทเรียนจากผู้ตรวจ:** guideline ปี 2025–2026 ออกใหม่หลายฉบับ (SSC 2026, AHA 2025 CPR, AHA/ASA AIS 2026, AHA/ACC PE 2026, Baveno VIII 2026, GINA 2026, UKKA hyperK 2026, ATLS 11 2025, WHO arboviral 2025) → ค้นยืนยันฉบับล่าสุดทุกเรื่องก่อนเขียน · ช้อยที่ถูกห้ามยาว/เจาะจงกว่าช้อยอื่นจนใบ้ · "ไม่มีสถานการณ์ใด" ต้องไม่กว้างจนผิด (เช่น Hb 10 ใน UGIB+ACS, myasthenia ห้าม Mg) · เวลาในโจทย์ต้องลงกัน

- ข้อ 51–60 (b006): choking AHA 2025 · ped arrest epi dose · post-arrest temp · COPD NIV · croup · HTN emergency · perforated PU · AMI mesenteric · melioidosis · nec fasc — gate ผ่าน · reviewer batch 6 (52,54,56,59,60) รอผล
- แก้ตาม reviewer batch 4 (31,33,35,36,38) และ batch 5 (41,42,44,49) แล้ว — บทเรียน: AF cardioversion ≥200 J (AHA 2025) · ESC 2024 AF >24 ชม. · อย่าอ้าง guideline เกินที่เขียนจริง · MOTIVE = Massage/Oxytocic/TXA/IV/Vaginal exam/Escalation · เกณฑ์ severe malaria ต้องเป็นตัวเลข WHO (glucose <40, parasitemia >10%) · ช้อยถูกต้องไม่ยาว/ไม่มีหลายองค์ประกอบกว่าช้อยอื่น · wrong-option example ต้องตรงกับถ้อยคำในช้อย
- ข้อ 61–70 (b007): STEMI PCI > 120 นาที → fibrinolysis · dengue warning signs 5–7 mL/kg/h · burn 2 mL/kg/%TBSA นับจากเวลาบาดเจ็บ (ABA 2024) · eclampsia MgSO₄ · severe lepto → PenG/ceftriaxone · EDH (Dx) · paraquat dithionite (Lab) · ALI IIb → heparin + revasc · WHO Plan C ≥ 12 เดือน · ruptured AAA (Dx, หลอก) — gate ผ่าน · reviewer batch 7 (61,63,65,67,69) รอผล · tag 2.3.15 ต้องเขียนเต็ม "2.3.15 Pregnancy, childbirth & puerperium"
- ข้อ 71–80 (b008): neonatal HR < 60 → compressions 3:1 · SE ขั้น 2 levetiracetam · LVO 10 ชม. → EVT · งูเห่า ptosis → เซรุ่มเฉพาะ · massive hemothorax → thoracotomy · HHS สารน้ำก่อน · appendicitis ในครรภ์ US (Lab) · Ludwig (Dx) · abruption (Dx) · benzo+TCA ห้าม flumazenil — gate ผ่าน · reviewer batch 8 (72,74,76,78,80) รอผล · tag "2.3.5 Mental & behavioral" (สะกด US)
- แก้ตาม reviewer batch 6 (52,54,56,59,60) และ batch 7 (61,63,65,67,69) แล้ว — บทเรียนเพิ่ม: คำถามต้องตรงกับช้อย (dose vs volume, empirical) · "จะถูกถ้า" ต้องไม่เปลี่ยนเงื่อนไขที่โจทย์กำหนด (เช่นสูตรที่โจทย์ให้) และต้องตรงกับทุกคำในช้อย ("alone", "sole", "by NG") · PALS 2025 ไม่มีขนาด ETT แล้ว · Darwin melioidosis ระยะเข้มข้น ≥ 2 สัปดาห์ (ICU/ฝีลึก 4)
- แก้ตาม reviewer batch 8 (72,74,76,78,80) แล้ว — บทเรียน: ตัวเลขในโจทย์ต้องคำนวณตรงกันเอง (osmolality) · JBDS HHS เริ่ม insulin พร้อมสารน้ำเมื่อ β-OHB > 3.0 · ช้อยที่ระบุขนาดยาต้องไม่ขัดกับฉาก "จะถูกถ้า" · variants ต้องไม่ซ้ำ WRONG/SUMMARY
- เครื่องมือ (show.py, revprompt.md, mkpdf.py) เก็บไว้ที่ `bank/nl/unit_src/tools/` — แชทใหม่ใช้จากที่นี่
- ข้อ 81–90 (b009): blunt abdo trauma unstable FAST+ → laparotomy · bradycardia → atropine 1 mg (AHA 2025; ERC 2025 ยัง 0.5) · PSP มีอาการ → needle aspiration (BTS 2023/ERS 2024) · FB aspiration เด็ก (Dx) · MSCC → MRI whole spine (Lab, NICE NG234, หลอก) · digoxin toxicity → Fab (consensus 2023/2025) · serotonin syndrome (Dx, Hunter) · UGIB restrictive Hb 7–9 (ESGE/ACG 2021, หลอก) · cord prolapse → ดันส่วนนำขึ้น (RCOG GTG 50) · alkali eye → ล้างทันที — gate ผ่าน · reviewer batch 9 (81,83,86,88,89): 81/86/88/89 ผ่าน · แก้ 83 แล้ว
- แก้ตาม reviewer batch 9 — บทเรียน: อ้าง ATLS ฉบับเดียวกันทั้งชุด (11th 2025) และอย่าใช้ขนาดท่อที่หลักฐานเปลี่ยนแล้ว (hemothorax คงที่ใช้ท่อเล็กได้) → ใช้ massive hemothorax แทน · ดำน้ำหลัง PSP = ต้อง pleurectomy ทั้งสองข้าง · อ้าง IV PPI ก่อนส่องกล้องเป็นของ ESGE (ACG ไม่ได้แนะนำ)
- ข้อ 91–100 (b010): dengue compensated shock → crystalloid (WHO 2025, หลอก PP แคบ) · tetanus → HTIG (CDC 500 IU) · TLS (Dx, Cairo-Bishop) · febrile neutropenia MASCC สูง → cefepime ใน 1 ชม. · MG crisis → serial FVC (Lab, หลอก) · SBP → albumin 1.5/1.0 (AASLD 2021) · ovarian torsion → detorsion เก็บรังไข่ (ACOG 783, หลอก) · ischemic priapism → aspiration + phenylephrine (AUA 2021) · suicide risk สูง → admit / พ.ร.บ.สุขภาพจิต ม.22 (tag 1.8 ด้วย) · Boerhaave (Dx) — gate ผ่าน · reviewer batch 10 (92,94,96,98,99) รอผล
- ห้ามเขียน "ผู้ป่วยรายนี้" แม้ใน why (gate จับ) → ใช้ "ในโจทย์"
- **สถานะล่าสุด 12 ธ.ค. 2026: 2.2 ทำแล้ว 100/500 · ไฟล์ถัดไป b011.json เริ่มข้อ 101**
