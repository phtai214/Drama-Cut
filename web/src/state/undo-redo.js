// Lịch sử undo/redo bằng bản chụp (Studio F09: phần plan sửa được, vài KB nên chụp cả bản là đủ rẻ).
// record(before) trước mỗi thao tác; một lần kéo mép chỉ record một lần nên undo lùi cả lần kéo.
export function createHistory({ limit = 100 } = {}) {
  let past = [];
  let future = [];
  const copy = (v) => structuredClone(v);

  return {
    record(before) {
      past.push(copy(before));
      if (past.length > limit) past.shift();
      future = [];
    },
    // Trả bản trước đó (null nếu hết); current đi vào ngăn redo
    undo(current) {
      if (!past.length) return null;
      future.push(copy(current));
      return past.pop();
    },
    redo(current) {
      if (!future.length) return null;
      past.push(copy(current));
      return future.pop();
    },
    // Bỏ nhánh redo (thao tác vừa lùi bị server từ chối, không cho làm lại)
    dropRedo() {
      future = [];
    },
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    clear() {
      past = [];
      future = [];
    },
  };
}
