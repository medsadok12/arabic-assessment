// Run after the private editions and the m175 instruction inventory are ready.
// No microphone, network probes, media or learner data in this check.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';

const names = ['1/greetings/index.html', '1/introductions/index.html', '1/lesson.html'];
// Exact insertion blocks from the approved answers comparison, version 1.
// The rest of the page must still come from each current private edition.
const approved = new Map([
  [names[0], 'bbab56b055bcd745532abae3e9868d7a1fbd63e91f189930fc62db249135c66c'],
  [names[1], '8abe9c66b471c225bda7801cfafe325f7787dea245940e8b1fb6e915ceb9fcd1'],
  [names[2], '1843d502a7f605fd24a22a68d6b89bf533d107dc75e8d3a6537fd164be5e23a9'],
]);
const check = (ok, part) => { if (!ok) throw Error('M176 verification failed: ' + part); };

export function verifyResponsePage(name, previous, result) {
  const html = result.toString('utf8');
  const block = /\n<script data-m176-responses>([\s\S]*?)<\/script><style data-m176-responses>[\s\S]*?<\/style>\n/g;
  const matches = [...html.matchAll(block)];
  check(matches.length === 1 && html.replace(block, '') === previous.toString('utf8'), name + ' preserved page');
  check(createHash('sha256').update(matches[0][0]).digest('hex') === approved.get(name), name + ' approved response block');
  const code = matches[0][1];
  const script = new Script(code, {filename: 'm176-responses.js'});
  const first = html.indexOf('<script data-m176-responses>');
  check(first < html.indexOf('<script data-m174-player>'), name + ' listener order');
  check(['getUserMedia', 'revokeObjectURL', 'pagehide', 'makeInput(', 'erase', 'playback('].every(k => code.includes(k)), name + ' controls');
  check(!/\b(?:localStorage|sessionStorage|indexedDB|sendBeacon|XMLHttpRequest|WebSocket|fetch)\b/.test(code), name + ' local only');
  if (name === names[1]) {
    const cues = [...html.matchAll(/<script data-m175-player>([\s\S]*?)<\/script>/g)];
    check(cues.length === 1 && first < cues[0].index && code.includes('window.Arem175?.stop()'), 'independent instructions');
    new Script(cues[0][1], {filename: 'm175-player.js'});
  }
  if (name === names[2]) {
    // Any attempt to register a handler or read the DOM would fail here.
    script.runInNewContext({URLSearchParams, location: {search: '?lesson=4'}}, {timeout: 1000});
  }
}

// deliver is the exact Buffer -> Buffer transform used by the route.
export async function verifyResponses({assets, read, deliver}) {
  const {withM175Delivery} = await import('../lib/m175-delivery.mjs');
  const {introductionsDelivery} = await import('../lib/introductions-delivery.mjs');
  const {deliverLamSeven} = await import('../lib/lam-m172/lam-seven-delivery.mjs');
  const {lam172Delivery} = await import('../lib/lam-m172/delivery.mjs');
  for (const role of [0, 1]) {
    for (const [i,name] of names.entries()) {
      const id = assets[name][role];
      check(/^[0-9a-f]{64}$/.test(id), name + ' role');
      const resource = {name, id};
      const bytes = i === 0 ? await readFile(new URL('../.private-greetings/' + id + '.html', import.meta.url))
        : i === 1 ? await introductionsDelivery(resource, read, null) : await deliverLamSeven(resource, read);
      for (const query of i === 2 ? ['', 'lesson=3'] : ['']) {
        const params = new URLSearchParams(query);
        verifyResponsePage(name, withM175Delivery(name, bytes, params), deliver(name, bytes, params));
      }
      if (i === 2) {
        const fourth = await lam172Delivery(resource, read);
        check(fourth.equals(deliver(name, fourth, new URLSearchParams('lesson=4'))), 'fourth lesson unchanged');
      }
    }
    console.log('M176 verified 3 approved response blocks by digest, separate M175, unchanged lesson 4:',role ? 'learner' : 'teacher');
  }
  const audio = Buffer.from([255,251,0,191]);
  check(audio.equals(deliver('1/introductions/instructions/i03.mp3', audio, new URLSearchParams())), 'audio unchanged');
}
