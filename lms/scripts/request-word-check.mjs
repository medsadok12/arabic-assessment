// Build-only transport for short, independent vocabulary recordings. A valid
// recognition response (including NoMatch) goes to the lexical check once.
const retryable = new Set([408, 429, 500, 502, 503, 504]);
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
export async function requestWordCheck(wav, { key, region, request, wait = delay }) {
  const url = `https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=ar-SA&format=detailed`;
  for (let attempt = 0; attempt < 2; attempt++) {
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
      await wait(800);
      continue;
    }
    if (response.ok) return response.json();
    await response.body?.cancel?.().catch(() => {});
    const status = Number(response.status);
    if (attempt || !retryable.has(status)) {
      console.warn('Word check HTTP status:', status);
      throw Error('word_check_http_failure');
    }
    const seconds = Number(response.headers?.get?.('retry-after'));
    await wait(Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 60000) : 3000);
  }
}
