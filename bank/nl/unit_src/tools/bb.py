import json,glob,re,sys
c=sys.argv[1];a=int(sys.argv[2]);b=int(sys.argv[3])
for f in sorted(glob.glob(f'/home/claude/doc-script/bank/nl/unit_src/BP{c}/b*.json')):
  for q in json.load(open(f)):
    if a<=q['n']<=b:
      B=lambda x:x.replace('<b>','⟦').replace('</b>','⟧').replace('&lt;','<').replace('&gt;','>')
      print('#%d'%q['n'],' / '.join(B(x) for x in q['summary']),'\n  T',B(q['trap']).split(' — ',1)[-1])
