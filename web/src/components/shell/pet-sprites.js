// 12 pet theo 12 cung hoàng đạo, pixel-art tự vẽ cho DramaCut (không dùng tài sản có bản quyền).
// Mỗi pet = thân chung 16×14 ô + lớp đặc trưng của cung (sừng, càng, bờm…) vẽ đè lên. Hai frame bước chân.
// Mã ô: . trống · o viền · b thân · w trắng · e mắt · p hồng brand · a xanh brand · y màu riêng của cung.

const BODY = [
  '................',
  '................',
  '................',
  '................',
  '....oooooooo....',
  '...obbbbbbbbo...',
  '..obbbbbbbbbbo..',
  '..obwebbbbwebo..',
  '..obeebbbbeebo..',
  '..obpbbbbbbpbo..',
  '..obbbbbbbbbbo..',
  '...obbbbbbbbo...',
];
const STEP_A = ['...oob....boo...', '...oo......oo...'];
const STEP_B = ['....oob..boo....', '....oo....oo....'];

const MARKS = {
  aries: { // cừu: sừng cuộn hai bên, thân len trắng
    body: '#F4F1EA', y: '#C9A27A',
    rows: { 3: '..yy........yy..', 4: '.yooy......yooy.', 5: '.y..y......y..y.', 6: '..yy........yy..' },
  },
  taurus: { // bò: sừng cong lên
    body: '#9A6B4F', y: '#F2E6C9',
    rows: { 1: '.y............y.', 2: '.yy..........yy.', 3: '..yy........yy..' },
  },
  gemini: { // song tử: em sinh đôi ngồi trên đầu
    body: '#F2C14E', y: '#F2C14E',
    rows: { 0: '......oooo......', 1: '.....oyyyyo.....', 2: '.....oeyyeo.....', 3: '......oooo......' },
  },
  cancer: { // cua: hai càng giơ lên
    body: '#E8775C', y: '#E8775C',
    rows: { 4: 'oo............oo', 5: 'oyo..........oyo', 6: '.oyo........oyo.', 7: '..o..........o..' },
  },
  leo: { // sư tử: bờm quanh mặt
    body: '#F0B44C', y: '#B5652B',
    rows: { 3: '...yyyyyyyyyy...', 4: '..y..........y..', 5: '.y............y.', 6: '.y............y.', 7: '.y............y.', 8: '.y............y.', 9: '.y............y.', 10: '..y..........y..', 11: '..yy........yy..' },
  },
  virgo: { // xử nữ: vòng hoa trên đầu
    body: '#C9B6E8', y: '#F7D774',
    rows: { 2: '....p..y..p.....', 3: '...pyp.yp.pyp...' },
  },
  libra: { // thiên bình: mèo đội cán cân
    body: '#8FD3C7', y: '#E2B04A',
    rows: { 0: '.......yy.......', 1: '..yyyyyyyyyyyy..', 2: '..y..........y..', 3: '.yyyo......oyyy.' },
  },
  scorpio: { // bọ cạp: đuôi cong qua lưng, ngòi hồng
    body: '#6B5B95', y: '#6B5B95',
    rows: { 0: '.........pp.....', 1: '.........op.....', 2: '..........o.....', 3: '..........oo....' },
  },
  sagittarius: { // nhân mã: cung tên bên phải
    body: '#4FA36B', y: '#C98B4A',
    rows: { 4: '..............y.', 5: '...............y', 6: '............ppay', 7: '...............y', 8: '..............y.' },
  },
  capricorn: { // ma kết: sừng dê dài ngả sau + râu
    body: '#A8A39A', y: '#5E5246',
    rows: { 0: '..y..........y..', 1: '..yy........yy..', 2: '...yy......yy...', 3: '....y......y....', 11: '.......yy.......' },
  },
  aquarius: { // bảo bình: giọt nước xanh brand trên đầu
    body: '#5BB8C9', y: '#5BB8C9',
    rows: { 0: '.......a........', 1: '......aaa.......', 2: '......awa.......', 3: '.......a........' },
  },
  pisces: { // song ngư: vây lưng + vây hai bên
    body: '#3E8ED0', y: '#D83995',
    rows: { 2: '......yyyy......', 3: '.....yyyyyy.....', 7: 'yy............yy', 8: '.yy..........yy.' },
  },
};

export const PET_SIGNS = Object.keys(MARKS);
export const PET_COLS = 16;
export const PET_ROWS = 14;

// Ghép thân + chân + lớp đặc trưng thành lưới 14 dòng (hàm thuần, test được)
export function petGrid(sign, frame = 0) {
  const mark = MARKS[sign];
  if (!mark) throw new Error(`Không có pet: ${sign}`);
  const rows = [...BODY, ...(frame ? STEP_B : STEP_A)];
  return rows.map((row, r) => {
    const over = mark.rows[r];
    if (!over) return row;
    return [...row].map((c, i) => (over[i] && over[i] !== '.' ? over[i] : c)).join('');
  });
}

const INK = { o: '#1F2433', e: '#1F2433', w: '#FFFFFF', p: '#D83995', a: '#0297DE' };

// SVG hai frame (frame 2 dịch xuống 1 ô để có nhịp nhún); CSS đổi frame bằng animation steps
export function petSvg(sign) {
  const mark = MARKS[sign];
  const color = (c) => (c === 'b' ? mark.body : c === 'y' ? mark.y : INK[c]);
  const frame = (f) => petGrid(sign, f).flatMap((row, r) => [...row].map((c, x) => (c === '.' ? '' : `<rect x="${x}" y="${r + f}" width="1" height="1" fill="${color(c)}"/>`))).join('');
  return `<svg class="pet__svg" viewBox="0 0 ${PET_COLS} ${PET_ROWS + 1}" shape-rendering="crispEdges" aria-hidden="true">`
    + `<g class="pet__f0">${frame(0)}</g><g class="pet__f1">${frame(1)}</g></svg>`;
}
