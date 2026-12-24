"""Team Side™ – Common Survival Guide For GP (PDF จาก Google Docs) → โพยหมอ Medical Soil › Survival Guide GP

python3 -I tools/gp/extract.py <pdf> docs      # → docs/gp/<id>.json, docs/gp/img/*.webp, docs/gp/search.json, docs/data/gp.js

- เรื่อง (topic) = ลิงก์ในสารบัญหน้า 2 (หน้า + ตำแหน่ง y ที่ลิงก์ชี้) · เรื่องที่สารบัญเยื้องเข้า (Hypertension, DLP, T2DM, CKD, HIV, Other STDs) = เรื่องย่อย (sub)
- บล็อก: ['h2',html] · ['p',html,ระดับเยื้อง,bullet] · ['tbl',[[cell html]],แถวหัว] · ['img',ไฟล์,w,h,ข้อความ OCR,สัดส่วนความกว้าง]
- ตัดออก: [Top], ภาพปก (ภาพประกอบอัลบั้ม ไม่ใช่เนื้อหา), หน้า 108 (TH3 3ND + ภาพบุคคล), หน้า 109 (รายการ emoticon ไว้ก๊อป)
- "O " หน้าบรรทัดใน order sheet = ช่องติ๊ก → <span class="ck"></span>
"""
import fitz, json, os, re, sys, html, io, time, subprocess, tempfile
from PIL import Image

PDF, DOCS = sys.argv[1], sys.argv[2]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from flows import FLOWS, INSULIN_CHART          # แผนภาพ interactive ที่พิมพ์จากรูป (แทนรูปในเนื้อหา · รูปต้นฉบับยังกดดูได้)
from digitize_insulin import digitize
OUT = os.path.join(DOCS, 'gp'); IMG = os.path.join(OUT, 'img')
os.makedirs(IMG, exist_ok=True)
d = fitz.open(PDF)
H = 842.0
SKIP_PAGES = {107, 108}          # 0-based: TH3 3ND, emoticons
SKIP_IMG_PAGES = {0, 107}
BLUE = 0x1155cc


def slug(s):
    w = [x for x in re.sub(r'[^a-z0-9]+', ' ', s.lower()).split() if x]
    o = ''
    for x in w:
        if o and len(o) + 1 + len(x) > 40: break
        o = (o + '-' + x) if o else x
    return o


# ---------- สารบัญ → เรื่อง ----------
toc = []
p2 = d[1]
for L in p2.get_links():
    if L.get('page') is None: continue
    t = p2.get_textbox(L['from']).strip()
    x = L['from'].x0; pg = L['page']; y = H - L['to'].y
    if toc and toc[-1]['pg'] == pg and abs(toc[-1]['y'] - y) < 1 and abs(toc[-1]['x'] - x) < 1:
        toc[-1]['t'] += ' ' + t; continue
    toc.append({'t': t, 'x': x, 'pg': pg, 'y': y})
toc = [e for e in toc if e['t'] != 'Table of Content']
CHAP = {'Common OPD GP Settings': ('opd', 'Common OPD GP Settings', 'OPD GP · ICD-10 · prescription set', '#2F7466'),
        'Common ER / IPD Setting': ('er', 'Common ER / IPD Setting', 'ER / IPD · one-day order · standing order', '#A33A3A')}
topics = [{'id': 'disclaimer', 't': 'Disclaimer (Please Read)', 'ch': 'intro', 'pg': 2, 'y': 0, 'sub': 0}]
cur = None; CHSTART = []
for e in toc:
    t = re.sub(r'\s+', ' ', e['t']).replace(' /  ', ' / ')
    if t in CHAP: cur = CHAP[t][0]; CHSTART.append((e['pg'], e['y'] - 3, cur)); continue
    base = 36 if cur == 'opd' else 316
    topics.append({'id': slug(t), 't': t, 'ch': cur, 'pg': e['pg'], 'y': e['y'] - 3, 'sub': 1 if e['x'] - base > 26 else 0})
ids = set()
for t in topics:
    while t['id'] in ids: t['id'] += '-2'
    ids.add(t['id'])
# ขอบเขต: เรื่องถัดไปเริ่มตรงไหน เรื่องนี้จบตรงนั้น · เรื่องสุดท้ายจบหน้า 107
for i, t in enumerate(topics):
    nx = topics[i + 1] if i + 1 < len(topics) else {'pg': 107, 'y': 0}
    t['end'] = (nx['pg'], nx['y'])
