# nl.py: เติมเฉลย Unit NL ให้เข้ากฎ 29 ธ.ค. (ความยาว + ตัวหนาทุกช่อง) · ม.ค. 2027
# อ่าน:  python3 nl.py 1.8 1 20 [full]     (C O M V = จำนวนที่ขาด · C- = เกินเพดาน)
# จัดตัวหนาใหม่ทั้งบทจากของที่เติมแล้ว:  python3 nl.py redo 1.8 2.3.19
# เขียน: import nl; nl.gen('1.8',{1:dict(o='เพราะ…',m='…',v={0:'เพราะ…'},y='…<b>…</b>',s='…<b>…</b>',x=[('เดิม','ใหม่')],b=[('S0','วลี')]),…})
#   o ต่อท้ายความเห็นเดิม · m ต่อท้ายช่วยจำ · v ต่อท้ายช้อยลำดับที่ระบุ · y ต่อท้าย why (ก่อนบรรทัดหลักการ) · s = bullet ใหม่ · x แทนข้อความทั้งข้อ · b เลือกวลีหนาเองแทนที่ระบบเลือก (S0 = bullet 0, WA = ช้อย A)
#   เก็บต้นฉบับไว้ /home/claude/nlbase/<code>.json ครั้งแรก รันซ้ำได้ เขียนทับจากต้นฉบับเสมอ
import json,re,sys,glob,os
H=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,H)
import build_bp as B
BD='/home/claude/nlbase';os.makedirs(BD,exist_ok=True)
FD=('interp','why','wrong','trap','summary')
def need(q):
  c=sum(B.SZ(q[k]) for k in FD);return 2341-c,200-B.SZ(q['opinion']),60-B.SZ(q['mnemonic']),340-B.SZ(q['variants'])
def base(code):
  p=f'{BD}/{code}.json'
  if not os.path.exists(p):
    lp=f'{H}/len/BP{code}.json'
    if os.path.exists(lp) and json.load(open(lp)):sys.exit(f'บท {code} เติมเสร็จจากแชทก่อนแล้ว: แก้ใน BP{code}/b*.json ตรง ๆ (ห้าม gen/redo เพราะจะเติมซ้ำ)')
    json.dump({f:json.load(open(f)) for f in sorted(glob.glob(f'{H}/BP{code}/b*.json'))},open(p,'w'),ensure_ascii=False)
  return json.load(open(p))
TH=r'[\u0e00-\u0e7f]'
CONJ=re.compile(r'^(?:แต่|และ|แม้|ร่วมกับ|โดย|หรือ|จึง|แล้ว|ซึ่ง|ที่|เพราะ|จาก|หลัง|ให้|ใน|ของ|เช่น|กับ|คือ|ผู้ป่วยอีกราย|ผู้หญิงอีกราย|ผู้ป่วยอีกรายเป็น|เด็กอีกราย|ทารกอีกราย)+')
def chunks(t):
  out=[]
  for s in re.split(r' · | — | → |; |: | = |, |(?<=[^\d]) \+ ',t):
    for c in re.split(rf'(?<={TH}) (?={TH})',s):
      c=c.strip()
      c=re.sub(r'^(ผู้ป่วย|ผู้หญิง|เด็ก|ทารก|หญิง|ชาย)?อีกราย(เป็น)?(ผู้หญิง|ผู้ชาย|หญิง|ชาย|เด็กชาย|เด็กหญิง|เด็ก)?(อายุ \d+ (ปี|เดือน|วัน))?','',c).strip()
      c=re.sub(r'^(แต่|และ|แม้|ร่วมกับ|หรือ|จึง|ซึ่ง|โดย|เพราะ)(?=\S)','',c).strip(' ,')
      if c.count('(')!=c.count(')'):c=c.split('(')[0].strip() if c.find('(')>c.find(')') else ''
      if c:out.append(c)
  return out
