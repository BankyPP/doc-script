import json,sys
R='/home/claude/doc-script/bank/nl/unit_src/BP'
def fix(code,pairs):
    """pairs: (n, old, new) แก้ข้อความในข้อ n (แทนครั้งเดียว ต้องพบพอดี 1)"""
    import glob
    byf={}
    for f in sorted(glob.glob(f'{R}{code}/b*.json')):
        d=json.load(open(f));ch=False
        for q in d:
            for n,o,w in pairs:
                if n!=q['n']:continue
                s=json.dumps(q,ensure_ascii=False);c=s.count(o)
                if c!=1:print('!!',n,c,o[:50]);continue
                s=s.replace(o,w);nq=json.loads(s);q.clear();q.update(nq);ch=True
        if ch:json.dump(d,open(f,'w'),ensure_ascii=False,indent=1)
