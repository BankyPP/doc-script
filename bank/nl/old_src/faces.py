#!/usr/bin/env python3
"""เบลอ/เอาออกตามช่อง face ของทุก parts (ทำครั้งเดียวต่อจุด จำไว้ใน blurred.json)"""
import json,glob,os,subprocess,sys
D=json.load(open('blurred.json')) if os.path.exists('blurred.json') else []
pre=tuple(sys.argv[1:]) or ('',)
for f in sorted(glob.glob('parts/*.json')):
    if not os.path.basename(f).startswith(pre):continue
    for k,v in json.load(open(f)).items():
        for x in v.get('face') or []:
            if not isinstance(x,list):print('?',k,x);continue
            if x in D:continue
            p=f'../img/{x[0]}.jpg'
            if len(x)==1:
                if os.path.exists(p):os.remove(p)
                print('เอาออก',x[0])
            elif len(x)==5:subprocess.run(['python3','blur.py',x[0],*map(str,map(int,x[1:]))],check=True)
            else:print('?',k,x);continue
            D.append(x)
json.dump(D,open('blurred.json','w'))
