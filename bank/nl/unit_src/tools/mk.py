#!/usr/bin/env python3
"""ร่าง JSON -> BP<code>/bNNN.json : เติม n, tag แม่ · เช็กช้อยยาว/การกระจายคำตอบ/คำต้องห้ามเพิ่ม"""
import json,sys,re,glob,collections
code,fn,start=sys.argv[1],sys.argv[2],int(sys.argv[3])
R='/home/claude/doc-script/bank/nl/unit_src/BP'+code+'/'
d=json.load(open(sys.argv[4]))
out=[];T1={'2.2':'2.2 Emergency','2.3.1':'2.3.1 Infectious & parasitic','2.3.9':'2.3.9 Circulatory','2.3.10':'2.3.10 Respiratory','2.3.6':'2.3.6 Nervous system','2.3.11':'2.3.11 Digestive','2.3.14':'2.3.14 Genitourinary','2.3.15':'2.3.15 Pregnancy, childbirth & puerperium','2.3.4':'2.3.4 Endocrine, nutrition & metabolic','2.3.3':'2.3.3 Blood & immune','2.3.5':'2.3.5 Mental & behavioral'}
old=set()
for f in glob.glob(R+'b*.json'):
    if f.endswith(fn):continue
    for q in json.load(open(f)):old.add(q['stem'][:48])
for i,q in enumerate(d):
    q={'n':start+i,**{k:v for k,v in q.items() if k!='n'}}
    q['ans']='ABCDE'.index(q['ans']) if isinstance(q['ans'],str) else q['ans']
    t=[T1.get(code) or q['tags'][0]]+[x for x in q['tags'] if x!=T1.get(code)]
    if any(x[0]=='2' for x in t):t.append('2 Organ-system disorders')
    if any(x.startswith('2.3.') for x in t):t.append('2.3 Diseases by system')
    if any(x[0]=='1' for x in t):t.append('1 Normal & general care')
    q['tags']=list(dict.fromkeys(t))
    L=[len(o) for o in q['opts']];a=L[q['ans']];o=max(x for j,x in enumerate(L) if j!=q['ans'])
    w=''
    if a>o*1.2:w+=f' !! ช้อยถูกยาว {a}/{o}'
    if q['stem'][:48] in old:w+=' !! stem48 ซ้ำ'
    old.add(q['stem'][:48])
    b=json.dumps({k:v for k,v in q.items() if k not in('stem','opts')},ensure_ascii=False)
    for m in re.findall(r'ในโจทย์ข้อ|ฟันธง|ผู้ป่วยรายนี้|\\"',b):w+=' !! '+m
    for k,v in q['wrong'].items():
        if 'จะถูกถ้า' in v and 'ผู้ป่วยอีกราย' not in v and 'อีกราย' not in v:w+=f' ? {k} ไม่มี อีกราย'
    print(q['n'],'ABCDE'[q['ans']],L,w);out.append(q)
print(collections.Counter('ABCDE'[q['ans']] for q in out))
json.dump(out,open(R+fn,'w'),ensure_ascii=False,indent=1)
