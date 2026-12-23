# [3.5] HappyWan (Wan 4.0) — prompt writer đầy đủ

> Dùng khi: Video nặng: >30s, 8+ shot, MV khớp nhạc, nhiều thoại. Mode, giới hạn, template A–F, playbook 30–45s, MV theo BPM.
> Nguồn tra cứu — nếu mâu thuẫn với Phần 1 thì theo Phần 1.

### HappyWan prompt writer (Kurly)

Use for ANY request to write, fix or convert a prompt for HappyWan / Happy Wan / happywan / happywan-prime, including via Kurly's Wan Studio (wanapi.app). For the acting/performance layer of characters, also consult `seedance-acting`; its principles transfer. Facts below were researched 2026-12-10, three days after launch: re-check the host's docs if a limit matters. Section 8 distills the 20 prompts in Higgsfield's HappyWan Community showcase (read 2026-12-10). For 30–45 s films, where section 8 conflicts with the API-host guides in sections 3–4, section 8 wins: it is what produced the best public results.

#### 1. Model facts (verify per host)

- Modes: text-to-video, image-to-video (first frame / last frame / both), reference-to-video, edit, extend. Native audio (dialogue, SFX, music) generated with the picture; audio is ON by default.
- Duration: 2–45 s per request on Alibaba / fal / Runware. Some gateways cap lower (vidIQ: 30 s). `auto` / `-1` lets the prompt decide length; for edits use -1 so length matches the source.
- References: up to 50 images, 10 videos, 10 audio clips. Video refs and audio refs each 2–45 s, 45 s total max per type.
- Resolution: 480p / 720p / 1080p (fal caps at 720p). Aspect: 16:9, 9:16, 1:1, 4:3, 3:4, 21:9, or adaptive (follows first frame / references). Set the ratio in the field; a ratio written only in the prompt (e.g. 2.39:1) is not honored.
- No negative-prompt field and (on most hosts) no seed. Exclusions go INSIDE the prompt as sentences. Re-runs vary: keep good takes.
- Prompt cap: ~20,000 chars (fal, Higgsfield) / 25,000 (Alibaba truncates after). The showcase prompts run 3,500–20,000 chars (most ~10,000) for 30–45 s. Length is fine when it is concrete direction (positions, timings, physics, sounds); it is bad when it is adjectives. For a 5–10 s test, a few sentences are enough.
- Languages: write the prompt in English (or Chinese). Spoken lines can be in another language.
- `happywan` = final renders; `happywan-prime` = faster, for iterating. Draft at 480p, final at 1080p.
- Cannot mix first/last-frame images with reference arrays in one request. Cannot send a source clip in reference mode.
- Higgsfield: tabs References / Frames / Edit / Extend; settings duration (up to 45 s), aspect, 1080p, audio. In the prompt box type `@` to mention a reference (stored as `<<<image_1>>>`). Showcase prompts write it as `<<<image_1>>>`, `@image1`, `@image_3` or plain `image 1`; all worked. Pick one style per prompt. All 20 showcase videos used 2–12 reference images (character sheets, location stills, props), none was pure text-to-video, and none used video or audio refs.

#### 2. Pick the mode first

| Kurly has… | Mode |
|---|---|
| Only an idea | text-to-video |
| A start image (and maybe end image) that must be the exact frame | image-to-video |
| Character sheets, product photos, a location still, a motion clip, a voice or song to borrow | reference-to-video |
| A finished clip to change | edit |
| A clip to continue before/after | extend |

#### 3. Master structure (text-to-video / reference-to-video)

Write plain sentences in the order a film crew needs them. Skip blocks you don't need; the model fills anything unnamed.

1. **Header**: format + length + look. e.g. "A 30-second vertical smartphone vlog, natural daylight, iPhone look." Format/length first.
2. **References** (reference mode only): one sentence per input, one role each. "Image 1 is the PRESENTER. Image 2 is the kitchen set. Video 1 supplies the camera path only. Audio 1 is the voice of the PRESENTER."
3. **Fixed setting + camera-side rule**: landmarks that must not drift, who is frame-left / frame-right.
4. **Characters** (text mode only): describe each ONCE with age, clothing, fixed details; give them a NAME or CAPS label and reuse it verbatim. Never switch to pronouns or synonyms for labels.
5. **Timeline**: one sentence per shot: `Shot 3 (11-16s): close-up, …` Open each shot with its shot size; a change of size is what reads as a cut. One action per shot.
6. **Dialogue**: inside the shot where it is spoken: speaker label, then delivery note, then the line in quotes. One line per shot.
7. **Audio line**: loudest to quietest: voice, action sounds tied to visible objects ("sizzling on the griddle"), ambience, music. Place by shot number or "throughout".
8. **Rules / constants**: "Hard cuts only between shots, no morphing or dissolves. Same faces and wardrobe in every shot. Lighting and pace stay constant."
9. **Exclusions** (always last): "No subtitles, no captions, no on-screen text, no logos, no music, no voiceover": only what is actually unwanted. Don't restate positives as negatives.

