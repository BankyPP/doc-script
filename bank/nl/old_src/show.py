#!/usr/bin/env python3
"""ข้อมูลดิบของข้อใน batch: python3 show.py <ชุด> <จาก> <ถึง>   (ลำดับในไฟล์ base เริ่มที่ 1)"""
import json,sys
B=json.load(open(f'base/{sys.argv[1]}.json'));K=list(B)[int(sys.argv[2])-1:int(sys.argv[3])]
for k in K:
    b=B[k];print(f"##### {k}  (หน้า {b['page']} · หน้าเฉลย {b['page2']}) {b['sec']}\nโจทย์: {b['stem']}\n"+'\n'.join(f'{c}. {x}' for c,x in zip('ABCDEFGH',b['opts']))+f"\nคีย์ในไฟล์: {b['keyraw'] or '(ไม่มี)'}\nรูปโจทย์: {b['img']} · รูปเฉลย: {' '.join(b['kimg'])}")
    if b.get('webopts'):print('** ไฟล์ไม่มีช้อย/มีไม่พอ → ใส่ช่อง opts 5 ช้อย (เก็บช้อยเดิม) **')
    if b.get('ktext'):print('ตัวหนังสือในคีย์ (ใช้ช่วยอ่าน อาจเพี้ยน/ขาดของในรูป):',b['ktext'][:1800])
    if b.get('recall'):print('ฉบับ recall:',' ‖ '.join(b['recall'])[:900])
    if b.get('recalldiff'):print('recall ต่างตรง:',b['recalldiff'])
    if b.get('similar'):print('คล้ายกับ:',', '.join(b['similar']))
    print()
