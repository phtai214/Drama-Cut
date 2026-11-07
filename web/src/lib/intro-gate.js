// Cổng intro (F15): màn đầu (Thư viện) giữ hiệu ứng số chạy / thanh chạy cho tới khi intro xong, để người dùng thấy
// chúng chạy thay vì chạy ngầm sau lớp phủ. Không có intro (giảm chuyển động, tắt, test) thì mở cổng ngay.
let open;
export const introDone = new Promise((resolve) => { open = resolve; });
export const finishIntro = () => open();
