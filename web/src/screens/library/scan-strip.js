// Dải tiến độ khi server đang đo tập (series-scan) hoặc làm thumbnail (series-thumbs). Ẩn khi không có việc.
import { h } from '../../lib/dom.js';
import { watch } from '../../lib/watch.js';
import { shortPath } from '../../lib/format.js';
import { progress } from '../../components/ui/progress.js';
import { i18nText } from '../../components/ui/text.js';

export function scanStrip(series) {
  const el = h('div.scan-strip', { role: 'status', hidden: true });
  const sync = ({ scan, thumbs }) => {
    const job = scan ?? thumbs;
    el.hidden = !job;
    if (!job) return;
    el.replaceChildren(
      i18nText(scan ? 'series.scanning' : 'series.thumbing', 'span', { class: 'scan-strip__label' }),
      scan?.videoDir ? h('span.scan-strip__path.mono', { title: scan.videoDir }, shortPath(scan.videoDir)) : null,
      job.total ? progress({ value: job.done, max: job.total }) : null,
    );
  };
  sync(series.get());
  watch(series, el, sync);
  return el;
}
