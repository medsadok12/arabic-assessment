# Sentence Builder: all questions and future additions

Mohamed's instruction, 2026-12-08: English listening followed by arranging the
Arabic sentence applies to the entire exercise, including every future sentence
or picture added to it. Never implement or verify only the first example.

- Prepare the English translation and recorded English prompt for every active
  question. After a correct answer, play its recorded Arabic sentence before
  enabling Continue. Keep the answer hidden before success.
- New editor items start in English listening mode with both audio channels on.
  Keep incomplete additions disabled until their words, translation and recordings
  are ready; do not copy another question's content or media into them.
- Keep all question rendering shared, including images, one-screen mobile layout,
  mint success state and audio replay. Do not request browser fullscreen.
- Preserve uploaded teacher media, independent toggles, points and progress.
  Do not add runtime TTS or silently replace a teacher's recording.
- Generate new speech with ElevenLabs only (Mohamed, 2026-12-08). Use the
  approved Hamid voice for Arabic and the same clear English voice throughout
  an exercise. Never use HeyGen as an audio fallback.
- Verify every active question, including question 4 and the final question, and a
  newly added custom question before reporting the whole exercise complete.

## Approved clean question and success screens — 2026-12-08

Apply Mohamed's two approved mockups to every current and future question.
Before answering, keep the picture with its gold EN listening badge, an empty
lavender answer area, all word choices in one horizontal row, a small hint icon
and the check button. Fit current five-word banks by measuring the real Arabic
font, reducing padding before font size; never reduce below 18px or touch targets
below 48px. Do not wrap the word bank into multiple rows.

After success, hide the entire bank and help, combine the correct sentence,
checkmark and Arabic replay inside one mint card, and show the green Continue
button. Preserve its speech-completion gate. Remove visible instruction titles,
review banners, tap captions, automatic English translations, score/wallet blocks
and duplicate bilingual button labels. Keep meaningful errors, accessible names,
paid-help cost and explicit teacher text/audio toggles. Keep teacher editing
reachable. Preserve the original images, speech, question order, points and
progress; no database rewrite is needed for these layout changes.