# หัวข้อบท (16pt) "Common ER / IPD Setting" อยู่ก่อนเรื่องแรกของ ER บนหน้าเดียวกัน — ไม่ใช่เนื้อหา


def topic_at(pg, y):
    k = None; kp = (-1, -1)
    for t in topics:
        if (t['pg'], t['y']) <= (pg, y): k = t; kp = (t['pg'], t['y'])
    for c in CHSTART:   # ข้อความใต้หัวบท ก่อนเรื่องแรกของบท = หมายเหตุของบท
        if kp < (c[0], c[1]) <= (pg, y): return {'id': '@' + c[2], 't': ''}
    return k


# ---------- span → html ----------
def span_html(s, base_y, links):
    t = s['text']
    if not t: return ''
    h = html.escape(t)
    f = s['font']
    if s['size'] < 10:
        h = ('<sub>' if s['origin'][1] - base_y > 0.5 else '<sup>') + h + ('</sub>' if s['origin'][1] - base_y > 0.5 else '</sup>')
    if 'Bold' in f: h = '<b>' + h + '</b>'
    if 'Italic' in f: h = '<i>' + h + '</i>'
    if s['color'] == 0xff0000: h = '<span class="r">' + h + '</span>'
    r = fitz.Rect(s['bbox'])
    for L in links:
        if L.get('uri') and fitz.Rect(L['from']).intersects(r) and t.strip():
            h = '<a href="' + html.escape(L['uri']) + '" target="_blank" rel="noopener">' + h + '</a>'; break
    return h


def merge_html(h):
    for tg in ('b', 'i'):
        h = re.sub(r'</%s>(\s*)<%s>' % (tg, tg), r'\1', h)
    h = re.sub(r'</a><a href="[^"]*" target="_blank" rel="noopener">', '', h)
    return h


def seg_of_line(l, links):
    sp = [s for s in l['spans'] if s['text'] != '']
    if not sp: return None
    base = max(sp, key=lambda s: s['size'])['origin'][1]
    txt = ''.join(s['text'] for s in sp)
    return {'x': l['bbox'][0], 'x1': l['bbox'][2], 'y': l['bbox'][1], 'y1': l['bbox'][3], 'base': base, 'txt': txt,
            'html': ''.join(span_html(s, base, links) for s in sp),
            'bold': all('Bold' in s['font'] for s in sp if s['text'].strip()) and txt.strip() != '',
            'lead': 'Bold' in next(s for s in sp if s['text'].strip())['font'] if txt.strip() else False,
            'size': max(s['size'] for s in sp), 'color': sp[0]['color'], 'sp': sp}


def rows_of(segs):
    segs = sorted(segs, key=lambda s: (s['base'], s['x']))
    rows = []
    for s in segs:
        if rows and abs(rows[-1][0]['base'] - s['base']) < 3: rows[-1].append(s)
        else: rows.append([s])
    out = []
    for r in rows:
        r.sort(key=lambda s: s['x'])
        bullet = len(r) > 1 and r[0]['txt'].strip() == '-'
        parts = r[1:] if bullet else r
        h = ''; tx = ''; prev = None
        for s in parts:
            if prev is not None:
                gap = s['x'] - prev['x1']
                if gap > 8 and not tx.endswith(' '): h += '<span class="gap"></span>'; tx += '  '
                elif gap > 1.5 and not tx.endswith(' ') and not s['txt'].startswith(' '): h += ' '; tx += ' '
            h += s['html']; tx += s['txt']; prev = s
        fw = re.match(r'\s*\S+', tx.strip() and tx or ' ')
        fwd = (parts[0]['x1'] - parts[0]['x']) * (len(fw.group(0).strip()) / max(1, len(parts[0]['txt']))) if fw else 0
        out.append({'x1': max(s['x1'] for s in r), 'fw': fwd, 'x': parts[0]['x'], 'bx': r[0]['x'] if bullet else None, 'y': r[0]['y'], 'y1': max(s['y1'] for s in r),
                    'base': r[0]['base'], 'bullet': bullet, 'html': merge_html(h.strip()), 'txt': tx.strip(),
                    'bold_lead': parts[0]['lead'], 'allbold': all(s['bold'] for s in parts),
                    'size': max(s['size'] for s in parts), 'segs': parts})
    return out


CK = re.compile(r'^O (?=\S)')


def ckfix(h, txt):
    if CK.match(txt) and h.startswith('O '):
        return '<span class="gpck" aria-hidden="true"></span>' + h[2:]
    return h


