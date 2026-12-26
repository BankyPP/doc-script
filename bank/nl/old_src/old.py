#!/usr/bin/env python3
"""ดูเฉลยที่ทำเสร็จแล้วของข้อที่คล้ายกัน: python3 old.py "2025|Apr|3" ["2024|Apr|12" …]"""
import json,glob,sys,re,os
os.chdir(os.path.dirname(os.path.abspath(__file__)));B={};V={}
for f in glob.glob('base/*.json'):B.update(json.load(open(f)))
for f in sorted(glob.glob('parts/*_[0-9]*.json')):V.update(json.load(open(f)))
for k,p in json.load(open('fix.json')).items():
    if k in V:V[k].update(p)
for k in sys.argv[1:]:
    b=B.get(k);v=V.get(k)
    if not b:print(k,'ไม่มี');continue
    print(f"=== {k} คีย์ {b['keyraw']}\n{b['stem']}\n"+' '.join(f'{c}. {x}' for c,x in zip('ABCDEFGH',b['opts'])))
    if v:print('ตอบ',v['ans'],'\nwhy:',v['why'],'\nwrong:',json.dumps(v['wrong'],ensure_ascii=False),'\ntrap:',v['trap'],'\nsummary:',' | '.join(v['summary']),'\nopinion:',v['opinion'],'\nguide:',v['guide'],'\nvariants:',' | '.join(v['variants']),'\ntags:',v['tags'])
    else:print('(ยังไม่มีเฉลย)')
