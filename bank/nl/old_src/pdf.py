# PDF ตัวอย่างเฉลย: python3 pdf.py out.pdf "2025|Jul|2" …  (หลัง asm.py) · ใช้หน้าตาจาก ac-mdcu kit78/pdf_ac.py
import json,re,sys,glob,subprocess,os
H=os.path.dirname(os.path.abspath(__file__));A='/home/claude/bankypp/ac-mdcu/';D={}
for f in glob.glob(H+'/../data_nl1/data_b[2-9].js'):
    s=open(f).read()
    for l in s[s.index('QB.push(')+8:s.rindex(');\n})();')].strip().split('\n'):
        q=json.loads(l.rstrip(','));D[f"{q['set']}|{q['ro']}|{q['orig']}"]=q
json.dump(D,open('/tmp/nl.json','w'),ensure_ascii=False)
s=open(A+'kit78/pdf_ac.py').read().replace("os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'",repr(A)).replace("for d in ('img/','si/img/') if os.path.exists(R+d+x+'.jpg')","for d in ('../../../../home/claude/doc-script/bank/nl/img/',) if os.path.exists(R+d+x+'.jpg')")
open('/tmp/pdfnl.py','w').write(s);subprocess.run(['python3','/tmp/pdfnl.py','/tmp/nl.json','NL2 · ข้อสอบเก่า']+sys.argv[1:],check=True)