GEN=re.compile(r'^(อายุ|ปี|มี$|ไม่มี$)')
def pick(t,lo=8,hi=60):
  c=[x for x in chunks(t) if lo<=len(x)<=hi and not GEN.match(x) and len(x)<.85*len(t)]
  return max(c,key=lambda x:(min(len(x),42),-t.find(x))) if c else ''
def cutp(z,lo=12,hi=80):
  # วลีสำรองเมื่อแบ่งด้วยเว้นวรรคไม่ได้: ตัดที่คำเชื่อมตัวแรกที่ได้ความยาวพอดี
  z=z.strip()
  if len(z)<=hi and len(z)>=6 and z.count('(')==z.count(')'):return z
  best=''
  for c in (' ไม่ใช่',' แต่',' จึง',' เพราะ',' (',' · ',' — ',' และ',' หรือ',' โดย',' ','เพราะ','แต่','จึง','และ','เมื่อ','เพื่อ','โดย','ที่'):
    i=z.find(c,lo)
    if lo<=i<=hi and z[:i].count('(')==z[:i].count(')') and (not best or len(z[:i])>len(best)):best=z[:i]
    if best and c in(' ','โดย'):break
  return best
def bw(x):
  if '<b>' in x:return x
  body=x.rsplit(' — ',1)[0]
  i=body.find('จะถูกถ้า');j=body.find('ไม่มีสถานการณ์ใด')
  if j>=0 and (i<0 or j<i):
    k=body.find('เพราะ',j);z=body[k+5:]
  else:
    if i<0:body=x;i=x.find('จะถูกถ้า')
    z=body[i+8:] if i>=0 else body
  p=pick(z) or pick(z,6,85) or pick(body,8,70) or pick(z,8,130) or pick(body,8,130) or cutp(z) or cutp(body)
  return boldat(x,p,x.find(z)) if p else x
def boldat(x,p,st=0):
  i=x.find(p,max(st,0))
  if i<0:i=x.find(p)
  if i<0:return x
  m=re.search(r'(ไม่ต้อง|ไม่ได้|ไม่ใช่|ไม่ควร|ไม่|ห้าม|งด|อย่า|เลี่ยง|ยกเว้น)'+(' ?' if re.match(r'[A-Za-z0-9]',p) else '')+'$',x[:i])   # ห้ามตัดคำปฏิเสธออกจากส่วนที่หนา
  if m:p=x[m.start():i]+p;i=m.start()
  return x[:i]+'<b>'+p+'</b>'+x[i+len(p):]
