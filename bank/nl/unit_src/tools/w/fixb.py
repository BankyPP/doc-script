import sys;sys.path.insert(0,'/home/claude/doc-script/bank/nl/unit_src/tools');import json,glob
# แก้ตรงใน BP (ใช้ซ้ำได้): args code ; stdin json [[n,field,idx/key,old,new],..]
import re
code=sys.argv[1];E=json.load(sys.stdin);ok=0
for f in sorted(glob.glob(f'/home/claude/doc-script/bank/nl/unit_src/BP{code}/b*.json')):
  raw=open(f).read();D=json.loads(raw);ch=0
  for q in D:
    for e in E:
      n,fl,k,a,b=e
      if q['n']!=n:continue
      v=q[fl] if k is None else q[fl][k]
      if a not in v:print('!! ไม่พบ',e);continue
      v=v.replace(a,b,1)
      if k is None:q[fl]=v
      else:q[fl][k]=v
      ch=1;ok+=1
  if ch:
    ind=1 if raw.startswith('[\n {') else None
    open(f,'w').write(json.dumps(D,ensure_ascii=False,indent=ind)+('\n' if raw.endswith('\n') else ''))
print('แก้',ok,'/',len(E))
