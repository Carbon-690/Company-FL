export function isShortGiftToken(token: string): boolean {
  return token.length === 6 && /^[A-Za-z0-9]{6}$/.test(token) && token.replace(/[0-9]/g, '').length === 4;
}

export function isGiftToken(token: unknown): token is string {
  return typeof token === 'string' && (/^[a-f0-9]{64}$/.test(token) || isShortGiftToken(token));
}

export function giftTokenFromHash(hash: string): string | null {
  if (!hash.startsWith('#gift=')) return null;
  const token = hash.slice('#gift='.length);
  return isGiftToken(token) ? token : null;
}
