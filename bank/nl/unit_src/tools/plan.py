import sys,re
p='/home/claude/doc-script/bank/nl/unit_src/PLAN.md'
s=open(p).read();new=open('/tmp/plan.txt').read().strip()
st=open('/tmp/stat.txt').read().strip()
L=s.split('\n')
i=[k for k,l in enumerate(L) if l.startswith('- **สถานะล่าสุด 18 ธ.ค.')][0]
L[i:i+1]=new.split('\n')+[st]
open(p,'w').write('\n'.join(L))
