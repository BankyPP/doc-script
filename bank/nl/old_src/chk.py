#!/usr/bin/env python3
"""ด่านเฉลยข้อสอบเก่า NL: python3 chk.py parts/<batch>.json …  → ต้องได้ OK 0
ความยาว = กฎ 29 ธ.ค. 2026 (ผู้ใช้สั่ง ทุกข้อสอบทุกเว็บ): interp+why+wrong+trap+summary รวม 2,341–3,052 ตัวอักษร แต่ละช่องเท่าไรก็ได้ · ช่วยจำ ~121 · ความเห็น ~285 · โจทย์แบบใหม่ ~481 (เหมือน ac-mdcu tools/len_rule.json) · ข้อที่เขียนก่อนกฎนี้จำไว้ใน old_29dec.json ใช้เกณฑ์เดิม แก้เมื่อไรต้องเข้ากฎใหม่ · ตัวหนา = ตามที่ผู้ใช้บ่น 20 ธ.ค. 2026 (ทุกช่อง ทุกช้อย ทุก bullet เป็นวลีครบความหมาย)"""
import json,re,sys,os,glob,hashlib
H=os.path.dirname(os.path.abspath(__file__));B={}
for f in glob.glob(H+'/base/*.json'):B.update(json.load(open(f)))
TAGS=set('''1.1 Health system & promotion|1.2 Epidemiology & community health|1.3 Health assessment across life stages|1.4 Family health|1.5 Check-up, screening & certificates|1.6 Medicolegal examination & reports|1.7 Autopsy & forensic|1.8 Medical ethics & law|2.2 Emergency|2.3.1 Infectious & parasitic|2.3.2 Neoplasm|2.3.3 Blood & immune|2.3.4 Endocrine, nutrition & metabolic|2.3.5 Mental & behavioral|2.3.6 Nervous system|2.3.7 Eye & adnexa|2.3.8 Ear & mastoid|2.3.9 Circulatory|2.3.10 Respiratory|2.3.11 Digestive|2.3.12 Skin & subcutaneous|2.3.13 Musculoskeletal & connective tissue|2.3.14 Genitourinary|2.3.15 Pregnancy, childbirth & puerperium|2.3.16 Perinatal period|2.3.17 Congenital & chromosomal|2.3.18 Injury & poisoning|2.3.19 External causes'''.split('|'))
T=lambda s:re.sub(r'\s+',' ',re.sub('<[^>]+>','',s if isinstance(s,str) else ' '.join(s or []))).replace('&lt;','<').replace('&gt;','>').replace('&amp;','&').replace('&#8203;','').strip()
BAN=re.compile(r'นอกสไลด์|ถ้าโจทย์|จะถูกถ้า\s*(?:คำ)?ถาม|ผู้ป่วยรายนี้|คนไข้รายนี้|ผู้ป่วยคนนี้|รายเดียวกัน|ดูข้อ\s*\d|ข้อ\s*\d\d')
LIM=dict(interp=(120,200),why=(350,600),trap=(130,230),opinion=(120,260));FL={'stem','stemWhy','ans','flag','imgNote','notes','interp','why','wrong','trap','summary','opinion','mnemonic','guide','variants','tags','face','rep','opts'}
CORE=(2341,3052);EXTRA=dict(mnemonic=(60,180),opinion=(200,370),variants=(340,625))
HS=lambda k,v:hashlib.md5((k+json.dumps(v,ensure_ascii=False,sort_keys=True)).encode()).hexdigest()[:10]
OLD=set(json.load(open(H+'/old_29dec.json'))) if os.path.exists(H+'/old_29dec.json') else set()
OKT={'b','br','i','u','sub','sup'}
def bolds(x):return re.findall(r'<b>(.*?)</b>',x,re.S)
def check(k,v):
    e=[];q=B[k];old=HS(k,v) in OLD
    if set(v)-FL:e.append(f'ช่องไม่รู้จัก {set(v)-FL}')
    O=v.get('opts') or q['opts']
    if v.get('opts'):   # เติมช้อยได้เฉพาะข้อที่ไฟล์ไม่มีช้อย/มีไม่ครบจนเลือกไม่ได้ (base webopts) · ช้อยเดิมต้องอยู่ครบ
        if not q.get('webopts'):e.append('ข้อนี้ห้ามเติมช้อย (ไฟล์มีช้อยแล้ว)')
        if set(q['opts'])-set(O) or len(O)!=(6 if len(q['opts'])==5 else 5):e.append('opts ต้องมี 5 ช้อย และเก็บช้อยเดิมในไฟล์ครบ')
        if 'ที่ปรับในเว็บ' not in (v.get('notes') or ''):e.append('เติมช้อยแล้วต้องบอกใน notes หัวข้อ "ที่ปรับในเว็บ"')
    elif q.get('webopts'):e.append('ไฟล์มีช้อยไม่พอ ต้องใส่ opts 5 ช้อย')
    a=v.get('ans');L='ABCDEFGH'[:len(O)]
    if not a or a not in list(L):return e+['ans ต้องเป็น '+L]
    kr=''.join(q['kl']) if 'kl' in q else re.sub(r'[^A-E]','',q['keyraw'][:8]);
    if a not in kr[:1] and 'คีย์' not in T(v.get('opinion')):e.append(f'ans {a} ≠ คีย์ไฟล์ "{q["keyraw"]}" แต่ opinion ไม่พูดถึงคีย์')
    for f in('interp','why','trap','opinion','mnemonic','guide','notes'):
        if not T(v.get(f)):e.append('ขาด '+f)
    if not old:
        c=sum(len(T(v.get(f))) for f in('interp','why','trap'))+sum(len(T(x)) for x in (v.get('wrong') or {}).values())+sum(len(T(x)) for x in v.get('summary') or [])
        if not CORE[0]<=c<=CORE[1]:e.append(f'รวม 5 ช่อง {c} (ต้อง {CORE[0]}–{CORE[1]} · '+(f'ขาด {CORE[0]-c} เติมความรู้ที่ยังขาด)' if c<CORE[0] else f'เกิน {c-CORE[1]} ตัดส่วนที่ซ้ำ)'))
        for f,(lo,hi) in EXTRA.items():
            x=v.get(f);n=sum(len(T(y)) for y in x) if isinstance(x,list) else len(T(x))
            if not lo<=n<=(450 if f=='opinion' and 'ไม่เห็นด้วย' in T(x) else hi):e.append(f'{f} {n} (ราว {lo}–{hi})')
    for f,(lo,hi) in LIM.items():
        n=len(T(v.get(f)))
        if old and not lo<=n<=hi:e.append(f'{f} {n} (ช่วง {lo}–{hi})')
    w=v.get('wrong') or {}
    if set(w)!=set(L)-{a}:e.append(f'wrong ต้องมี {sorted(set(L)-{a})} พอดี')
    for c,t in w.items():
        n=len(T(t))
        if not (110<=n<=240 if old else n>=40):e.append(f'wrong {c} {n}')
        if not re.search('จะถูกถ้า|ไม่มีสถานการณ์ใด|ข้อความถูก',T(t)):e.append(f'wrong {c} ไม่มี "จะถูกถ้าเป็น…/ไม่มีสถานการณ์ใด…/ข้อความถูก:"')
    s=v.get('summary') or [];n=len(T(s))
    if (not 5<=len(s)<=7 or not 550<=n<=950) if old else len(s)<3:e.append(f'summary {len(s)} bullet รวม {n} (6–7 bullet · 550–950)')
    r=v.get('variants') or [];n=len(T(r))
    if len(r)!=4 or old and not 300<=n<=420:e.append(f'variants {len(r)} ข้อ รวม {n} (4 ข้อ · 300–420)')
    for x in r:
        if '→' not in x:e.append('variants ต้องมี →')
    tot=sum(len(T(v.get(f))) for f in('interp','why','trap','opinion','summary','variants'))+sum(len(T(x)) for x in w.values())
    mx=3200+240*max(0,len(L)-5)
    if old and tot>mx:e.append(f'ทั้งข้อยาว {tot}>{mx}')
    # ตัวหนา
    cells=[(f,v.get(f) or '') for f in('interp','why','trap','opinion','mnemonic')]+[('wrong '+c,t) for c,t in w.items()]+[(f'summary[{i}]',x) for i,x in enumerate(s)]+[(f'variants[{i}]',x) for i,x in enumerate(r)]
    for f,x in cells:
        b=bolds(x);n=len(T(x))
        if not b:e.append(f+' ไม่มีตัวหนา');continue
        tb=sum(len(T(y)) for y in b)
        if f!='mnemonic' and tb>.62*n and n>70:e.append(f'{f} หนามากไป {tb}/{n}')
        if f=='why' and len(b)<3:e.append('why ตัวหนา <3 จุด (ให้กระจายเป็นระยะ)')
        for y in b:
            if len(T(y))<3:e.append(f'{f} หนาคำสั้นลอย ๆ "{T(y)}"')
            if re.fullmatch(r'(สูง|ต่ำ|มี|ไม่มี|ไม่|และ|หรือ|แต่|ใน|ปานกลาง|มาก|น้อย|ก่อน|หลัง|ทันที|เท่านั้น|เสมอ)',T(y)):e.append(f'{f} หนาคำเดี่ยวไม่มีความหมาย "{T(y)}" → หนาทั้งวลี')
    if not re.search('ไฟล์|คีย์',T(v.get('why'))[-170:]):e.append('why ต้องจบด้วยสิ่งที่ไฟล์/คีย์เขียน')
    nt=v.get('notes') or ''
    if '{{GRAY}}' not in nt:e.append('notes ไม่มี {{GRAY}}')
    if 'คีย์' not in nt:e.append('notes ไม่มีส่วนคีย์')
    if re.search('ตามข้อความในไฟล์|อ\\.[ก-ฮ]|นพ\\.|พญ\\.|Dr\\.\\s*[A-Z]',T(nt)):e.append('notes มีชื่อคน/ย่อความ')
    m=sorted(set(BAN.findall(T([x if isinstance(x,str) else ' '.join(x if isinstance(x,list) else x.values()) for f,x in v.items() if f in('interp','why','wrong','trap','summary','opinion','mnemonic','guide','variants')]))))
    if m:e.append(f'คำต้องห้าม {m}')
    al=json.dumps(v,ensure_ascii=False)
    bad={t.lower() for t in re.findall(r'</?([A-Za-z][A-Za-z0-9]*)',al)}-OKT
    if bad:e.append(f'แท็ก/เครื่องหมาย < ที่ไม่ได้ escape: {sorted(bad)}')
    if re.search(r'<(?![/a-zA-Z])',al):e.append('มี < ที่ไม่ได้เขียน &lt;')
    for x in al.count('<b>'),:
        if x!=al.count('</b>'):e.append('<b> ไม่ปิด')
    tg=v.get('tags') or []
    if not 1<=len(tg)<=3 or set(tg)-TAGS:e.append(f'tags ผิด {set(tg)-TAGS or len(tg)}')
    if not re.search(r'(19|20)\d\d|\bed',v.get('guide') or ''):e.append('guide ไม่มีปี/ฉบับ')
    return e
if __name__=='__main__':
    n=0;t=0
    for p in sys.argv[1:]:
        for k,v in json.load(open(p)).items():
            t+=1
            er=check(k,v) if k in B else ['key ผิด']
            if er:n+=1;print(k,' · '.join(er))
    print('ไม่ผ่าน' if n else 'OK',n,'/',t);sys.exit(1 if n else 0)
