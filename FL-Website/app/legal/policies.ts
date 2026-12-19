export const policies = [
  { path: '/privacy-policy.html', title: 'Privacy Policy', short: 'Privacy', icon: 'account' },
  { path: '/terms-and-conditions.html', title: 'Terms & Conditions', short: 'Terms', icon: 'custom' },
  { path: '/refund-policy.html', title: 'Refund Policy', short: 'Refunds', icon: 'payments' },
] as const;

export function policyFor(pathname: string) {
  const path = pathname.toLowerCase().replace(/\/$/, '');
  return policies.find(policy => policy.path === path);
}
