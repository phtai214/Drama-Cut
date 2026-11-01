// EDL CMX3600 một track B, port từ engine-reference/build_cuts.py. Premiere cần CRLF.
import path from 'node:path';
import { tc } from './timecode.js';

// os.path.splitext(c)[0] của Python
export function stem(file) {
  const ext = path.extname(file);
  return ext ? file.slice(0, -ext.length) : file;
}

export const edlHeader = (name) => [`TITLE: ${name}`, 'FCM: NON-DROP FRAME', ''];

// Một event: số thứ tự, reel (8 ký tự đầu tên file), source IN/OUT theo frame clip, record IN/OUT theo frame sequence
export function edlEvent(i, clip, { fa, fb, rec, n }, nb) {
  const chars = Array.from(stem(clip)).slice(0, 8);
  const reel = chars.join('') + ' '.repeat(8 - chars.length);
  return [
    `${String(i).padStart(3, '0')}  ${reel} B     C        ${tc(fa, nb)} ${tc(fb, nb)} ${tc(rec, nb)} ${tc(rec + n, nb)}`,
    `* FROM CLIP NAME: ${clip}`,
    '',
  ];
}

export const edlText = (lines) => lines.join('\r\n');
