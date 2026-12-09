import { normalizeStoryAudioType, STORY_AUDIO_TYPES } from './story-audio';
import { journeyError } from './learning-journey-access';

export function journeyUploadType(file, kind, bytes) {
  const imageTypes = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
  const type = kind === 'audio' ? normalizeStoryAudioType(file.type, file.name) : file.type;
  const ext = kind === 'audio' ? STORY_AUDIO_TYPES[type] : kind === 'image' ? imageTypes[type] : null;
  if (!ext || bytes.length < 12) throw journeyError('اختر صورة PNG/JPG/WEBP أو ملفًا صوتيًا مدعومًا.');
  const prefix = (at, text) => String.fromCharCode(...bytes.slice(at, at + text.length)) === text;
  let valid = false;
  if (kind === 'image') valid = type === 'image/png' ? bytes[0] === 137 && prefix(1, 'PNG\r\n\x1a\n') : type === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 : prefix(0, 'RIFF') && prefix(8, 'WEBP');
  else if (ext === 'mp3') valid = prefix(0, 'ID3') || bytes[0] === 255 && (bytes[1] & 224) === 224;
  else if (ext === 'wav') valid = prefix(0, 'RIFF') && prefix(8, 'WAVE');
  else if (ext === 'ogg') valid = prefix(0, 'OggS');
  else if (ext === 'webm') valid = bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  else if (ext === 'm4a') valid = prefix(4, 'ftyp');
  else if (ext === 'aac') valid = bytes[0] === 255 && (bytes[1] & 246) === 240;
  if (!valid) throw journeyError('محتوى الملف لا يطابق نوعه المعلن.');
  return { type, ext };
}