#### 4. Hard rules

- **Timing**: shot length depends on what the shot does. Showcase films cut 45 s into 9–25 shots: action shots 0.8–2.5 s, reaction/reveal shots 2–4 s, dialogue or emotional shots 4–9 s. Rule: one simple action per shot, and a dialogue shot lasts at least the line's speaking time + ~1 s. Runware's 4–6 s per shot is the safe default only for dialogue-heavy or slow scenes. Ranges contiguous, no gaps or overlaps; set `duration` = end of last range. Use ONE time format throughout (`(0-4s)`, `[00-02]`, `0:06–0:10` or `0-1.5 seconds`). Inside a shot, pin key events to the decimal second ("At 21.5s he points"; dialogue "(0.9-2.6 s)").
- **Too many beats rushes everything.** If Kurly's idea has more beats than the duration holds, cut beats or raise duration; say so.
- **Camera**: every move has a start and an end ("starts low behind the loungers, cranes up to a high wide view"). Never "dynamic camera". Locked-off shots must state the framing ("locked-off, eye level") or the frame drifts. Give moves a physical cause when it matters ("every jolt has a physical cause").
- **Single take**: write "one continuous take, no cuts", use time ranges WITHOUT shot numbers, describe each range as a stretch of the same move, end with one constants line. Without this the model inserts cuts, especially in extend.
- **Dialogue**: `NAME, warm and quick: "line"`. For another language: name it before the line ("says in Japanese: "…""). Add "No dialogue." when silent, or the model may invent speech. Expect lines to come back about a word off; keep lines short.
- **On-screen text**: quote exactly, say where in frame and at what second, one line per beat. Otherwise add "no on-screen text". Text/signage is a weak spot: prefer adding text in post.
- **References**: name inputs `Image 1`, `Video 1`, `Audio 1`, numbered per type in upload order (ComfyUI nodes use `@Image1` style: match the host). Reordering uploads silently renumbers. A description that CONFLICTS with the reference splits the subject; a short description that MATCHES it (hair, outfit, 2–3 signature details) plus "exactly as in image N in every shot" is what the showcase does and it anchors identity. Then spend the words on action, camera, sound. Clean single-subject refs on plain backgrounds (character sheets: head close-up + front/back body). Products: "keep exactly as in Image 1" + "one of each and nothing else".
- **Motion from a video**: "matching Video 1's moves and timing" (routine) vs "Video 1's camera path" (camera only).
- **Voice from audio**: `with the voice from Audio 1, saying: "new line"`. Music: "Audio 1 as the soundtrack"; for cuts on the beat, compute cut times from BPM and write them in. The voice is re-performed, not the original waveform.
- **Aspect**: set it in the field; additionally open the prompt with the shape ("vertical 9:16 smartphone video") for safety.

#### 5. Templates

##### A. Multi-shot (text-to-video)
```
A [N]-second [genre/format] in [look: film stock / camera / light]. [Aspect phrase if vertical.]
Setting: [place with fixed landmarks]. Camera side: [who is frame-left/right].
Characters: [NAME A], [age, build, clothing, fixed detail]. [NAME B], [...].
Shot 1 (0-5s): wide shot, [one action]. Camera [start → end].
Shot 2 (5-10s): medium shot, [one action]. NAME A, [delivery]: "[line]"
...
Shot N (x-N s): [size], [final beat / end card].
Audio: [voice], [object-tied SFX per shot], [ambience throughout], [music or none].
Hard cuts only between shots, no morphing or dissolves. Same faces and wardrobe throughout.
No subtitles, no on-screen text, no logos.
```

##### B. One continuous take
```
A [N]-second single continuous take, no cuts. [Look]. [Camera rig and overall move, e.g. slow gimbal walk forward at eye level.]
0-8s: [what the camera passes / subject does].
8-16s: [...].
...
Lighting, camera speed and pace stay constant for the whole take.
Audio: [...]. No music. No dialogue. No on-screen text.
```

