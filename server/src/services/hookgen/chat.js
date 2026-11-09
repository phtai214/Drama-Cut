// Lượt chat với Claude trong Xưởng hook AI (F16): resume session Claude của hook, chữ chạy dần qua SSE
// (hookgen:delta), phương án Claude đề xuất thành thẻ chọn được. Lỗi (JSON sai, hết giờ, chưa đăng nhập) ghi thành
// tin nhắn lỗi, session và lịch sử vẫn nguyên. Mỗi hook chỉ một lượt chat cùng lúc.
import { HttpError } from '../../http-error.js';
import { MODELS, EFFORTS } from '../jobs/claude-tasks.js';
import { chatPrompt, SYSTEM_PROMPT } from './prompts.js';
import { parseChatReply } from './reply.js';

const CHAT_TIMEOUT_MS = 5 * 60_000;
const CHAT_TURNS = 8;
const MAX_TEXT = 4000;
let seq = 0;
const msgId = () => `m${Date.now().toString(36)}${(seq++).toString(36)}`;

// stream_event (--include-partial-messages) → đoạn chữ mới, chỉ phần trước khối ```json (không lộ JSON cho user)
export function deltaOf(msg) {
  const ev = msg?.type === 'stream_event' ? msg.event : null;
  return ev?.type === 'content_block_delta' && ev.delta?.type === 'text_delta' ? ev.delta.text : null;
}

export function createChat({ runner, store, hub, castOf, cwdOf }) {
  const running = new Map();

  async function send({ job, hook }, { text, model, effort }) {
    const body = String(text ?? '').trim().slice(0, MAX_TEXT);
    if (!body) throw new HttpError(400, 'VALIDATION', 'Message is empty');
    if (!MODELS.includes(model) || !EFFORTS.includes(effort)) throw new HttpError(400, 'VALIDATION', 'Unknown model or effort');
    const key = `${job.jobId}/${hook.hookId}`;
    if (running.has(key)) throw new HttpError(409, 'CHAT_BUSY', 'Claude is still answering');

    const userMsg = { id: msgId(), role: 'user', text: body, at: new Date().toISOString() };
    const session = await store.update(job, hook, (s) => {
      s.messages.push(userMsg);
      s.claude = { ...s.claude, model, effort };
    });
    const replyId = msgId();
    const ctl = new AbortController();
    running.set(key, ctl);
    hub.broadcast('hookgen:chat', { jobId: job.jobId, hookId: hook.hookId, state: 'thinking', replyId });

    (async () => {
      let shown = '';
      try {
        const cast = await castOf(job, hook);
        const { result, sessionId } = await runner.run({
          prompt: chatPrompt({ hook, cast, text: body, first: !session.claude.sessionId }),
          cacheDir: cwdOf(job),
          resume: session.claude.sessionId,
          systemPrompt: SYSTEM_PROMPT,
          model, effort, partial: true, maxTurns: CHAT_TURNS, timeoutMs: CHAT_TIMEOUT_MS, signal: ctl.signal,
          onMessage: (m) => {
            const d = deltaOf(m);
            if (d == null || shown.includes('```')) return;
            const cut = (shown + d).split('```')[0];
            const add = cut.slice(shown.length);
            shown = shown + d;
            if (add) hub.broadcast('hookgen:delta', { jobId: job.jobId, hookId: hook.hookId, replyId, text: add });
          },
        });
        if (!result.ok) throw new HttpError(502, 'CLAUDE_FAILED', result.text.slice(0, 300) || 'Claude failed');
        const s = await store.update(job, hook, (st) => {
          const parsed = parseChatReply(result.text, { nextIndex: st.options.filter((o) => o.from === 'claude').length + 1 });
          st.options.push(...parsed.options);
          st.messages.push({ id: replyId, role: 'assistant', text: parsed.reply, at: new Date().toISOString(), options: parsed.options.map((o) => o.id), model, effort });
          st.claude.sessionId = sessionId ?? st.claude.sessionId;
          if (st.stage === 'idea') st.stage = 'options';
        });
        hub.broadcast('hookgen:chat', { jobId: job.jobId, hookId: hook.hookId, state: 'done', replyId, session: s });
      } catch (err) {
        const reason = err.name === 'AbortError' ? 'canceled' : err.code ?? 'CLAUDE_FAILED';
        const s = await store.update(job, hook, (st) => {
          st.messages.push({ id: replyId, role: 'assistant', text: '', error: reason, at: new Date().toISOString(), model, effort });
        }).catch(() => null);
        hub.broadcast('hookgen:chat', { jobId: job.jobId, hookId: hook.hookId, state: 'error', replyId, error: reason, detail: err.message?.slice(0, 300) ?? null, session: s });
      } finally {
        running.delete(key);
      }
    })();

    return { replyId, session };
  }

  function cancel({ job, hook }) {
    running.get(`${job.jobId}/${hook.hookId}`)?.abort();
    return { ok: true };
  }

  return { send, cancel, busy: (job, hook) => running.has(`${job.jobId}/${hook.hookId}`) };
}
