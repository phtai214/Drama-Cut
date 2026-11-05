// Phép so tương quan nặng (hàng chục tỉ phép nhân với cả bộ tập gốc) chạy ngoài luồng chính để server vẫn trả lời.
// Nhận bộ khung tập gốc một lần ('set'), rồi từng video export ('run').
import { parentPort } from 'node:worker_threads';
import { bestMatches, coarse } from './correlate.js';
import { D } from './frames.js';

let S = new Float32Array(0);
let Sc = null;

parentPort.on('message', (msg) => {
  if (msg.type === 'set') {
    S = msg.S;
    Sc = coarse(S);
    return;
  }
  const nO = msg.O.length / D;
  let last = 0;
  const { best, score } = bestMatches(msg.O, S, {
    Sc,
    onRow: (t) => {
      if (t - last >= 32) {
        last = t;
        parentPort.postMessage({ type: 'pct', pct: t / nO });
      }
    },
  });
  parentPort.postMessage({ type: 'done', best, score }, [best.buffer, score.buffer]);
});
