# Accessibility report — extended depth, level AAA

Run 2026-12-01, tree fe99dc4d4ff1d2e8021e838f8abca649e9445847, catalogue 1, baseline none. Tools: node 24.21.0, playwright 1.56.1, @axe-core/playwright 4.13.0, axe-core 4.13.0, eslint 9.39.5, eslint-plugin-jsx-a11y 6.10.2, playwright-core 1.56.1, chromium 141.0.7390.37 (headless shell, revision 1194), chromium-headless-shell 141.0.7390.37 (revision 1194), firefox 142.0.1 (revision 1495), webkit 26.0 (revision 2215), ffmpeg ffmpeg version 9.0.2, ffprobe ffprobe version 9.0.2, java absent, verapdf absent, xcode absent, android-sdk absent, guidepup 0.36.4. States run: light, dark; journeys run: reading-and-focus-order, skip-to-content-by-keyboard, page-title, pointer-cancellation, no-input-or-status, skip-to-content-light, skip-to-content-dark, read-page-vo, heading-vo, landmarks-vo, skip-link-name-vo, skip-link-vo.

## 1. Suite result: failed

- 1.1.1: vo not run — no result in the run
- 2.1.2: vo not run — no result in the run
- 2.4.3: vo not run — no result in the run
- 4.1.2: vo not run — no result in the run
- 4.1.3: vo not run — no result in the run

## 2. Criterion status

Never "conforms": checked means every automated method passed and any human part is unverified.

