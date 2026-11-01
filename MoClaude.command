#!/bin/bash
# Mở Claude Code đúng thư mục dự án (double-click)
cd "$(dirname "$0")"
echo "Đang mở Claude Code tại: $(pwd)"
echo "Lần đầu: dán prompt '0. Lần đầu' trong docs/PROMPTS.md"
claude
