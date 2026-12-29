#!/usr/bin/env python3
"""Unit round ตาม blueprint NLE Part I (NL part 1 · โพยหมอ) — ผู้ใช้สั่ง 12 ธ.ค. 2026
แต่ละหัวข้อย่อย = 10 × จำนวนข้อใน blueprint (2.1 ไม่มีจำนวนใน blueprint → 50 ข้อ) รวม 2,550 ข้อ
ต้นฉบับโจทย์: bank/nl/unit_src/BP<code>/b*.json (list ของข้อ เรียงเลข n ต่อกัน)
ผลลัพธ์: bank/nl/data_nl1/unit_BP<code>.js (W.UNIT.push) — หัวข้อที่ยังไม่มีโจทย์ = หัวข้อเปล่า (กล่องสีเทา)
รัน: python3 bank/nl/unit_src/build_bp.py   (ตรวจทุกข้อ ไม่ผ่าน = หยุด ไม่เขียนไฟล์)"""
import json, os, re, glob, sys, hashlib
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'data_nl1')
P1, P2, P23 = '1 Normal & general care', '2 Organ-system disorders', '2.3 Diseases by system'
# code, tag (ตรงกับ docs/data/blueprint.js), ชื่อไทยสั้น, จำนวนใน blueprint
TOPICS = [
 ('1.1', '1.1 Health system & promotion', 'ระบบสุขภาพ การสร้างเสริมสุขภาพ', 6),
 ('1.2', '1.2 Epidemiology & community health', 'ระบาดวิทยา สุขภาพชุมชน', 3),
 ('1.3', '1.3 Health assessment across life stages', 'ประเมินสุขภาพตามวัย', 3),
 ('1.4', '1.4 Family health', 'สุขภาพครอบครัว', 3),
 ('1.5', '1.5 Check-up, screening & certificates', 'ตรวจสุขภาพ คัดกรอง ใบรับรองแพทย์', 3),
 ('1.6', '1.6 Medicolegal examination & reports', 'ตรวจและรายงานทางนิติเวช', 3),
 ('1.7', '1.7 Autopsy & forensic', 'ชันสูตรพลิกศพ', 3),
 ('1.8', '1.8 Medical ethics & law', 'เวชจริยศาสตร์และกฎหมาย', 6),
 ('2.1', '2.1 Key symptoms & problems', 'อาการ/ปัญหาสำคัญ', None),
 ('2.2', '2.2 Emergency', 'โรค/ภาวะฉุกเฉิน (กลุ่มที่ 1)', 50),
 ('2.3.1', '2.3.1 Infectious & parasitic', 'โรคติดเชื้อและปรสิต', 14),
 ('2.3.2', '2.3.2 Neoplasm', 'เนื้องอก มะเร็ง', 5),
 ('2.3.3', '2.3.3 Blood & immune', 'เลือด ภูมิคุ้มกัน', 8),
 ('2.3.4', '2.3.4 Endocrine, nutrition & metabolic', 'ต่อมไร้ท่อ โภชนาการ เมแทบอลิก', 10),
 ('2.3.5', '2.3.5 Mental & behavioral', 'จิตเวช', 8),
 ('2.3.6', '2.3.6 Nervous system', 'ระบบประสาท', 12),
 ('2.3.7', '2.3.7 Eye & adnexa', 'ตา', 5),
 ('2.3.8', '2.3.8 Ear & mastoid', 'หู', 5),
 ('2.3.9', '2.3.9 Circulatory', 'หัวใจและหลอดเลือด', 14),
 ('2.3.10', '2.3.10 Respiratory', 'ระบบหายใจ', 14),
 ('2.3.11', '2.3.11 Digestive', 'ระบบทางเดินอาหาร', 12),
 ('2.3.12', '2.3.12 Skin & subcutaneous', 'ผิวหนัง', 5),
 ('2.3.13', '2.3.13 Musculoskeletal & connective tissue', 'กระดูก กล้ามเนื้อ เนื้อเยื่อเกี่ยวพัน', 8),
 ('2.3.14', '2.3.14 Genitourinary', 'ไต ทางเดินปัสสาวะ อวัยวะสืบพันธุ์', 12),
 ('2.3.15', '2.3.15 Pregnancy, childbirth & puerperium', 'ตั้งครรภ์ คลอด หลังคลอด', 12),
 ('2.3.16', '2.3.16 Perinatal period', 'ทารกปริกำเนิด', 6),
 ('2.3.17', '2.3.17 Congenital & chromosomal', 'ความพิการแต่กำเนิด โครโมโซม', 4),
 ('2.3.18', '2.3.18 Injury & poisoning', 'บาดเจ็บ พิษ', 8),
 ('2.3.19', '2.3.19 External causes', 'สาเหตุภายนอก', 8),
]
TAGS = {t[1] for t in TOPICS} | {P1, P2, P23}
L = 'ABCDE'
NEED = ['stem', 'opts', 'ans', 'interp', 'why', 'wrong', 'trap', 'summary', 'opinion', 'mnemonic', 'guide', 'variants', 'src', 'tags']
BAN = re.compile(r'ถ้าโจทย์|เป็นปัจจัยที่ช่วย|ทำถูกแล้ว|จะถูกถ้าไม่มีสถานการณ์|คนนี้|ผู้ป่วยนี้|ผู้ป่วยรายนี้|คนไข้รายนี้|รายเดียวกัน|นอกสไลด์|ดูข้อ \d|\(ข้อ \d+\)')
RAWLT = re.compile(r'<(?![a-zA-Z/])')

