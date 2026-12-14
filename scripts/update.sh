#!/bin/bash
# Kéo bản mới nhất của main trước khi mở app (DramaCut.command gọi). Không bao giờ chặn việc mở app:
# lỗi mạng / chưa có quyền repo / đang sửa code thì bỏ qua và mở bản đang có.
# Mã thoát: 10 = đã cập nhật (nơi gọi chạy lại chính nó để dùng script mới), 0 = không đổi hoặc bỏ qua.
# Tắt: DRAMACUT_NO_UPDATE=1
cd "$(dirname "$0")/.." || exit 0
[ "$DRAMACUT_NO_UPDATE" = "1" ] && exit 0
command -v git >/dev/null && [ -d .git ] || exit 0

# Chỉ tự cập nhật nhánh main sạch: người phát triển đang ở nhánh feature hoặc có file sửa dở thì không đụng
BRANCH=$(git symbolic-ref --short -q HEAD)
[ "$BRANCH" = "main" ] || { echo "  (Đang ở nhánh $BRANCH, bỏ qua tự cập nhật)"; exit 0; }
git diff --quiet && git diff --cached --quiet || { echo "  (Có file đang sửa, bỏ qua tự cập nhật)"; exit 0; }

BEFORE=$(git rev-parse HEAD)
# Không hỏi mật khẩu (repo private chưa có quyền) và bỏ khi mạng chậm quá 15 giây
if ! GIT_TERMINAL_PROMPT=0 git -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=15 fetch --quiet origin main 2>/dev/null; then
  echo "  (Không kết nối được GitHub, mở bản đang có)"
  exit 0
fi
[ "$(git rev-parse origin/main)" = "$BEFORE" ] && { echo "  ✓ Đang là bản mới nhất"; exit 0; }
git merge --ff-only --quiet origin/main 2>/dev/null || { echo "  (Bản trên máy lệch với GitHub, bỏ qua tự cập nhật)"; exit 0; }
echo "  ✓ Đã cập nhật: $(git log --oneline "$BEFORE"..HEAD | wc -l | tr -d ' ') thay đổi mới"
git log --format='    · %s' "$BEFORE"..HEAD | head -5
exit 10
