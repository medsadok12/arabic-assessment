import { withM176Delivery } from './m176-delivery.mjs';
import { withLamInstructions } from './m177-lam.mjs';

// Preserve the already resolved audience and M176 response controls. Leave
// binary resources and the shared assessment of all other lessons untouched.
export function withM177Delivery(name, bytes, params) {
  const page = withM176Delivery(name, bytes, params);
  if (name !== '1/lesson.html' && name !== '1/try.html') return page;
  const previous = page.toString('utf8');
  const current = withLamInstructions(name, previous, params);
  return current === previous ? page : Buffer.from(current, 'utf8');
}