##### C. Image-to-video (first / last frame)
The frame already fixes subject, scene, style: write motion + camera + sound only. Keep frame details fixed.
```
The scene in the first frame comes alive: [subject motion, speed, amount]. Camera [start → end, or locked-off at frame's framing]. [If last frame: ends exactly on the last frame as [describe arrival].] Keep [face/outfit/props/lighting] exactly as in the frame. One continuous shot, no cuts. Audio: [...]. No on-screen text.
```

##### D. Reference-to-video
```
A [N]-second [format, look].
Image 1 is [ROLE A]. Image 2 is [ROLE B]. Image 3 is the [location]. Video 1 supplies [its moves and timing | its camera path] only. Audio 1 is [ROLE A]'s voice | the soundtrack.
[Timeline as in A or B, using the role labels, no appearance re-description.]
[ROLE A], with the voice from Audio 1, saying: "[line]"
Keep [product/character] exactly as in Image N in every shot.
Audio: [...]. No subtitles, no on-screen text.
```

##### E. Edit
Change list first, then an explicit keep list. Fewer changes per pass = more stable (one at a time when it must be perfect).
```
Edit Video 1 with [k] changes. [Change 1: replace X with Y / X in Image 1]. [Change 2]. [Temporal change: at 4-6s, ...]. Keep [people, their movements, the camera, cut timing, sound timing] and everything else unchanged.
```
Settings: ratio adaptive, duration -1.

##### F. Extend
```
Extend Video 1 after its last frame | before its first frame, as the same continuous shot with no cuts. [New action, new line if any]. [Restate the character's key features and the setting.] [Camera continues: ...]. [Audio]. No on-screen text.
```
Settings: ratio adaptive. Billing counts source + new seconds. Some hosts cap source + extension (Wan 3.0: ≤30 s total): check.

#### 6. Known weak spots (warn Kurly when the idea leans on them)

- Exact counts (asked 6 riders, got 8), signage/lettering, small text on products during orbits.
- Dialogue occasionally off by a word; borrowed voices are re-performed.
- Unrequested cuts (in extend, "slow pull back" turning into a hard cut) → always state single-take when needed.
- Audio loudness varies wildly between renders (≈ -25 to -13 LUFS, peaks at 0 dBFS) → plan a loudness/mastering pass.
- Cuts land within ~1 frame to ~0.3 s of written timestamps: good, not frame-exact.
- Real named people: don't. Very fast high-frequency actions: avoid.

#### 7. Output format

Reply in Kurly's language (Vietnamese, mày–tao). Deliver:
1. **Mode + settings** block: model (happywan / happywan-prime), mode, duration, aspect, resolution, audio on/off, inputs in upload order (Image 1 = …, Video 1 = …).
2. **The prompt** in one English code block, copy-ready. Chinese version only if Kurly asks.
3. **Risk line** (max 3 bullets): the weak spots this specific idea hits and what to check in the render.
4. **For MVs**: the cut table (shot, start–end s, bars, song section, take type) before the prompt, and the BPM/offset it was built from.

Don't pad the prompt with adjectives. If Kurly's idea is overstuffed for the duration, say so first and propose the cut. For 30–45 s films use the section 8 block template.

#### 8. Community playbook (Higgsfield HappyWan showcase, 20 prompts)

The best-performing prompts read like a shooting script, not a description. Use this block order for 30–45 s films (CAPS headers are fine; the model reads them):

