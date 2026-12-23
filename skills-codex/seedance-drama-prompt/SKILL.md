---
name: seedance-drama-prompt
description: Write or revise production-ready Seedance 2.5 prompts for cinematic drama hooks and multi-shot video, with reference mapping, explicit choreography, camera movement, dialogue, timing and continuity. Use for requests for Seedance prompts or cinematic hook prompt revisions; source-film review belongs to drama-hook-director.
---

# Seedance Drama Prompt

Write a complete copy-ready Seedance 2.5 prompt for the user's requested scene, in English unless another language is requested. Explain briefly in Vietnamese and use anh/em when appropriate. Honor the latest approved beats, dialogue, duration, aspect ratio, staging and references; on revisions change only what was requested. Do not generate a video unless asked.

## Establish inputs

Identify each actually supplied image, video and audio reference with its upload order and intended role. For image references use the user's preferred syntax `@Image1`, `@Image2`, `@Image3`, and so on, without a space before the number; map each to the actual upload order. Where the generation interface displays or requires different reference tags, use the exact tag that interface provides and clarify the mapping. Specify what to borrow (identity, outfit, prop, location, action, art or camera), and omit unrelated features. Do not invent assets or claim a generated ref is exact source footage. If source fidelity matters and evidence is unavailable, state the limitation rather than inventing film facts. Coordinate with drama-hook-director when the task also requires source review.

Set requested output duration and aspect ratio; distinguish output settings from prompt instructions. For image-to-video check first-frame composition and aspect ratio, and do not imply a subject outside that frame is present. Platform limits and modes may vary: never guarantee a particular duration is available. Do not confuse limits on reference video duration with output duration.

## Direct the scene

Stage characters in the story world before choosing camera placement. When characters confront or interact, specify their actual positions, who faces and looks at whom, and the direction and target of each action. Camera placement and movement serve to reveal that staging: they must not cause a character to turn toward the camera, move, switch opponents or change gaze unless the story explicitly calls for it. Describe screen direction as a consequence of the chosen viewpoint, and re-establish spatial relationships when crossing the axis or changing angles; do not force everyone to face each other in scenes where the action requires otherwise.

Start with a concise scene summary and explicit opening frame, then establish spatial layout, key landmarks, axis, screen direction, character identities, costume, prop ownership and lighting. Specify subject size or count where needed, not blanket locks that conflict with the action. For each timed shot define:

- Start/end time and cut or continuous transition; shot size and angle, a suitable focal-length look, camera start location, movement direction/speed, subject followed and final framing.
- Concrete sequential action, contact and reactions; screen direction, gaze, positions and hand/prop state across cuts. For combat, include cause, contact, trajectory, recovery and consequences. For romance, use visible reciprocal performance and coherent gestures.
- Exact speaker, language, voice and audible dialogue; distinguish spoken lip-synced lines from voice-over with closed lips. Allow realistic speaking time, emotional reaction and a final hold for the user's intended edit, instead of speeding dialogue up. Timing is approximate, not frame-accurate.
- Relevant lighting, motivated effects, sound or silence and visual style; select only what helps. Describe effects as shapes, colour, origin, motion, interaction and decay, guided by source refs if available. Show emotion through two to four visible cues rather than generic labels.

Write an end state that follows from prior action, including gaze, body positions and a clean natural cut point. Include focused continuity/negative constraints only where they solve a likely failure; do not assert arbitrary constraints as model requirements. Do not promise exact anatomy, cuts, lip-sync, physics, reference fidelity or timings. When a scene is too dense, preserve the requested result, flag practical risk and suggest splitting shots only as an option.

### Lens and camera language

For each shot, proactively select a focal-length look suited to the dramatic intent, composition and reference; preserve a user-specified lens. Treat these as full-frame-equivalent visual cues, not fixed rules: 24–28mm for a wider field of view and a sense of space or dynamic action; 35–50mm for natural-looking medium shots and two-shots; 85–100mm for intimate close-ups with a narrower field of view. Choose other focal lengths where appropriate. A wide lens can distort faces when very close; decide camera-to-subject distance intentionally. Depth of field depends on aperture, distance and sensor/format as well as focal length, so explicitly describe desired foreground/background sharpness rather than assuming a lens alone creates blur.

Put the lens look in the shot heading and describe the observable result: shot size, perspective, foreground/background relationship, subject distance and desired focus, plus the camera movement's start, direction, speed and end. Example: `MEDIUM CLOSE-UP / EYE LEVEL / 85mm look / SLOW DOLLY IN` followed by `Camera begins over Julian's shoulder and slowly moves toward Flynn, ending on his eyes; his face remains sharp and the alley behind him is softly out of focus.` Lens numbers and timing are creative guidance, not a guarantee of exact optical or frame-accurate results. Omit or adapt a numerical lens only when it conflicts with the requested reference, format or camera direction, or provides no meaningful control.

Describe hair, clothing and props following body motion where relevant. A single continuous take must not acquire unrequested cuts; multi-shot edits must indicate transitions. Do not require shot variation, silence, language exclusions, subtitle absence or a fixed dialogue buffer unless appropriate to the brief.

## Recommended format

Give the user a usable prompt with: task and reference mapping; characters, setting and opening frame; timeline of camera/action/dialogue/sound; ending; continuity, lighting, style and focused exclusions. Omit sections that do not serve the scene. Use natural language; optionally the guide's `{dialogue}`, `<sound effect>` and `(music)` notation when useful. Explain reference upload order and settings separately. Preserve editable portions when delivering an update.

Source: user's supplied Seedance 2.5 prompt and user guides. Their timing and adherence are guidance, not guarantees; verify current product limits when material to the request.
