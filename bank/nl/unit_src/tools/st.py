import json,glob,re,sys,statistics as S
sys.path.insert(0,'bank/nl/unit_src')
import build_bp as B
tot=0
for d in sorted(glob.glob('bank/nl/unit_src/BP*')):
  c=d.split('/BP')[-1];r=[]
  for f in sorted(glob.glob(d+'/b*.json')):
    for q in json.load(open(f)):
      core=sum(B.SZ(q[k]) for k in('interp','why','wrong','trap','summary'))
      r.append((core,B.SZ(q['opinion']),B.SZ(q['mnemonic']),B.SZ(q['variants'])))
  n=len(r)
  print(c,n,'C<',sum(x[0]<2341 for x in r),'C>',sum(x[0]>3052 for x in r),'O<',sum(x[1]<200 for x in r),'O>',sum(x[1]>370 for x in r),'M<',sum(x[2]<60 for x in r),'M>',sum(x[2]>180 for x in r),'V<',sum(x[3]<340 for x in r),'V>',sum(x[3]>625 for x in r),'medC',S.median(x[0] for x in r),'medO',S.median(x[1] for x in r))
