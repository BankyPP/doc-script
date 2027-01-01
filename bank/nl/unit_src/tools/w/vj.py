import json,sys
sys.path.insert(0,'/home/claude/doc-script/bank/nl/unit_src/tools');import nl
T=nl.B.TX;code=sys.argv[1];ent={int(k):v for k,v in json.load(open(f'/home/claude/doc-script/bank/nl/unit_src/len/BP{code}.json')).items()}
a,b=(int(sys.argv[2]),int(sys.argv[3])) if len(sys.argv)>3 else (1,999)
for f,qs in nl.base(code).items():
  for q in qs:
    if not a<=q['n']<=b:continue
    for k,x in (ent.get(q['n'],{}).get('v') or {}).items():
      t=T(q['variants'][int(k)]);r=t.split('→')[-1].strip()
      if len(r)>38:print(q['n'],k,r[-70:],'⟂',x)
