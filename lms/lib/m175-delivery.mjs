import { withM174Delivery } from './m174-delivery.mjs';
import { withM175Meem } from './m175-meem.mjs';

// The instruction player observes the resolved prompt. Keep all existing
// question players and the original binary responses intact.
export function withM175Delivery(name, bytes, params) {
  const page = withM174Delivery(name, bytes, params);
  if (name !== '1/introductions/index.html') return page;
  return Buffer.from(withM175Meem(name, page.toString('utf8')));
}
