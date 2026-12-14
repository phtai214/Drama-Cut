#!/bin/bash
# DramaCut Studio · Cài đặt tự động (double-click file này)
cd "$(dirname "$0")"
say(){ printf "\n\033[1;34m▶ %s\033[0m\n" "$1"; }
okk(){ printf "\033[1;32m  ✓ %s\033[0m\n" "$1"; }
warn(){ printf "\033[1;33m  ! %s\033[0m\n" "$1"; }
echo "=============================================="
echo "  DramaCut Studio · Cài đặt tự động"
echo "  Khi được hỏi mật khẩu: gõ mật khẩu máy Mac rồi Enter"
echo "  (lúc gõ sẽ KHÔNG hiện ký tự, đó là bình thường)"
echo "=============================================="
echo
echo "  1) Editor: chỉ dùng app (nhanh, khuyên dùng)"
echo "  2) Người phát triển: thêm codegraph + plugin agent-skills để sửa code"
read -r -p "Chọn 1 hoặc 2 rồi Enter [1]: " ROLE
[ "$ROLE" = "2" ] && DEV=1 || DEV=0

say "1/6 Homebrew (trình cài phần mềm)"
if ! command -v brew >/dev/null; then
  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
  [ -x /opt/homebrew/bin/brew ] && { echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile; eval "$(/opt/homebrew/bin/brew shellenv)"; }
fi
command -v brew >/dev/null && okk "Homebrew" || { warn "Cài Homebrew chưa xong. Chụp màn hình gửi Claude."; read -p "Enter để thoát"; exit 1; }
# swiftc (Command Line Tools) dịch công cụ nhận diện người/mặt; Homebrew thường đã cài kèm
xcode-select -p >/dev/null 2>&1 && okk "Command Line Tools" || { xcode-select --install; warn "Bấm Install ở cửa sổ vừa hiện, xong thì chạy lại file này."; }

say "2/6 Node, ffmpeg, Whisper, git"
export NVM_DIR="$HOME/.nvm"; [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
NODE_MAJOR=$(node -v 2>/dev/null | sed 's/v\([0-9]*\).*/\1/')
if [ -n "$NODE_MAJOR" ] && [ "$NODE_MAJOR" -ge 22 ]; then okk "Node $(node -v) có sẵn, bỏ qua"
elif command -v nvm >/dev/null; then nvm install 22 && nvm alias default 22 && okk "Node 22 (qua nvm)"
else brew install node && okk "Node"; fi
for p in ffmpeg whisper-cpp git; do brew list $p >/dev/null 2>&1 && okk "$p có sẵn" || { brew install $p && okk "$p"; }; done

say "3/6 Claude Code"
command -v claude >/dev/null && okk "Claude Code $(claude --version 2>/dev/null) có sẵn, bỏ qua" || { npm install -g @anthropic-ai/claude-code && okk "Claude Code"; }
if [ $DEV = 1 ]; then
  command -v codegraph >/dev/null && okk "codegraph có sẵn" || { npm install -g @colbymchenry/codegraph && okk "codegraph"; }
  codegraph install --target=claude --yes 2>/dev/null || codegraph install
fi

say "4/6 Model Whisper (~1.6GB, chờ vài phút)"
[ $DEV = 1 ] && SETUP_ARGS="" || SETUP_ARGS="--editor"
M="$HOME/Library/Application Support/DramaCut/models/ggml-large-v3-turbo.bin"
[ -f "$M" ] && okk "Model Whisper có sẵn" || bash scripts/setup.sh --model $SETUP_ARGS >/dev/null
[ -f "$M" ] && okk "Model Whisper" || warn "Tải model chưa xong (mạng?). Chạy lại file này sau."

say "5/6 Kiểm tra đăng nhập Claude (tối đa 40 giây)"
rm -f /tmp/dc_login_rc; ( claude -p "ok" --max-turns 1 >/tmp/dc_login.txt 2>&1; echo $? > /tmp/dc_login_rc ) & PID=$!
for i in $(seq 1 40); do kill -0 $PID 2>/dev/null || break; sleep 1; done
kill $PID 2>/dev/null
if [ "$(cat /tmp/dc_login_rc 2>/dev/null)" = "0" ]; then okk "Đã đăng nhập Claude"
else warn "Chưa xác nhận được đăng nhập. Mở Terminal gõ: claude  rồi đăng nhập (xem docs/TEAM.md bước 3)."; fi

say "6/6 Công cụ cho người phát triển"
if [ $DEV = 1 ]; then
git config --global url."https://github.com/".insteadOf git@github.com: 2>/dev/null
if claude plugin marketplace add addyosmani/agent-skills >/dev/null 2>&1 && claude plugin install agent-skills@addy-agent-skills >/dev/null 2>&1; then
  okk "Đã cài agent-skills"
else
  warn "Chưa cài tự động được agent-skills. Mở Claude Code rồi gõ 2 dòng:"
  echo "    /plugin marketplace add addyosmani/agent-skills"
  echo "    /plugin install agent-skills@addy-agent-skills"
fi
else okk "Bỏ qua (chế độ editor)"; fi

echo; bash scripts/setup.sh $SETUP_ARGS | tail -15
echo "=============================================="
echo "  XONG. Mở app: double-click DramaCut.command"
echo "  Hook Lab cần kết nối Higgsfield: xem docs/TEAM.md"
[ $DEV = 1 ] && echo "  (Người phát triển: MoClaude.command để mở Claude Code)"
echo "=============================================="
read -p "Nhấn Enter để đóng cửa sổ"
