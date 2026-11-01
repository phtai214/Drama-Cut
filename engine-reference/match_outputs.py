#!/usr/bin/env python3
"""Reverse-scan exported creatives: which episode segments does each output video use?
Usage: python3 match_outputs.py <episodes_dir> <output_video> [<output_video> ...]
Needs ffmpeg + numpy. Frames: 4 fps, crop 10%-70% height (skip burned subs/overlays), 18x32 gray,
zero-mean unit-norm; best normalized correlation >= 0.80 = match. Unmatched head = AI hook, tail = end card."""
import glob, os, subprocess, sys
import numpy as np
D = 18 * 32
VF = "fps=4,crop=iw:ih*0.6:0:ih*0.1,scale=18:32,format=gray"
def frames(path):
    raw = subprocess.run(["ffmpeg", "-nostats", "-loglevel", "error", "-threads", "2", "-i", path, "-an", "-vf", VF,
                          "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.uint8).astype(np.float32).reshape(-1, D)
    a -= a.mean(1, keepdims=True); n = np.linalg.norm(a, axis=1, keepdims=True); n[n < 1e-3] = 1e-3
    return a / n
def main(epdir, outs):
    keys, S, lab, idx = [], [], [], []
    for p in sorted(glob.glob(os.path.join(epdir, "*.mp4"))):
        a = frames(p); keys.append(os.path.basename(p)); S.append(a); lab += [len(keys) - 1] * len(a); idx += range(len(a))
    S = np.vstack(S); lab = np.array(lab); idx = np.array(idx)
    for o in outs:
        O = frames(o); sim = O @ S.T; b = sim.argmax(1); sc = sim.max(1)
        runs = []
        for t in range(len(O)):
            e = keys[lab[b[t]]] if sc[t] >= 0.8 else "??"; st = idx[b[t]] / 4
            if runs and runs[-1][0] == e: runs[-1][2] = t; runs[-1][4] = st
            else: runs.append([e, t, t, st, st])
        out = []
        for r in runs:   # absorb short noise: '??' < 2s, episode blips < 1.5s
            d = (r[2] - r[1] + 1) / 4
            if out and ((r[0] == "??" and d < 2) or (r[0] != "??" and d < 1.5)): out[-1][2] = r[2]; continue
            if out and out[-1][0] == r[0]: out[-1][2] = r[2]; out[-1][4] = r[4]; continue
            out.append(r)
        print(f"===== {os.path.basename(o)}  ({len(O)/4:.1f}s)")
        for i, (e, a, z, s1, s2) in enumerate(out):
            role = "AI hook / intro" if e == "??" and i == 0 else ("end card" if e == "??" and i == len(out) - 1 else "")
            src = f"src {s1:.1f}-{s2:.1f}" if e != "??" else role
            print(f"  {a/4:6.1f}-{(z+1)/4:6.1f}  {e:10s} {src}")
if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