# ---------- ตาราง ----------
def wrapped(prev_x1, row, right):
    # บรรทัดก่อนหน้าถูกตัดขึ้นบรรทัดใหม่ = คำแรกของบรรทัดนี้วางต่อท้ายบรรทัดก่อนไม่พอ
    return prev_x1 + row['fw'] + 6 > right


def cell_html(lines, links, right, join=True):
    segs = [s for s in (seg_of_line(l, links) for l in lines) if s and s['txt'].strip() and s['color'] != 0xffffff]
    rows = rows_of(segs)
    items = []
    for r in rows:
        h = ckfix(r['html'], r['txt'])
        if r['bullet']: h = '– ' + h
        if items:
            p = items[-1]
            cont = (join and not r['bullet'] and not CK.match(r['txt']) and r['x'] - p['x'] > -3 and r['y'] - p['y1'] < 6
                    and wrapped(p['x1'], r, right))
            if cont:
                p['h'] += ' ' + h; p['y1'] = r['y1']; p['x1'] = r['x1']; continue
        items.append({'h': h, 'x': r['x'], 'y1': r['y1'], 'x1': r['x1'], 'allbold': r['allbold'], 'lv': max(0, round((r['x'] - min(rr['x'] for rr in rows)) / 18))})
    return ''.join('<div class="ln"' + (' style="--i:%d"' % it['lv'] if it['lv'] else '') + '>' + it['h'] + '</div>' for it in items)


def page_tables(p):
    out = []
    for t in p.find_tables().tables:
        rows = []
        for r in t.rows:
            rows.append([c for c in r.cells])
        out.append({'bbox': fitz.Rect(t.bbox), 'rows': rows})
    return out


# ---------- OCR ----------
def ocr(png_path):
    try:
        r = subprocess.run(['tesseract', png_path, '-', '-l', 'eng+tha', '--psm', '3'], capture_output=True, text=True, timeout=180)
        t = re.sub(r'[ \t]+', ' ', r.stdout)
        t = '\n'.join(l.strip() for l in t.split('\n') if len(l.strip()) > 1)
        return t
    except Exception as e:
        return ''


