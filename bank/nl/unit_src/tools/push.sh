#!/bin/bash
# push.sh "<commit msg>"
cd /home/claude/doc-script && python3 bank/nl/unit_src/build_bp.py | tail -1 && python3 bank/build.py | tail -2 && git add bank/nl docs/bank && git commit -qm "$1" && { git -c push.negotiate=true push -q origin HEAD:main || { git pull -q --rebase origin main && git push -q origin HEAD:main; }; }; git status -sb | head -2; grep -o 'BUILD="[^"]*"' docs/bank/nl/index.html
