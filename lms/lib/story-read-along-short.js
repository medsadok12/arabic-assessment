/* Short-recording fallback for Speech resources without fast transcription.
   Only the alignment request gets decoded PCM. Story playback keeps its exact
   original recording and URL. Azure pronunciation assessment supplies real
   word offsets; no timing is inferred from text length or audio duration. */

const SAMPLE_RATE = 16000;
const MAX_SECONDS = 29;
const MAX_BYTES = 25 * 1024 * 1024;

function fail(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function audioBytes(bytes) {
  if (bytes instanceof Uint8Array) return bytes;
  if (bytes instanceof ArrayBuffer) return new Uint8Array(bytes);
  throw fail('short_audio_invalid');
}

function checkedPcm(channelData, sampleRate) {
  if (!Array.isArray(channelData) || !channelData.length || channelData.length > 8
    || !Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 192000) throw fail('short_pcm_invalid');
  const frames = channelData[0]?.length;
  if (!Number.isInteger(frames) || frames < 1 || channelData.some(channel => !(channel instanceof Float32Array) || channel.length !== frames)) throw fail('short_pcm_invalid');
  const duration = frames / sampleRate;
  if (duration > MAX_SECONDS) throw fail('short_audio_too_long');
  return { frames, duration };
}

/** Downmix/resample actual samples without changing their playback duration. */
export function readAlongPcmToWav(channelData, sampleRate) {
  const { frames } = checkedPcm(channelData, sampleRate);
  const outputFrames = Math.floor(frames * SAMPLE_RATE / sampleRate);
  if (!outputFrames) throw fail('short_pcm_invalid');
  const wav = Buffer.alloc(44 + outputFrames * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVE', 8);
  wav.write('fmt ', 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22); wav.writeUInt32LE(SAMPLE_RATE, 24);
  wav.writeUInt32LE(SAMPLE_RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(outputFrames * 2, 40);
  const sampleAt = position => {
    let sum = 0;
    for (const channel of channelData) {
      const value = channel[position];
      if (!Number.isFinite(value)) throw fail('short_pcm_invalid');
      sum += value;
    }
    return sum / channelData.length;
  };
  for (let i = 0; i < outputFrames; i++) {
    const position = i * sampleRate / SAMPLE_RATE;
    const left = Math.min(frames - 1, Math.floor(position));
    const right = Math.min(frames - 1, left + 1);
    const weight = position - left;
    const value = Math.max(-1, Math.min(1, sampleAt(left) * (1 - weight) + sampleAt(right) * weight));
    wav.writeInt16LE(Math.round(value * (value < 0 ? 32768 : 32767)), 44 + i * 2);
  }
  return wav;
}

function readPcmWav(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const nameAt = offset => String.fromCharCode(...bytes.subarray(offset, offset + 4));
  if (bytes.length < 44 || nameAt(0) !== 'RIFF' || nameAt(8) !== 'WAVE') throw fail('short_wav_invalid');
  let format = null, data = null;
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const name = nameAt(offset), size = view.getUint32(offset + 4, true), start = offset + 8;
    if (start + size > bytes.length) throw fail('short_wav_invalid');
    if (name === 'fmt ') {
      if (size < 16 || format) throw fail('short_wav_invalid');
      format = { codec: view.getUint16(start, true), channels: view.getUint16(start + 2, true),
        sampleRate: view.getUint32(start + 4, true), blockAlign: view.getUint16(start + 12, true), bits: view.getUint16(start + 14, true) };
    }
    if (name === 'data') {
      if (data) throw fail('short_wav_invalid');
      data = { start, size };
    }
    offset = start + size + (size % 2);
  }
  if (!format || !data || format.codec !== 1 || format.bits !== 16
    || !Number.isInteger(format.channels) || format.channels < 1 || format.channels > 8
    || !Number.isInteger(format.sampleRate) || format.sampleRate < 8000 || format.sampleRate > 192000
    || format.blockAlign !== format.channels * 2 || !data.size || data.size % format.blockAlign) throw fail('short_wav_unsupported');
  const frames = data.size / format.blockAlign;
  if (frames / format.sampleRate > MAX_SECONDS) throw fail('short_audio_too_long');
  const channels = Array.from({ length: format.channels }, () => new Float32Array(frames));
  for (let i = 0; i < frames; i++) {
    for (let channel = 0; channel < format.channels; channel++) {
      channels[channel][i] = view.getInt16(data.start + (i * format.channels + channel) * 2, true) / 32768;
    }
  }
  return { channelData: channels, sampleRate: format.sampleRate };
}

async function readMp3(bytes) {
  const { MPEGDecoder } = await import('mpg123-decoder');
  const decoder = new MPEGDecoder();
  try {
    await decoder.ready;
    const pieces = [];
    let sampleRate = 0, frames = 0, channelCount = 0;
    // Stream bounded chunks so a long compressed file cannot allocate an
    // unbounded decoded buffer before its duration is checked.
    for (let offset = 0; offset < bytes.length; offset += 4096) {
      const decoded = decoder.decode(bytes.subarray(offset, offset + 4096));
      if (decoded.errors?.length) throw fail('short_mp3_invalid');
      if (!decoded.samplesDecoded) continue;
      if (!Number.isInteger(decoded.sampleRate) || decoded.sampleRate < 8000 || decoded.sampleRate > 192000
        || !Array.isArray(decoded.channelData) || !decoded.channelData.length || decoded.channelData.length > 8) throw fail('short_mp3_invalid');
      if (sampleRate && (sampleRate !== decoded.sampleRate || channelCount !== decoded.channelData.length)) throw fail('short_mp3_invalid');
      sampleRate = decoded.sampleRate; channelCount = decoded.channelData.length;
      const length = decoded.channelData[0]?.length;
      if (length !== decoded.samplesDecoded || decoded.channelData.some(channel => !(channel instanceof Float32Array) || channel.length !== length)) throw fail('short_mp3_invalid');
      frames += length;
      if (frames / sampleRate > MAX_SECONDS) throw fail('short_audio_too_long');
      pieces.push(decoded.channelData);
    }
    if (!frames || !sampleRate) throw fail('short_mp3_invalid');
    const channels = Array.from({ length: channelCount }, () => new Float32Array(frames));
    let position = 0;
    for (const piece of pieces) {
      piece.forEach((channel, i) => channels[i].set(channel, position));
      position += piece[0].length;
    }
    return { channelData: channels, sampleRate };
  } finally {
    decoder.free();
  }
}

export async function decodeReadAlongAudio(input, type = '') {
  const bytes = audioBytes(input);
  if (!bytes.length || bytes.length > MAX_BYTES) throw fail('short_audio_invalid');
  const baseType = String(type).split(';')[0].trim().toLowerCase();
  const wave = bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF'
    && String.fromCharCode(...bytes.subarray(8, 12)) === 'WAVE';
  if (wave || ['audio/wav', 'audio/x-wav', 'audio/wave'].includes(baseType)) return readPcmWav(bytes);
  const mp3 = (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33)
    || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
  if (mp3 || ['audio/mpeg', 'audio/mp3'].includes(baseType)) return readMp3(bytes);
  throw fail('short_audio_type_unsupported');
}

function numericTicks(value) {
  if (typeof value === 'string' && !/^\d+$/.test(value)) return null;
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const ticks = Number(value);
  return Number.isSafeInteger(ticks) && ticks >= 0 ? ticks : null;
}

export function shortReadAlongResult(result, durationSeconds) {
  if (result?.RecognitionStatus !== 'Success' || !Array.isArray(result.NBest?.[0]?.Words)) throw fail('short_recognition_failed');
  const words = [];
  let previous = -1;
  for (const word of result.NBest[0].Words) {
    if ((word?.PronunciationAssessment?.ErrorType ?? word?.ErrorType) === 'Omission') continue;
    const offset = numericTicks(word?.Offset), duration = numericTicks(word?.Duration);
    if (typeof word?.Word !== 'string' || !word.Word.trim() || offset === null || duration === null || duration <= 0
      || offset < previous || (offset + duration) / 1e7 > durationSeconds + .2) continue;
    previous = offset;
    words.push({ text: word.Word, offsetMilliseconds: offset / 10000, durationMilliseconds: duration / 10000 });
  }
  if (!words.length) throw fail('short_word_timestamps_missing');
  return { durationMilliseconds: Math.round(durationSeconds * 1000), phrases: [{ words }] };
}

export async function transcribeShortReadAlong({ bytes, type, text, key, region, signal }) {
  const secret = String(key || '').trim();
  const location = String(region || 'eastus').trim().toLowerCase();
  if (!secret || /[\r\n]/.test(secret) || !/^[a-z0-9]+$/.test(location)) throw fail('short_speech_config_invalid');
  if (typeof text !== 'string' || !text.trim()) throw fail('short_reference_invalid');
  const assessment = Buffer.from(JSON.stringify({ ReferenceText: text, Granularity: 'Word', GradingSystem: 'HundredMark', Dimension: 'Basic', EnableMiscue: 'True' }), 'utf8').toString('base64');
  if (assessment.length > 8192) throw fail('short_reference_too_long');
  const { channelData, sampleRate } = await decodeReadAlongAudio(bytes, type);
  const { duration } = checkedPcm(channelData, sampleRate);
  const wav = readAlongPcmToWav(channelData, sampleRate);
  const response = await fetch(`https://${location}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=ar-SA&format=detailed`, {
    method: 'POST',
    headers: { 'Ocp-Apim-Subscription-Key': secret, 'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000', Accept: 'application/json', 'Pronunciation-Assessment': assessment },
    body: wav,
    signal: signal || AbortSignal.timeout(25000),
  });
  if (!response.ok) throw fail(`short_speech_http_${response.status}`);
  let result;
  try { result = await response.json(); } catch { throw fail('short_speech_response_invalid'); }
  return shortReadAlongResult(result, duration);
}