def parents(code):
    return [P1] if code.startswith('1') else ([P2, P23] if code.startswith('2.3') else [P2])

# กฎความยาว (ผู้ใช้สั่ง 29 ธ.ค. 2026 ทุกข้อสอบทุกเว็บ): interp+why+wrong+trap+summary รวม 2,341–3,052 ตัวอักษร แต่ละช่องเท่าไรก็ได้ · เหมือน ac-mdcu tools/len_rule.json
# ข้อที่มีก่อนกฎนี้จำไว้ใน old_29dec.json ไม่บล็อก แก้เมื่อไรต้องเข้ากฎทั้งข้อ · ห้ามเติมไฟล์นั้นให้ข้อใหม่ผ่าน
CORE = (2341, 3052); EXTRA = {'mnemonic': (60, 180), 'opinion': (200, 370), 'variants': (340, 625)}
OLDF = os.path.join(HERE, 'old_29dec.json')
OLD = set(json.load(open(OLDF))) if os.path.exists(OLDF) else set()
TX = lambda x: re.sub(r'\s+', ' ', re.sub('<[^>]+>', '', x if isinstance(x, str) else json.dumps(x, ensure_ascii=False))).replace('&lt;', '<').replace('&gt;', '>').replace('&amp;', '&').strip()
SZ = lambda v: sum(len(TX(x)) for x in (v.values() if isinstance(v, dict) else v if isinstance(v, list) else [v]))
def oldkey(code, q): return hashlib.md5((code + json.dumps([q.get(k) for k in ('stem', 'interp', 'why', 'wrong', 'trap', 'summary', 'opinion', 'mnemonic', 'variants')], ensure_ascii=False, sort_keys=True)).encode()).hexdigest()[:10]
def length(code, q, w):
    if oldkey(code, q) in OLD: return
    c = sum(SZ(q[k]) for k in ('interp', 'why', 'wrong', 'trap', 'summary'))
    if not CORE[0] <= c <= CORE[1]: w(f'รวม 5 ช่อง {c} (ต้อง {CORE[0]}–{CORE[1]}) ' + (f'ขาด {CORE[0]-c} เติมความรู้ที่ยังขาด' if c < CORE[0] else f'เกิน {c-CORE[1]} ตัดส่วนที่ซ้ำ'))
    for k, (a, b) in EXTRA.items():
        if not a <= SZ(q[k]) <= b: w(f'{k} {SZ(q[k])} (ราว {a}–{b})')

