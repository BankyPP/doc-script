import sys;sys.path.insert(0,'/home/claude/w');import importlib,re
from pt import nl
T=nl.B.TX;m=importlib.import_module(sys.argv[1]).O
# แสดงโจทย์แบบใหม่เต็มที่เติมต่อท้าย เฉพาะที่เดิมยาวเกิน 95 (ตอนอ่านถูกตัด)
for f,qs in nl.base('2.2').items():
  for q in qs:
    d=m.get(q['n'],{}).get('v') or {}
    for j,x in d.items():
      o=T(q['variants'][j])
      if len(o)>93:print(q['n'],j,'…'+o[80:],'++',x)
