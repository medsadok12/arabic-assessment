// Evidence from the last successful Azure Speech check before the M175 release.
// Use it BEFORE network access and only for these exact, revalidated source bytes.
// Never use it to replace a live failure or to supply an expected transcript.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const location = new URL('../content/letter-catcher/approved-words-20261230.json', import.meta.url);
const snapshotHash = 'ff5990831b55275e0d845c6ea27168df91edf1389919dffb133c1783d2a80ce5';
export async function wordsRequiringRecognition(files, accepts, log = console.log) {
  const raw = await readFile(location);
  if (createHash('sha256').update(raw).digest('hex') !== snapshotHash) throw Error('word_proofs_untrusted');
  const { proofs, provider, date, sourceUri, sourceCommit } = JSON.parse(raw);
  const index = new Map(proofs.map(p => [p.key, p]));
  if (index.size !== 31 || proofs.length !== index.size) throw Error('word_proofs_count');
  const pending = [];
  for (const file of files) {
    const proof = index.get(file.key);
    const expected = file.word ?? file.text;
    if (!proof || file.sha256 !== proof.sha256 || expected !== proof.expected) {
      pending.push(file);
      continue;
    }
    if (!accepts(expected, proof.recognized)) throw Error('word_proof_mismatch_' + file.key);
    log(JSON.stringify({ key: file.key, recognized: proof.recognized, confidence: proof.confidence,
      sha256: file.sha256, proofSource: { type: 'approved-cached', provider, date, sourceUri, sourceCommit } }));
  }
  log(JSON.stringify({ approvedWordChecks: files.length - pending.length, requireLiveCheck: pending.length }));
  return pending;
}
