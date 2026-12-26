#!/usr/bin/env python3
"""ข้อสอบเก่า NL ปี → เดือน: base/<เดือน>.json (โจทย์ คีย์ รูป) + parts/<เดือน>_NN.json (เฉลย) → ../data_nl1/data_b2–b4.js + tags.js + topics.js
ลงเฉพาะข้อที่มีเฉลยผ่านด่าน chk.py · python3 asm.py"""
import json,glob,os,re,sys
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H);os.chdir(H)
from chk import check
OUT='../data_nl1/';V={}
for f in sorted(glob.glob('parts/*_[0-9]*.json')):V.update(json.load(open(f)))
for k,p in json.load(open('fix.json')).items():   # แก้รายช่องหลังเขียน (ทับ parts)
    if k in V:V[k].update(p)
par=lambda t:[t]+(['2.3 Diseases by system','2 Organ-system disorders'] if t.startswith('2.3.') else ['2 Organ-system disorders'] if t[0]=='2' else ['1 Normal & general care'])
def full(ts):
    o=list(ts)
    for t in ts:
        for p in par(t)[1:]:
            if p not in o:o.append(p)
    return o
DROP=set(json.load(open('drop.json')))|{x[0] for v in V.values() for x in (v.get('face') or []) if isinstance(x,list) and len(x)==1}   # รูปที่ไม่ลงเว็บ
TG,TP={},{};bad=[];tot={}
KN={'Apr':'เม.ย.','Jul':'ก.ค.','Oct':'ต.ค.'}
ONLY=sys.argv[1:] or ['Apr','Jul','Oct']   # python3 asm.py Jul → ลงเฉพาะเดือนนี้
for i,ro in enumerate(('Apr','Jul','Oct')):
    if ro not in ONLY:
        if os.path.exists(OUT+f'data_b{i+2}.js'):os.remove(OUT+f'data_b{i+2}.js')
        continue
    B=json.load(open(f'base/{ro}.json'));L=[]
    for k,b in B.items():
        v=V.get(k)
        if not v:continue
        e=check(k,v)
        if e:bad.append((k,e));continue
        kl=re.sub(r'[^A-E]','',b['keyraw'][:8])[:1];a='ABCDE'.index(v['ans'])
        key=(f"{kl} (ไฟล์เฉลย NL2 {KN[ro]} 2568)"+('' if kl==v['ans'] else f" · เว็บตอบ {v['ans']}")) if kl else f"ไม่มีตัวอักษรคีย์ในไฟล์ (เฉลยโดย Claude: {v['ans']})"
        q=dict(set='2025',ro=ro,step='NL2',file=b['file'],kfile='KEY_'+b['file'],page=b['page'],page2=b['page2'],orig=b['orig'],stem=v.get('stem') or b['stem'],gray=re.sub(r' — A\. .*$','',b['gray'],flags=re.S).replace('<','&lt;'),opts=b['opts'],ans=a,key=key)
        if b['img'] and b['img'] not in DROP:q['img']=b['img']
        if v.get('imgNote'):q['imgNote']=v['imgNote']
        if v.get('flag') or kl!=v['ans']:q['flag']=v.get('flag') or f"คีย์ในไฟล์คือ {kl or 'ไม่มี'} แต่เว็บตอบ {v['ans']} — ดูเหตุผลในความเห็น"
        for f in('interp','why','wrong','trap','summary','mnemonic','opinion','guide','variants'):q[f]=v[f]
        q['notes']=v['notes'].replace('{{GRAY}}',b['gray'].replace('<','&lt;'));q['kimg']=[x for x in b['kimg'] if x not in DROP];L.append(q)
        for c in('stem','opts'):
            q[c]=re.sub(r'<(?!/?(?:b|br|i|sub|sup)>)','&lt;',q[c]) if c=='stem' else [x.replace('<','&lt;') for x in q[c]]
        TG[k]=full(v['tags']);TP[k]=v['tags'][0]
    tot[ro]=(len(L),len(B))
    p=OUT+f'data_b{i+2}.js'
    if L:open(p,'w').write(f'(function(){{\n/* NL part 1 · NL2 เก่า {ro} 2025 — สร้างจาก old_src/ ด้วย asm.py ห้ามแก้ด้วยมือ */\nQB.push(\n'+',\n'.join(json.dumps(q,ensure_ascii=False) for q in L)+'\n);\n})();\n')
for fn,var,D in(('tags.js','TAGS',TG),('topics.js','TOPIC',TP)):
    s=open(OUT+fn).read().split('/* OLD-NL */')[0].rstrip()+'\n'
    open(OUT+fn,'w').write(s+'/* OLD-NL */ Object.assign(W.'+var+',{\n'+',\n'.join(json.dumps(k,ensure_ascii=False)+':'+json.dumps(v,ensure_ascii=False) for k,v in D.items())+'\n});\n')
print(tot)
for k,e in bad:print('✗',k,' · '.join(e))
sys.exit(1 if bad else 0)
