#!/usr/bin/env python3
import json,re,sys,glob,subprocess
T=lambda s:re.sub('<[^>]+>','',s if isinstance(s,str) else ' | '.join(s or []))
def bank():
    js="""const fs=require('fs');const QB=[],W={};for(const f of fs.readdirSync('../data_nl1').filter(f=>/^data_b\\d+\\.js$/.test(f)||f==='tags.js'||f==='topics.js'))new Function('QB','W',fs.readFileSync('../data_nl1/'+f,'utf8'))(QB,W);console.log(JSON.stringify(QB.map(q=>({k:q.set+'|'+q.ro+'|'+q.orig,s:q.stem,a:'ABCDEFGH'[q.ans]+'. '+q.opts[q.ans],key:q.key,why:q.why,sum:q.summary,trap:q.trap,t:W.TAGS[q.set+'|'+q.ro+'|'+q.orig]||[]}))))"""
    return json.loads(subprocess.run(['node','-e',js],capture_output=True,text=True,check=True).stdout)
B=bank()
if sys.argv[1]=='--tags':
    from collections import Counter
    c=Counter(t for q in B for t in q['t'] if re.match(r'\d\.\d',t) and t!='2.3 Diseases by system');print(*[f'{n:4} {t}' for t,n in sorted(c.items())],sep='\n')
elif sys.argv[1]=='--new':   # เฉพาะข้อที่ยังไม่อยู่ในสรุปของ tag (งานเพิ่มปีใหม่)
    import os;os.chdir(os.path.dirname(os.path.abspath(__file__)));tag=sys.argv[2];SM={}
    for g in glob.glob('base/20*.json'):SM.update({k:v.get('similar') or [] for k,v in json.load(open(g)).items()})
    s=open('../data_nl1/sum_mcq_'+re.sub(r'[^a-z0-9]+','-',tag.lower()).strip('-')+'.js').read();d=json.loads(s[s.index('(')+1:s.rindex(')')])
    have={m for g in d['groups'] for x in g['sections'] for m in x['members']};N=[q for q in B if tag in q['t'] and q['k'] not in have];a,b=(int(sys.argv[3]),int(sys.argv[4])) if len(sys.argv)>4 else (1,len(N))
    print(f"{tag}: ข้อใหม่ {len(N)} · แสดง {a}–{b}\n")
    for q in N[a-1:b]:print(f"[{q['k']}] {q['s']}\n→ {q['a']}  (คีย์ {q['key'][:60]})\nสรุป: {T(q['sum'])}\nกับดัก: {T(q['trap'])}"+(f"\nคล้าย: {', '.join(SM[q['k']])}" if SM.get(q['k']) else '')+"\n")
elif sys.argv[1]=='--check':
    for tag in sys.argv[2:]:
        f='../data_nl1/sum_mcq_'+re.sub(r'[^a-z0-9]+','-',tag.lower()).strip('-')+'.js'
        s=open(f).read();d=json.loads(s[s.index('(')+1:s.rindex(')')]);want={q['k'] for q in B if tag in q['t']}
        have=[m for g in d['groups'] for x in g['sections'] for m in x['members']];al={q['k'] for q in B}
        nb=[x['id'] for g in d['groups'] for x in g['sections'] for y in x['asked']+x['pattern']+x['pearls'] if '<b>' not in y]
        bad=re.findall(r'ข้อ\s*\d+',T(json.dumps(d,ensure_ascii=False)))
        print(tag,'OK' if d['tag']==tag and want<=set(have) and set(have)<=al and not bad else 'ไม่ผ่าน','ขาด',sorted(want-set(have)),'แปลก',sorted(set(have)-al),'คำต้องห้าม',bad,'bullet ไม่มีตัวหนา',len(nb),nb[:6])
else:
    for q in B:
        if sys.argv[1] in q['t']:print(f"[{q['k']}] {q['s']}\n→ {q['a']}  (คีย์ {q['key'][:60]})\nwhy: {T(q['why'])}\nสรุป: {T(q['sum'])}\nกับดัก: {T(q['trap'])}\n")
