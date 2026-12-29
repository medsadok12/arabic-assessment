// Isolate the spoken name, never the preceding "اسمي". The approved original
// is already in private curriculum storage. No TTS, client trimming or public URL.
import { createHash } from 'node:crypto';
import { MPEGDecoder } from 'mpg123-decoder';
import { talkAudio } from '../lib/greetings-talk-audio.mjs';

const source = talkAudio['1/greetings/audio/salama-t6/name.mp3'];
const hash = data => createHash('sha256').update(data).digest('hex');

export async function extractName(bytes) {
  if (hash(bytes) !== source) throw Error('Check Sami source');
  const decoder = new MPEGDecoder();
  await decoder.ready;
  try {
    const {sampleRate: rate, channelData, samplesDecoded, errors} = decoder.decode(bytes);
    if (errors.length || rate !== 44100 || samplesDecoded !== 43776)
      throw Error('Check approved name timing');
    const start = Math.round(rate * 0.420);
    const lead = Math.round(rate * 0.080);
    const fade = Math.round(rate * 0.004);
    const gain = 10 ** (4.1 / 20);
    const size = 2 * (lead + samplesDecoded - start);
    const wav = Buffer.alloc(44 + size);
    wav.write('RIFF', 0);
    wav.writeUInt32LE(size + 36, 4);
    wav.write('WAVEfmt ', 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(rate, 24);
    wav.writeUInt32LE(2 * rate, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write('data', 36);
    wav.writeUInt32LE(size, 40);
    for (let i = start; i < samplesDecoded; i++) {
      const s = channelData[0][i] * gain * Math.min(1, (i - start) / fade);
      wav.writeInt16LE(Math.min(32767, Math.max(-32768, Math.round(32768 * s))), 44 + 2 * (lead + i - start));
    }
    return wav;
  } finally {
    decoder.free();
  }
}

// Store the derivative once, by its own digest, in the same private bucket.
// Concurrent production builds can only add the exact same immutable object.
export async function ensureSamiName(storage, keyFor, id) {
  const key = keyFor(id);
  let {data} = await storage.download(key);
  if (!data) {
    const {data: recording, error} = await storage.download(keyFor(source));
    if (error || !recording) throw Error('Missing original Sami recording');
    const bytes = await extractName(Buffer.from(await recording.arrayBuffer()));
    if (hash(bytes) !== id) throw Error('Check name excerpt before upload');
    const {error: upload} = await storage.upload(key, bytes, {
      contentType: 'application/octet-stream', cacheControl: '0', upsert: false,
    });
    if (upload && Number(upload.statusCode) !== 409 && !/duplicate|already exists/i.test(upload.message))
      throw Error('Could not store private name excerpt');
    data = (await storage.download(key)).data;
  }
  if (!data || hash(Buffer.from(await data.arrayBuffer())) !== id) throw Error('Invalid name excerpt');
  console.log('Introductions name card: verified private Sami excerpt', id);
}
