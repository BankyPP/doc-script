#!/usr/bin/env python3
"""เติมสรุป High-yield ของ tag ด้วยแพตช์: python3 hyadd.py "<tag>" <patch.json>   (รันซ้ำได้ ไม่เพิ่มซ้ำ)
patch = {"intro": "<ul>…</ul>" (ถ้าจะเขียนใหม่), "sections": {"<id เดิม>": {"title"?, "trend"?, "asked":[เพิ่ม], "pattern":[เพิ่ม], "pearls":[เพิ่ม], "members":[เพิ่ม], "replace": {"<bullet เดิมทั้งข้อความ>": "<ใหม่ หรือ \"\" = ลบ>"}}},
         "new": [{"group": "<ชื่อกลุ่มเดิมหรือใหม่>", "section": {"id","title","trend","asked","pattern","pearls","members"}}]}"""
import json,re,sys,os
P=json.load(open(sys.argv[2]));os.chdir(os.path.dirname(os.path.abspath(__file__)));tag=sys.argv[1]
f='../data_nl1/sum_mcq_'+re.sub(r'[^a-z0-9]+','-',tag.lower()).strip('-')+'.js';s=open(f).read();d=json.loads(s[s.index('(')+1:s.rindex(')')])
S={x['id']:x for g in d['groups'] for x in g['sections']}
if P.get('intro'):d['intro']=P['intro']
for i,p in (P.get('sections') or {}).items():
    x=S.get(i) or sys.exit('ไม่มี section '+i)
    for k in('title','trend'):
        if k in p:x[k]=p[k]
    for a,b in (p.get('replace') or {}).items():
        hit=0
        for k in('asked','pattern','pearls'):
            if a in x[k]:hit=1;n=x[k].index(a);x[k][n:n+1]=[b] if b else []
        if not hit and b not in x['asked']+x['pattern']+x['pearls']:print('! ไม่เจอ bullet ที่จะแทน',i,a[:60])
    for k in('asked','pattern','pearls','members'):x[k]+=[y for y in p.get(k) or [] if y not in x[k]]
for n in P.get('new') or []:
    x=n['section']
    for k in('trend',):x.setdefault(k,'')
    for k in('asked','pattern','pearls','members'):x.setdefault(k,[])
    if x['id'] in S:S[x['id']].update(x);continue
    g=next((g for g in d['groups'] if g['title']==n['group']),None)
    if not g:g={'title':n['group'],'sections':[]};d['groups'].append(g)
    g['sections'].append(x);S[x['id']]=x
open(f,'w').write('SUMM.push('+json.dumps(d,ensure_ascii=False)+');\n');print('ok',tag,len(S),'section')
