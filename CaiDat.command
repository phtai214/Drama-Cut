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

say "1/6 Homebrew (trình cài phần mềm)"
if ! command -v brew >/dev/null; then
  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
  [ -x /opt/homebrew/bin/brew ] && { echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile; eval "$(/opt/homebrew/bin/brew shellenv)"; }
fi
command -v brew >/dev/null && okk "Homebrew" || { warn "Cài Homebrew chưa xong. Chụp màn hình gửi Claude."; read -p "Enter để thoát"; exit 1; }

say "2/6 Node, ffmpeg, Whisper, git"
export NVM_DIR="$HOME/.nvm"; [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
NODE_MAJOR=$(node -v 2>/dev/null | sed 's/v\([0-9]*\).*/\1/')
if [ -n "$NODE_MAJOR" ] && [ "$NODE_MAJOR" -ge 22 ]; then okk "Node $(node -v) có sẵn, bỏ qua"
elif command -v nvm >/dev/null; then nvm install 22 && nvm alias default 22 && okk "Node 22 (qua nvm)"
else brew install node && okk "Node"; fi
for p in ffmpeg whisper-cpp git; do brew list $p >/dev/null 2>&1 && okk "$p có sẵn" || { brew install $p && okk "$p"; }; done

say "3/6 Claude Code + codegraph"
command -v claude >/dev/null && okk "Claude Code $(claude --version 2>/dev/null) có sẵn, bỏ qua" || { npm install -g @anthropic-ai/claude-code && okk "Claude Code"; }
command -v codegraph >/dev/null && okk "codegraph có sẵn" || { npm install -g @colbymchenry/codegraph && okk "codegraph"; }
codegraph install --target=claude --yes 2>/dev/null || codegraph install

say "4/6 Skill, git, model Whisper (~1.6GB, chờ vài phút)"
bash scripts/setup.sh
M="$HOME/Library/Application Support/DramaCut/models/ggml-large-v3-turbo.bin"
[ -f "$M" ] && okk "Model Whisper có sẵn" || bash scripts/setup.sh --model

say "5/6 Đăng nhập Claude"
if claude -p "ok" --max-turns 1 >/dev/null 2>&1; then okk "Đã đăng nhập"
else
  warn "Trình duyệt sẽ mở để đăng nhập. Chọn tài khoản Claude công ty (Team)."
  warn "Đăng nhập xong, quay lại cửa sổ này, gõ /exit rồi Enter."
  claude
fi

say "6/6 Plugin agent-skills"
git config --global url."https://github.com/".insteadOf git@github.com: 2>/dev/null
if claude plugin marketplace add addyosmani/agent-skills >/dev/null 2>&1 && claude plugin install agent-skills@addy-agent-skills >/dev/null 2>&1; then
  okk "Đã cài agent-skills"
else
  warn "Chưa cài tự động được agent-skills. Mở Claude Code rồi gõ 2 dòng:"
  echo "    /plugin marketplace add addyosmani/agent-skills"
  echo "    /plugin install agent-skills@addy-agent-skills"
fi

echo; bash scripts/setup.sh | tail -15
echo "=============================================="
echo "  XONG. Bước tiếp theo: double-click file MoClaude.command"
echo "=============================================="
read -p "Nhấn Enter để đóng cửa sổ"
