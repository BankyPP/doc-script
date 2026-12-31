import json,glob,random,sys,re
code=sys.argv[1];ns=[int(x) for x in sys.argv[2:]]
for f in sorted(glob.glob(f'/home/claude/doc-script/bank/nl/unit_src/BP{code}/b*.json')):
  for q in json.load(open(f)):
    if q['n'] in ns:
      b=lambda x:x.replace('<b>','⟦').replace('</b>','⟧')
      print(f"\n## {code}#{q['n']} ans {'ABCDE'[q['ans']]}")
      print('W',' ¦ '.join(k+' '+b(x) for k,x in q['wrong'].items()));print('T',b(q['trap']));print('S',' / '.join(b(x) for x in q['summary']));print('O',q['opinion']);print('M',q['mnemonic']);print('V',' / '.join(q['variants']))
