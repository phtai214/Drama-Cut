'use strict';
// Marks GPT or Gemini as in use while it works, and shows the tokens when it finishes.
const aiUsing = [0, 0];
let aiPoll = null;
const countLabel = (n) =>
  n < 1000
    ? String(n)
    : (n / (n < 1e6 ? 1e3 : 1e6)).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + (n < 1e6 ? 'k' : ' triệu');
function paintUsing() {
  for (const i of [0, 1]) $('.energy .c' + i)?.classList.toggle('using', aiUsing[i] > 0);
}
function aiStart(engine) {
  const i = /^GPT/.test(engine) ? 0 : 1;
  let open = true;
  aiUsing[i]++;
  paintUsing();
  // The providers update their quota while a long run is going, so read it more often than usual.
  aiPoll ||= setInterval(readUsage, 20000);
  return (response) => {
    if (!open) return;
    open = false;
    aiUsing[i]--;
    if (!aiUsing.some(Boolean)) {
      clearInterval(aiPoll);
      aiPoll = null;
    }
    paintUsing();
    const used = +(response?.headers?.get?.('X-Hook-Tokens') || 0);
    if (used) flashMeter(i, { text: '−' + countLabel(used) + ' token' });
    setTimeout(readUsage, 300);
    if (logView.tab === 'log' && $('#logTab')) loadLog();
  };
}
const taskHeader = (film, name) => ({
  'X-Hook-Task': encodeURIComponent(JSON.stringify({ film: film || '', name: name || '' })),
});
async function rewriteHook(payload, name, signal) {
  const done = aiStart(payload.engine);
  let response;
  try {
    response = await fetch('/api/hook-ai/rewrite-hook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Hook-Lab': 'studio', ...taskHeader(state.film?.name, name) },
      body: JSON.stringify(payload),
      signal,
    });
    return response;
  } finally {
    done(response);
  }
}
