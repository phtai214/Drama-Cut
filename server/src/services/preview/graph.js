// Lệnh ffmpeg dựng preview 540p của một timeline (hàm thuần, test được không cần ffmpeg).
// Giống cách đã kiểm chứng trong skill: lấy đúng frame nguồn [fa, fb), phát theo fps sequence (Interpret, kèm atempo),
// clip realtime (50/60 fps) giữ thời gian thật; loại C chèn màn đen ai_len giây; sub burn bằng libass từ SRT của builder.
export const W = 540;
export const H = 960;
const AR = 48000;
const fmt = (x) => Number(x.toFixed(6)).toString();
// SRT đặt ở thư mục tạm tên ASCII do mình tạo: filtergraph không phải thoát emoji, ':' hay dấu nháy (Jared's)
const SAFE_PATH = /^[\w./-]+$/;

// Kiểu chữ sub: chữ trắng viền đen như sub giao cho team (Premiere caption), cỡ theo khung 540×960
export const SUB_STYLE = 'FontName=Helvetica Neue,FontSize=13,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=1.2,Shadow=0,MarginV=60,Alignment=2';

// segments: [{ file, fa, fb, cfps, realtime }] theo thứ tự record; fps: fps sequence (số thực)
export function previewArgs({ segments, leadIn = 0, fps, srtFile, out, hwaccel = process.platform === 'darwin' }) {
  const args = ['-hide_banner', '-nostats', '-v', 'error', '-filter_threads', '2', '-threads', '2'];
  const chains = [];
  const pads = [];
  let input = 0;
  const fit = `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p`;
  const audioFmt = `aformat=sample_rates=${AR}:channel_layouts=stereo`;

  if (leadIn > 0) {
    args.push('-f', 'lavfi', '-i', `color=c=0x111827:s=${W}x${H}:r=${fmt(fps)}:d=${fmt(leadIn)}`);
    args.push('-f', 'lavfi', '-i', `anullsrc=r=${AR}:cl=stereo`);
    chains.push(`[${input}:v]format=yuv420p,setsar=1[v${pads.length}]`);
    chains.push(`[${input + 1}:a]atrim=duration=${fmt(leadIn)}[a${pads.length}]`);
    pads.push(pads.length);
    input += 2;
  }

  for (const s of segments) {
    const n = s.fb - s.fa;
    // Seek chính xác: frame có pts < ss bị bỏ, lùi nửa frame để frame fa chắc chắn là frame đầu
    const ss = Math.max(0, (s.fa - 0.5) / s.cfps);
    if (hwaccel) args.push('-hwaccel', 'videotoolbox');
    args.push('-ss', fmt(ss), '-i', s.file);
    const k = pads.length;
    const srcDur = n / s.cfps;
    if (s.realtime) {
      // Thời gian thật: đổi fps về sequence, độ dài record = round(n * fps / cfps) frame như builder
      const rn = Math.round((n * fps) / s.cfps);
      chains.push(`[${input}:v]trim=end_frame=${n},setpts=PTS-STARTPTS,fps=${fmt(fps)},trim=end_frame=${rn},setpts=N/(${fmt(fps)}*TB),${fit}[v${k}]`);
      chains.push(`[${input}:a]atrim=duration=${fmt(srcDur)},asetpts=PTS-STARTPTS,${audioFmt},apad=whole_dur=${fmt(rn / fps)},atrim=duration=${fmt(rn / fps)}[a${k}]`);
    } else {
      // Interpret: mỗi frame nguồn = 1 frame sequence, tiếng kéo theo tỉ lệ cfps/fps
      const tempo = s.cfps / fps;
      const atempo = Math.abs(tempo - 1) > 1e-6 ? `,atempo=${fmt(1 / tempo)}` : '';
      chains.push(`[${input}:v]trim=end_frame=${n},setpts=N/(${fmt(fps)}*TB),${fit}[v${k}]`);
      chains.push(`[${input}:a]atrim=duration=${fmt(srcDur)},asetpts=PTS-STARTPTS${atempo},${audioFmt},apad=whole_dur=${fmt(n / fps)},atrim=duration=${fmt(n / fps)}[a${k}]`);
    }
    pads.push(k);
    input += 1;
  }

  const concatIn = pads.map((k) => `[v${k}][a${k}]`).join('');
  chains.push(`${concatIn}concat=n=${pads.length}:v=1:a=1[vc][ac]`);
  if (!SAFE_PATH.test(srtFile)) throw new Error(`preview srt path must be plain ASCII: ${srtFile}`);
  chains.push(`[vc]subtitles=filename='${srtFile}':force_style='${SUB_STYLE}'[vo]`);

  args.push('-filter_complex', chains.join(';'), '-map', '[vo]', '-map', '[ac]');
  args.push('-r', fmt(fps), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30', '-pix_fmt', 'yuv420p');
  args.push('-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', '-progress', 'pipe:1', '-y', out);
  return args;
}
