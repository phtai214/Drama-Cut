#!/usr/bin/env python3
"""drama-ua-cut builder: plan.json -> per-output Premiere XML (FCP7 xmeml v4) + re-timed, re-wrapped SRT + CutPlan.md + Report.csv
plan.json = {
 "show": "GD", "fps": [24,1], "outdir": "out",
 "srcdir": "/Users/<user>/Videos/GD",                  # ABSOLUTE folder of episode videos on the editor's Mac (for <pathurl>)
 "width": 1080, "height": 1920,                       # optional
 "edl": false,                                        # optional: also write legacy CMX3600 .edl
 "sub": {"max_chars": 32, "single_line": false},      # optional; no-orphan wrapping is always on
 "timer": true,                                       # adds "+ Time" to scenario strings
 "afade": 0,                                          # optional: audio crossfade frames at every cut (default 0 = off, untested in Premiere)
 "clips": {"1.mp4": {"srt": "subs/1.srt", "dur": 87.40, "frames": 2096, "label": "E1", "fps": [24000,1001]}, ...},  # frames = ffprobe -count_packets; add "realtime": true for 50/60fps clips (no interpret)
 "bodies": {"B1": [["1.mp4", 12.90, 23.48], ...], "B2": [...], "B3": [...]},  # one body per hook type: B1=A, B2=B, B3=C
 "outputs": [
   {"name": "GD_V7_E1-5", "type": "A", "body": "B1",
    "hook": {"segments": [["3.mp4", 112.8, 126.3]], "desc": "Payoff E3: Victoria xé áo"},  # A/B: hook cut from episodes
    "cliff": "...", "notes": ["..."]},
   {"name": "GD_V8_E2-6", "type": "C", "body": "B3",
    "hook": {"ai_len": 8, "desc": "AI hook: ..."}}                                           # C: leaves an empty lead-in gap
 ]}
Times are source seconds. Per-clip "fps" for mixed-fps footage (source frames use clip fps; record uses sequence
fps -> user must Interpret Footage those clips to the sequence fps in Premiere).
Legacy plans with "segments" directly on an output (no bodies/type) still work.
Prints durations + warnings (CLIPPED = cue cut mid-line by an edit)."""
import json, math, re, sys, os, csv, uuid, urllib.parse
from xml.sax.saxutils import escape
P = json.load(open(sys.argv[1])); FPS = P["fps"][0] / P["fps"][1]
NB = round(FPS)
out = P.get("outdir", "out"); os.makedirs(out, exist_ok=True)
SUB = {"max_chars": 32, "single_line": False, **P.get("sub", {})}
fr = lambda t, f=None: round(t * (f or FPS))
cfps = lambda c: (lambda v: v[0]/v[1] if v else FPS)(P["clips"][c].get("fps"))
lab = lambda c: P["clips"][c].get("label") or os.path.splitext(c)[0]
def tc(f): return "%02d:%02d:%02d:%02d" % (f // (NB*3600), f // (NB*60) % 60, f // NB % 60, f % NB)
def hms(s): return f"{int(s//60)}:{s%60:05.2f}"
def srt_t(s):
    h, m, r = s.strip().split(":"); s2, ms = r.replace(".", ",").split(",")
    return int(h)*3600 + int(m)*60 + int(s2) + int(ms)/1000
def fmt(t):
    ms = int(round(max(t, 0)*1000)); return "%02d:%02d:%02d,%03d" % (ms//3600000, ms//60000 % 60, ms//1000 % 60, ms % 1000)
def parse(p):
    cues = []
    for b in re.split(r"\n\s*\n", open(p, encoding="utf-8-sig").read().replace("\r", "").strip()):
        L = b.split("\n"); i = next((k for k, l in enumerate(L) if "-->" in l), None)
        if i is None: continue
        a, z = L[i].split("-->"); cues.append((srt_t(a), srt_t(z), " ".join(x.strip() for x in L[i+1:] if x.strip())))
    return cues

# ---------- subtitle wrapping: never leave a 1-word line ----------
PUNCT = re.compile(r"[.,!?;:…—–-]$")
WEAK = {"a","an","the","to","of","on","in","at","and","or","but","my","your","his","her","our","their","for","with","from","by","is","are","was","i","you","we","this","that"}
def two_lines(words, mx):
    """best 2-line split, each line >=2 words and <=mx chars; prefer balanced + break after punctuation."""
    best = None
    for i in range(2, len(words) - 1):
        a, b = " ".join(words[:i]), " ".join(words[i:])
        if len(a) > mx or len(b) > mx: continue
        score = abs(len(a) - len(b)) - (6 if PUNCT.search(words[i-1]) else 0) + (5 if words[i-1].lower() in WEAK else 0)
        if best is None or score < best[0]: best = (score, [a, b])
    return best[1] if best else None
def chunks(words, limit):
    """split words into chunks <= limit chars, each >=2 words (when possible), preferring punctuation breaks."""
    res, cur = [], []
    for w in words:
        if cur and len(" ".join(cur + [w])) > limit:
            # back up to last punctuation inside cur if it keeps >=2 words on both sides
            k = max((j for j in range(2, len(cur)) if PUNCT.search(cur[j-1])), default=None)
            if k and len(cur) - k >= 1: res.append(cur[:k]); cur = cur[k:]
            else: res.append(cur); cur = []
        cur.append(w)
    if cur: res.append(cur)
    for j in range(len(res) - 1, 0, -1):          # fix 1-word chunks by borrowing from neighbour
        if len(res[j]) == 1 and len(res[j-1]) > 2: res[j].insert(0, res[j-1].pop())
        elif len(res[j]) == 1: res[j-1] += res.pop(j)
    if len(res) > 1 and len(res[0]) == 1: res[1] = res[0] + res[1]; res.pop(0)
    return res
def wrap_cue(x, y, text):
    """return list of (start, end, text_with_newlines)"""
    mx = SUB["max_chars"]; words = text.split()
    if not words: return []
    if len(text) <= mx or len(words) < 4: return [(x, y, text)]
    if not SUB["single_line"]:
        tl = two_lines(words, mx)
        if tl: return [(x, y, "\n".join(tl))]
    parts = chunks(words, mx if SUB["single_line"] else 2 * mx)
    tot = sum(len(" ".join(p)) for p in parts); res = []; t = x
    for p in parts:
        s = " ".join(p); d = (y - x) * len(s) / tot
        if not SUB["single_line"] and len(s) > mx: s = "\n".join(two_lines(p, mx) or [s])
        res.append((t, t + d, s)); t += d
    return res

if not P.get("srcdir"): sys.exit("plan.srcdir (absolute video folder on the Mac) is required for XML")
if any(ord(ch) > 127 for ch in P["srcdir"] + P.get("outdir", "")): print("WARNING: srcdir/outdir has emoji/non-ASCII chars - Premiere XML import may fail; prefer ~/Downloads/claude_output")
CUES = {c: parse(v["srt"]) for c, v in P["clips"].items() if v.get("srt")}
def merge(segs):
    m = []
    for c, a, b in segs:
        if m and m[-1][0] == c and abs(m[-1][2] - a) < 1e-6: m[-1][2] = b
        else: m.append([c, a, b])
    return m

# ---------- Premiere XML (FCP7 xmeml v4, same layout as Premiere's own export) ----------
XW, XH = P.get("width", 1080), P.get("height", 1920)
def xrate(f): return f"<rate><timebase>{round(f)}</timebase><ntsc>{'TRUE' if abs(f-round(f))>0.001 else 'FALSE'}</ntsc></rate>"
def xtc(f): return f"<timecode>{xrate(f)}<string>00:00:00:00</string><frame>0</frame><displayformat>NDF</displayformat></timecode>"
def xurl(c): return "file://localhost" + urllib.parse.quote(os.path.join(P["srcdir"], c), safe="/")
def nframes(c):
    v = P["clips"][c]; return v.get("frames") or round(v["dur"] * cfps(c))
XHEAD = '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="4">\n'
# Optional audio crossfade at every cut (plan "afade", sequence frames, default 0 = off): no "pop" between segments.
# Off by default: Premiere placed audio wrongly next to the -1 start/end on the first real export (SWH 12/11/2026).
# Centered on the cut, so each side needs handle media: skipped at file edges / when a segment is shorter.
AF = P.get("afade", 0); AF_IN, AF_OUT = AF // 2, AF - AF // 2
def afades(ms):
    """indexes n (1-based) of segments followed by a crossfade into segment n+1"""
    if AF <= 0: return set()
    res = set()
    for n in range(1, len(ms)):
        (c, s, e), (c2, s2, e2) = ms[n - 1], ms[n]
        f, f2 = cfps(c), cfps(c2)
        d, d2 = round((fr(e, f) - fr(s, f)) * FPS / f), round((fr(e2, f2) - fr(s2, f2)) * FPS / f2)
        tail = nframes(c) - fr(e, f) >= math.ceil(AF_OUT * f / FPS)   # source handle after the outgoing OUT
        head = fr(s2, f2) >= math.ceil(AF_IN * f2 / FPS)              # source handle before the incoming IN
        if tail and head and d >= AF and d2 >= AF: res.add(n)
    return res
def xfade(at):
    return (f'<transitionitem>{xrate(FPS)}<start>{at - AF_IN}</start><end>{at + AF_OUT}</end><alignment>center</alignment>'
            '<effect><name>Cross Fade (+3dB)</name><effectid>KGAudioTransCrossFade3dB</effectid><effecttype>transition</effecttype>'
            '<mediatype>audio</mediatype></effect></transitionitem>')
def xstate(batch=False): return {"seq": 0, "seen": set(), "fid": {}, "batch": batch}   # batch: ids unique across the whole file
def seq_xml(name, segs, lead_in, xs):
    xs["seq"] += 1; q = xs["seq"]; cid = (lambda p, n: f"{p}-{q}-{n}") if xs["batch"] else (lambda p, n: f"{p}-{n}")
    rec = round(lead_in * FPS); V, A1, A2, seen, fid = [], [], [], xs["seen"], xs["fid"]
    ms = merge(segs); fades = afades(ms)
    for n, (c, s, e) in enumerate(ms, 1):
        f = cfps(c); i, o = fr(s, f), fr(e, f); d = round((o - i) * FPS / f)
        # Premiere reads clipitem in/out in the SEQUENCE timebase (SWH 12/11/2026: 24 fps clip in a 60 fps sequence opened
        # at 1428/60 s instead of 1428/24 s). Realtime clips: write in/out/rate/duration in sequence frames.
        # Interpreted clips (23.976 vs 24) keep source frames: after Interpret Footage source frame k = sequence frame k.
        if P["clips"][c].get("realtime"): ci = round(i * FPS / f); co, cr, cdur = ci + d, FPS, round(nframes(c) * FPS / f)
        else: ci, co, cr, cdur = i, o, f, nframes(c)
        fid.setdefault(c, f"file-{len(fid)+1}"); k = fid[c]
        if k in seen: fe = f'<file id="{k}"/>'
        else:
            seen.add(k)
            fe = (f'<file id="{k}"><name>{escape(c)}</name><pathurl>{xurl(c)}</pathurl>{xrate(f)}<duration>{nframes(c)}</duration>{xtc(f)}'
                  f'<media><video><samplecharacteristics>{xrate(f)}<width>{XW}</width><height>{XH}</height><anamorphic>FALSE</anamorphic>'
                  f'<pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance></samplecharacteristics></video>'
                  f'<audio><samplecharacteristics><depth>16</depth><samplerate>{P.get("samplerate", 44100)}</samplerate></samplecharacteristics><channelcount>2</channelcount></audio></media></file>')
        item = lambda st, en: (f'<masterclipid>masterclip-{k[5:]}</masterclipid><name>{escape(c)}</name><enabled>TRUE</enabled><duration>{cdur}</duration>{xrate(cr)}'
                               f'<start>{st}</start><end>{en}</end><in>{ci}</in><out>{co}</out>')
        base = item(rec, rec + d)
        lk = "".join(f'<link><linkclipref>{cid(p, n)}</linkclipref><mediatype>{mt}</mediatype><trackindex>{ti}</trackindex><clipindex>{n}</clipindex>'
                     + ('<groupindex>1</groupindex>' if mt == 'audio' else '') + '</link>'
                     for p, mt, ti in (("clipitem-v", "video", 1), ("clipitem-a1", "audio", 1), ("clipitem-a2", "audio", 2)))
        V.append(f'<clipitem id="{cid("clipitem-v", n)}">{base}<alphatype>none</alphatype>{fe}{lk}</clipitem>')
        # audio next to a crossfade: start/end = -1 (FCP7 xmeml: the transition defines that edge)
        abase = item(-1 if n - 1 in fades else rec, -1 if n in fades else rec + d)
        for ch, L in ((1, A1), (2, A2)):
            if n - 1 in fades: L.append(xfade(rec))
            L.append(f'<clipitem id="{cid(f"clipitem-a{ch}", n)}" premiereChannelType="mono">{abase}<file id="{k}"/>'
                     f'<sourcetrack><mediatype>audio</mediatype><trackindex>{ch}</trackindex></sourcetrack>{lk}</clipitem>')
        rec += d
    sr = xrate(FPS)
    trk = lambda items, extra="": f'<track{extra}>{"".join(items)}<enabled>TRUE</enabled><locked>FALSE</locked></track>'
    st = lambda i: f' PannerIsInverted="true" premiereTrackType="Stereo" currentExplodedTrackIndex="{i}" totalExplodedTrackCount="2"'
    return (f'<sequence id="sequence-{q}"><uuid>{uuid.uuid4()}</uuid><duration>{rec}</duration>{sr}<name>{escape(name)}</name>'
         f'<media><video><format><samplecharacteristics>{sr}<codec><name>Apple ProRes 422</name></codec><width>{XW}</width><height>{XH}</height>'
         f'<anamorphic>FALSE</anamorphic><pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance><colordepth>24</colordepth>'
         f'</samplecharacteristics></format>{trk(V)}</video>'
         f'<audio><numOutputChannels>2</numOutputChannels><format><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics></format>'
         f'<outputs><group><index>1</index><numchannels>1</numchannels><downmix>0</downmix><channel><index>1</index></channel></group>'
         f'<group><index>2</index><numchannels>1</numchannels><downmix>0</downmix><channel><index>2</index></channel></group></outputs>'
            f'{trk(A1, st(0))}{trk(A2, st(1))}</audio></media>{xtc(FPS)}</sequence>')
def write_xml(name, segs, lead_in, od):
    open(f"{od}/{name}.xml", "w", encoding="utf-8").write(XHEAD + seq_xml(name, segs, lead_in, xstate()) + "\n</xmeml>\n")
def write_batch_xml(groups):
    """one file for the whole batch: a bin per body (body master + its creatives), loose sequences after"""
    xs = xstate(True); kids = ""
    for bin_name, tls in groups:
        seqs = "".join(seq_xml(n, sg, ld, xs) for n, sg, ld in tls)
        kids += f'<bin><name>{escape(bin_name)}</name><children>{seqs}</children></bin>' if bin_name else seqs
    open(f"{out}/{P['show']}_All.xml", "w", encoding="utf-8").write(
        XHEAD + f'<project><name>{escape(P["show"])}_All</name><children>{kids}</children></project>\n</xmeml>\n')
def build(name, segs, lead_in=0.0):
    """write XML (+EDL if plan.edl) + SRT for one timeline; lead_in = empty seconds at start (AI hook slot)"""
    rec = round(lead_in * FPS); E = ["TITLE: " + name, "FCM: NON-DROP FRAME", ""]; S = []; W = []; rows = []
    for i, (c, a, b) in enumerate(merge(segs), 1):
        d0 = P["clips"][c].get("dur")
        if d0 and b > d0 + 0.01: sys.exit(f"{name}: {c} out {b} > dur {d0}")
        cf = cfps(c); fa, fb = fr(a, cf), fr(b, cf); RT = P['clips'][c].get('realtime'); n = round((fb - fa) * FPS / cf) if RT else fb - fa; k_ = 1.0 if RT else cf / FPS
        E += ["%03d  %-8s B     C        %s %s %s %s" % (i, os.path.splitext(c)[0][:8], tc(fa), tc(fb), tc(rec), tc(rec+n)), "* FROM CLIP NAME: " + c, ""]
        sa, sb, ra = fa/cf, fb/cf, rec/FPS
        for x, y, t in CUES.get(c, []):
            x2, y2 = max(x, sa), min(y, sb)
            if y2 <= x2: continue
            if y2 - x2 < 0.3 and (x2 > x + 0.01 or y2 < y - 0.01): W.append(f"dropped sliver '{t[:30]}' {c}@{x}"); continue
            if x2 > x + 0.05 or y2 < y - 0.05: W.append(f"CLIPPED '{t[:30]}' {c}@{x}")
            S += wrap_cue(ra + (x2 - sa)*k_, ra + (y2 - sa)*k_, t)
        rows.append(f"| {i} | {c} | {lab(c)} | {tc(fa)} | {tc(fb)} | {tc(rec)} | {tc(rec+n)} | {n/FPS:.2f} |")
        rec += n
    od = f"{out}/{name}"; os.makedirs(od, exist_ok=True)
    write_xml(name, segs, lead_in, od)
    if P.get("edl"): open(f"{od}/{name}.edl", "w", newline="\r\n").write("\n".join(E))
    S.sort()
    with open(f"{od}/{name}.srt", "w", encoding="utf-8") as f:
        for k, (x, y, t) in enumerate(S, 1): f.write(f"{k}\n{fmt(x)} --> {fmt(y)}\n{t}\n\n")
    return rec/FPS, rows, W, len(S)
def eps(segs):
    seen = []
    for c, _, _ in segs:
        if lab(c) not in seen: seen.append(lab(c))
    return seen
def seglen(segs): return sum((fr(b, cfps(c)) - fr(a, cfps(c))) * (FPS / cfps(c) if P['clips'][c].get('realtime') else 1) for c, a, b in segs) / FPS

md, report, groups = [], [], {}
DMIN, DMAX = P.get("body_min"), P.get("body_max")
for bn, bs in P.get("bodies", {}).items():           # master body timelines (reuse in Premiere)
    T, rows, W, nc = build(f"{P['show']}_{bn}", bs)
    groups[bn] = (f"{P['show']}_{bn}", [(f"{P['show']}_{bn}", bs, 0.0)])
    warn = W + ([f"BODY {hms(T)} < min {hms(DMIN)}"] if DMIN and T < DMIN else []) + ([f"BODY {hms(T)} > max {hms(DMAX)}"] if DMAX and T > DMAX else [])
    print(f"[{bn}] body {hms(T)}  eps {'→'.join(eps(bs))}  {nc} cues  warnings={warn}")
    md += [f"## {P['show']}_{bn} (body chung, {hms(T)})", f"- Tập: {' → '.join(eps(bs))}", "",
           "| # | File | Tập | Src IN | Src OUT | Rec IN | Rec OUT | s |", "|---|---|---|---|---|---|---|---|"] + rows + [""]
for o in P["outputs"]:
    typ = o.get("type", ""); hook = o.get("hook", {}) if isinstance(o.get("hook"), dict) else {"desc": o.get("hook", "")}
    body = P["bodies"][o["body"]] if o.get("body") else o["segments"]
    hsegs = hook.get("segments", []) if typ in ("A", "B") else []
    lead = float(hook.get("ai_len", 0)) if typ == "C" else 0.0
    T, rows, W, nc = build(o["name"], hsegs + body, lead)
    groups.setdefault(o.get("body") if o.get("body") in groups else None, (None, []))[1].append((o["name"], hsegs + body, lead))
    bodyT = seglen(body)
    time = " + Time" if P.get("timer") else ""
    if typ == "C": scen = f"Hook AI{time} + {eps(body)[0]}"
    elif typ in ("A", "B") and hsegs: scen = f"Pay Off {eps(hsegs)[0]}{time} + {eps(body)[0]}"
    else: scen = f"{eps(body)[0]}"
    used = eps(hsegs + body)
    print(f"{o['name']}: type {typ or '-'} | {scen} | timeline {hms(T)} (body {hms(bodyT)}) | {nc} cues | warnings={W}")
    report.append({"Output": o["name"], "Type": typ, "Scenario": scen, "Body": o.get("body", ""),
                   "Hook": hook.get("desc", ""), "Hook ep": ", ".join(eps(hsegs)) or ("AI" if typ == "C" else ""),
                   "Body eps": f"{eps(body)[0]}–{eps(body)[-1]} ({', '.join(eps(body))})", "Body length": hms(bodyT),
                   "Timeline length": hms(T), "Cliffhanger": o.get("cliff", "")})
    md += [f"## {o['name']}  (loại {typ or '-'} · {scen} · timeline {hms(T)} · body {hms(bodyT)})",
           f"- Hook: {hook.get('desc','')}" + (f" (để trống {lead:.0f}s đầu timeline cho hook AI)" if lead else ""),
           f"- Cliffhanger: {o.get('cliff','')}", f"- Tập dùng: {', '.join(used)}", "",
           "| # | File | Tập | Src IN | Src OUT | Rec IN | Rec OUT | s |", "|---|---|---|---|---|---|---|---|"] + rows + [""] + [f"- {n}" for n in o.get("notes", [])] + [""]
write_batch_xml(list(groups.values()))
os.makedirs(f"{out}/_Docs", exist_ok=True)
open(f"{out}/_Docs/{P['show']}_CutPlan.md", "w").write("\n".join(md))
if report:
    with open(f"{out}/_Docs/{P['show']}_Report.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(report[0])); w.writeheader(); w.writerows(report)
