// Nháp Wizard theo phim, tự lưu ở localStorage. Chỉ là tiện ích của người đang dùng máy này:
// đọc/ghi lỗi (chế độ riêng tư, bị chặn) thì coi như không có nháp, Wizard vẫn chạy với mặc định.
const KEY = 'dramacut.wizardDraft.';
const VERSION = 1;

export function loadDraft(seriesId, storage = globalThis.localStorage) {
  try {
    const data = JSON.parse(storage.getItem(KEY + seriesId) ?? 'null');
    return data?.version === VERSION ? data.draft : null;
  } catch {
    return null;
  }
}

export function saveDraft(seriesId, draft, storage = globalThis.localStorage) {
  try {
    storage.setItem(KEY + seriesId, JSON.stringify({ version: VERSION, savedAt: new Date().toISOString(), draft }));
  } catch {
    // hết chỗ hoặc bị chặn: bỏ qua, nháp chỉ là tiện ích
  }
}

export function clearDraft(seriesId, storage = globalThis.localStorage) {
  try {
    storage.removeItem(KEY + seriesId);
  } catch {
    // như trên
  }
}