| ID | Title | Level | Adoption | Applicability | Status | Methods | Reasons |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1.1.1 | Non-text Content | A | required | applicable | unverified | axe pass, lint pass, snapshot pass, engines pass, vo not_run, ai-review not_run, pdf off (feature absent: pdf) | not run: vo |
| 1.2.1 | Audio-only and Video-only (Prerecorded) | A | required | not_applicable (media) | not_applicable | media off (feature absent: media, live-media, autoplay-audio) | media absent |
| 1.2.2 | Captions (Prerecorded) | A | required | not_applicable (media) | not_applicable | axe pass, engines pass, media off (feature absent: media, live-media, autoplay-audio) | media absent |
| 1.2.3 | Audio Description or Media Alternative (Prerecorded) | A | required | not_applicable (media) | not_applicable | media off (feature absent: media, live-media, autoplay-audio) | media absent |
| 1.2.4 | Captions (Live) | AA | required | not_applicable (live-media) | not_applicable | sheet not_run | live-media absent |
| 1.2.5 | Audio Description (Prerecorded) | AA | required | not_applicable (media) | not_applicable | media off (feature absent: media, live-media, autoplay-audio) | media absent |
| 1.2.6 | Sign Language (Prerecorded) | AAA | required | not_applicable (media) | not_applicable | sheet not_run | media absent |
| 1.2.7 | Extended Audio Description (Prerecorded) | AAA | required | not_applicable (media) | not_applicable | sheet not_run | media absent |
| 1.2.8 | Media Alternative (Prerecorded) | AAA | required | not_applicable (media) | not_applicable | media off (feature absent: media, live-media, autoplay-audio) | media absent |
| 1.2.9 | Audio-only (Live) | AAA | required | not_applicable (live-media) | not_applicable | sheet not_run | live-media absent |
| 1.3.1 | Info and Relationships | A | required | applicable | checked | axe pass, lint pass, snapshot pass, engines pass, vo pass, pdf off (feature absent: pdf) | axe, lint, snapshot, engines, vo passed; human part unverified |
| 1.3.2 | Meaningful Sequence | A | required | applicable | checked | j-order pass, engines pass, vo pass, pdf off (feature absent: pdf) | j-order, engines, vo passed; human part unverified |
| 1.3.3 | Sensory Characteristics | A | required | applicable | unverified | ai-review not_run, sheet not_run | judgement not sought: human judgement only |
| 1.3.4 | Orientation | AA | required | applicable | checked | orientation pass, engines pass, touch pass, native-journey off (feature absent: native-ios, native-android) | orientation, engines, touch passed; human part unverified |
| 1.3.5 | Identify Input Purpose | AA | required | not_applicable (user-input) | not_applicable | axe pass, lint pass, j-forms not_run, engines pass | user-input absent |
| 1.3.6 | Identify Purpose | AAA | required | applicable | checked | snapshot pass, engines pass, ai-review not_run | snapshot, engines passed; human part unverified |
| 1.4.1 | Use of Color | A | required | applicable | checked | axe pass, forced-colours pass, engines pass, ai-review not_run | axe, forced-colours, engines passed; human part unverified |
| 1.4.2 | Audio Control | A | required | not_applicable (autoplay-audio) | not_applicable | axe pass, engines pass, media off (feature absent: media, live-media, autoplay-audio) | autoplay-audio absent |
| 1.4.3 | Contrast (Minimum) | AA | required | applicable | checked | axe pass, contrast pass, engines pass | axe, contrast, engines passed; human part unverified |
| 1.4.4 | Resize Text | AA | required | applicable | checked | axe pass, text-200 pass, engines pass, sheet not_run | axe, text-200, engines passed; human part unverified |
| 1.4.5 | Images of Text | AA | required | applicable | unverified | ai-review not_run, sheet not_run | judgement not sought: human judgement only |
| 1.4.6 | Contrast (Enhanced) | AAA | required | applicable | checked | axe pass, contrast pass, engines pass | axe, contrast, engines passed; human part unverified |
| 1.4.7 | Low or No Background Audio | AAA | required | not_applicable (media) | not_applicable | sheet not_run | media absent |
| 1.4.8 | Visual Presentation | AAA | required | applicable | checked | forced-colours pass, text-spacing pass, text-blocks pass, text-200 pass, engines pass, sheet not_run | forced-colours, text-spacing, text-blocks, text-200, engines passed; human part unverified |
| 1.4.9 | Images of Text (No Exception) | AAA | required | applicable | unverified | ai-review not_run, sheet not_run | judgement not sought: human judgement only |
| 1.4.10 | Reflow | AA | required | applicable | checked | reflow pass, engines pass | reflow, engines passed; human part unverified |
| 1.4.11 | Non-text Contrast | AA | required | applicable | checked | contrast pass, engines pass, ai-review not_run | contrast, engines passed; human part unverified |
| 1.4.12 | Text Spacing | AA | required | applicable | checked | axe pass, text-spacing pass, engines pass | axe, text-spacing, engines passed; human part unverified |
| 1.4.13 | Content on Hover or Focus | AA | required | not_applicable (hover-focus-content) | not_applicable | j-hover not_run, engines not_run | hover-focus-content absent |
| 2.1.1 | Keyboard | A | required | applicable | checked | axe pass, keyboard pass, engines pass, vo pass | axe, keyboard, engines, vo passed; human part unverified |
| 2.1.2 | No Keyboard Trap | A | required | applicable | unverified | keyboard pass, engines pass, vo not_run | not run: vo |
| 2.1.3 | Keyboard (No Exception) | AAA | required | applicable | checked | axe pass, keyboard pass, engines pass, vo pass | axe, keyboard, engines, vo passed; human part unverified |
| 2.1.4 | Character Key Shortcuts | A | required | not_applicable (keyboard-shortcuts) | not_applicable | keyboard not_run, engines not_run | keyboard-shortcuts absent |
| 2.2.1 | Timing Adjustable | A | required | not_applicable (timers) | not_applicable | axe pass, j-timing not_run, engines pass | timers absent |
| 2.2.2 | Pause, Stop, Hide | A | required | not_applicable (moving-content) | not_applicable | axe pass, j-timing not_run, engines pass, ai-review not_run | moving-content absent |
| 2.2.3 | No Timing | AAA | required | not_applicable (timers) | not_applicable | sheet not_run | timers absent |
| 2.2.4 | Interruptions | AAA | required | not_applicable (interruptions) | not_applicable | axe pass, j-timing not_run, engines pass | interruptions absent |
| 2.2.5 | Re-authenticating | AAA | required | not_applicable (authentication, timers) | not_applicable | j-timing not_run, engines not_run | authentication, timers absent |
| 2.2.6 | Timeouts | AAA | required | not_applicable (timers) | not_applicable | j-timing not_run, engines not_run | timers absent |
| 2.3.1 | Three Flashes or Below Threshold | A | required | not_applicable (flashing) | not_applicable | flash-capture off (feature absent: flashing) | flashing absent |
| 2.3.2 | Three Flashes | AAA | required | not_applicable (flashing) | not_applicable | flash-capture off (feature absent: flashing) | flashing absent |
| 2.3.3 | Animation from Interactions | AAA | required | applicable | checked | reduced-motion pass, engines pass | reduced-motion, engines passed; human part unverified |
| 2.4.1 | Bypass Blocks | A | required | not_applicable (page-set) | not_applicable | axe pass, keyboard not_run, engines pass, vo not_run | page-set absent |
| 2.4.2 | Page Titled | A | required | applicable | checked | axe pass, j-routes pass, engines pass, ai-review not_run, pdf off (feature absent: pdf) | axe, j-routes, engines passed; human part unverified |
| 2.4.3 | Focus Order | A | required | applicable | unverified | keyboard pass, j-order pass, engines pass, vo not_run | not run: vo |
| 2.4.4 | Link Purpose (In Context) | A | required | applicable | checked | axe pass, engines pass, ai-review not_run | axe, engines passed; human part unverified |
| 2.4.5 | Multiple Ways | AA | required | not_applicable (page-set) | not_applicable | j-routes not_run, engines not_run | page-set absent |
| 2.4.6 | Headings and Labels | AA | required | applicable | checked | snapshot pass, engines pass, ai-review not_run | snapshot, engines passed; human part unverified |
| 2.4.7 | Focus Visible | AA | required | applicable | checked | focus pass, engines pass, ai-review not_run | focus, engines passed; human part unverified |
| 2.4.8 | Location | AAA | required | not_applicable (page-set) | not_applicable | j-routes not_run, engines not_run | page-set absent |
| 2.4.9 | Link Purpose (Link Only) | AAA | required | applicable | checked | axe pass, engines pass, ai-review not_run | axe, engines passed; human part unverified |
| 2.4.10 | Section Headings | AAA | required | applicable | unverified | ai-review not_run, sheet not_run | judgement not sought: human judgement only |
| 2.4.11 | Focus Not Obscured (Minimum) | AA | required | applicable | checked | focus pass, engines pass | focus, engines passed; human part unverified |
| 2.4.12 | Focus Not Obscured (Enhanced) | AAA | required | applicable | checked | focus pass, engines pass | focus, engines passed; human part unverified |
| 2.4.13 | Focus Appearance | AAA | required | applicable | checked | focus pass, engines pass | focus, engines passed; human part unverified |
| 2.5.1 | Pointer Gestures | A | required | not_applicable (pointer-gestures) | not_applicable | j-pointer not_run, engines not_run, touch not_run | pointer-gestures absent |
| 2.5.2 | Pointer Cancellation | A | required | applicable | checked | j-pointer pass, engines pass, touch pass | j-pointer, engines, touch passed; human part unverified |
| 2.5.3 | Label in Name | A | required | applicable | checked | snapshot pass, engines pass, vo pass | snapshot, engines, vo passed; human part unverified |
| 2.5.4 | Motion Actuation | A | required | not_applicable (device-motion) | not_applicable | j-pointer not_run, engines not_run, native-journey off (feature absent: native-ios, native-android) | device-motion absent |
| 2.5.5 | Target Size (Enhanced) | AAA | required | applicable | checked | target-size pass, engines pass | target-size, engines passed; human part unverified |
| 2.5.6 | Concurrent Input Mechanisms | AAA | required | applicable | checked | touch pass | touch passed; human part unverified |
| 2.5.7 | Dragging Movements | AA | required | not_applicable (pointer-gestures) | not_applicable | j-pointer not_run, engines not_run, touch not_run | pointer-gestures absent |
| 2.5.8 | Target Size (Minimum) | AA | required | applicable | checked | axe pass, target-size pass, engines pass | axe, target-size, engines passed; human part unverified |
| 3.1.1 | Language of Page | A | required | applicable | checked | axe pass, engines pass, ai-review not_run, pdf off (feature absent: pdf) | axe, engines passed; human part unverified |
| 3.1.2 | Language of Parts | AA | required | not_applicable (languages) | not_applicable | axe pass, engines pass, ai-review not_run, vo not_run | languages absent |
| 3.1.3 | Unusual Words | AAA | required | applicable | unverified | ai-review not_run, sheet not_run | judgement not sought: human judgement only |
| 3.1.4 | Abbreviations | AAA | required | applicable | unverified | ai-review not_run, sheet not_run | judgement not sought: human judgement only |
| 3.1.5 | Reading Level | AAA | required | applicable | unverified | ai-review not_run, sheet not_run | judgement not sought: human judgement only |
| 3.1.6 | Pronunciation | AAA | required | applicable | unverified | ai-review not_run, sheet not_run | judgement not sought: human judgement only |
| 3.2.1 | On Focus | A | required | applicable | checked | keyboard pass, engines pass | keyboard, engines passed; human part unverified |
| 3.2.2 | On Input | A | required | applicable | checked | keyboard pass, engines pass | keyboard, engines passed; human part unverified |
| 3.2.3 | Consistent Navigation | AA | required | not_applicable (page-set) | not_applicable | j-routes not_run, engines not_run | page-set absent |
| 3.2.4 | Consistent Identification | AA | required | not_applicable (page-set) | not_applicable | j-routes not_run, engines not_run, ai-review not_run | page-set absent |
| 3.2.5 | Change on Request | AAA | required | applicable | checked | axe pass, keyboard pass, engines pass | axe, keyboard, engines passed; human part unverified |
| 3.2.6 | Consistent Help | A | required | not_applicable (page-set) | not_applicable | j-routes not_run, engines not_run | page-set absent |
| 3.3.1 | Error Identification | A | required | not_applicable (user-input) | not_applicable | j-forms not_run, engines not_run, vo not_run | user-input absent |
| 3.3.2 | Labels or Instructions | A | required | not_applicable (user-input) | not_applicable | axe pass, lint pass, j-forms not_run, engines pass, ai-review not_run | user-input absent |
| 3.3.3 | Error Suggestion | AA | required | not_applicable (user-input) | not_applicable | j-forms not_run, engines not_run, vo not_run | user-input absent |
| 3.3.4 | Error Prevention (Legal, Financial, Data) | AA | required | not_applicable (user-input) | not_applicable | j-forms not_run, engines not_run | user-input absent |
| 3.3.5 | Help | AAA | required | applicable | checked | j-forms pass, engines pass, ai-review not_run | j-forms, engines passed; human part unverified |
| 3.3.6 | Error Prevention (All) | AAA | required | not_applicable (user-input) | not_applicable | j-forms not_run, engines not_run | user-input absent |
| 3.3.7 | Redundant Entry | A | required | not_applicable (multi-step) | not_applicable | j-multi-step not_run, engines not_run | multi-step absent |
| 3.3.8 | Accessible Authentication (Minimum) | AA | required | not_applicable (authentication) | not_applicable | j-auth not_run, engines not_run, sheet not_run | authentication absent |
| 3.3.9 | Accessible Authentication (Enhanced) | AAA | required | not_applicable (authentication) | not_applicable | j-auth not_run, engines not_run, sheet not_run | authentication absent |
| 4.1.2 | Name, Role, Value | A | required | applicable | unverified | axe pass, lint pass, snapshot pass, engines pass, vo not_run, pdf off (feature absent: pdf) | not run: vo |
| 4.1.3 | Status Messages | AA | required | applicable | unverified | j-forms pass, engines pass, vo not_run | not run: vo |
| P01 | Define the product profile | — | required | applicable | unverified | records pass | records passed; a record, indicator, capture or heuristic never makes a row checked |
| P02 | Resolve applicability | — | required | applicable | unverified | records pass, ai-review not_run | records passed; a record, indicator, capture or heuristic never makes a row checked |
| P03 | Establish the baseline | — | required | applicable | unverified | records pass, bundle pass | records, bundle passed; a record, indicator, capture or heuristic never makes a row checked |
| P04 | Select change coverage | — | required | applicable | unverified | records pass, ai-review not_run | records passed; a record, indicator, capture or heuristic never makes a row checked |
| P05 | Combine methods | — | required | applicable | unverified | records pass | records passed; a record, indicator, capture or heuristic never makes a row checked |
| P06 | Verify complete tasks | — | required | applicable | checked | keyboard pass, engines pass, vo pass | keyboard, engines, vo passed; human part unverified |
| P07 | Activate conditional requirements | — | required | applicable | unverified | records pass, ai-review not_run | records passed; a record, indicator, capture or heuristic never makes a row checked |
| P08 | Include disabled users | — | advisory | applicable | unverified | participation not_run | not run: participation |
| P09 | Expand when risk changes | — | required | applicable | unverified | records pass | records passed; a record, indicator, capture or heuristic never makes a row checked |
| P10 | Fix and retest | — | required | applicable | unverified | records pass | records passed; a record, indicator, capture or heuristic never makes a row checked |
| P11 | Keep evidence and claims aligned | — | required | applicable | unverified | records pass, bundle pass | records, bundle passed; a record, indicator, capture or heuristic never makes a row checked |
| SUP01 | Understandable content | — | advisory | applicable | unverified | ai-review not_run | needs people or platforms the owner lacks |
| SUP02 | Reduced motion | — | advisory | applicable | checked | reduced-motion pass, engines pass, native-journey off (feature absent: native-ios, native-android) | reduced-motion, engines passed; human part unverified |
| SUP03 | Generous targets | — | advisory | applicable | checked | target-size pass, engines pass, ios-audit off (feature absent: native-ios), android-checks off (feature absent: native-android) | target-size, engines passed; human part unverified |
| SUP04 | Consistent native navigation and help | — | advisory | not_applicable (native-ios, native-android) | not_applicable | native-journey off (feature absent: native-ios, native-android) | native-ios, native-android absent |
| SUP05 | Preserved work and task feedback | — | advisory | applicable | unverified | j-forms pass, engines pass, vo not_run | not run: vo |
| CONF01 | Target level | — | required | applicable | unverified | records pass, bundle pass | judgement not sought: human judgement only |
| CONF02 | Full pages | — | required | applicable | unverified | records pass | records passed; a record, indicator, capture or heuristic never makes a row checked |
| CONF03 | Complete processes | — | required | applicable | checked | keyboard pass, engines pass | keyboard, engines passed; human part unverified |
| CONF04 | Accessibility support | — | required | applicable | unverified | vo pass | needs people or platforms the owner lacks |
| CONF05 | Non-interference | — | required | applicable | unverified | axe pass, keyboard pass, engines pass, flash-capture off (feature absent: flashing) | needs people or platforms the owner lacks |
| N01 | Native interpretation of 2.1.1 | — | required | not_applicable (native-ios, native-android) | not_applicable | native-journey off (feature absent: native-ios, native-android) | native-ios, native-android absent |
| N02 | Native interpretation of 1.4.4 | — | required | not_applicable (native-ios, native-android) | not_applicable | ios-audit off (feature absent: native-ios), native-journey off (feature absent: native-ios, native-android) | native-ios, native-android absent |
| N03 | Native interpretation of 1.4.10 | — | required | not_applicable (native-ios, native-android) | not_applicable | native-journey off (feature absent: native-ios, native-android) | native-ios, native-android absent |
| N04 | Native interpretation of 1.4.12 | — | required | not_applicable (native-ios, native-android) | not_applicable | records not_run | native-ios, native-android absent |
| N05 | Native interpretation of 2.4.1, 2.4.5, 3.2.3, 3.2.4, 3.2.6 | — | required | not_applicable (native-ios, native-android) | not_applicable | records not_run | native-ios, native-android absent |
| N06 | Native interpretation of 1.4.3, 1.4.10, 2.5.8 | — | required | not_applicable (native-ios, native-android) | not_applicable | records not_run, ios-audit off (feature absent: native-ios), android-checks off (feature absent: native-android) | native-ios, native-android absent |
| N07 | Native interpretation of 2.4.2 | — | required | not_applicable (native-ios, native-android) | not_applicable | native-journey off (feature absent: native-ios, native-android) | native-ios, native-android absent |
| N08 | Native interpretation of 4.1.3 | — | required | not_applicable (native-ios, native-android) | not_applicable | — | native-ios, native-android absent |

## 3. Assessment completeness

Over 66 adopted row(s), applicable or unresolved: 37 checked, 0 failed, 29 unverified (0 of them by an unknown feature), 0 blocked. Apart: 49 not applicable, 0 not adopted.

## 4. Release decision

The owner's, recorded in the project's decisions; this report makes none.

## Footer

- Configured checks did not pass for the stated scope — failed: 1.1.1: vo not run — no result in the run; 2.1.2: vo not run — no result in the run; 2.4.3: vo not run — no result in the run; 4.1.2: vo not run — no result in the run; 4.1.3: vo not run — no result in the run.
- These criteria remain unverified: 1.1.1, 1.3.3, 1.4.5, 1.4.9, 2.1.2, 2.4.3, 2.4.10, 3.1.3, 3.1.4, 3.1.5, 3.1.6, 4.1.2, 4.1.3, P01, P02, P03, P04, P05, P07, P08, P09, P10, P11, SUP01, SUP05, CONF01, CONF02, CONF04, CONF05. Blocked: none.
- Participant testing was not conducted.
