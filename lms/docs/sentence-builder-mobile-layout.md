# Sentence game mobile layout — 2026-12-08

Mohamed requested one complete game screen on phones, with no vertical scrolling before or after an answer.

- Use the dynamic viewport height and safe-area insets. Reserve a row for the result and action; never float it over the answer or word bank.
- Give the picture the remaining space and contain the entire image. Keep word and navigation touch targets at least 48px.
- Put exit, audio, progress and the teacher edit shortcut in one toolbar. The embedded editor preview retains its normal page layout.
- **Updated at Mohamed's request, 2026-12-08:** do not call the browser Fullscreen API from this game, automatically or through a toolbar button. Its browser-owned exit notice must not interrupt the question. Keep the fixed dynamic-viewport layout and safe-area insets; installed-app display settings and other activities remain unchanged.
- Keep the exit available on loading, error and completion screens. Preserve lesson content, recordings, points, answer validation and the Arabic audio completion gate.

Validation: rendered the actual Game component with the production Noto Naskh Arabic font at 320×568, 360×640, 360×720, 390×844 and 844×390. Checked initial, wrong and correct answers, rotation, the five-word Arabic bank and teacher/student toolbar variants. The measured page and play regions had no overflow and the controls stayed inside the viewport. Also reviewed 768×1024 tablet and 1280×800 desktop layouts. The preview console had no application errors.

75 targeted game, browser-fullscreen suppression, shared fullscreen, PWA and recovery tests passed. Next production build passed. The wider suite had 2015 passes and 14 existing failures in story CSS and historical Sami page-map tests; the same 14 failures were reproduced on the unchanged base commit 0e1139af944dc9382c2ff103dc0a586a0e46f477.


## Approved clean layouts — 2026-12-08

The question screen now uses the image's gold EN listening badge, a lavender
answer area, one measured horizontal word bank and a small hint icon. The success
screen replaces the bank and help with one mint sentence card containing Arabic
replay and a checkmark. Continue stays green and locked during Arabic speech.
Instruction headings, review banners, captions, automatic English translations,
wallet/reward blocks and duplicated button translations are removed from the
visible board. Explicit teacher text/audio settings and meaningful errors remain.
Paid help has a small cost badge; the free preview/review has only the icon.

The card and action occupy reserved rows within the viewport. Arabic font loading
and width changes remeasure the bank, preserving 18px minimum text and 48px touch
targets. Word animations temporarily ignore pointer hits so rapid selections
cannot accidentally undo a flying card. No browser Fullscreen API is introduced.


Clean-layout validation: 62 targeted tests passed and Next.js production build
passed. Exercised all six questions with real prerecorded audio and rapid card
taps. Every bank stayed on one line, every success hid the bank, and Continue
waited for Arabic speech. Inspected phone 320×568, 360×640, 390×844, landscape
844×390, tablet 820×1180 and desktop 1280×800. Current five-word banks had no
horizontal overflow and all controls remained visible; the desktop page's extra
12px were removed. Full suite: 2026 passed, with the same 14 existing story/CSS
failures recorded above. No lesson, media, progress or reward data is rewritten.
