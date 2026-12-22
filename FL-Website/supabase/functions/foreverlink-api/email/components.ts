import { colors, colorSchemeStyles, emailWidth, fontStyles, mono, responsiveStyles, sans, serif, site } from './theme.ts';

const table = 'role="presentation" border="0" cellpadding="0" cellspacing="0"';
const supportUrl = `${site}/help#contact-support`;

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]!);
}

function wordmark(size: number, linked: boolean) {
  const tag = linked ? 'a' : 'span';
  const href = linked ? ` href="${site}/"` : '';
  const aria = linked ? ' aria-label="Forever Link home"' : '';
  return `<${tag}${href} class="email-brand"${aria} style="color:${colors.ink};font-family:${serif};font-size:${size}px;line-height:1.15;letter-spacing:-0.035em;text-decoration:none;white-space:nowrap;">Forever&nbsp;Link<span class="email-dot" style="color:${colors.coral};margin-left:2px;">.</span></${tag}>`;
}

function brandedHeader(linked: boolean) {
  // Scarf colours stay visible even when a mail client blocks remote artwork.
  const diamonds = ['#d46368', '#6b9075', '#dd913a', '#9f6b90']
    .map(color => `<span style="color:${color};">&#9670;</span>`).join('');
  return `<tr><td class="email-header email-rule" bgcolor="${colors.header}" style="background-color:${colors.header};border-bottom:1px solid ${colors.rule};border-radius:9px 9px 0 0;padding:19px 40px;">
    <table ${table} width="100%"><tr>
      <td>${wordmark(28, linked)}</td>
      <td align="right" aria-hidden="true" style="font:14px/1 Arial,sans-serif;letter-spacing:1px;white-space:nowrap;">${diamonds}</td>
    </tr></table>
  </td></tr>`;
}

function brandedFooter(reference: string, linked: boolean) {
  return `<tr><td class="email-footer email-rule" bgcolor="${colors.header}" style="background-color:${colors.header};border-top:1px solid ${colors.rule};border-radius:0 0 9px 9px;padding:21px 40px;">
    ${wordmark(21, linked)}
    <p class="email-muted" style="margin:9px 0 0;color:${colors.muted};font-family:${sans};font-size:13px;line-height:20px;overflow-wrap:anywhere;">${secondaryLink('Contact support', supportUrl)}${reference ? `<br>Support reference ${escapeHtml(reference)}` : ''}</p>
  </td></tr>`;
}

export function secondaryLink(label: string, url: string) {
  return `<a href="${escapeHtml(url)}" class="email-link" style="color:${colors.action};font-weight:600;text-decoration:underline;">${escapeHtml(label)}</a>`;
}

type Action = { label: string; url: string };

function primaryButton({ label, url }: Action, align: 'left' | 'center') {
  return `<table ${table} align="${align}" style="margin:${align === 'center' ? '0 auto' : '0'};"><tr>
    <td class="email-button" align="center" bgcolor="${colors.action}" style="background-color:${colors.action};border-radius:5px;mso-padding-alt:13px 26px;">
      <a class="email-button-link" href="${escapeHtml(url)}" style="display:inline-block;padding:13px 26px;mso-padding-alt:0;color:#fffaf4;font-family:${sans};font-size:15px;font-weight:700;line-height:20px;text-decoration:none;border-radius:5px;">${escapeHtml(label)}</a>
    </td></tr></table>`;
}

function label(text: string) {
  return `<p class="email-muted" style="margin:0 0 9px;color:${colors.muted};font-family:${sans};font-size:11px;line-height:16px;font-weight:700;letter-spacing:2.2px;text-transform:uppercase;">${escapeHtml(text)}</p>`;
}

export function paragraph(text: string) {
  return `<p class="email-ink" style="margin:0;color:${colors.ink};font-family:${sans};font-size:15px;line-height:24px;overflow-wrap:anywhere;">${escapeHtml(text)}</p>`;
}

type Hero = {
  title: string;
  emphasis?: string;
  description: string;
  label?: string;
  status?: string;
  action?: Action;
  gift?: boolean;
  compact?: boolean;
};

