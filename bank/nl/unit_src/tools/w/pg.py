# pg.py code : แบ่งหน้า v3 ทั้งบทเป็นไฟล์ ~28KB
import subprocess,sys,re,os
code=sys.argv[1];n0=int(sys.argv[2]) if len(sys.argv)>2 else 1
o=subprocess.run(['python3','/home/claude/doc-script/bank/nl/unit_src/tools/v3.py',code,str(n0),'999','99999999'],capture_output=True,text=True).stdout
it=[x for x in re.split(r'\n(?=#\d+ )',o) if x.startswith('#')]
it[-1]=it[-1].replace('END','')
pg=[];cur=''
for x in it:
  x=re.sub(r' · ไม่มีสถานการณ์ใด.*','',x)
  if len((cur+x).encode())>29000:pg.append(cur);cur=''
  cur+=x.rstrip()+'\n'
pg.append(cur)
os.makedirs(f'/home/claude/w/{code}',exist_ok=True)
for i,p in enumerate(pg):open(f'/home/claude/w/{code}/p{i+1}.txt','w').write(p)
print(len(pg),[re.findall(r'^#(\d+) ',p,re.M)[0] for p in pg])
