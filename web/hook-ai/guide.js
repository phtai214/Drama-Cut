'use strict';
// What this hook needs as references before a video is made. A reminder only, it never blocks creation.
const guideKinds = ['Nhân vật 1', 'Nhân vật 2', 'Bối cảnh', 'Khung đầu'];
function shotsWith(script, name) {
  if (!name) return '';
  const word = name.toLowerCase(),
    list = script.beats
      .map((b, i) => ((b.action[1] + ' ' + b.camera[1] + ' ' + b.dialogue[1]).toLowerCase().includes(word) ? i + 1 : 0))
      .filter(Boolean);
  return list.length ? 'Shot ' + list.join(', ') : '';
}
function refNeeds(v) {
  const script = sel('script'),
    names = items(),
    pair = framed(v),
    clip = clipRules(lookupModel(v.id, 'video')),
    clips = activeClips(v).length;
  const about = (a) => (a < 2 ? script.cast[a]?.[1] : a === 2 ? script.place?.[1] : script.opening?.[1]) || '';
  const list = (pair ? [3] : [0, 1, 2, 3]).map((a) => {
    const used = pair ? tile(v, 'start') : v.order.includes(a) ? tile(v, a) : {},
      made = imageRef(a),
      own = guideKinds[a] === names[a] || a > 1 ? '' : names[a];
    return {
      act: a,
      kind: guideKinds[a],
      name: own,
      about: about(a),
      where: a < 2 ? shotsWith(script, castName(a) || own) : a === 3 ? 'Shot 1' : 'Cả ' + script.beats.length + ' shot',
      need: a < 3 || pair,
      state: hasPhoto(used) ? 'on' : hasPhoto(made) ? 'ready' : 'missing',
      photo: hasPhoto(used) ? used : made,
    };
  });
  if (pair) {
    const end = tile(v, 'end');
    list.push({
      act: 'end',
      kind: 'Khung cuối',
      about: script.beats.at(-1).match[1],
      where: 'Shot ' + script.beats.length,
      need: true,
      state: hasPhoto(end) ? 'on' : 'missing',
      photo: end,
    });
  } else if (clip.max)
    list.push({
      act: 'clip',
      kind: 'Clip chuyển động',
      about: 'Đoạn phim gốc để model theo đúng động tác hoặc góc máy.',
      where: '',
      need: clip.motion,
      state: clips ? 'on' : 'missing',
      photo: {},
    });
  return list;
}
function guideRow(r) {
  const label = { on: 'Đã gắn', ready: 'Có ảnh, chưa gắn', missing: r.need ? 'Còn thiếu' : 'Tùy chọn' }[r.state];
  const action =
    r.state === 'on'
      ? ''
      : r.act === 'clip'
        ? btn('Thêm clip', 'guide:clip', 'video', 'mini')
        : r.act === 'end'
          ? btn('Thêm ảnh', 'guide:end', 'image-plus', 'mini enabled')
          : r.state === 'ready'
            ? btn('Gắn vào video', 'guide:' + r.act, 'link-2', 'mini enabled')
            : btn('Làm ảnh', 'asset:' + r.act, 'arrow-right', 'mini ' + (r.need ? 'enabled' : ''));
  return (
    '<li class="guideRow ' +
    r.state +
    (r.need ? '' : ' optional') +
    '"><span class="guideThumb">' +
    (hasPhoto(r.photo) ? imageTag(r.photo) : ico(r.act === 'clip' ? 'video' : r.act < 2 ? 'user-round' : 'image')) +
    '</span><div class="grow"><div class="row"><b>' +
    esc(r.kind + (r.name ? ' · ' + r.name : '')) +
    '</b><em>' +
    (r.state === 'on' ? ico('check') : '') +
    label +
    '</em></div><p title="' +
    esc(r.about) +
    '">' +
    esc(r.about) +
    '</p>' +
    (r.where ? '<small>' + r.where + '</small>' : '') +
    '</div>' +
    action +
    '</li>'
  );
}
function guidePanel(v) {
  const needs = refNeeds(v),
    ready = needs.filter((r) => r.state === 'ready'),
    must = needs.filter((r) => r.need),
    done = must.filter((r) => r.state === 'on').length,
    extra = framed(v) ? 0 : v.order.filter((k) => !Number.isInteger(k)).length;
  return (
    '<section class="refGuide"><div class="bar"><div><h2>Ref cần cho hook này</h2><small>' +
    (done === must.length ? 'Đã đủ ref chính' : 'Đã gắn ' + done + ' / ' + must.length + ' ref chính') +
    (extra ? ' · thêm ' + extra + ' ảnh riêng' : '') +
    '</small></div>' +
    (ready.length > 1 ? btn('Gắn cả ' + ready.length + ' ảnh', 'guide:all', 'link-2', 'mini enabled') : '') +
    '</div><ul>' +
    needs.map(guideRow).join('') +
    '</ul></section>'
  );
}
function guideReminder(v) {
  const gaps = refNeeds(v).filter((r) => r.need && r.state !== 'on');
  if (!gaps.length) return '<small class="refReminder done">' + ico('check') + 'Đủ ref nhân vật và bối cảnh</small>';
  return (
    '<button class="refReminder" data-act="openHookImages" title="Xem ref cần cho hook này">' +
    ico('circle-alert') +
    '<span>Chưa gắn ref ' +
    esc(gaps.map((r) => r.name || r.kind.toLowerCase()).join(', ')) +
    '</span><b>Xem</b></button>'
  );
}
function openGuide() {
  modal('Ảnh của Hook ' + num(state.h), guidePanel(draft));
  dialog.classList.add('guideDialog');
  hydrateTiles();
}
function guideAct(a, s) {
  if (a !== 'guide') return false;
  if (s === 'clip' || s === 'end') {
    if (dialog.open) dialog.close();
    if (s === 'clip') $('#clipFiles')?.click();
    else slotDialog(1);
    return true;
  }
  const ids =
    s === 'all'
      ? refNeeds(draft)
          .filter((r) => r.state === 'ready')
          .map((r) => r.act)
      : [+s];
  for (const id of ids) attachRole(id);
  rememberRail();
  const left = guideKinds.length && refNeeds(draft).filter((r) => r.need && r.state !== 'on').length;
  toast(left ? 'Đã gắn ' + ids.length + ' ảnh · Còn thiếu ' + left + ' ref' : 'Đã đủ ref chính cho video');
  return true;
}
