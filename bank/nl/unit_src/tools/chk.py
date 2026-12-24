import json,re,sys
d=json.load(open(sys.argv[1])); st=int(sys.argv[2])
SW=set('a an the of and or to in on at for with by is are was were be this that his her he she it its from as after before has have had who which what most likely following next step best not no into than over under within without each one two all baby infant newborn mother born birth day days weeks week hours hour'.split())
for i,x in enumerate(d):
    n=st+i; stem=re.sub('<[^>]+>','',x['stem']); L='ABCDE'
    for k,v in x['wrong'].items():
        if ' · ' not in v: print(n,k,'no sep'); continue
        q,r=v.split(' · ',1)
        q=q.split(': ',1)[-1] if re.match(r'^[A-E]: ',q) else q
        if q not in stem: print(n,k,'QUOTE MISSING:',q[:60])
        if 'จะถูกถ้า' in r:
            opt=x['opts'][L.index(k)]
            if not r.endswith('— '+opt): print(n,k,'TAIL MISMATCH')
            if 'อีกราย' not in r: print(n,k,'no อีกราย')
        if 'ไม่มีสถานการณ์ใด' in r and 'เพราะ' not in r: print(n,k,'no เพราะ')
    a=x['opts'][L.index(x['ans'])]
    ow={w.lower() for w in re.findall(r'[A-Za-z]{3,}',a)}-SW
    sw={w.lower() for w in re.findall(r'[A-Za-z]{3,}',stem)}
    if ow&sw: print(n,'overlap',ow&sw)
print('ok')
