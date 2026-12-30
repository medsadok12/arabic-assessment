// Build-only transport for short, independent vocabulary recordings. A valid
// recognition response (including NoMatch) goes to the lexical check once.
const retryable = new Set([408, 429, 500, 502, 503, 504]);
// The same approved WAV can receive HTTP 400 between two successful
// checks. Retry only a well-framed mono PCM request, never a transcript.
function isValidatedPcm(wav) {
  return Buffer.isBuffer(wav) && wav.length > 44 && wav.length <= 192044 && wav.length % 2 === 0
    && wav.toString('ascii', 0, 4) === 'RIFF' && wav.readUInt32LE(4) === wav.length - 8
    && wav.toString('ascii', 8, 16) === 'WAVEfmt ' && wav.readUInt32LE(16) === 16
    && wav.readUInt16LE(20) === 1 && wav.readUInt16LE(22) === 1
    && wav.readUInt32LE(24) === 16000 && wav.readUInt32LE(28) === 32000
    && wav.readUInt16LE(32) === 2 && wav.readUInt16LE(34) === 16
    && wav.toString('ascii', 36, 40) === 'data' && wav.readUInt32LE(40) === wav.length - 44;
}
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
export async function requestWordCheck(wav, { key, region, request, wait = delay }) {
  const url = `https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=ar-SA&format=detailed`;
  const wavBackoffMs = [800, 1500, 2500, 4000];
  let retryWav = true;
  for (let attempt = 0; ; attempt++) {
    let response;
    try {
      response = await request(url, {
        method: 'POST',
        headers: { 'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000',
          Accept: 'application/json', Connection: 'close' },
        body: wav, signal: AbortSignal.timeout(25000),
      });
    } catch (error) {
      const timeout = error?.name === 'TimeoutError';
      if (attempt || !(timeout || error instanceof TypeError || error?.code === 'ECONNRESET')) {
        console.warn('Word check transport failed:', timeout ? 'timeout' : 'connection');
        throw error;
      }
      retryWav = false;
      await wait(800);
      continue;
    }
    if (response.ok) return response.json();
    const status = Number(response.status);
    if (status === 400 && retryWav && attempt < wavBackoffMs.length && isValidatedPcm(wav)) {
      const data = await response.json().catch(() => null);
      if (data && (data.RecognitionStatus != null || data.NBest != null))
        throw Error('word_check_http_failure');
      console.warn('Word check rejected before recognition (400), retry', attempt + 1);
      await wait(wavBackoffMs[attempt]);
      continue;
    }
    await response.body?.cancel?.().catch(() => {});
    if (attempt || !retryable.has(status)) {
      console.warn('Word check HTTP status:', status);
      throw Error('word_check_http_failure');
    }
    retryWav = false;
    const seconds = Number(response.headers?.get?.('retry-after'));
    await wait(Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 60000) : 3000);
  }
}
