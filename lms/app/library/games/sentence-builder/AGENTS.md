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
