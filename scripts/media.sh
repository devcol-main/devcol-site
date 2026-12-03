#!/bin/bash
# Prepare source screenshots / clips for a DevLog post (needs ffmpeg + ffprobe).
#
#   scripts/media.sh still <in.png|jpg> <name>                       -> docs/public/blog/<name>.jpg (max 1600 px wide)
#   scripts/media.sh clip  <in.mp4|mov|gif> <name> [start] [length]  -> docs/public/blog/<name>.mp4 + <name>-poster.jpg
#
# Clips: no sound, max 1280 px wide, H.264, at most 10 s (default: whole clip up to 10 s), faststart.
# Fails (exit 1) if the clip comes out above 3 MB; cut it shorter or pick another one.
set -euo pipefail
OUT="$(cd "$(dirname "$0")/.." && pwd)/docs/public/blog"
mode="${1:-}"; in="${2:-}"; name="${3:-}"
usage() { sed -n '4,5p' "$0" | sed 's/^# //'; exit 2; }
[ -n "$mode" ] && [ -f "$in" ] && [[ "$name" =~ ^[a-z0-9-]+$ ]] || usage
command -v ffmpeg >/dev/null || { echo "ffmpeg not found"; exit 1; }
mkdir -p "$OUT"

case "$mode" in
  still)
    ffmpeg -v error -y -i "$in" -vf "scale='min(1600,iw)':-2" -frames:v 1 -q:v 3 "$OUT/$name.jpg"
    echo "$OUT/$name.jpg $(( $(stat -c%s "$OUT/$name.jpg") / 1024 )) KB" ;;
  clip)
    start="${4:-0}"; len="${5:-10}"
    awk "BEGIN{exit !($len > 0 && $len <= 10)}" || { echo "length must be 0-10 s"; exit 1; }
    ffmpeg -v error -y -ss "$start" -t "$len" -i "$in" -an \
      -vf "scale='min(1280,iw)':-2:flags=lanczos,fps=30,format=yuv420p" \
      -c:v libx264 -crf 28 -preset slow -movflags +faststart "$OUT/$name.mp4"
    ffmpeg -v error -y -i "$OUT/$name.mp4" -frames:v 1 -q:v 4 "$OUT/$name-poster.jpg"
    size=$(stat -c%s "$OUT/$name.mp4")
    echo "$OUT/$name.mp4 $(( size / 1024 )) KB, $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/$name.mp4") s"
    if [ "$size" -gt 3145728 ]; then rm -f "$OUT/$name.mp4" "$OUT/$name-poster.jpg"; echo "too big (> 3 MB): use a shorter cut"; exit 1; fi ;;
  *) usage ;;
esac
