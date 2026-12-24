# gm.py "label=regex" ... — พิมพ์ hit ทั้งหมด (main ทุกตัว + var/wrong ทุกตัว แบบสั้น)
import json,glob,re,sys
B='/home/claude/doc-script/bank/nl/unit_src'
D=[]
for f in sorted(glob.glob(B+'/BP*/b*.json')):
    c=f.split('/BP')[1].split('/')[0]
    for x in json.load(open(f)):
        a=x['opts'][x['ans']]
        D.append((c,x['n'],a,x['stem']+' '+x['interp']+' '+a+' '+' '.join(x['summary']),' '.join(x['variants']),' '.join(x['wrong'].values())))
for arg in sys.argv[1:]:
    lab,rx=arg.split('=',1);r=re.compile(rx,re.I)
    out=[]
    for d in D:
        k='M' if r.search(d[3]) else 'V' if r.search(d[4]) else 'W' if r.search(d[5]) else ''
        if k:
            s=d[3] if k=='M' else d[4] if k=='V' else d[5]
            m=r.search(s);ctx=re.sub('<[^>]+>','',s[max(0,m.start()-40):m.end()+40]).replace('\n',' ')
            out.append(f"{k} {d[0]}#{d[1]} [{d[2][:45]}] …{ctx}…")
    print(f"## {lab}: {len(out)}");print('\n'.join(out[:14]))
