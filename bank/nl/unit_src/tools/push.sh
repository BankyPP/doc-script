#!/bin/bash
# push.sh "<commit msg>" — sync กับ origin ก่อน build เสมอ (แชทอื่น push เข้า repo เดียวกันได้; index.html เป็นไฟล์ build จึงต้อง build บนฐานล่าสุด)
set -o pipefail
cd /home/claude/doc-script && git add bank/nl/unit_src && { git diff --cached --quiet || git commit -qm "$1 (src)"; } && git checkout -q -- docs bank/nl/data_nl1 && git pull -q --rebase origin main && python3 bank/nl/unit_src/build_bp.py | tail -1 && python3 bank/build.py | tail -2 | cut -c1-120 && git add bank/nl docs/bank && git commit -qm "$1" && git -c push.negotiate=true push -q origin HEAD:main; git status -sb | head -2; grep -o 'BUILD="[^"]*"' docs/bank/nl/index.html
