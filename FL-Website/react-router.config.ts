import type { Config } from '@react-router/dev/config';

export default {
  // Pages hosts the client as a SPA; ordinary development/server builds retain SSR.
  ssr: process.env.FL_PAGES_BUILD !== '1',
} satisfies Config;
