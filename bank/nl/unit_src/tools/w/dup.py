# ซ้ำกับของเดิม: n-gram ไทยยาวใน y/s ที่เติม vs why เดิม
import json,re,sys
sys.path.insert(0,'/home/claude/doc-script/bank/nl/unit_src/tools');import nl
T=nl.B.TX;code=sys.argv[1];L=int(sys.argv[2]) if len(sys.argv)>2 else 14
ent={int(k):v for k,v in json.load(open(f'/home/claude/doc-script/bank/nl/unit_src/len/BP{code}.json')).items()}
TH=re.compile(r'[ก-๙]')
for f,qs in nl.base(code).items():
  for q in qs:
    e=ent.get(q['n'],{});y=e.get('y') or [];y=[y] if isinstance(y,str) else y
    new=T(' | '.join(y)+' | '+' | '.join(e.get('s') or []));old=T(q['why'])+' '+' '.join(T(x) for x in q['summary'])
    i=0;hit=[]
    while i<len(new)-L:
      j=L
      if new[i:i+L] in old and len(TH.findall(new[i:i+L]))>=8:
        while i+j<len(new) and new[i:i+j+1] in old:j+=1
        hit.append(new[i:i+j]);i+=j
      else:i+=1
    if sum(map(len,hit))>=int(sys.argv[3] if len(sys.argv)>3 else 30):print(q['n'],hit)
