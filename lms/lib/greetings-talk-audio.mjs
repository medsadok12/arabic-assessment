// These are private object digests, shared by the two authorized editions.
// The original release manifest stays byte-identical to its import marker.
export const talkAudio = Object.freeze({
  "1/greetings/audio/anas-t6/fine-and-you-f.mp3": "8437638463e92387e274a38cda97a48f107f16b8316eb2e224a944a3fd9c01f4",
  "1/greetings/audio/anas-t6/how-m.mp3": "e1de14c9827050dd81bfd692dd49196704ae52b02d4abd1b0e5506838dbb7290",
  "1/greetings/audio/anas-t6/name-f.mp3": "02ac9a94edf9e54f4ac15c1fe7e1cd58e4c5a1ee89c15500b04cefe24b83ed66",
  "1/greetings/audio/anas-t6/name-m.mp3": "0f4d91d58c46086263f45ada8833b2b0e26dfc12a9dc0185346c97a2b2d11be8",
  "1/greetings/audio/habibah-t6/how-m.mp3": "e54295b5937b59bda0ad2d6bd80767862bbd9f583340ae3506379178eda2a03e",
  "1/greetings/audio/salama-t6/fine.mp3": "1cd3bdc2687988f287c727553b31ef97c56f2baef31e917dd116a62ea5d6d0f0",
  "1/greetings/audio/salama-t6/how-m.wav": "8d3da7a5b393986bfb7f85666f650bc69679e8db16a925a3b7c358eb3208f094",
  "1/greetings/audio/salama-t6/name.mp3": "6eaca289b09df8503c3636fb1fa015e2182795c3079e90cbc6b03b1b8329b967"
});

// The name-card excerpt is derived from the approved line, never transferred.
export const samiNamePath = '1/greetings/audio/salama-t6/sami.wav';
export const samiNameDigest = 'ee2f8afe25be7170ef32430f3130aab535acf87f310b5f2a8ac4dd11e63bcf54';

// m84. The two approved lines are consecutive PCM frames of the same
// authenticated WAV. The digest pins the 44-byte header and the exact cut.
const dialogue = '1/greetings/audio/repeat/t3.wav';
const recording = '5b5e032496d2d568faec79e6430d24b17066f4c1e2e6ffd033d2e37d6aed6364';
const self = '1/greetings/audio/introductions/maryam-self.wav';
const ask = '1/greetings/audio/introductions/maryam-ask.wav';

export function maryamLine({name,id}, bytes) {
  if (id !== recording || (name !== self && name !== ask)) return bytes;
  const cut = 44 + 53361 * 2; // 16-bit mono at 44.1 kHz
  const samples = name === self ? bytes.subarray(44,cut) : bytes.subarray(cut);
  const wav = Buffer.concat([bytes.subarray(0,44),samples]);
  wav.writeUInt32LE(wav.length - 8,4);
  wav.writeUInt32LE(samples.length,40);
  return wav;
}

export function withTalkAudio(assets) {
  const inventory = { ...assets };
  for (const [path, id] of Object.entries(talkAudio)) {
    if (!Object.hasOwn(inventory, path)) inventory[path] = [id, id];
  }
  if (!Object.hasOwn(inventory, samiNamePath)) inventory[samiNamePath] = [samiNameDigest, samiNameDigest];
  // Preserve any future explicit files. Excerpts inherit each role's access.
  if (assets[dialogue]?.includes(recording)) {
    for (const path of [self,ask]) {
      if (!Object.hasOwn(inventory,path)) inventory[path] = assets[dialogue].map(id => id === recording ? id : null);
    }
  }
  return inventory;
}
