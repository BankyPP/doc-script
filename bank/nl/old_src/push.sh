#!/bin/bash
# push.sh "ข้อความ" <เดือน…> — ลงเฉพาะเดือนที่ระบุ (รูปของเดือนอื่นยังไม่ขึ้น) · sync กับ origin ก่อน build เสมอ
cd /home/claude/doc-script; M="$1"; shift
rm -f docs/bank/nl/_t.html; git checkout -q -- docs; git stash -q -- bank/nl/config.json bank/nl/data_nl1 2>/dev/null; git pull -q --rebase --autostash origin main || exit 1; git stash pop -q 2>/dev/null
python3 bank/nl/old_src/asm.py "$@" || exit 1
python3 bank/build.py | tail -4 | cut -c1-140 || exit 1
declare -A P=([Apr]="knl25a_ knl25b_ qnl25a_" [Jul]="knl25j_ qnl25j_" [Oct]="knl25o_ qnl25o_" [2024_Apr]="knl24a_ knl24b_ knl24c_ qnl24a_" [2023_Apr]="knl23a_ knl23b_ knl23c_ qnl23a_" [2023_Oct]="qnl23o_")
declare -A F=([2024_Apr]=24Apr [2023_Apr]=23Apr [2023_Oct]=23Oct)
for m in "$@"; do for p in ${P[$m]}; do git add bank/nl/img/$p* docs/bank/nl/img/$p* 2>/dev/null; done; git add bank/nl/old_src/base/$m.json bank/nl/old_src/parts/${F[$m]:-$m}_*; done
git add bank/nl/old_src/*.py bank/nl/old_src/*.md bank/nl/old_src/*.sh bank/nl/old_src/*.json bank/nl/config.json bank/nl/data_nl1 docs/bank/nl/index.html docs/bank/compre/index.html docs/bank/stats.js docs/bank/qs.json
git commit -qm "$M" && git -c push.negotiate=true push -q origin HEAD:main; git status -sb | head -1; git log --oneline -1; grep -o 'BUILD="[^"]*"' docs/bank/nl/index.html
