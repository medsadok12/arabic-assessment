import { getRole, isSuspended } from './auth-role.js';

// URLSearchParams.get('next') already decoded the outer parameter. Accept only
// catalog pages, lesson directories and printable documents on this origin.
const page = /^\/learn\/units(?:\/[1-9](?:\/[\w-]+)*(?:\/[\w-]+\.(?:html|pdf))?)?\/?$/;
// The printed greetings workbook also has a direct QR link to this dialogue.
const dialogue = '/learn/units/1/greetings/audio/meeting/dialogue.mp3';
const anchor = /^#(?:[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*|page=[1-9]\d*)$/;
const options = { lesson: /^(?:[1-9]|1\d|2[0-8])$/, lang: /^(?:ar|en|fr)$/ };

export function unitReturnPath(value, inheritedHash = '') {
  if (typeof value !== 'string' || value.length > 512 || /[\s%\\]/.test(value)) return null;
  if (value === dialogue) return dialogue;
  const [address, hash, extra] = value.split('#');
  if (extra !== undefined || (hash !== undefined && !anchor.test('#' + hash))) return null;
  const [path, query, rest] = address.split('?');
  if (rest !== undefined || !page.test(path) || /\.(html|pdf)\/$/.test(path)) return null;
  if (query !== undefined) {
    const seen = new Set();
    for (const pair of query.split('&')) {
      const [key, val, more] = pair.split('=');
      if (more !== undefined || seen.has(key) || !Object.hasOwn(options, key) || !options[key].test(val)) return null;
      seen.add(key);
    }
  }
  // An HTTP redirect keeps the exercise hash in the browser, never on the server.
  if (hash === undefined && inheritedHash && value.length + inheritedHash.length <= 512 && anchor.test(inheritedHash)) {
    return value + inheritedHash;
  }
  return value;
}

// Authentication still goes through the original portal and onboarding gates.
// This only chooses a destination. Every unit request checks access again.
export function unitReturnForUser(user, value) {
  if (!['student','teacher','admin','super_admin'].includes(getRole(user)) ||
      isSuspended(user) || user.app_metadata?.temp_password ||
      (user.app_metadata?.provider !== 'google' && !user.email_confirmed_at)) return null;
  return unitReturnPath(value);
}