def bs(x):
  if '<b>' in x:return x
  t=x
  if '→' in t:
    z=t.split('→',1)[1].strip();c=[y for y in chunks(z) if 5<=len(y)<=60]
    if c:return boldat(x,c[0],x.find('→'))
  m=re.match(r'^([^:·]{2,48}):\s',t)
  if m:
    if len(m.group(1))>=9 and not re.match(r'^(ภายหลัง|หลักการ|เหตุผล|ได้ผลที่สุด|รองลงมา|ข้อยกเว้น|ตัวกระตุ้น|รักษาร่วม|นอกจากนี้)',m.group(1)) and len(m.group(1))<.8*len(t):return boldat(x,m.group(1))
    p=pick(t[m.end():],5,60)
    if p:return boldat(x,p,m.end())
    z=t[m.end():]
    if len(m.group(1))<8:
      p=pick(z,5,90) or z[:([i for i in (z.find(w,10) for w in (' (',' ·',' ')) if i>0] or [len(z)])[0]]
      if len(p)>=6:return boldat(x,p,m.end())
    if len(m.group(1))>=4:return boldat(x,m.group(1))
  if ' = ' in t and ' + ' in t.split(' = ',1)[1]:
    z=t.split(' = ',1)[1];p=re.split(r' เมื่อ| \(| · |, | → ',z)[0]
    if 4<=len(p)<=60:return boldat(x,p,x.find(' = '))
  if ' = ' in t:
    c=[y for y in chunks(t.split(' = ',1)[1]) if 4<=len(y)<=60]
    if c:return boldat(x,c[0],x.find(' = '))
  p=pick(t,6,60)
  if not p:
    w=t.split(' ');neg=re.match(r'^(ไม่|ห้าม|อย่า|งด|ยกเว้น)',t)
    m=re.search(r'(?<=...)(ไม่|ห้าม|ต้อง|ทำให้|มาก่อน|ยัง|เป็น|คือ|ใช้|ควร|ช่วย|มี|เพิ่ม|ลด|เสี่ยง|ได้|สูง|ต่ำ|ขึ้นกับ|ก่อน|หลัง)',t)
    for k in range(1,len(w)):
      a=' '.join(w[:-k]) if neg else ' '.join(w[k:])
      if 6<=len(a)<=60 and len(a)<.85*len(t) and a.count('(')==a.count(')') and (neg or not re.search(r'(ไม่|ห้าม|ไม่ต้อง|ไม่ใช่|งด|ไม่ได้)$',w[k-1])):p=a;break
    if not p and neg:
      c=re.search(r'(?<=.{9})(จาก|เมื่อ|ถ้า|แม้|โดย|เพื่อ|ตาม|เพราะ|แล้ว|และ|ใน|ต่อ|กับ)',t)
      p=t if len(t)<=40 else (t[:c.start()] if c else '')
    elif not p and m and len(t)-m.start()>=5:p=t[m.start():]
  if not p:p=cutp(t) if len(t)>40 else t
  return boldat(x,p) if p else x
def show(code,a,b,full=False):
  T=B.TX
  for f,qs in base(code).items():
    for q in qs:
      if not a<=q['n']<=b:continue
      C,O,M,V=need(q);ql=re.split(r'(?<=[.!?]) ',T(q['stem']))
      print(f"\n#{q['n']} C{C} O{O}"+(f' M{M}' if M>0 else '')+(f' V{V}' if V>0 else ''))
      print('S:',T(q['stem']) if full else ql[-1][-85:],'|',' / '.join(('*' if j==q['ans'] else '')+'ABCDE'[j]+' '+T(o)[:62] for j,o in enumerate(q['opts'])))
      if C<-711:print('LONG',-711-C,'|',' ¦ '.join(f"{len(z)}:{z[:75]}" for z in T(q['why']).split(' · ')))
      print('I:',T(q['interp'])[:(900 if full else 270)]);w=T(q['why'])
      if C<-60 and M<=0 and V<=0 and not full:print('T:',T(q['trap'])[:150]);continue
      print('Y:',w if full else w[:210]+' … '+w[-130:])
      if C>-20 or full:print('W:',' ¦ '.join(k+' '+T(x)[:(400 if full else 200)] for k,x in q['wrong'].items()))
      if C>-20 or full:print('s:',' / '.join(T(x) for x in q['summary']))
      if M>0 or full:print('M:',T(q['mnemonic']))
      if V>0 or full:print('V:',' ¦ '.join(f'{j}:'+T(x) for j,x in enumerate(q['variants'])))
