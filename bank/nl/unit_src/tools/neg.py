import json,glob,re,sys
n=0
for c in sys.argv[1:]:
  for f in sorted(glob.glob(f'/home/claude/doc-script/bank/nl/unit_src/BP{c}/b*.json')):
    for q in json.load(open(f)):
      for x in list(q['wrong'].values())+q['summary']+[q['trap']]:
        for m in re.finditer(r'(.{0,14}(?:ไม่|ห้าม|งด|เลี่ยง|อย่า))\s?<b>(.{0,30})',x):print(c,q['n'],m.group(0)[-45:]);n+=1
      for x in q['summary']:
        b=re.findall('<b>(.*?)</b>',x)
        if b and len(b[0])<5:print('สั้น',c,q['n'],b,x[:70])
print(n)
