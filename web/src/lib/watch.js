// Nghe store chừng nào node còn trên trang. Lúc màn đang dựng (chưa gắn vào trang) vẫn nhận;
// đã gắn rồi bị router gỡ đi thì tự hủy, không giữ màn cũ trong bộ nhớ.
export function watch(store, el, fn) {
  let mounted = false;
  const off = store.subscribe((state, prev) => {
    if (el.isConnected) mounted = true;
    else if (mounted) return off();
    fn(state, prev);
  });
  return off;
}