```
[OPENER] "45-second [genre/medium], [aspect], [N] shots joined by hard cuts" | "Generate single shot. One continuous 45-second take with no cuts: ..."
[LOGLINE] The whole story in 1–3 sentences, beginning to end, before any detail.
ACTIVE REFERENCES: one line per ref: "<<<image_1>>> is [ROLE]: [2–3 matching details]. 100% matches the reference; the sheet layout and plain background are ignored." Location ref: "controls the architecture, objects and palette only, not the framing; every camera viewpoint is new." Photo of a person: "The photo gives only his look; the light on him comes from the scene."
CHARACTERS / LABELS: [Plush], [Pilot], MAN, GIRL: one fixed label each, reused verbatim; state who carries what ("Helicopter A carries only Plush").
LOCATION MAP: the geography: what is where, which way things face, where the sun is, screen direction ("the bow points screen-right; every escape runs left to right").
FIRST FRAME: exactly what frame 1 shows. "The video starts mid-action, already at full speed." / "Every shot is already in motion on its first frame."
LOOK / STYLE LOCK: medium + era + film stock/grain + palette. Live action: "Realistic live-action footage, not CGI, no miniature or toy look." Animation: "hand-drawn 2D, on twos, 12 drawings per second, smear drawings, impact frames, hitstop; never live-action, never 3D render." Stylized 3D: "simplified sculpted forms, painterly hand-painted textures matching the references."
OPTICS / CAMERA: real lens and distance ("21 mm, 0.5–1 m from the fighters, hip height"), operator behaviour ("handheld, late reframes, focus hunts and settles, a jolt on every impact"), "the camera is always where a person could stand", "one camera move per shot".
SCALE / PHYSICS / WEIGHT: size comparisons ("a taxi is the size of her toe"), inertia ("one step takes three seconds"), delayed consequences ("the ground shakes a beat later"), how materials break and fall.
SHOTS / ACTION TIMING: per shot: [time] + size/angle + where the subject sits (left/right third) + ONE action + its sound cue. Label beats if useful (HOOK, DREAD, REVEAL, PEAK, FINAL). Mark "Hard cut." between shots for cut films.
LIGHTING: global light + per-shot light; "one lit pocket per shot".
AUDIO / SOUND: every sound in story order; music with genre + BPM + "cuts land on the beat"; silence placed on purpose ("at 40.6s the music cuts dead"). Voices: "Lip sync." for on-camera lines, "voiceover, not lip-synced" for narration; "speaks exactly three lines and nothing else"; "each line is said once"; language + accent + timbre per voice.
ALWAYS TRUE / POSITIVE CONSTRAINTS: counts ("exactly two people", "one reporter with one microphone"), states that persist (damage never heals, blue streaks stay on his face, holster is empty while the gun is in hand), who never swaps with whom.
EXCLUSIONS / NEGATIVE LIST: last line: "No subtitles, no text, no logos, no watermark, no extra characters, no smooth stabilized camera..."
```

Techniques worth copying:
- **Mark the must-haves "CRITICAL"** (NO ON-SCREEN TEXT - CRITICAL, SPEECH - CRITICAL). Used on the dialogue-heavy mockumentary.
- **Kill text by design**: "every surface is unmarked: signs and shopfronts carry no letters, the taxi doors are plain yellow". Allow only the text you name ("the only words seen are SLAY and QUEEN on the pistols").
- **Calm speech**: "In a shot with a spoken line the speaker does one simple thing and the camera only breathes"; "every other sound drops low under the voice". Fixes rushed or garbled lines.
- **Dynamic one-takes**: "Generate single shot." + a camera that has named positions and crosses between them only for a cause ("crosses the gap only by chasing a rocket"); "Every beat starts exactly where the previous one ends."
- **Two visual worlds**: define MORNING vs NIGHT (or present vs flashback) looks once, then tag each shot with its world.
- **Transitions inside a cut film**: describe the match move ("pushes into her pupil while rotating... comes out still turning over the night street").
- **Per-shot colour line** for stylized work (the anime-noir prompt ends every shot with a 色调/colour sentence and a global 70/30/10 colour rule).
- **Chinese prompts**: bilingual opener (【多分镜序列】 MULTI-SHOT SEQUENCE: 24 shots, 45 s, hard cuts.), then 画面1（0.0–2.0秒｜景别/角度）：… 硬切。
- **Story shape**: 2–3 s hook first, a silence before the peak, a quiet held final image (the single red drop; the closing line of dialogue).
- **Kurly-relevant**: for cartoon/3D shorts copy the stylized-3D horror prompt pattern (SCENE CONTEXT → ACTIVE REFERENCES → LOCATION MAP → FIRST FRAME → OPTICS → CAMERA → ACTION TIMING → PHYSICS → LIGHTING → AUDIO → STYLE → COMPOSITION → POSITIVE CONSTRAINTS); for anime, the 24-shot anime-battle pattern (REFERENCES, CHARACTERS, WORLD, SHOTS, FX, MOTION, LIGHT, AUDIO).

Caveat: these are curated showcase picks; the prompts were read, not re-run. Treat the patterns as strong evidence, not guarantees.

#### 9. Music videos (MV) driven by a song reference

Kurly makes MVs: this section is high priority. Source: the reference MV Kurly picked (Higgsfield share `zObgrwKeIec`, 45 s, 1080p 16:9, Happy Wan, 3 images + 1 mp3), analysed 2026-12-10. Measured: song ≈132 BPM, first beat at 0.30 s. Of its 17 cuts, 14 land exactly on bar lines (every 4 beats = 1.82 s) and the other 3 on whole beats. The author computed the cut list from the song BEFORE writing the shots.

