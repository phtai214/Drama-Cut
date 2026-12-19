// Bước 1 · phần trên: folder video, nguồn phụ đề (SRT / sub cứng, F20), folder SRT (chọn bằng hộp thoại macOS),
// tên phim + mã + Original/Supplied.
// Sửa tên/mã/loại lưu ngay khi rời ô (PUT /api/series/:id).
import { h } from '../../lib/dom.js';
import { shortPath } from '../../lib/format.js';
import { button } from '../../components/ui/button.js';
import { field } from '../../components/ui/field.js';
import { segmented } from '../../components/ui/segmented.js';
import { i18nText } from '../../components/ui/text.js';
import { toast } from '../../components/ui/toast.js';
import { failToast } from '../library/series-actions.js';

const CODE_RE = /^[A-Z0-9]{1,8}$/;

function folderRow({ labelKey, path, placeholderKey, actions }) {
  return h('div.src-row', {}, [
    i18nText(labelKey, 'span', { class: 'src-row__label' }),
    path ? h('span.src-row__path.mono', { title: path }, shortPath(path)) : i18nText(placeholderKey, 'span', { class: 'src-row__path is-empty' }),
    h('div.src-row__actions', {}, actions),
  ]);
}

// F20: phim sub cứng (chữ in sẵn trong hình) không cần SRT: tool đọc sub bằng OCR. Quét phim tự đoán từ vài khung,
// editor đổi tay ở đây. Dòng gợi ý cho biết số khung thấy chữ để editor tin (hoặc không tin) lựa chọn tự động.
function subSourceRow(series, on) {
  const value = series.subSource ?? 'srt';
  const guess = series.subGuess;
  const hint = guess?.samples
    ? i18nText(guess.burned ? 'wizard.subSource.guessBurned' : 'wizard.subSource.guessSrt', 'span', { class: 'src-row__hint' }, { hits: guess.hits, samples: guess.samples })
    : null;
  const seg = segmented({
    size: 'sm', value,
    options: [{ value: 'srt', labelKey: 'wizard.subSource.srt' }, { value: 'burned', labelKey: 'wizard.subSource.burned' }],
    onChange: (v) => on.setSubSource(v),
  });
  return h('div.src-row.src-row--subs', {}, [
    i18nText('wizard.subSource.label', 'span', { class: 'src-row__label' }),
    h('div.src-row__subs', {}, [seg, hint]),
    h('div.src-row__actions'),
  ]);
}

// on: { pickVideo, pickSrt, rescan, saveMeta, setSubSource }
export function sourcePanel(series, on) {
  const burned = series.subSource === 'burned';
  const folders = h('div.src-folders', {}, [
    folderRow({
      labelKey: 'wizard.videoFolder', path: series.videoDir, placeholderKey: 'wizard.videoFolderEmpty',
      actions: [button({ labelKey: 'wizard.change', icon: 'FolderOpen', size: 'sm', onClick: (e) => on.pickVideo(e.currentTarget) })],
    }),
    subSourceRow(series, on),
    burned ? null : folderRow({
      labelKey: 'wizard.srtFolder', path: series.srtDir, placeholderKey: 'wizard.srtFolderEmpty',
      actions: [
        button({ labelKey: 'wizard.change', icon: 'FolderOpen', size: 'sm', onClick: (e) => on.pickSrt(e.currentTarget) }),
        button({ labelKey: 'library.rescan', icon: 'RefreshCw', size: 'sm', variant: 'ghost', onClick: (e) => on.rescan(e.currentTarget) }),
      ],
    }),
  ]);

  const save = (patch) => on.saveMeta(patch).then(() => toast({ messageKey: 'wizard.saved', tone: 'ok', duration: 2000 }), failToast);
  const title = field({ labelKey: 'wizard.title', value: series.title, maxlength: 200, onchange: (e) => e.target.value.trim() && save({ title: e.target.value.trim() }) });
  const code = field({
    labelKey: 'wizard.code', value: series.code, hintKey: 'wizard.codeHint', maxlength: 8, class: 'mono',
    onchange: (e) => {
      const v = e.target.value.trim().toUpperCase();
      e.target.value = v;
      if (CODE_RE.test(v)) save({ code: v });
      else toast({ messageKey: 'wizard.codeInvalid', tone: 'warn' });
    },
  });
  const kind = segmented({
    labelKey: 'wizard.kind', value: series.kind,
    options: [{ value: 'original', labelKey: 'series.kind.original' }, { value: 'supplied', labelKey: 'series.kind.supplied' }],
    onChange: (v) => save({ kind: v }),
  });

  return h('section.src', {}, [
    folders,
    h('div.src-meta', {}, [h('div.src-meta__title', {}, title), h('div.src-meta__code', {}, code), h('div.src-meta__kind', {}, kind)]),
  ]);
}
