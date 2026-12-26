#!/usr/bin/env python3
"""หาเรื่องที่ Unit round ของ NL ตรวจ guideline แล้ว (2,550 ข้อ) เพื่อให้ตัวเลข/ฉบับ guideline ตรงกันทั้งเว็บ
python3 look.py "คำ1|คำ2" [จำนวน]   (regex ไม่สนตัวพิมพ์ · หาใน stem+คำตอบ+why ก่อน)"""
import json,glob,re,sys,os
H=os.path.dirname(os.path.abspath(__file__));rx=re.compile(sys.argv[1],re.I);n=int(sys.argv[2]) if len(sys.argv)>2 else 4
T=lambda s:re.sub('<[^>]+>','',str(s));hit=[]
for f in sorted(glob.glob(H+'/../unit_src/BP*/b*.json')):
    try:d=json.load(open(f))
    except Exception:continue
    for q in (d if isinstance(d,list) else d.get('QB') or list(d.values())):
        if not isinstance(q,dict) or 'stem' not in q:continue
        o=q.get('opts') or [];a=q.get('ans',0);ans=o[a] if isinstance(a,int) and a<len(o) else str(a)
        s=3*len(rx.findall(ans))+2*len(rx.findall(q['stem']))+len(rx.findall(T(q.get('why',''))))
        if s:hit.append((s,f.split('unit_src/')[1],q,ans))
hit.sort(key=lambda x:-x[0]);print(len(hit),'ข้อ')
for s,f,q,ans in hit[:n]:
    print(f'\n[{f}] ตอบ: {ans}\nwhy: {T(q.get("why"))}\nsummary: '+' | '.join(T(x) for x in q.get('summary',[]))+f'\nguide: {T(q.get("guide",""))}')
