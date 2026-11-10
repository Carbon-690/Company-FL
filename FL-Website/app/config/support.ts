const supportMessage = 'Hello ForeverLink, I need help with an order or delivery.';

/** International business number including country code, digits only (no + or spaces). */
export function getWhatsAppSupportUrl(number: string | undefined, message = supportMessage): string | null {
  const digits = number?.trim();
  if (!digits || !/^[1-9]\d{6,14}$/.test(digits)) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
