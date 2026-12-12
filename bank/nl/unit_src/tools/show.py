import json,re,sys,glob,os
code=sys.argv[1];ns=set(int(x) for x in sys.argv[2:])
qs=[]
BASE=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for f in sorted(glob.glob(f'{BASE}/BP{code}/b*.json')):qs+=json.load(open(f))
T=lambda x:re.sub(r'\s+',' ',re.sub(r'<[^>]+>','',x)).replace('&lt;','<').replace('&gt;','>').replace('&amp;','&').strip()
o=[]
for q in qs:
  if q['n'] not in ns:continue
  o.append(f"\n## Unit {code} ข้อ {q['n']}\nโจทย์: {q['stem']}")
  for i,x in enumerate(q['opts']):o.append(f"  {'ABCDE'[i]}{'*' if i==q['ans'] else ' '} {x}")
  for k in('interp','why','trap','opinion','mnemonic','guide'):o.append(f"{k.upper()}: {T(q[k])}")
  o.append('WRONG:');[o.append(f"  {k}: {T(v)}") for k,v in q['wrong'].items()]
  o.append('SUMMARY:');[o.append('  - '+T(s)) for s in q['summary']]
  o.append('VARIANTS:');[o.append('  - '+T(s)) for s in q['variants']]
print('\n'.join(o))
