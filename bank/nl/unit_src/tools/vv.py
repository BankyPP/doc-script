import sys;sys.path.insert(0,'/home/claude/doc-script/bank/nl/unit_src/tools');import importlib,re
from pt import nl
T=nl.B.TX;m=importlib.import_module(sys.argv[1]).O
# แสดงโจทย์แบบใหม่เต็มที่เติมต่อท้าย เฉพาะที่เดิมยาวเกิน 95 (ตอนอ่านถูกตัด)
for f,qs in nl.base(sys.argv[2] if len(sys.argv)>2 else '2.3.14').items():
  for q in qs:
    d=m.get(q['n'],{}).get('v') or {}
    for j,x in d.items():
      o=T(q['variants'][j])
      if len(o)>93:print(q['n'],j,'…'+o[80:],'++',x)
