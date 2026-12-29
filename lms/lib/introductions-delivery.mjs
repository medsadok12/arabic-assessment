import { withLamPractice } from './lam-m172/practice.mjs';
// Called only with the resource selected by resolveUnitResource. Checks are
// shared with the production build, including both audiences' inline pages.
import { withDuckWord } from './try-duck-word.mjs';
import { withMimWord } from './mim-word.mjs';
import { withMimAttempts, withMimSession, withMimWritingPage, mimBoardVersion } from './mim-attempts.mjs';
import { withMimReview } from './mim-review.mjs';
import { withMimSyllables } from './mim-syllables.mjs';
import { withMimConversation } from './mim-conversation.mjs';
import { thumbnailSource, correctMimThumbnail } from '../scripts/introductions-thumbnail.mjs';
import { introductionsPrintSources, correctIntroductionsPrint } from '../scripts/introductions-print.mjs';

const original = {
  '1/introductions/index.html': [
    '16f917558d7108ac7007cc872f898b9c1588476b3f7043dc541b1709af74a315',
    '89d80b0cbbfb8628efbd46bc89b52e0a1be9f871d2174c09b44d23f4fa8ddd13',
  ],
  '1/introductions/lesson.js': [
    '4785fa85a60c616150ca7540d381a84f902410e4df7ad9bbfed8799fa9a30bdd',
    'faedbac37a5f98d47603bf8e55dee8003c1e44455db830d219277658fd22a3ee',
  ],
  '1/classroom.js': [
    'd6985b0189f8d5fd82eb9f4a56a644dcfcb66589f0130458c14a7479c837b23b',
    '1d4957cd9e09b66076171c3254336cf01dd8c931404cb9fcf932946325801a04',
  ],
};

// Cache the three fixed PDFs and the worksheet thumbnail only. This avoids
// fetching and rewriting the entire workbook for each PDF viewer range request.
async function edition({ name, id }, read, thumbnail, editions) {
  try {
    if (!editions.has(id)) {
      editions.set(id, read(id).then(bytes => thumbnail
        ? correctMimThumbnail(bytes) : correctIntroductionsPrint(name, bytes)));
    }
    return await editions.get(id);
  } catch (error) {
    editions.delete(id);
    throw error;
  }
}

export function practiceSource(name, source) {
  return withLamPractice(name, withMimWord(name, withDuckWord(name, source)));
}

export async function introductionsDelivery(resource, read, version, editions = new Map()) {
  const {name, id} = resource;
  if (Object.hasOwn(introductionsPrintSources, name) && introductionsPrintSources[name] === id)
    return edition(resource, read, false, editions);
  if (name === '1/introductions/art/mim-print.png' && id === thumbnailSource)
    return edition(resource, read, true, editions);
  if (name === '1/try.html' || name === '1/try.css' || name === '1/try.js' || name === '1/try-data.js')
    return Buffer.from(practiceSource(name, (await read(id)).toString('utf8')));
  if (name === '1/introductions/content.js' || name === '1/introductions/activities.js' || name === '1/introductions/mim.js')
    return Buffer.from(withMimReview(resource, withMimSyllables(resource, withMimConversation(resource, (await read(id)).toString('utf8')))));
  if (!Object.hasOwn(original, name) || !original[name].includes(id)) return read(id);
  if (name === '1/classroom.js' && version !== mimBoardVersion) return read(id);
  const source = (await read(id)).toString('utf8');
  if (name === '1/classroom.js') return Buffer.from(withMimAttempts(source));
  if (name === '1/introductions/lesson.js') return Buffer.from(withMimReview(resource, withMimSession(source)));
  const page = withMimWritingPage(withMimSyllables(resource, withMimConversation(resource, source)));
  return Buffer.from(withMimReview(resource, page));
}
