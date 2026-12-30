import { withM175Delivery } from './m175-delivery.mjs';
import { withM176Responses } from './m176-responses.mjs';

// The lesson and audience have already been resolved by the unit route.
// Keep the previous audio controls and leave all non-lesson assets intact.
export function withM176Delivery(name, bytes, params) {
  const page = withM175Delivery(name, bytes, params);
  if (name !== '1/greetings/index.html' && name !== '1/introductions/index.html'
    && !(name === '1/lesson.html' && params.get('lesson') !== '4')) return page;
  return Buffer.from(withM176Responses(name, page.toString('utf8')), 'utf8');
}
