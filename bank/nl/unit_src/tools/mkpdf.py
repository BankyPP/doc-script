#!/usr/bin/env python3
# python3 mkpdf.py <batch.json> <out.pdf> "<title>"  — PDF ตัวอย่างเฉลย (หัวข้อ Kanit · เนื้อหา Sarabun) ลำดับกล่องตามต้นแบบ L28
import json, sys, subprocess, os, html
src, out, title = sys.argv[1], sys.argv[2], sys.argv[3]
qs = json.load(open(src, encoding='utf-8'))
F = os.environ.get('FONTSRC', os.path.expanduser('~/fonts/node_modules/@fontsource/'))  # npm i @fontsource/kanit @fontsource/sarabun --prefix ~/fonts
def face(fam, d, w, st='normal'):
    return ''.join(f"@font-face{{font-family:'{fam}';font-style:{st};font-weight:{w};src:url('file://{F}{d}/files/{d}-{sub}-{w}-{st}.woff2') format('woff2');}}" for sub in ('thai', 'latin'))
css = face('Kanit', 'kanit', 400) + face('Kanit', 'kanit', 600) + face('Kanit', 'kanit', 700) + face('Sarabun', 'sarabun', 400) + face('Sarabun', 'sarabun', 700) + face('Sarabun', 'sarabun', 400, 'italic') + """
@page{size:A4;margin:14mm 13mm}
body{font-family:'Sarabun';font-size:11pt;line-height:1.55;color:#1d2422}
h1,h2,h3,.chip,.lbl{font-family:'Kanit'}
h1{font-size:17pt;font-weight:700;margin:0 0 4px;color:#7a2048}
.sub{font-size:10pt;color:#666;margin-bottom:10px}
.q+.q{page-break-before:always}
.chips{margin:0 0 6px}.chip{display:inline-block;font-size:9.5pt;font-weight:600;background:#f3e6ec;color:#7a2048;border-radius:20px;padding:1px 10px;margin-right:6px}
.stem{font-size:11.5pt;margin:6px 0}
ol.op{list-style:none;padding:0;margin:6px 0 10px}ol.op li{padding:3px 8px;border-radius:6px;margin:2px 0}
ol.op li b.l{font-family:'Kanit';display:inline-block;width:20px}ol.op li.ok{background:#e4f3e8;font-weight:700}
.box{border:1px solid #e1e6e4;border-radius:8px;padding:7px 11px;margin:7px 0}.box h3{break-after:avoid}
.box h3{font-size:11pt;font-weight:600;margin:0 0 3px;color:#7a2048}
.box:not(.why){break-inside:avoid}
table{border-collapse:collapse;margin:4px 0}th,td{border:1px solid #d9c98a;padding:2px 7px;text-align:left}th{font-family:'Kanit';font-weight:600}tr{break-inside:avoid}
.why{background:#fff8d9;border-color:#f0dc8a}.trap{background:#fdeeee;border-color:#f2c4c4}.op2{background:#eef4fb;border-color:#c9dbef}
ul{margin:2px 0 0 0;padding-left:18px}li{margin:1px 0}
.wl{list-style:none;padding:0}.wl li{margin:3px 0}.wl b.l{font-family:'Kanit';color:#7a2048;margin-right:6px}
.tags{font-size:9.5pt;color:#555}
"""
L = 'ABCDE'
def wc(s): return len(s.split())
parts = [f'<h1>{html.escape(title)}</h1><div class="sub">{len(qs)} ข้อ · โจทย์พร้อมเฉลยเต็ม</div>']
for q in qs:
    a = q['ans']
    h = f'<div class="q"><div class="chips"><span class="chip">ข้อ {q["n"]}</span><span class="chip">โจทย์ {wc(q["stem"])} คำ</span><span class="chip">เฉลย {L[a]}</span></div>'
    h += f'<div class="stem">{q["stem"]}</div><ol class="op">' + ''.join(f'<li class="{"ok" if i == a else ""}"><b class="l">{L[i]}.</b>{html.escape(o)}</li>' for i, o in enumerate(q['opts'])) + '</ol>'
    box = lambda t, b, c='': f'<div class="box {c}"><h3>{t}</h3>{b}</div>'
    h += box('ตีความโจทย์', q['interp'])
    h += box(f'ทำไมตอบ {L[a]}', q['why'], 'why')
    h += box('ช้อยอื่นผิดเพราะ', '<ul class="wl">' + ''.join(f'<li><b class="l">{k}</b>{v}</li>' for k, v in sorted(q['wrong'].items())) + '</ul>')
    h += box('จุดหลอก', q['trap'], 'trap')
    h += box('สรุป', '<ul>' + ''.join(f'<li>{s}</li>' for s in q['summary']) + '</ul>')
    h += box('ความเห็น', q['opinion'], 'op2')
    h += box('ทริคจำ', q['mnemonic'])
    h += box('อ้างอิง', html.escape(q['guide']))
    h += box('โจทย์แบบอื่น', '<ul>' + ''.join(f'<li>{s}</li>' for s in q['variants']) + '</ul>')
    h += f'<div class="tags">ที่มา: {html.escape(q["src"])}<br>Tag: {" · ".join(html.escape(t) for t in q["tags"])}</div></div>'
    parts.append(h)
doc = f'<!doctype html><html lang="th"><head><meta charset="utf-8"><style>{css}</style></head><body>{"".join(parts)}</body></html>'
hp = out[:-4] + '.html'; open(hp, 'w', encoding='utf-8').write(doc)
subprocess.run(['google-chrome', '--headless=new', '--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', f'--print-to-pdf={out}', '--no-pdf-header-footer', 'file://' + hp], check=True, capture_output=True)
print(out, os.path.getsize(out))
