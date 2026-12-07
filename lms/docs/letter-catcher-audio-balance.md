# Letter Catcher audio balance — 2026-12-07

Victory music should be moderate and slightly quieter than clear word speech,
so the listener can use one device volume throughout the game.

The Carnival melody is unchanged. Its MP3 is attenuated by 7 dB, with a versioned
URL to refresh cached copies. Attenuating the file also preserves the balance on
devices that ignore HTML media volume. The shared playback level is 0.9 for the
cue, recorded speech, direct listening, and the existing speech fallback. Reused
media elements reset to this level before each playback.

FFmpeg EBU R128 measurements before the shared playback level:

| Sample | Integrated loudness | True peak |
| --- | --- | --- |
| Original Carnival cue | -18.1 LUFS | -2.6 dBFS |
| Balanced Carnival cue | -25.5 LUFS | -10.0 dBFS |
| Existing giraffe recording | -23.9 LUFS | -8.2 dBFS |
| Existing elephant recording | -23.2 LUFS | -10.0 dBFS |

The teacher's victory-sound toggle and the word-completion gate remain in use.
The cue plays before the word, and finishing the cue cannot unlock Next.

Validation: all 34 audio tests pass, including synchronous mobile playback,
restoring speech volume on the shared player, direct listening with the cue
disabled, cancellation, fallback volume, and pronunciation completion. The
production build passes. The wider suite has three pre-existing failures in
story style checks and a world-island count; the same failures reproduce on
the unchanged baseline. Two additional timeouts under concurrent build load
pass when run separately on both versions.

Do not attenuate the already-balanced MP3 again when making future edits.
Measure new replacement assets against speech and version their URLs.

## Word voice and upload previews — 2026-12-07

Vocabulary recordings use the approved ElevenLabs voice "Hamid - Friendly,
Natural and Positive" (`A9ATTqUUQ6GHu0coCz8t`). The current generation settings
are Eleven v4, Arabic, stability 0.5, similarity 0.75, and clone strength 0.
Preserve spoken dammatan /un/, including in نَمْلَةٌ، فَرَاشَةٌ، نَحْلَةٌ;
the narrator's final-sukun transformation is inappropriate for these words.
Keep teacher-provided recordings and store the replacement audio_url normally.

The editor previously assigned upload data URLs directly to its media preview,
although media-src permits blob: and https: but not data:. AudioPreview now
previews the exact upload bytes through a temporary blob URL and releases it
when the source changes or the editor unmounts. Stored media and upload payloads
stay unchanged, and the content security policy stays unchanged.
