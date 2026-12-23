#!/bin/bash
# Cài skill của trang Hook AI vào ~/.codex/skills (DramaCut.command gọi mỗi lần mở app).
# Chỉ cập nhật bản do script này cài và chưa ai sửa (dấu vết trong tệp .dramacut).
# Skill có sẵn hoặc đã sửa tay thì giữ nguyên. Lỗi ở đây không bao giờ chặn việc mở app.
cd "$(dirname "$0")/.." || exit 0
DEST="$HOME/.codex/skills"
digest(){ (cd "$1" && find . -type f ! -name .dramacut ! -name .DS_Store -print0 | LC_ALL=C sort -z | xargs -0 shasum | shasum | cut -d' ' -f1); }
# Chép ra thư mục tạm rồi mới đổi tên: mất điện giữa chừng không để lại skill thiếu tệp
place(){
  local tmp="$DEST/.$2.dramacut-tmp"
  rm -rf "$tmp" && cp -R "$1" "$tmp" && echo "$3" > "$tmp/.dramacut" || return 1
  [ ! -e "$DEST/$2" ] || rm -rf "${DEST:?}/$2" || return 1
  mv "$tmp" "$DEST/$2"
}
mkdir -p "$DEST" 2>/dev/null || { echo "  (Không ghi được $DEST, bỏ qua cài skill Hook AI)"; exit 0; }
added=0; updated=0; kept=""
for src in skills-codex/*/; do
  src="${src%/}"; name=$(basename "$src"); new=$(digest "$src")
  if [ ! -e "$DEST/$name" ] && [ ! -L "$DEST/$name" ]; then
    place "$src" "$name" "$new" && added=$((added + 1)) || echo "  (Chưa cài được skill $name)"
  elif [ -L "$DEST/$name" ] || [ ! -f "$DEST/$name/.dramacut" ]; then
    kept="$kept $name"
  else
    old=$(cat "$DEST/$name/.dramacut")
    [ "$old" = "$new" ] && continue
    if [ "$(digest "$DEST/$name")" = "$old" ]; then
      place "$src" "$name" "$new" && updated=$((updated + 1)) || echo "  (Chưa cập nhật được skill $name)"
    else kept="$kept $name"; fi
  fi
done
[ $added -gt 0 ] && echo "  ✓ Đã cài $added skill Hook AI"
[ $updated -gt 0 ] && echo "  ✓ Đã cập nhật $updated skill Hook AI"
[ -n "$kept" ] && echo "  · Giữ nguyên skill có sẵn trên máy:$kept"
exit 0