##### Workflow
1. **Trim the song** to the section for this generation (2–45 s, MP3/WAV). One generation = max 45 s; a full MV = several sections with the same references, stitched on bar lines (or extend).
2. **Measure BPM and first-beat offset** (beat tracking in a script, e.g. librosa; Claude can also do it in the browser with WebAudio). Bar = 4 × 60/BPM.
3. **Build the cut table first**: cut time = offset + n × beat, rounded to 0.1 s. Short shots = 1 bar; long continuous takes = 2–3 bars; put the big moments on phrase changes (verse → chorus, drop). Hand Kurly the table with the prompt.
4. **References**: one 16:9 character sheet per look: big face close-up on the left, full-body front and back on the right with the heads on the body views covered by black boxes, and say "The black boxes on the sheets are masking only." A second look of the same performer gets its own sheet ("@Image 2 is the same woman as the idol: same face, hair and outfit, with ..."). The set is its own plate: "every shot builds its own framing of it." Song = `@Audio 1`.
5. **Settings**: duration = trimmed song length, audio ON, aspect in the field.
6. **Post**: HappyWan may re-perform audio rather than pass it through (seen in Segmind's voice test). Lay the original song back over the render in the edit; the cuts already sit on its beat grid.

##### MV prompt skeleton
```
A [N]-second [genre/aesthetic] music video with [one performer], cut hard on the beat of its song: exactly [S] shots joined by [S-1] hard cuts. [K] of the shots are long continuous takes.

References: @Image 1 is [the singer]'s character sheet: her face, hair, make-up and stage outfit. @Image 2 is [variant look]. The black boxes on both sheets are masking only. @Image 3 is [the set]: [what it controls]; every shot builds its own framing of it. @Audio 1 is the song.

Look: [medium, film stock, grain, skin, motion blur, lens behaviour]. [Palette rule: "Four colours carry the picture: ..."; "[accent] appears once, in shot X."] No letters, numbers or logos anywhere.

Place: [each world defined once; worlds share one layout so cuts between them match]. [The performer's mark.]

The singer: [identity matching the sheet: age, build, hair, make-up, outfit pieces]. She performs with [attitude], sharp and exact on the beat, her eyes alive.
[Recurring devices, each defined once: a scaled double ("exactly as tall as one finger of the giant; the giant moves at half speed"), a variant persona, a motif object and its state change ("after the strand snaps in shot 4, loose pearls lie scattered in both worlds").]

Shot 1 [0-5.7 s], one continuous take, [world]. [Action with beat-locked micro-actions]. [Camera path]. Hard cut.
Shot 2 [5.7-9.4 s], [world]. ... Hard cut.
...
Shot S [x-N s], one continuous take. [Payoff reveal]; she looks into the lens [and winks]. The picture ends on black.

Camera: [global camera personality]. Inside each continuous take it travels one unbroken path.

Sound: the song @Audio 1 plays whole and unchanged from the first frame to the last; it is the only sound. Whenever [the singer / her variants] sings, her lips follow the lead voice of the song.
```

##### MV techniques from the reference
- **Beat-locked micro-actions** inside shots: "on every tap of the giant's nails she snaps into a new sharp pose", "on every beat all the pearls jump knee-high", "the camera pushes one step closer on every beat", "the giant boots stamp in turn, one on every beat", "her head snaps toward the lens four times in a row". Rhythm comes from the shot content, not just the cuts.
- **One visual idea per shot**, never repeated: clone trail of poses, time freeze while the camera keeps moving, passing through a mirror floor from one world to the other in one take, freeze-frame cut-out collage on the accents, a 9-clone formation with a wave, diving into a giant pupil to black, a recursive scale reveal at the end.
- **A motif that evolves** across the MV: the pearl strand snaps (shot 4), lies scattered, jumps on beats, hangs frozen, streaks into light, jumps on the final pose.
- **Two worlds, one layout** (white studio / black void with the same podium) so hard cuts and match-transitions between them read instantly.
- **Performance to lens**: she sings into the lens in most shots; ECUs with sweat and loose strands sell "real".
- **Shot header format**: `Shot n [a-b s], one continuous take, [world].` then action, then camera, then `Hard cut.` Leave out "one continuous take" for 1-bar shots.
- **Structure**: big open take (scale + hook) → fast 1-bar run of tricks → world switch on a phrase change → slow floating take before the climax → payoff reveal + look into lens + end on black.


---

