# Unit round ตาม blueprint NLE Part I — แผนและกติกา (ผู้ใช้สั่ง 12 ธ.ค. 2026)

## จำนวนข้อ
- แต่ละหัวข้อย่อย = **10 × จำนวนข้อใน blueprint** · 2.1 (blueprint ไม่กำหนดจำนวน) = 50 · รวม **2,550 ข้อ**
- ตาราง/เป้าอยู่ใน `build_bp.py` (TOPICS) · รัน `python3 bank/nl/unit_src/build_bp.py` → `bank/nl/data_nl1/unit_BP<code>.js` แล้ว `python3 bank/build.py`
- **ลำดับทำ = ตามน้ำหนักข้อสอบ มาก → น้อย** (500 → 140 → 120 → 100 → 80 → 60 → 50 → 40 → 30):
  - 2.2 → 2.3.1 → 2.3.9 → 2.3.10 → 2.3.6 → 2.3.11 → 2.3.14 → 2.3.15 → 2.3.4 → 2.3.3 → 2.3.5 → 2.3.13 → 2.3.18 → 2.3.19 → 1.1 → 1.8 → 2.3.16 → 2.1 → 2.3.2 → 2.3.7 → 2.3.8 → 2.3.12 → 2.3.17 → 1.2 → 1.3 → 1.4 → 1.5 → 1.6 → 1.7
- PDF ตัวอย่าง: 10 ข้อแรกของ 2.2 ส่งให้ผู้ใช้ตรวจและ**รออนุมัติ** · หลังอนุมัติ ส่ง PDF หลังจบแต่ละหัวข้อแต่ทำต่อเลยไม่ต้องรอ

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
