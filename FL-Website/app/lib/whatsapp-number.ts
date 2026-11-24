export const whatsAppNumberHint = 'Use 10 digits for India (+91), or start with + for another country.';
export const whatsAppNumberError = 'Enter 10 digits for India or a full international WhatsApp number starting with +.';

export function normalizeWhatsAppNumber(value: string): string | null {
  const number = value.replace(/[\s().-]/g, '');
  if (/^[1-9]\d{9}$/.test(number)) return `+91${number}`;
  return /^\+[1-9]\d{7,14}$/.test(number) ? number : null;
}

export function whatsAppNumberForInput(value?: string | null): string {
  const number = value ?? '';
  return /^\+91[1-9]\d{9}$/.test(number) ? number.slice(3) : number;
}