from importlib import util
sys.path.insert(0,'/home/claude/ac-mdcu/kit78')
from numword import P as NW
def fixb(s):
  # เก็บขอบตัวหนา: ไม่ตัดกลาง entity · ๆ · คำเชื่อมนำหน้า · เครื่องหมายค้างท้าย
  s=re.sub(r'&(gt|lt|ge|le|amp)</b>;(\s*[\d.,–-]+(?:\s*(?:ปี|เดือน|สัปดาห์|วัน|ชั่วโมง|ชม\.|ซม\.|มม\.|%|mg/dL))?)?',r'&\1;\2</b>',s)
  s=re.sub(r'</b>( ?ๆ)',r'\1</b>',s)
  s=re.sub(r'<b>(และ|หรือ|ซึ่ง|แต่(?!ละ)|คือ|เพราะ)( ?)(?=[^<]{4})',r'\1\2<b>',s)
  s=re.sub(r'([+÷×=])</b>( \([^()<]*\))',r'\1\2</b>',s)
  s=re.sub(r'(?<!สิ่ง)(ของ|กับ)</b>( ?[^\s<:·/]+)',r'\1\2</b>',s)
  s=s.replace('หลีก<b>เลี่ยง','<b>หลีกเลี่ยง')
  s=re.sub(r'(?<=[^>]{4})( ?(?:และ|หรือ))</b>',r'</b>\1',s)
  s=re.sub(r'<b> ',' <b>',s)
  s=re.sub(r'(\d)</b>( (?:g|mg|mL|kg|IU|ปี|เดือน|มม\.|ซม\.|ชม\.))(?![A-Za-zก-๙])',r'\1\2</b>',s)
  s=re.sub(r'<b>([^<()]*?) ?(\([^()<]*)</b>:',lambda m:'<b>'+m[1]+'</b> '+m[2]+':' ,s) if re.search(r'<b>[^<()]* ?\([^()<]*</b>:',s) else s
  return s
def trimtrap(t):
  # กับดักที่หนายาวทั้งบรรทัด → เหลือเฉพาะวลีตัดสิน 1–2 ช่วง
  m=re.search(r'<b>([^<]{86,})</b>',t)
  if not m:return t
  sg=[]
  for g in m[1].split(' · '):
    if sg and sg[-1].count('(')>sg[-1].count(')'):sg[-1]+=' · '+g
    else:sg.append(g)
  ok=0;out=[]
  for g in sg:
    if ok<2 and 12<=len(g)<=85 and not (ok==1 and len(sg)==2 and len(out[0])>70):out.append('<b>'+g+'</b>');ok+=1
    elif ok<2 and len(g)>85:
      p=''
      for sep in (' ถ้า',' ส่วน',' และ',' แต่',', ',' ไม่ใช่',' → ',' = ',' เพราะ',' (',' ต้อง',' ที่',' '):
        i=g.find(sep,18)
        if 0<i<=85 and g[:i].count('(')==g[:i].count(')'):p=g[:i];break
      if sep in(' → ',' = ') and p:
        r=pick(g[len(p)+3:],6,70);p2=p+sep+r if r and g.startswith(p+sep+r) else '';p=p2 if p2 and len(p2)<=95 else p
      if p:out.append('<b>'+p+'</b>'+g[len(p):]);ok+=1
      else:out.append(g)
    else:out.append(g)
  return t[:m.start()]+' · '.join(out)+t[m.end():] if ok else t
