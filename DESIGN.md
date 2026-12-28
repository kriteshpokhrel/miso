# Miso renderer design

## Direction and surfaces

An original, sculpted cat keeps company on a transparent desktop stage. Rounded volumes, glossy violet eyes, blush cheeks and a contrasting ear, muzzle and chest create an expressive toy-like character. Default fur is lilac and cream; the user can choose her own single- or dual-tone coat. Real-time Three.js geometry replaces the previous flat SVG at the user's request; no GitHub mascot geometry, artwork or textures are reused. Settings retain their compact, familiar utility sheet rather than dashboard cards.

- **Pet (Experience):** a 300 × 300 transparent scene with only the character. The WebGL canvas occupies the lower 280 × 236 area. There is no persistent desktop toolbar or opaque scene backdrop. Explicit native main-process `setBounds` and `setZoomFactor` implement the saved pet size; the renderer never scales the model from that setting.
- **Care and speech:** temporary transparent `?view=care` and `?view=speech` native windows retain zoom 1, independent of pet scale. Care uses a 430 × 270 reversible arc with 60px targets (48px on narrow displays) and 12px labels. Speech uses a 280 × 124 area with 13px text and a locally anchored tail. Main clamps placement without resizing/moving the pet. Speech ignores clicks and never takes focus. Neither auxiliary view creates a 3D scene.
- **Preferences (Operate):** `?view=settings` keeps five destinations and Save changes outside the scrolling pane. My pet pairs an arched lilac portrait with species, name, personality and buddy controls, followed by a shortcut guide. Style shares the portrait for coat and accessory edits. Movement groups size, activity, Follow and Stay. General covers focus, startup, battery, care labels and messages. Privacy isolates app recognition and optional local model management.
- No external fonts, images, network requests or navigable remote links. Model license/source URLs are plain text.

## Implemented tokens

| Role | Value |
| --- | --- |
| Settings paper | `#fffcf8` |
| Primary slate-green ink | `#293d37` |
| Secondary ink | `#52665d` |
| Settings separator | `#dedfd8` |
| Sage action | `#365b48` |
| Sculpted lilac material | `#bda6df` |
| Peach preset fur | `#d99576` |
| Cream material | `#fff0d9` |
| Glossy iris | `#5244a1` |
| Keyboard focus | `#6a4290`, 3px outline |
| Error surface / ink | `#fff0ec` / `#842e2d` |

Settings use system UI type at 14px (13px compact), 12px supporting copy, 16px section headings and a 21px title. Controls use 5–7px corners. Spacing follows compact 4–8px relationships, 12–16px control groups and 24–28px section separation. Dividers separate adjacent rows without crossing fields.

## Character and interaction

`cat-model.ts` builds original procedural geometry and a composable pose rig without a WebGL dependency in tests. Rounded triangular extruded ears replace the cone/base lumps; no side head patch protrudes from an ear. Feeding reveals a bowl and eases the head into a chewing pose. Play bats a bouncing ball; petting closes the eyes with head nuzzles and sculpted hearts. Sleep closes the eyes and adds sleep marks; imitation reveals a laptop with typing paws. Irritation folds the ears, narrows the eyes and flicks the tail **during** shaking. A timed angry warning softens into a separately spoken affectionate reassurance.

Readability at Tiny takes priority over realism. `pet-sculpt.ts` shapes the cheeks, muzzle and chest as continuous surfaces with soft painted markings. Matte coats, a satin octopus mantle, warm key light, cool rim and fading contact shadows keep the characters legible on a transparent desktop. `pet-eyes.ts` layers the iris, pupil and catchlights on each lens; curved lids blink at uneven intervals, occasionally twice. Sleep and affection use distinct closed-eye arcs. Pickup lifts the weight off the shadow and release briefly compresses the pose without changing native travel.

The cat keeps its contrasting ear, lilac-and-cream palette and violet gaze, with cheek tufts, occasional ear twitches and a tapered curl. Dog/panda compose `quadruped-model.ts`: the dog's floppy ears follow the stride and the panda sways more slowly under rounded ears and dark eye patches. `octopus-model.ts` has eight individually curling arms, suction cups, phase-offset crawling and a one-arm wave. `SoftLimb` keeps geometry buffers stable while control points move. Single/dual colors remain shared preferences; fixed eye whites and identifying dark panda markings retain contrast. Companion changes preview the actual rig before explicit Save.

Walking rotates sideways and uses four continuous tapered leg surfaces driven by two-bone joints, planted stance and lifted swing arcs. Thigh roots and ankles terminate inside the torso and paws. Body and chest share two gentle weight shifts per stride, with a smaller head shift and quieter breathing during walking. Travel speed advances the gait using the actual canvas/world scale, including the fixed framing inset. The parent rig is never stretched. Surface jumps have anticipation, forward-reaching paws, flight and a soft landing; larger drops show wide eyes and spread/flailing paws. Home temporarily widens the transparent stage to 500 CSS pixels, shows an arched house, admits the pet behind its front wall and slides the house right before hiding. Native code owns travel. No other application can be closed or controlled.

