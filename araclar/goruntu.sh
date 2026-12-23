#!/bin/bash
# Kullanım: araclar/goruntu.sh ad.png [url-hash] [genislik] [yukseklik]
# site/ klasörünü yerel sunucudan başsız Chrome'da açar; goruntuler/ad.png ve konsol kaydı bırakır.
cd "$(dirname "$0")/.." || exit 1
o=$(basename "${1:-ekran.png}" .png); mkdir -p goruntuler; P=$(mktemp -d); port=$((20000 + RANDOM % 20000))
.venv/bin/python -m http.server $port --bind 127.0.0.1 -d site >/dev/null 2>&1 & s=$!
sleep 1
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir="$P" --no-first-run \
  --ignore-gpu-blocklist --use-angle=metal --hide-scrollbars --enable-logging=stderr --v=0 \
  --window-size="${3:-1600},${4:-900}" --timeout=30000 --virtual-time-budget=20000 \
  --screenshot="$PWD/goruntuler/$o.png" "http://127.0.0.1:$port/${2:+#$2}" >/dev/null 2>"$P/log" &
p=$!; for i in $(seq 90); do kill -0 $p 2>/dev/null || break; sleep 1; done; kill $p 2>/dev/null; kill $s 2>/dev/null
grep -E 'CONSOLE|Uncaught' "$P/log" | cut -c1-500 | head -30
ls -la "goruntuler/$o.png"; rm -rf "$P"
