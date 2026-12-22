// The storefront and gift detail surfaces in app/components supply the paper,
// wine and peach-to-blush colors. The shared header supplies the plum and coral.
export const site = 'https://foreverlink.online';
export const colors = {
  canvas: '#ede6da',
  paper: '#fffdf8',
  header: '#f6f2e9',
  ink: '#2c241f',
  muted: '#624f49',
  wine: '#65243c',
  action: '#8c3050',
  coral: '#ac3053',
  peach: '#fff8eb',
  blush: '#f9f2e7',
  rose: '#f5e3df',
  rule: '#e3d6c7',
} as const;

export const serif = "'DM Serif Display',Georgia,'Times New Roman',serif";
export const sans = "'DM Sans','Segoe UI',Arial,sans-serif";
export const mono = "'Courier New',Courier,monospace";
export const emailWidth = 584;

export const fontStyles = `
@font-face { font-family:'DM Serif Display';font-style:normal;font-weight:400;src:url('${site}/assets/fonts/dm-serif-display/regular.woff2') format('woff2'); }
@font-face { font-family:'DM Serif Display';font-style:italic;font-weight:400;src:url('${site}/assets/fonts/dm-serif-display/italic.woff2') format('woff2'); }
@font-face { font-family:'DM Sans';font-style:normal;font-weight:400 700;src:url('${site}/assets/fonts/dm-sans/variable-latin.woff2') format('woff2'); }`;

export const responsiveStyles = `
@media screen and (max-width:480px) {
  .email-gutter { padding:12px 8px !important; }
  .email-header,.email-footer { padding:19px 22px !important; }
  .email-hero { padding:30px 22px !important; }
  .email-hero-compact { padding:23px 22px !important; }
  .email-content { padding:24px 22px !important; }
  .email-title { font-size:36px !important;line-height:1.1 !important; }
  .email-hero-compact .email-title { font-size:31px !important; }
  .email-code { font-size:28px !important;letter-spacing:2px !important; }
  .email-thumb { width:80px !important;height:80px !important; }
  .email-thumb-cell { width:80px !important; }
  .email-detail-label,.email-detail-value { padding:9px 11px !important; }
}`;

// Leave the solid inline surface in clients that apply their own color inversion.
export const colorSchemeStyles = `
@media (prefers-color-scheme:light) {
  .email-gift-hero { background-image:linear-gradient(125deg,${colors.peach},${colors.blush} 72%); }
}
@media (prefers-color-scheme:dark) {
  .email-canvas { background-color:#21191f !important; }
  .email-paper,.email-header,.email-footer { background-color:#2c2129 !important; }
  .email-hero { background-color:#402933 !important;background-image:none !important; }
  .email-card,.email-badge,.email-code-cell { background-color:#392730 !important; }
  .email-rule { border-color:#674653 !important; }
  .email-ink,.email-title,.email-brand { color:#fff6ef !important; }
  .email-muted { color:#e7cdd3 !important; }
  .email-accent,.email-link,.email-code { color:#ffc0ca !important; }
  .email-dot { color:#ff8094 !important; }
  .email-button { background-color:#f7c6ce !important; }
  .email-button-link { color:#491923 !important; }
}`;
