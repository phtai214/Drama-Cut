// Job xong (plan đạt, đã build) thì tự xuất XML + SRT ra thư mục output dễ thấy (mặc định ~/Downloads/claude_output/
// <MÃ>_BatchNN), như bấm Xuất trong Studio: editor không phải đi tìm bản nháp trong .dramacut/jobs/…/build.
// Không bao giờ ghi đè: thư mục đã có thì ghi vào _2, _3… Job đã xuất rồi (state.exported) thì bỏ qua.
// Xuất không được (plan có lỗi chặn, thiếu bản dịch sub…) thì ghi lý do vào state để Hàng đợi nhắc bấm Xuất tay.
// Định dạng dựng thật sự đã ghi (phim sub cứng F20 chỉ có XML) để toast báo đúng
const TIMELINE_EXT = ['xml', 'edl', 'srt'];
const formatsOf = (files = []) => TIMELINE_EXT.filter((ext) => files.some((f) => f.toLowerCase().endsWith(`.${ext}`))).map((e) => e.toUpperCase()).join(' + ');

export function createAutoExport({ exporter, queue, hub }) {
  return async function autoExport(state) {
    if (state.status !== 'done' || state.exported) return;
    const { jobId } = state;
    try {
      const r = await exporter.run(jobId, { newFolder: true });
      await queue.setExported(jobId, { dir: r.dir, at: r.at, auto: true });
      hub.broadcast('job-exported', { jobId, dir: r.dir, formats: formatsOf(r.files) });
    } catch (err) {
      await queue.setExported(jobId, { dir: null, at: new Date().toISOString(), auto: true, error: err.code ?? 'EXPORT_FAILED' });
      hub.broadcast('job-exported', { jobId, dir: null, error: err.code ?? 'EXPORT_FAILED' });
    }
  };
}
