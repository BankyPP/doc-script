# ga.py "regex" [ctx=80] — พิมพ์ทุก hit พร้อมบริบท แยก M(main)/V(var)/W(wrong)/O(why/opt)
import json,glob,re,sys
B='/home/claude/doc-script/bank/nl/unit_src'
rx=re.compile(sys.argv[1],re.I);c=int(sys.argv[2]) if len(sys.argv)>2 else 80
T=lambda s:re.sub('<[^>]+>','',s)
for f in sorted(glob.glob(B+'/BP*/b*.json')):
    code=f.split('/BP')[1].split('/')[0]
    for x in json.load(open(f)):
        a=x['opts'][x['ans']]
        parts=[('M',x['stem']+' | '+x['interp']+' | '+a+' | '+' '.join(x['summary'])),('V',' | '.join(x['variants'])),('W',' | '.join(x['wrong'].values())),('O',x['why']+' | '+' | '.join(x['opts']))]
        for lab,t in parts:
            t=T(t)
            for m in rx.finditer(t):
                print(f"{lab} {code}#{x['n']} [{a[:40]}] …{t[max(0,m.start()-c):m.end()+c]}…")
