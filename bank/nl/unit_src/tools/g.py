# g.py "label=regex" ... — เช็กชนคลังทุกยูนิต แยก main (stem/interp/ช้อยถูก/summary) · var · wrong · why/opt
import json,glob,re,sys
B='/home/claude/doc-script/bank/nl/unit_src'
D=[]
for f in sorted(glob.glob(B+'/BP*/b*.json')):
    c=f.split('/BP')[1].split('/')[0]
    for x in json.load(open(f)):
        a=x['opts'][x['ans']]
        D.append((c,x['n'],a,x['stem']+' '+x['interp']+' '+a+' '+' '.join(x['summary']),' '.join(x['variants']),' '.join(x['wrong'].values()),x['why']+' '+' '.join(x['opts'])))
for arg in sys.argv[1:]:
    lab,rx=arg.split('=',1);r=re.compile(rx,re.I)
    m=[d for d in D if r.search(d[3])];v=[d for d in D if r.search(d[4]) and d not in m];w=[d for d in D if r.search(d[5]) and d not in m and d not in v];o=[d for d in D if r.search(d[6]) and d not in m+v+w]
    print(f"## {lab}: main {len(m)} · var {len(v)} · wrong {len(w)} · why/opt {len(o)}")
    for d in m[:4]:print(f"   {d[0]}#{d[1]} [{d[2][:70]}]")
    for d in v[:3]:print(f"   (var) {d[0]}#{d[1]} [{d[2][:60]}] :: "+(re.search('[^·]{0,60}'+rx+'[^·]{0,60}',d[4],re.I) or [''])[0][:150])
    for d in w[:2]:print(f"   (wrong) {d[0]}#{d[1]} [{d[2][:60]}]")