Nearby cursor attention composes with the mood, rather than replacing it: smoothed head yaw/pitch and separate pupil offsets make the cat look toward the user. Main computes bounded normalized direction within 1.5 window widths of the pet, at most 10Hz. It stops while hidden, home, asleep, dragging or reduced-motion enabled. Raw global cursor coordinates never enter the renderer, storage or inference.

A stationary tap pets, or wakes a sleeping pet. Right-click, Enter, Space, Shift+F10, Menu or assistive activation opens the Care Wheel. Sleep/Wake, Feed, Play, Pet and More keep their places left to right, even below the pet. More replaces them with Stay/Roam, Follow, Home, Settings and Back. The illustrated food and toy change with species. Arrows wrap within a page; Home/End jump to the ends. Escape requests pet focus; Tab, outside input and blur dismiss without reclaiming focus. Labels appear on hover or keyboard focus, or always after saving the preference. Follow always shows its on/off state. Both pages use equal center-to-center distances along the arc; Tiny tightens the arc without shrinking the targets.

Shift-drag from an awake, roaming pet to hold a striped ball under the pointer. Release gently to drop it or flick sideways and upward for distance and height. The pet watches, chases and plays after two diminishing bounces. Cancellation, loss of focus while aiming, opening care or going Home removes the ball.

Idle moments include following a butterfly, a little sneeze, stretching, grooming and, when perched, looking down and swinging feet. Hunger still allows short gestures without hiding the need. The last three scene choices are skipped. The cat watches, pounces and washes a paw; the dog offers a toy and curls up beside it; the panda balances and drops bamboo; the octopus peers through a bubble before it pops. A playful pet offers a game, a sleepy one looks for a nap spot, an independent one favors grooming and an affectionate one leans toward the pointer. These poses never put the simulation to sleep or require a response.

After fetch, the cat pins and bats the toy, the dog carries it back to the throw position, the panda hugs it and the octopus passes it between arms. A buddy can intercept instead. The ball reappears on the cottage step on later trips Home. A returning awake, idle pair gets a peek from behind the main pet.

Walking uses tapered ankles, folded rear hocks, toe roll during swing and a flat contact phase. The octopus reaches and lifts its arms out of phase.

The pastel buttons settle in 220ms. Travel and ordinary drawing pause; pointing or focusing briefly directs the pet's eyes, with a sniff, forward lean, tilt or yawn. No preview changes needs or starts an action. Still and system reduced motion skip these animations. An interrupted hop resumes on close.

The four companions share a rounded cottage with a teal roof, warm heart light and hinged lilac door. The door opens on approach and closes behind the pet; a heart floats away on departure. Still goes straight Home. The same toy palette carries through the rolled bowl rim, striped ball, stickered laptop, cream speech bubble, lilac preview stage and cat app icon.