function editorialHero(hero: Hero, internalAlert = false) {
  const align = hero.gift ? 'center' : 'left';
  const background = hero.gift ? colors.peach : colors.blush;
  const heroClass = hero.gift ? ' email-gift-hero' : hero.compact ? ' email-hero-compact' : '';
  const padding = hero.compact ? '25px 40px 28px' : '36px 40px 38px';
  const titleSize = hero.compact ? 37 : 46;
  return `<tr><td class="email-hero${heroClass}" align="${align}" bgcolor="${background}" style="padding:${padding};background-color:${background};text-align:${align};${internalAlert ? 'border-radius:0 0 9px 9px;' : ''}">
    ${hero.label ? label(hero.label) : ''}
    <h1 class="email-title" style="margin:0;color:${colors.ink};font-family:${serif};font-size:${titleSize}px;line-height:1.08;font-weight:400;letter-spacing:-0.032em;">${escapeHtml(hero.title)}${hero.emphasis ? ` <em class="email-accent" style="color:${colors.action};font-weight:400;">${escapeHtml(hero.emphasis)}</em>` : ''}</h1>
    ${hero.status ? `<p style="margin:13px 0 0;">${statusBadge(hero.status)}</p>` : ''}
    <p class="email-ink" style="margin:14px 0 0;color:${colors.ink};font-family:${sans};font-size:16px;line-height:25px;overflow-wrap:anywhere;">${escapeHtml(hero.description)}</p>
    ${hero.action ? `<table ${table} width="100%"><tr><td height="19" style="height:19px;font-size:1px;line-height:19px;">&nbsp;</td></tr></table>${primaryButton(hero.action, align)}` : ''}
  </td></tr>`;
}

function statusBadge(status: string) {
  return `<span class="email-badge email-accent" style="display:inline-block;background-color:${colors.rose};border-radius:999px;padding:5px 11px;color:${colors.wine};font-family:${sans};font-size:12px;line-height:17px;font-weight:700;">${escapeHtml(status)}</span>`;
}

function sectionHeading(text: string) {
  return `<h2 class="email-ink" style="margin:0 0 11px;color:${colors.wine};font-family:${serif};font-size:23px;line-height:1.2;font-weight:400;">${escapeHtml(text)}</h2>`;
}

export function productPreview(title: string, thumbnail: string | undefined, names: string[]) {
  return `<table ${table} width="100%" class="email-card email-rule" bgcolor="${colors.header}" style="width:100%;background-color:${colors.header};border:1px dashed #bd8b81;border-radius:6px;">
    <tr><td style="padding:12px;">
      <table ${table} width="100%" style="width:100%;table-layout:fixed;"><tr>
        ${thumbnail ? `<td width="96" class="email-thumb-cell" valign="middle" style="width:96px;"><img class="email-thumb" src="${escapeHtml(thumbnail)}" width="96" height="96" alt="" style="display:block;width:96px;height:96px;border:0;border-radius:9px;background-color:${colors.rose};"></td>` : ''}
        <td valign="middle" style="padding:${thumbnail ? '6px 10px 6px 16px' : '8px 10px'};">
          ${label('Digital gift')}
          <p class="email-ink" style="margin:0;color:${colors.wine};font-family:${serif};font-size:24px;line-height:1.15;overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(title)}</p>
          ${names.map(name => `<p class="email-muted" style="margin:5px 0 0;color:${colors.muted};font-family:${sans};font-size:13px;line-height:20px;overflow-wrap:anywhere;">${escapeHtml(name)}</p>`).join('')}
        </td>
      </tr></table>
    </td></tr>
  </table>`;
}

type Detail = { label: string; value: string; status?: boolean };

