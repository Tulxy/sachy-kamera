#!/bin/bash
# Dvojklikem spustí lokální server a otevře aplikaci v prohlížeči.
cd "$(dirname "$0")"
(sleep 1; open "http://localhost:8765") &
echo "Šachy s kamerou běží na http://localhost:8765  (ukončíš Ctrl+C)"
python3 -m http.server 8765
