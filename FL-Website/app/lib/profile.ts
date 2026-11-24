import type { Profile } from './database.types';
import { normalizeWhatsAppNumber, whatsAppNumberError } from './whatsapp-number';
export type { Profile };

export function normalizeProfileInput(input: { username?: string; displayName: string; whatsappNumber: string }) {
  const username = input.username?.trim().toLowerCase();
  if (username !== undefined && !/^[a-z][a-z0-9_]{2,23}$/.test(username)) {
    throw new Error('Choose a username with 3–24 letters, numbers or underscores, starting with a letter.');
  }
  const displayName = input.displayName.trim();
  if ([...displayName].length > 80) throw new Error('Please keep your name to 80 characters or fewer.');
  const whatsappNumber = normalizeWhatsAppNumber(input.whatsappNumber);
  if (input.whatsappNumber.trim() && !whatsappNumber) throw new Error(whatsAppNumberError);
  return { ...(username === undefined ? {} : { username }), display_name: displayName || null, whatsapp_number: whatsappNumber };
}
