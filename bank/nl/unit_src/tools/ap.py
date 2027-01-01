def ap(O,n,o='',y='',m='',v={}):
  d=O.setdefault(n,{})
  for k,x in(('o',o),('m',m)):
    if x:d[k]=((d.get(k) or '')+' '+x).strip()
  if y:
    a=d.get('y') or [];a=[a] if isinstance(a,str) else list(a)
    d['y']=a+[y]
  if v:
    e=dict(d.get('v') or {})
    for j,x in v.items():e[j]=((e.get(j) or '')+' '+x).strip()
    d['v']=e
