import { expect, test } from '@playwright/test';
import { getWhatsAppSupportUrl } from '../app/config/support';

test('support URL rejects absent, malformed, placeholder and injected numbers', () => {
  for (const number of [undefined, '', ' ', '91XXXXXXXXXX', '+12025550123', '1 202 555 0123', '0123456789', '123456', '1234567890123456', 'https://example.com', '12025550123?text=other']) {
    expect(getWhatsAppSupportUrl(number)).toBeNull();
  }
});

test('support URL uses the configured number and encodes only the approved generic message', () => {
  // Reserved fictional NANP number; never configured as a live support destination.
  expect(getWhatsAppSupportUrl(' 12025550123 ')).toBe('https://wa.me/12025550123?text=Hello%20ForeverLink%2C%20I%20need%20help%20with%20an%20order%20or%20delivery.');
});