def fixs(s):
  # สรุป: ไม่ให้หนาเริ่มกลางวลีอังกฤษ/ตัวเลข หรือหลังเครื่องหมายเปรียบเทียบ (bullet สั้นมากหนาทั้งวลีได้)
  s=s.replace('</b>°C','°C</b>');s=re.sub(r'(ใน|ของ|ต่อ|จาก|กับ|ด้วย)</b>( ?[A-Za-z0-9][\w\-/+%]*)',r'\1\2</b>',s)
  s=re.sub(r'</b>(th|st|nd|rd)\b',r'\1</b>',s);s=re.sub(r'(?<!&gt)(?<!&lt)(?<!&amp)([,;])</b>',r'</b>\1',s)
  s=re.sub(r' ?(&[lg]t;|→|=|\+) ?</b> ?',r'</b> \1 ',s)
  m=re.search('<b>(.*?)</b>',s)   # วงเล็บเปิดค้างในตัวหนา -> ตัดก่อนวงเล็บ
  if m and m[1].count('(')>m[1].count(')') and m[1].rfind('(')>8:
    i=m[1].rfind('(');s=s[:m.start()]+'<b>'+m[1][:i].rstrip()+'</b> '+m[1][i:]+s[m.end():].replace('</b>','',0)
  w=re.sub('</?b>','',s)
  W=r'(?:(?<=[ (])|(?<=^))[A-Za-zα-ωβ0-9₀-₉][\w\-/+%.₀-₉–]* (?:&[lg]t; ?|[≥≤~] ?)?'
  for _ in range(6):
    n=re.sub(r'((?:[\u0e00-\u0e7f]+ )|'+W+r')<b>(?=[→+↑↓] ?)',r'<b>\1',s)
    if n==s:n=re.sub(r'((?:'+W+r')|(?:&[lg]t; ?|[≥≤~] ?))<b>(?=[A-Za-z0-9&≥≤~])',r'<b>\1',s)
    if n==s or not(len(re.search('<b>(.*?)</b>',n)[1])<.85*len(w) or len(w)<=45):break
    s=n
  # bullet สั้น (≤42) ที่หนาครึ่งวลี -> ขยายให้เต็มช่วงระหว่างตัวคั่น
  w=re.sub('</?b>','',s);t=B.TX(w)
  if len(t)<=42 and s.count('<b>')==1 and '<i>' not in s:
    a=s.index('<b>');e=s.index('</b>')-3
    L=[0]+[m.end() for m in re.finditer(r' (?:→|=|·|\+|/|;) |[:;] |\(|&[lg]t; ',w)]+[10**6];R=[m.start() for m in re.finditer(r' (?:→|=|·|\+|/|;) |[:;] |[()]| &[lg]t;',w)]+[len(w)]
    a2=max(x for x in L if x<=a);e2=min(x for x in R if x>=e) if any(x>=e for x in R) else len(w)
    if w[a2:e2].strip() and w[a2:e2].count('(')==w[a2:e2].count(')'):s=w[:a2]+'<b>'+w[a2:e2].rstrip()+'</b>'+w[a2+len(w[a2:e2].rstrip()):]
  return s