# ---------- เดินทั้งเล่ม ----------
B = {t['id']: [] for t in topics}
PG = {t['id']: [9999, -1] for t in topics}
for c in CHSTART: B['@' + c[2]] = []; PG['@' + c[2]] = [9999, -1]
last = {}   # topic id -> last p block meta (for continuation)
nimg = 0
for pi in range(2, 107):
    if pi in SKIP_PAGES: continue
    p = d[pi]
    links = p.get_links()
    tabs = page_tables(p)
    items = []  # (y, kind, payload)
    lines = []
    for b in p.get_text('dict')['blocks']:
        for l in b.get('lines', []):
            lines.append(l)
    intab = lambda l: any(t['bbox'].contains(fitz.Point((l['bbox'][0] + l['bbox'][2]) / 2, (l['bbox'][1] + l['bbox'][3]) / 2)) for t in tabs)
    flow = []
    for l in lines:
        if intab(l): continue
        s = seg_of_line(l, links)
        if not s or not s['txt'].strip() or s['color'] == 0xffffff: continue
        flow.append(s)
    for r in rows_of(flow):
        if re.fullmatch(r'\[\s*Top\s*\]', r['txt']): continue
        items.append((r['y'], 'row', r))
    for t in tabs:
        grid = []
        for row in t['rows']:
            g = []
            for c in row:
                if c is None: g.append(None); continue
                cr = fitz.Rect(c)
                ls = [l for l in lines if cr.contains(fitz.Point((l['bbox'][0] + l['bbox'][2]) / 2, (l['bbox'][1] + l['bbox'][3]) / 2))]
                g.append(cell_html(ls, links, cr.x1 - 5, len(row) <= 2))  # ตาราง ≥3 คอลัมน์: 1 บรรทัด PDF = 1 บรรทัด (ให้ตรงแถวกับคอลัมน์ข้าง ๆ)
            grid.append(g)
        # merged cells: None → colspan on the previous cell
        rows = []
        for g in grid:
            rr = []
            for c in g:
                if c is None and rr: rr[-1][1] += 1
                elif c is None: rr.append(['', 1])
                else: rr.append([c, 1])
            rows.append(rr)
        head = all(('<b>' in c[0] and re.sub(r'<[^>]+>', '', c[0]).strip()) or not c[0] for c in rows[0]) if rows else False
        items.append((t['bbox'].y0, 'tbl', {'rows': rows, 'head': head}))
    if pi not in SKIP_IMG_PAGES:
        for k, info in enumerate(p.get_image_info(xrefs=True)):
            bb = fitz.Rect(info['bbox'])
            if bb.width < 40 or bb.height < 40: continue
            xref = info.get('xref')
            try:
                ex = d.extract_image(xref); im = Image.open(io.BytesIO(ex['image']))
            except Exception:
                pix = p.get_pixmap(clip=bb, dpi=200); im = Image.open(io.BytesIO(pix.tobytes('png')))
            im = im.convert('RGBA') if im.mode in ('P', 'LA', 'RGBA') else im.convert('RGB')
            if im.width > 1800: im = im.resize((1800, round(im.height * 1800 / im.width)), Image.LANCZOS)
            fn = 'p%03d-%d.webp' % (pi + 1, k + 1)
            im.save(os.path.join(IMG, fn), 'WEBP', quality=88, method=6)
            with tempfile.NamedTemporaryFile(suffix='.png') as tf:
                big = im.convert('RGB')
                if big.width < 2200: big = big.resize((2200, round(big.height * 2200 / big.width)), Image.LANCZOS)
                big.save(tf.name); txt = ocr(tf.name)
            items.append((bb.y0, 'img', [fn, im.width, im.height, txt, round(min(1, bb.width / 524), 2)]))
            nimg += 1
    items.sort(key=lambda x: x[0])
    for y, kind, pay in items:
        t = topic_at(pi, y)
        if not t: continue
        tid = t['id']; blocks = B[tid]
        PG[tid][0] = min(PG[tid][0], pi); PG[tid][1] = max(PG[tid][1], pi)
        if kind == 'img':
            fn = pay[0]
            if fn in FLOWS:
                blocks.append(['flow', FLOWS[fn]['flow']])
                for sh, sx in FLOWS[fn]['side']: blocks.append(['side', sh, sx])
            elif fn == INSULIN_CHART['img']:
                ch = dict(INSULIN_CHART); pts = digitize(os.path.join(IMG, fn))
                ch['series'] = [dict(x, p=pts[x['k']]) for x in INSULIN_CHART['series']]
                blocks.append(['chart', ch])
            else:
                blocks.append(['img'] + pay)
            last[tid] = None; continue
        if kind == 'tbl':
            blocks.append(['tbl', pay['rows'], 1 if pay['head'] else 0]); last[tid] = None; continue
        r = pay
        # หัวบท 16pt / หัวเรื่อง 14pt
        if r['size'] >= 15.5 and r['allbold']: continue
        if r['size'] >= 13.5 and r['allbold'] and r['x'] < 40:
            nt = re.sub(r'\s+', ' ', r['txt']).lower(); tt = t['t'].lower()
            if nt.replace(' ', '') == tt.replace(' ', '') or not blocks: continue
            blocks.append(['h2', r['html']]); last[tid] = None; continue
        if (r['size'] < 13.5 and r['x'] < 40 and not r['bullet'] and r['bold_lead'] and not blocks and
                re.sub(r'\W', '', r['txt'].lower()) == re.sub(r'\W', '', t['t'].lower())):
            continue  # หัวเรื่องย่อย (12pt) ซ้ำกับชื่อเรื่อง
        lv = max(0, round((r['x'] - 36) / 36))
        h = ckfix(r['html'], r['txt'])
        # หัวข้อส่วน: แถวตัวหนาชิดซ้าย (x=36) ไม่มี bullet
        if r['x'] < 40 and not r['bullet'] and r['bold_lead']:
            lead = r['segs'][0]
            # ส่วนตัวหนาต้นแถว
            m = re.match(r'^((?:<[^>]+>)*<b>.*?</b>(?:</[^>]+>)*)(.*)$', r['html'], re.S)
            bold_h, rest = (m.group(1), m.group(2).strip()) if m else (r['html'], '')
            btxt = re.sub(r'<[^>]+>', '', bold_h)
            if len(btxt) <= 110:
                blocks.append(['h2', bold_h.strip()])
                if rest:
                    blocks.append(['p', rest, 0, 0]); last[tid] = {'x': r['segs'][1]['x'] if len(r['segs']) > 1 else r['x'], 'x1': r['x1'], 'y1': r['y1'], 'pg': pi, 'i': len(blocks) - 1}
                else: last[tid] = None
                continue
        L = last.get(tid)
        if (L and not r['bullet'] and abs(r['x'] - L['x']) < 3 and not CK.match(r['txt']) and wrapped(L['x1'], r, 559) and
                ((L['pg'] == pi and r['y'] - L['y1'] < 7) or (L['pg'] == pi - 1 and r['y'] < 60))):
            blocks[L['i']][1] += ' ' + h; L['y1'] = r['y1']; L['x1'] = r['x1']; L['pg'] = pi; continue
        blocks.append(['p', h, lv, 1 if r['bullet'] else 0])
        last[tid] = {'x': r['x'], 'x1': r['x1'], 'y1': r['y1'], 'pg': pi, 'i': len(blocks) - 1}


