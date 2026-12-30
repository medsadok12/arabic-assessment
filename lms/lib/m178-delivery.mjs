import { withBaaCues, baaTargets } from './m178-baa.mjs';
import { withPracticeCues } from './m178-practice.mjs';

// Called on the selected edition only. Do not convert media to strings.
export function withM178Delivery(name, page, params) {
  if (name !== '1/try.html' && !baaTargets.includes(name)) return page;
  const source = page.toString('utf8');
  const next = name === '1/try.html' ? withPracticeCues(source, params) : withBaaCues(name, source);
  return source === next ? page : Buffer.from(next);
}