def gen(code,O,quiet=False):
  D=base(code);bad=0;nb=[]
  # รวมกับที่เคยเติม
  sp=f'{H}/len/BP{code}.json';os.makedirs(f'{H}/len',exist_ok=True)
  A={int(k):v for k,v in (json.load(open(sp)).items() if os.path.exists(sp) else [])}
  for k,v in O.items():A[k]=json.loads(json.dumps(v,ensure_ascii=False))
  json.dump({str(k):A[k] for k in sorted(A)},open(sp,'w'),ensure_ascii=False,indent=0)
  for f,qs in D.items():
    for q in qs:
      e=A.get(q['n'])
      if not e:continue
      o0=B.TX(json.dumps(q,ensure_ascii=False))
      for a,b in e.get('x',[]):
        s=json.dumps(q,ensure_ascii=False);aa=json.dumps(a,ensure_ascii=False)[1:-1]
        if s.count(aa)!=1:print(f"⚠ #{q['n']} x พบ {s.count(aa)}: {a[:50]}");bad+=1
        q2=json.loads(s.replace(aa,json.dumps(b,ensure_ascii=False)[1:-1],1));q.clear();q.update(q2)
      if e.get('y'):
        m=re.search(r' · <b>หลัก',q['why']);i=m.start() if m else len(q['why'])
        q['why']=q['why'][:i]+' · '+(' · '.join(e['y']) if isinstance(e['y'],list) else e['y'])+q['why'][i:]
      for p in e.get('d',[]):   # d = ลบส่วนของ why (คั่นด้วย ' · ') ที่มีวลีนี้
        g=q['why'].split(' · ');h=[x for x in g if B.TX(p) not in B.TX(x)]
        if len(g)-len(h)!=1:print(f"⚠ #{q['n']} d พบ {len(g)-len(h)}: {p}");bad+=1
        q['why']=' · '.join(h)
      if e.get('t'):q['trap']+=' · '+e['t']
      for k,v in (e.get('z') or {}).items():q['summary'][int(k)]=v   # z = เขียน bullet ลำดับที่ระบุใหม่ (ใช้กับ bullet ที่สั้นเกินไป)
      if e.get('s'):q['summary']+=[e['s']] if isinstance(e['s'],str) else e['s']
      if e.get('o'):q['opinion']=q['opinion'].rstrip()+' '+e['o']
      if e.get('m'):q['mnemonic']=q['mnemonic'].rstrip()+' · '+e['m']
      for k,v in (e.get('v') or {}).items():q['variants'][int(k)]=q['variants'][int(k)].rstrip()+' '+v
      for a,p in e.get('b',[]):
        if a[0]=='S':   # หา bullet จากวลี ไม่สนเลขลำดับ
          i=[i for i,x in enumerate(q['summary']) if p in B.TX(x)]
          if i:q['summary'][i[0]]=boldat(re.sub('</?b>','',q['summary'][i[0]]),p)
          else:print(f"⚠ #{q['n']} b ไม่พบ {p}")
        elif a[0]=='W':q['wrong'][a[1]]=boldat(re.sub('</?b>','',q['wrong'][a[1]]),p)
        else:q['trap']=boldat(q['trap'],p)
      if '<b>' not in q['trap']:
        p=pick(q['trap'].split(' — ')[-1],8,80);
        if not p:
          z=q['trap'].split(' — ')[-1]
          for cut in (' ไม่ใช่',' แต่',' จึง',' ต้อง',' เพราะ',' (',' และ',' แยก',' sacral',' เกิด',' ด้วย'):
            i=z.find(cut)
            if 12<=i<=85 and z[:i].count('(')==z[:i].count(')'):p=z[:i];break
        if not p:p=cutp(q['trap'].split(' — ')[-1])
        q['trap']=boldat(q['trap'],p,q['trap'].rfind(' — ')) if p else q['trap']
      q['wrong']={k:bw(x) for k,x in q['wrong'].items()};q['summary']=[bs(x) for x in q['summary']]
      for k,x in list(q['wrong'].items())+[('S%d'%i,x) for i,x in enumerate(q['summary'])]+[('trap',q['trap'])]:
        if '<b>' not in x:nb.append((q['n'],k,x[:90]))
      q['wrong']={k:fixb(x) for k,x in q['wrong'].items()};q['summary']=[fixs(fixb(x)) for x in q['summary']];q['trap']=trimtrap(q['trap'])
      q['wrong']={k:re.sub(r'((?:&[lg]t; ?|[≥≤~] ?))<b>(?=\d)',r'<b>\1',x) for k,x in q['wrong'].items()}
      for k in('trap','interp','why'):q[k]=fixb(q[k])
      er=[];B.check(code,q,er)
      if q['n'] in O or er:
        for x in er:print(x);bad+=1
      if q['n'] in O and not quiet:
        ad=B.TX(json.dumps({k:v for k,v in e.items() if k not in('m','v','b')},ensure_ascii=False))
        x=[d for d in re.findall(r'(?<![A-Za-z\d.])\d+(?:[.,]\d+)?',re.sub(r'"[a-z]": ','',ad)) if d not in re.findall(r'\d+(?:[.,]\d+)?',o0)]
        z=B.TX(json.dumps({k:v for k,v in e.items() if k not in('b','x')},ensure_ascii=False))
        x+=[z[max(0,w.start()-18):w.end()+10] for w in NW.finditer(z) if w.group(0) not in o0]
        if x:print('เลข #%d'%q['n'],x)
    json.dump(qs,open(f,'w'),ensure_ascii=False,indent=1)
  for x in nb:print('ไม่มีหนา',x)
  print('OK' if not bad else 'BAD',bad,'· ข้อที่เติม',len(O),'· รวมบท',len(A))
if __name__=='__main__' and sys.argv[1]=='redo':[gen(c,{}) for c in sys.argv[2:]]
elif __name__=='__main__':show(sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),len(sys.argv)>4)
