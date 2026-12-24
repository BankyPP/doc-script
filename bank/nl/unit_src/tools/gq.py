#!/usr/bin/env python3
# gq.py <regex> [--wrong] [--tag CODE]  — grep ทั้ง bank: n + ช้อยถูก + interp (stem/interp/ช้อยถูก/summary/variants; --wrong รวม WRONG)
import json, glob, re, sys, os
B = '/home/claude/doc-script/bank/nl/unit_src'
args = sys.argv[1:]
W = '--wrong' in args
tag = None
if '--tag' in args:
    i = args.index('--tag'); tag = args[i+1]; del args[i:i+2]
args = [a for a in args if a != '--wrong']
rx = re.compile(args[0], re.I) if args else None
L = 'ABCDE'
for f in sorted(glob.glob(B + '/BP*/b*.json')):
    code = f.split('/BP')[1].split('/')[0]
    for x in json.load(open(f)):
        if tag and not any(t.startswith(tag) for t in x['tags']):
            continue
        a = x['opts'][x['ans']] if isinstance(x['ans'], int) else x['ans']
        hay = [x['stem'], x['interp'], a, ' '.join(x['summary']), ' '.join(x['variants'])]
        if W:
            hay.append(' '.join(x['wrong'].values()))
        if rx is None or any(rx.search(h) for h in hay):
            where = ''
            if rx is not None and W and not any(rx.search(h) for h in hay[:5]):
                where = ' [WRONG/var]'
            print(f"{code}#{x['n']} [{a}] {re.sub('<[^>]+>','',x['interp'])[:220]}{where}")
