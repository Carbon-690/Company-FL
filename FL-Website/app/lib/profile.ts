import type { Profile } from './database.types';
export type { Profile };

export function normalizeProfileInput(input: { username?: string; displayName: string; whatsappNumber: string }) {
  const username = input.username?.trim().toLowerCase();
  if (username !== undefined && !/^[a-z][a-z0-9_]{2,23}$/.test(username)) {
    throw new Error('Choose a username with 3–24 letters, numbers or underscores, starting with a letter.');
  }
  const displayName = input.displayName.trim();
  if ([...displayName].length > 80) throw new Error('Please keep your name to 80 characters or fewer.');
  const whatsappNumber = input.whatsappNumber.trim().replace(/[\s().-]/g, '');
  if (whatsappNumber && !/^\+[1-9][0-9]{7,14}$/.test(whatsappNumber)) {
    throw new Error('Enter a valid WhatsApp number with + and your country code, or leave it blank.');
  }
  return { ...(username === undefined ? {} : { username }), display_name: displayName || null, whatsapp_number: whatsappNumber || null };
}
