#!/bin/sh
# SVG を手元の Chrome で PNG にする。使い方: sh scripts/png.sh in.svg out.png 幅 高さ
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
"$CHROME" --headless --hide-scrollbars --force-device-scale-factor=2 \
  --window-size="$3,$4" --screenshot="$2" "file://$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
