import crypto from 'node:crypto';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`;
}

// A real-looking hash to check against when the user doesn't exist, so a wrong username
// takes as long as a wrong password (no hint about which usernames exist).
const DUMMY = hashPassword(crypto.randomBytes(16).toString('hex'));

export function verifyPassword(password, stored) {
  const valid = typeof stored === 'string' && stored.includes(':');
  const [salt, hash] = (valid ? stored : DUMMY).split(':');
  const expected = Buffer.from(hash, 'hex');
  const actual = crypto.scryptSync(String(password), salt, 64);
  return valid && expected.length === actual.length && crypto.timingSafeEqual(actual, expected);
}
