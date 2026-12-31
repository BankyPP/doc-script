import json,glob,re,sys
for d in sys.argv[1:]:
  for f in sorted(glob.glob(f'/home/claude/doc-script/bank/nl/unit_src/BP{d}/b*.json')):
    for q in json.load(open(f)):
      F=[('T',q['trap'])]+[('W'+k,v) for k,v in q['wrong'].items()]+[(f'S{i}',x) for i,x in enumerate(q['summary'])]
      for k,s in F:
        if '<b>' not in s:print('nob',d,q['n'],k,s[:70])
        if s.count('<b>')!=s.count('</b>') or '<b><b>' in s or '<b></b>' in s:print('tag',d,q['n'],k,s[:90])
        for m in re.finditer(r'<b>(.*?)</b>(.{0,14})',s):
          if re.search(r'&(gt|lt|ge|le|amp)$',m[1]) or m[2].lstrip().startswith('ๆ') or re.search(r'(?<!สิ่ง)(ของ|และ|หรือ|ถ้า|เพราะ|ซึ่ง|กับ|÷|×|→)\s*$',m[1]) or m[1].count('(')!=m[1].count(')'):print('?',d,q['n'],k,m[0][-80:])
