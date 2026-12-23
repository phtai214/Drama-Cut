#!/bin/bash
# DramaCut Studio · double-click để mở: kiểm tra máy → (lần đầu) cài thư viện, build giao diện → bật server → mở trình duyệt.
# Giữ cửa sổ Terminal này mở khi dùng app; đóng cửa sổ (hoặc Ctrl+C) là tắt app. Video và dữ liệu không bị đụng tới.
cd "$(dirname "$0")" || exit 1
PORT="${DRAMACUT_PORT:-4317}"
URL="http://127.0.0.1:$PORT"
# Mở từ Finder không có PATH của shell: thêm chỗ Homebrew + nvm
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"
export NVM_DIR="$HOME/.nvm"; [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
pause(){ read -r -p "Nhấn Enter để đóng cửa sổ"; }

command -v node >/dev/null || { echo "Chưa có Node.js. Double-click CaiDat.command trước (hướng dẫn trong README.md)."; pause; exit 1; }
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
[ "$NODE_MAJOR" -ge 22 ] || { echo "Cần Node.js 22 trở lên (máy đang có $(node -v)). Chạy: brew install node"; pause; exit 1; }

# Đã có app đang chạy (cửa sổ khác): chỉ mở trình duyệt
if curl -fs "$URL/api/health" >/dev/null 2>&1; then echo "DramaCut đang chạy, mở trình duyệt…"; open "$URL"; exit 0; fi

# Kéo bản mới nhất từ GitHub; có cập nhật thì chạy lại chính file này để dùng script mới (một lần)
if [ -z "$DRAMACUT_UPDATED" ]; then
  echo "▶ Kiểm tra bản mới"
  bash scripts/update.sh
  [ $? -eq 10 ] && DRAMACUT_UPDATED=1 exec bash "$0"
fi

# Skill cho trang Hook AI: máy chưa có thì cài, có bản mới thì cập nhật, bản riêng của người dùng giữ nguyên
bash scripts/install-skills.sh

# Lần đầu, hoặc code mới có thêm thư viện (package-lock.json mới hơn bản đã cài)
if [ ! -f node_modules/.package-lock.json ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
  echo "▶ Cài thư viện (1–2 phút)…"
  npm install --no-audit --no-fund || { echo "Cài thư viện lỗi. Chụp màn hình gửi người hỗ trợ."; pause; exit 1; }
fi

echo "▶ Kiểm tra máy"
node scripts/doctor.js || echo "  (Vẫn mở app được; màn Cài đặt › Công cụ có hướng dẫn cài từng mục.)"

# Build giao diện khi chưa có hoặc mã nguồn mới hơn bản build (sau khi cập nhật code)
if [ ! -f dist/web/index.html ] || [ -n "$(find web/src web/index.html -newer dist/web/index.html -print -quit)" ]; then
  echo "▶ Build giao diện…"
  npm run build --silent || { echo "Build lỗi."; pause; exit 1; }
fi

# Chờ server sẵn sàng rồi mới mở trình duyệt (tối đa ~15 giây)
( for _ in $(seq 1 30); do curl -fs "$URL/api/health" >/dev/null 2>&1 && { open "$URL"; exit 0; }; sleep 0.5; done ) &
echo "▶ DramaCut Studio: $URL  (đóng cửa sổ này để tắt)"
exec node server/src/index.js
