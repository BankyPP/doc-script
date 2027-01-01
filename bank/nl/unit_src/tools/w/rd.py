import json,glob,sys
code=sys.argv[1];ns=[int(x) for x in sys.argv[2:]]
b=lambda x:x.replace('<b>','⟦').replace('</b>','⟧')
for f in sorted(glob.glob(f'/home/claude/doc-script/bank/nl/unit_src/BP{code}/b*.json')):
  for q in json.load(open(f)):
    if q['n'] in ns:
      print(f"\n## {code}#{q['n']} ans {'ABCDE'[q['ans']]}",q['stem'][:600],q['opts']);print('I',b(q['interp']));print('Y',b(q['why']))
      print('W',' ¦ '.join(k+' '+b(x) for k,x in q['wrong'].items()));print('T',b(q['trap']));print('S',' / '.join(b(x) for x in q['summary']));print('O',b(q['opinion']));print('M',b(q['mnemonic']));print('V',' / '.join(b(x) for x in q['variants']))