Autonomous relaxation uses a low, tucked pose, relaxed eyes and gentle alternating kneading; yawns close the eyes and ease the mouth open and shut. Chosen sleep eases into a grounded lying pose without held props, persists until wake, gently recovers energy, breathes and pulses floating sleep marks. It is silent, and comments/reminders stop during sleep. Sleep freezes the native position before surface/display selection, so foreground changes cannot relocate it. Carrying and releasing first lands locally; following resumes after an 800ms pause, using connected floor-aligned displays rather than diagonal travel. Care, travel and home take priority over idle poses. Body-language references informed the original poses, not copied geometry: [Cats Protection body language](https://www.cats.org.uk/help-and-advice/cat-behaviour/cat-body-language) and [kneading](https://www.cats.org.uk/cats-blog/why-do-cats-knead). Yawn timing is an authored cartoon gesture.

Speech is a plain warm-paper bubble with a small tail, limited to 72 characters and at most three seconds. Its independent native scale preserves readable wrapping even for an unbroken maximum-length line at Tiny. The angry expression lasts five seconds before a separate 2.2-second affectionate reassurance; the warning bubble clears within three seconds independently of the expression. Main clears expiry on the movement clock, cancels the sequence on a new action and rejects superseded in-flight AI responses. Compact window perching reclaims the normal transparent header and places speech below when space permits. No scrolling or message history is introduced.

Dragging captures the pointer. A four-screen-pixel movement threshold separates dragging from tapping. The renderer calls `startDrag()`, then `dragPet()` at no more than 30Hz without queuing a backlog, then `endDrag()`. No drag coordinates cross the bridge: main reads the OS cursor. The separate attention event carries only normalized gaze direction. Pointer cancellation, lost capture and window blur finish native dragging without petting. Starting and in-flight movement promises settle before ending a drag.

Preferences are explicit-save. Each changed field has a revision; live snapshots update clean fields without replacing in-progress edits or rebuilding the DOM. Edits made during a save remain unsaved. Invalid process names are associated with the textarea, which receives focus on failed submission. Client validation matches main's 30-name/80-character process-name limits.

Use plain action labels. **Activity level** offers Still/Gentle/Lively. **Stay in place** pins position without suppressing animation or manual carrying. **Pet size** offers 50–100% in 10% steps plus 130% and 150%. **Break reminders** suggest a pause after 45 active minutes. Care's named Stay/Roam toggle persists pinning without settings privileges; Roam switches Still to Gentle when necessary, while system reduced motion still wins.

**My pet** remembers one name per species. Personality is shared: Playful explores more often, Sleepy rests more, Independent skips hungry cursor following, and Affectionate sometimes purrs unprompted. Balanced is the default. Hat, scarf, glasses and backpack layer independently. Seasonal touches use local calendar months for a snowflake, blossom, sun or leaf pin, matching colors and cottage decorations. Extras start off.

**Bring a buddy** reveals a species picker. Automatic preserves the original cat/dog and panda/octopus pairs. An explicit choice stays selected when the main pet changes, including same-species pairs. Pets share care, travel and Home. They bow, answer each other's hops and occasionally bat one toy back and forth. A buddy can independently nap, groom, stretch, perform a species scene or offer a game. An idle partner can settle beside a napper or reach toward the offered toy. Play also starts a rally while stationary. Care, Focus and reduced motion stop autonomous greetings and rallies.

**General** starts or ends a quiet 25- or 50-minute focus session without saving any draft. The awake pet works at its laptop between interactions. Battery saver is on by default and limits animation to 15 fps on battery, versus 30 fps otherwise.

The active page has a sage underline. Privacy offers opt-in, platform-specific app checkboxes plus a collapsed custom process-name field; it neither scans installed apps nor broadens a saved alias when another setting changes.

Registry-generated Cat/Dog/Panda/Octopus choices form a radio group beside the live preview; arrows/Home/End select and focus. Species and color presets wrap to two columns on narrow windows. Named Lilac cream, Cocoa cream, Peach milk and Storm cloud swatches have pressed-state semantics. Single tone uses one fur color; dual tone recolors species-appropriate accents. Eyes, nose, cheeks, identifying panda markings and props retain their colors. Single tone disables contrast without erasing it; Revert touches only appearance. Pending saves cannot replace newer edits/reversions.

The preview uses the same model with neutral motion/attention on My pet and Style; all other pages suspend its loop. Drafts update material uniforms without rebuilding geometry. A typed local DOM event carries the draft, not privileged IPC; actual desktop changes require validated Save and atomic persistence. Missing appearance fields migrate; invalid patterns/hex colors fail. Everything remains local.

The model section keeps actual approximate size/exact bytes and separate consent visible. A native information disclosure holds model name, license, source and resource costs without crowding setup. Its icon sits beside the label; viewport-anchored placement flips above when needed, clamps horizontally and scrolls within a bounded height. Progress/cancel/retry/removal remain available; cancellation works while download IPC is pending. Model actions do not discard drafts. Scripted behavior needs no model.

## Accessibility and motion

Native labels, selects, textareas and checkboxes retain keyboard behavior. All settings buttons have visible names; focus uses a contrasting outline. The cat itself is a keyboard-focusable, named menu button with hidden gesture instructions and mood in its accessible name. Speech, save outcomes and model progress expose status; failures expose alerts. Untrusted strings use `textContent`, never HTML.

Still and operating-system reduced motion stop native travel, renderer animation and transitions, including typing, irritation, talking and the home sequence. Gentle strolls at 42 DIP/s on a longer schedule; Lively at 86 DIP/s more frequently, scaled with pet size. System override is disclosed in Pets. Motion-free states retain distinct expressions/props.

`pet-scene.ts` owns a transparent orthographic WebGL 2 scene and local lighting, without a floor or hard shadow strip. Low-power preference, a 30fps draw cap and DPR cap of 2 bound costs; hidden windows stop the loop and Still renders only state/viewport changes. Geometry/materials/renderer/listeners are disposed. Unsupported graphics and lost contexts report visible alerts instead of a pretend fallback; colors remain saveable without preview graphics. Three.js's MIT notice ships with the renderer.

## Verification boundary

Renderer tests cover drafts/concurrent save/revert, invalid app paths, pending-download cancellation, quiet speech, model size, sidebar/motion drafts, radial care/keyboard dismissal, no pointer-induced focus, and coordinate-free dragging. Main owns surface selection, eased native travel, jumps and OS reduced-motion enforcement. A separate narrow motion event carries state/direction/speed/progress, never window coordinates. Native/packaged smoke checks actual pixels and desktop integration; macOS/physical multi-monitor and startup approval remain manual boundaries.

The 3D upgrade adds direct rig tests for gaze/neutral settling, mood expressions, reduced motion and resource disposal. Native smoke requires actual WebGL pixels with transparent surroundings, exercises the typed gaze event in both directions and its neutral reset, and captures real expressions. GPU/driver compatibility and sustained resource use still require representative target hardware.
