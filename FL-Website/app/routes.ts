import { index, route, type RouteConfig } from '@react-router/dev/routes';

export default [
  index('routes/home.tsx'),
  route('gifts', 'routes/gifts.tsx'),
  route('occasions/birthday', 'routes/birthday.tsx'),
  route('occasions/valentines-day', 'routes/valentines-day.tsx'),
  route('occasions/anniversary', 'routes/anniversary.tsx'),
  route('occasions/long-distance', 'routes/long-distance.tsx'),
  route('gifts/:slug', 'routes/gift-detail.tsx'),
  route('personalise/:slug', 'routes/personalise.tsx'),
  route('custom', 'routes/custom.tsx'),
  route('how-it-works', 'routes/how-it-works.tsx'),
  route('about', 'routes/about.tsx'),
  route('help', 'routes/help.tsx'),
  route('view-gift', 'routes/view-gift.tsx'),
  route('account', 'routes/account.tsx'),
  route('admin', 'routes/admin.tsx'),
  route('auth/callback', 'routes/auth-callback.tsx'),
  route('privacy-policy.html', 'routes/legal.tsx', { id: 'privacy-policy' }),
  route('terms-and-conditions.html', 'routes/legal.tsx', { id: 'terms-and-conditions' }),
  route('refund-policy.html', 'routes/legal.tsx', { id: 'refund-policy' }),
  ...(process.env.NODE_ENV !== 'production' ? [
    route('storefront-playground', 'routes/storefront-playground.tsx'),
  ] : []),
] satisfies RouteConfig;
