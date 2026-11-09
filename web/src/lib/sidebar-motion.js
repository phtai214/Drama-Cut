// Thu / mở sidebar mượt kiểu Apple (Trace 09/11/2026): View Transitions API chụp trạng thái trước + sau rồi "biến
// hình" khung sidebar (viên kính ↔ tấm đầy đủ), vùng làm việc và từng thẻ hook ở Hook Lab (cột dọc ↔ dải ngang)
// theo đường cong giảm tốc dài của Apple. Trình duyệt không hỗ trợ / giảm chuyển động → đổi ngay như cũ.
// Trong lúc chuyển, transition CSS của lưới shell tắt (data-vt) để ảnh "sau" chụp đúng bố cục cuối.
import { prefersReducedMotion } from './motion.js';

export function toggleSidebar(prefs) {
  const flip = () => prefs.set({ sidebarCollapsed: !prefs.get().sidebarCollapsed });
  if (!document.startViewTransition || prefersReducedMotion()) return flip();
  const root = document.documentElement;
  root.dataset.vt = 'sidebar';
  const vt = document.startViewTransition(flip);
  vt.finished.finally(() => delete root.dataset.vt);
}