export function orderDetails(rows: Detail[]) {
  const details = rows.map(({ label: name, value, status }, index) => {
    const border = index ? `border-top:1px solid ${colors.rule};` : '';
    const cell = `padding:10px 14px;text-align:left;font-family:${sans};font-size:14px;line-height:20px;${border}`;
    return `<tr>
      <th scope="row" width="41%" class="email-detail-label email-muted email-rule" style="${cell}vertical-align:top;color:${colors.muted};font-weight:600;">${escapeHtml(name)}</th>
      <td class="email-detail-value email-ink email-rule" style="${cell}color:${colors.ink};overflow-wrap:anywhere;word-break:break-word;">${status ? statusBadge(value) : escapeHtml(value)}</td>
    </tr>`;
  }).join('');
  return `<table width="100%" border="0" cellpadding="0" cellspacing="0" aria-label="Order details" class="email-card email-rule" bgcolor="${colors.header}" style="width:100%;table-layout:fixed;background-color:${colors.header};border:1px solid ${colors.rule};border-radius:12px;">${details}</table>`;
}

export function qrAttachmentInfo(description: string) {
  return `<table ${table} width="100%" class="email-card email-rule" bgcolor="${colors.blush}" style="width:100%;background-color:${colors.blush};border:1px solid ${colors.rule};border-radius:12px;">
    <tr><td style="padding:15px 17px;">${label('QR card attached')}${paragraph(description)}</td></tr>
  </table>`;
}

export function operationalChecklist(steps: string[]) {
  const items = steps.map(text => `<li style="margin:0 0 7px;padding-left:2px;">${escapeHtml(text)}</li>`).join('');
  return `${sectionHeading('Delivery checklist')}<ol class="email-ink" style="margin:0;padding-left:23px;color:${colors.ink};font-family:${sans};font-size:15px;line-height:23px;">${items}</ol>`;
}

export function verificationCode(code: string) {
  return `<table ${table} width="100%"><tr><td align="center" class="email-code-cell email-rule" bgcolor="${colors.blush}" style="background-color:${colors.blush};border:1px solid ${colors.rule};border-radius:12px;padding:16px 8px;">
    <strong class="email-code" style="color:${colors.wine};font-family:${mono};font-size:30px;line-height:1.15;font-weight:700;letter-spacing:2px;white-space:nowrap;">${escapeHtml(code)}</strong>
  </td></tr></table>`;
}

export function contentStack(...blocks: string[]) {
  return blocks.filter(Boolean).map(html => `<tr><td style="padding:0 0 17px;">${html}</td></tr>`).join('');
}

export function supportText(reference: string) {
  return `Contact support: ${supportUrl}${reference ? `\nSupport reference: ${reference}` : ''}`;
}

export function emailLayout(options: { subject: string; preheader: string; hero: Hero; body?: string; reference?: string; internalAlert?: boolean }) {
  const { subject, preheader, hero, body = '', reference = '' } = options;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>${escapeHtml(subject)}</title>
  <style type="text/css">${fontStyles}</style>
  <style type="text/css">${responsiveStyles}</style>
  <style type="text/css">${colorSchemeStyles}</style>
  <!--[if mso]><style type="text/css">a,td,th,p,li { font-family:Arial,sans-serif; } h1,h2,.email-brand { font-family:Georgia,serif; }</style><![endif]-->
</head>
<body class="email-canvas" style="margin:0;padding:0;background-color:${colors.canvas};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <div aria-hidden="true" style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;mso-hide:all;">${escapeHtml(preheader)}</div>
  <table ${table} class="email-canvas" width="100%" bgcolor="${colors.canvas}" style="width:100%;background-color:${colors.canvas};mso-table-lspace:0pt;mso-table-rspace:0pt;">
    <tr><td align="center" class="email-gutter" style="padding:30px 12px;">
      <!--[if mso]><table role="presentation" width="${emailWidth}" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
      <table ${table} align="center" width="${emailWidth}" class="email-paper email-rule" bgcolor="${colors.paper}" style="width:100%;max-width:${emailWidth}px;background-color:${colors.paper};border:1px solid ${colors.rule};border-radius:10px;border-spacing:0;mso-table-lspace:0pt;mso-table-rspace:0pt;">
        ${brandedHeader(!hero.gift && !options.internalAlert)}
        ${editorialHero(hero, options.internalAlert)}
        ${body ? `<tr><td class="email-content" style="padding:25px 36px 9px;"><table ${table} width="100%" style="width:100%;">${body}</table></td></tr>` : ''}
        ${options.internalAlert ? '' : brandedFooter(reference, !hero.gift)}
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`;
}