def check(code, q, errs):
    n = q.get('n'); w = lambda m: errs.append(f'BP{code} ข้อ {n}: {m}')
    for k in NEED:
        if k not in q or q[k] in ('', [], {}, None): w('ไม่มีช่อง ' + k)
    if errs and any(e.startswith(f'BP{code} ข้อ {n}: ไม่มีช่อง') for e in errs): return
    if len(q['opts']) != 5 or len(set(q['opts'])) != 5: w('ช้อยต้องมี 5 และไม่ซ้ำ')
    if not 0 <= q['ans'] < 5: w('ans ผิด')
    want = {L[i] for i in range(5) if i != q['ans']}
    if set(q['wrong']) != want: w(f"wrong ต้องเป็น {sorted(want)} ได้ {sorted(q['wrong'])}")
    for k, t in q['wrong'].items():
        if 'จะถูกถ้า' not in t and 'ไม่มีสถานการณ์ใด' not in t: w(f'wrong {k} ไม่มี จะถูกถ้า/ไม่มีสถานการณ์ใด')
        if 'ไม่มีสถานการณ์' in t and 'เพราะ' not in t.split('ไม่มีสถานการณ์', 1)[1]: w(f'wrong {k} ไม่มีสถานการณ์ใด แต่ไม่มี "เพราะ"')
        if t.startswith('ผิด —'): w(f'wrong {k} ขึ้นต้น ผิด —')
    length(code, q, w)
    if len(q['summary']) < 3: w('summary ต้อง ≥3 bullet')
    if not 3 <= len(q['variants']) <= 4: w('variants ต้อง 3–4 ข้อ')
    if len(set(q['summary'])) != len(q['summary']): w('summary ซ้ำกัน')
    tg = q['tags']
    if tg[0] != TMAP[code]: w(f'tag แรกต้องเป็น {TMAP[code]}')
    bad = [t for t in tg if t not in TAGS]
    if bad: w(f'tag ไม่อยู่ในรายการ {bad}')
    for t in tg:   # ทุก tag ย่อยต้องมี tag แม่ครบ
        c = t.split(' ')[0]
        for p in (parents(c) if c != '2.1' else [P2]):
            if p not in tg: w(f'tag {t} ขาด tag แม่ {p}')
    blob = json.dumps({k: q[k] for k in q if k not in ('stem', 'opts')}, ensure_ascii=False)
    m = BAN.search(blob)
    if m: w('มีคำต้องห้าม: ' + m.group(0))
    for k in NEED:
        v = q[k]
        for s in (v if isinstance(v, list) else v.values() if isinstance(v, dict) else [v]):
            if isinstance(s, str) and RAWLT.search(s): w(f'ช่อง {k} มี "<" ที่ไม่ใช่แท็ก (ใช้ &lt;)')

TMAP = {c: t for c, t, _, _ in TOPICS}
def main():
    errs = []; out = {}; total = 0; rows = []
    for code, tag, th, bp in TOPICS:
        target = 50 if bp is None else bp * 10
        qs = []
        for f in sorted(glob.glob(os.path.join(HERE, 'BP' + code, 'b*.json'))):
            qs += json.load(open(f, encoding='utf-8'))
        for i, q in enumerate(qs):
            if q.get('n') != i + 1: errs.append(f'BP{code}: เลขข้อไม่ต่อกัน ตำแหน่ง {i+1} ได้ {q.get("n")}')
            check(code, q, errs)
        total += len(qs); rows.append(f'{code:7} {len(qs):4}/{target}')
        head = {'id': 'BP' + code, 'title': f'{tag} — {th}', 'short': code, 'topic': tag,
                'src': f'Unit round ตาม blueprint NLE Part I · หัวข้อ {code} · เป้า {target} ข้อ (10 × {bp} ข้อใน blueprint)' if bp else f'Unit round ตาม blueprint NLE Part I · หัวข้อ 2.1 (blueprint ไม่กำหนดจำนวน) · เป้า {target} ข้อ',
                'tags': [tag] + parents(code)}
        if not qs: head['nolec'] = True
        # ลำดับตอนติ๊ก "เรียงข้อตามเรื่อง" (ผู้ใช้ 26 ธ.ค. 2026: จัดเป็นกลุ่มโรคจริง) = ord/BP<code>.json [[กลุ่ม,[เลขข้อ…]],…] · ข้อใหม่ที่ยังไม่อยู่ในไฟล์ = ต่อท้ายข้อก่อนหน้า (engine uOrdOf)
        of = os.path.join(HERE, 'ord', 'BP' + code + '.json')
        if os.path.exists(of):
            so = [n for g in json.load(open(of, encoding='utf-8')) for n in g[1]]
            if len(so) != len(set(so)) or set(so) - {q['n'] for q in qs}: errs.append(f'BP{code}: ord มีเลขซ้ำหรือเลขที่ไม่มีข้อ')
            head['slideOrd'] = so
        body = ',\n'.join(json.dumps(q, ensure_ascii=False) for q in qs)
        out['unit_BP' + code + '.js'] = ('/* Unit round — ' + head['title'] + ' · NL part 1 โพยหมอ\n   สร้างจาก unit_src/BP' + code +
            '/b*.json ด้วย unit_src/build_bp.py — ห้ามแก้ไฟล์นี้ด้วยมือ */\n(function(){\nconst H=' +
            json.dumps(head, ensure_ascii=False) + ';\nH.QB=[\n' + body + '\n];\nW.UNIT.push(H);\n})();\n')
    if errs:
        print('\n'.join(errs)); print('GATE FAIL', len(errs)); sys.exit(1)
    for fn, s in out.items():
        p = os.path.join(OUT, fn)
        if not os.path.exists(p) or open(p, encoding='utf-8').read() != s: open(p, 'w', encoding='utf-8').write(s)
    print('\n'.join(rows)); print('รวม', total, 'ข้อ · gate ผ่าน')

if __name__ == '__main__': main()