# ---------- เขียนไฟล์ ----------
def plain(h):
    h = h.replace('<li>', '<li> • ').replace('</p><p>', '</p> <p>').replace('<br>', ' · ').replace('<span class="gap"></span>', '  ').replace('<span class="gpck" aria-hidden="true"></span>', '☐ ').replace('</div><div', '</div>\n<div')
    return html.unescape(re.sub(r'<[^>]+>', '', h))


v = int(time.time()) // 60
search = []; chs = {'intro': {'id': 'intro', 't': 'Disclaimer', 'th': 'อ่านก่อนใช้', 'c': '#8A8F86', 'topics': []}}
for k, (cid, ct, cth, cc) in CHAP.items():
    chs[cid] = {'id': cid, 't': ct, 'th': cth, 'c': cc, 'topics': []}
    nb = [b[1] for b in B.get('@' + cid, []) if b[0] == 'p']
    if nb: chs[cid]['note'] = ' '.join(nb)
for t in topics:
    bl = B[t['id']]
    si = 0; rows = [{'c': t['id'], 's': 0, 'h': '', 'x': []}]; heads = []; ni = 0; nt = 0; nf = 0
    for b in bl:
        if b[0] == 'h2': si += 1; hh = plain(b[1]).strip(); heads.append(hh); rows.append({'c': t['id'], 's': si, 'h': hh, 'x': []}); continue
        cur = rows[-1]
        if b[0] == 'p': cur['x'].append(plain(b[1]).strip())
        elif b[0] == 'tbl':
            nt += 1
            for rr in b[1]: cur['x'].append(' | '.join(plain(c[0]).replace('\n', ' / ').strip() for c in rr))
        elif b[0] == 'img':
            ni += 1
            if b[4]: cur['x'].append('[รูป] ' + b[4].replace('\n', ' '))
        elif b[0] == 'flow':
            nf += 1; f = b[1]
            cur['x'].append('[Algorithm] ' + f['title'])
            for n in f['nodes']: cur['x'].append(plain(n['t']).strip() + (' — ' + plain(n['d']).strip() if n.get('d') else ''))
        elif b[0] == 'side': cur['x'].append(plain(b[1]).strip() + ': ' + plain(b[2]).strip())
        elif b[0] == 'chart':
            nf += 1; cur['x'].append('[กราฟ] ' + b[1]['title'] + ' ' + plain(b[1]['caption']))
    for r in rows: r['x'] = '\n'.join(r['x'])
    search.extend(r for r in rows if r['h'] or r['x'])
    json.dump({'id': t['id'], 'ch': t['ch'], 't': t['t'], 'p': PG[t['id']], 'b': bl, 'v': v}, open(os.path.join(OUT, t['id'] + '.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    chs[t['ch']]['topics'].append({'id': t['id'], 't': t['t'], 'p': PG[t['id']], 'h': heads, 'i': ni, 'tb': nt, 'f': nf, 'sub': t['sub']})
json.dump(search, open(os.path.join(OUT, 'search.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
data = {'v': v, 'book': {'title': 'Team Side™ – Common Survival Guide For GP', 'short': 'Survival Guide GP', 'by': 'Saxsax 205 · ศิริราช รุ่น 126',
                         'upd': '29/5/23 1:00 PM', 'url': 'https://bit.ly/TeamSideGP', 'pages': len(d)},
        'chapters': [chs['intro'], chs['opd'], chs['er']]}
open(os.path.join(DOCS, 'data', 'gp.js'), 'w').write(
    '/* Team Side™ – Common Survival Guide For GP — สร้างอัตโนมัติจาก tools/gp/extract.py (อย่าแก้มือ) · เนื้อหาแต่ละเรื่องอยู่ใน gp/<id>.json */\nwindow.POY_GP = ' +
    json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('topics', len(topics), 'images', nimg, 'search rows', len(search), 'v', v)
