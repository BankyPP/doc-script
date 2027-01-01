# helper: pt.P(code, dict(n=dict(y='ต่อท้าย',s=[..],v={..},m=..,z={..},b=..,rep=[(a,b)]))) แก้จาก len json รันครั้งเดียว
import sys,json;sys.path.insert(0,'/home/claude/doc-script/bank/nl/unit_src/tools');import nl
def P(code,D):
  L={int(k):v for k,v in json.load(open(f'/home/claude/doc-script/bank/nl/unit_src/len/BP{code}.json')).items()};O={}
  for n,d in D.items():
    e=L.get(n,{})
    for k in('v','z'):
      if k in e:e[k]={str(a):b for a,b in e[k].items()}
    if 'y' in d:
      if not e.get('y'):e['y']=d['y']
      elif isinstance(e['y'],str):e['y']+=d['y']
      else:e['y'][-1]+=d['y']
    if 's' in d:
      if isinstance(e.get('s'),str):e['s']=[e['s']]
      e['s']=(e.get('s') or [])+(d['s'] if isinstance(d['s'],list) else [d['s']])
    for k in('v','z'):
      if k in d:e.setdefault(k,{}).update({str(a):b for a,b in d[k].items()})
    for k in('m','o'):
      if k in d:e[k]=d[k]
    for k in('b','x'):
      if k in d:e[k]=e.get(k,[])+[list(t) for t in d[k]]
    for a,b in d.get('rep',[]):
      s=json.dumps(e,ensure_ascii=False)
      if a not in s:print('!! ไม่พบ',n,a)
      e=json.loads(s.replace(a,b))
    O[n]=e
  nl.gen(code,O)
