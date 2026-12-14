#!/bin/bash
# Kiểm tra công cụ + cài skill frontend-design vào repo + index codegraph. Chạy: bash scripts/setup.sh
#   --model   tải model Whisper   --editor   máy chỉ dùng app: bỏ codegraph + skill (chỉ người phát triển cần)
cd "$(dirname "$0")/.."
MODEL=0; EDITOR=0
for a in "$@"; do case "$a" in --model) MODEL=1 ;; --editor) EDITOR=1 ;; esac; done
ok(){ printf "  ✓ %s\n" "$1"; }; miss(){ printf "  ✗ %s  → %s\n" "$1" "$2"; }
echo "== Công cụ"
command -v brew >/dev/null && ok "Homebrew" || miss "Homebrew" "xem docs/SETUP-GUIDE.md bước 1"
command -v node >/dev/null && ok "Node $(node -v)" || miss "Node 22+" "brew install node"
command -v ffmpeg >/dev/null && ok "ffmpeg" || miss "ffmpeg" "brew install ffmpeg"
command -v whisper-cli >/dev/null && ok "whisper-cli" || miss "whisper-cli" "brew install whisper-cpp"
M="$HOME/Library/Application Support/DramaCut/models/ggml-large-v3-turbo.bin"
[ -f "$M" ] && ok "Whisper model" || miss "Whisper model" "bash scripts/setup.sh --model"
command -v claude >/dev/null && ok "Claude Code $(claude --version 2>/dev/null)" || miss "Claude Code" "npm i -g @anthropic-ai/claude-code"
[ $EDITOR = 1 ] || { command -v codegraph >/dev/null && ok "codegraph" || miss "codegraph" "npm i -g @colbymchenry/codegraph && codegraph install"; }
command -v git >/dev/null && ok "git" || miss "git" "xcode-select --install"
if [ $MODEL = 1 ]; then
  mkdir -p "$(dirname "$M")"
  curl -L -o "$M" https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo.bin && ok "Đã tải model"
fi
[ $EDITOR = 1 ] && { echo "Xong."; exit 0; }
echo "== Skill trong repo (.claude/skills)"
mkdir -p .claude/skills
for d in skills-src/*/; do n=$(basename "$d"); mkdir -p ".claude/skills/$n"; cp -R "$d". ".claude/skills/$n/" && ok "skill $n"; done
F=.claude/skills/frontend-design/SKILL.md
[ -f "$F" ] || { curl -fsSL -o "$F" https://raw.githubusercontent.com/davila7/claude-code-templates/main/cli-tool/components/skills/creative-design/frontend-design/SKILL.md && ok "Đã tải frontend-design"; }
echo "== Git + codegraph"
[ -d .git ] || { git init -q && git add -A && git commit -qm "chore: spec" && ok "git init + commit đầu"; }
command -v codegraph >/dev/null && { [ -d .codegraph ] && codegraph sync >/dev/null && ok "codegraph sync" || { codegraph init && ok "codegraph init"; }; }
echo "Xong. Mở Claude Code: claude"
