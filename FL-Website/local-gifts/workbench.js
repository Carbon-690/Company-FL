const $ = id => document.getElementById(id);
const links = new Map();
let latest, refreshing = false, requestKey = crypto.randomUUID();
const notice = message => { $('notice').textContent = message; };
async function local(path, payload) {
  const response = await fetch(`/__local/${path}`, payload === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
  const result = await response.json();
  if (!response.ok || result.error) throw new Error(result.error?.message || 'Local action failed.');
  return result.data;
}
const api = (action, payload = {}) => local('api', { action, payload });
function node(tag, text, className) { const result = document.createElement(tag); if (text !== undefined) result.textContent = text; if (className) result.className = className; return result; }
function action(label, callback, secondary = false) {
  const button = node('button', label, secondary ? 'secondary' : ''); button.type = 'button';
  button.onclick = async () => { button.disabled = true; try { await callback(); await refresh(); } catch (error) { notice(error.message); } finally { button.disabled = false; } };
  return button;
}
function anchor(label, href) { const result = node('a', label); result.href = href; result.target = '_blank'; result.rel = 'noreferrer'; return result; }
function orderCard(order) {
  const locked = Boolean(order.personalization_locked_at) || ['submitted', 'preparing', 'ready', 'released', 'delivered'].includes(order.fulfilment_status?.toLowerCase());
  const card = node('article', undefined, 'card'); card.dataset.orderId = order.id;
  card.append(node('small', order.reference), node('h3', order.product_title), node('span', order.released_at ? 'Gift ready' : order.paid_at ? 'Payment confirmed locally' : locked ? 'Locked · awaiting payment' : 'Draft', 'status'));
  card.append(node('p', order.released_at ? `Released ${new Date(order.released_at).toLocaleString()} · Hosting ends ${new Date(order.expires_at).toLocaleString()}` : 'No recipient access until authorized local release.', 'muted'));
  for (const channel of order.delivery_status ?? []) card.append(node('p', `${channel.channel}: ${channel.status.replaceAll('_', ' ')} · ${channel.destination_masked || ''}`, 'channel'));
  const controls = node('div', undefined, 'actions');
  if (locked && !order.paid_at && !order.released_at && order.kind === 'paid' && order.payment_mode !== 'test') controls.append(action('Confirm simulated local payment', async () => { await local('capture', { order_id: order.id }); notice('Synthetic payment confirmed in the local database. The worker can now prepare and release this gift.'); }));
  if (order.released_at) {
    controls.append(action('Get recipient gift link', async () => { const result = await api('gifts.link', { order_id: order.id }); links.set(order.id, result.url); }));
    for (const channel of order.delivery_status ?? []) {
      if (['accepted', 'delivered', 'failed', 'manually_sent'].includes(channel.status)) controls.append(action(`Resend ${channel.channel}`, async () => { await api('delivery.resend', { order_id: order.id, channel: channel.channel, request_key: crypto.randomUUID() }); notice('A new local delivery was queued with the same gift link.'); }, true));
      if (channel.status === 'awaiting_manual_delivery') controls.append(action('Mark WhatsApp as sent manually', async () => { await api('admin.delivery.mark_sent', { job_id: channel.job_id }); notice('Manual send recorded. This is not a WhatsApp delivery receipt.'); }, true));
      if (channel.status === 'blocked_opt_in') controls.append(action('Record simulated WhatsApp opt-in', async () => { await api('admin.delivery.consent', { order_id: order.id, evidence: 'LOCAL SIMULATION ONLY: synthetic recipient opt-in; not permission for any external message.' }); notice('Simulated local permission recorded. No real WhatsApp message will be sent.'); }, true));
    }
  }
  card.append(controls);
  if (links.has(order.id)) card.append(anchor('Open personalized gift ↗', links.get(order.id)));
  return card;
}
function messageCard(message) {
  const card = node('article', undefined, 'card'); card.dataset.messageId = message.id;
  card.append(node('h3', message.channel === 'email' ? 'Email · local inbox' : 'WhatsApp · simulated outbox'), node('p', `To: ${message.destination}`), node('span', message.receipt_at ? 'Signed simulated receipt recorded' : message.status, 'status'), node('p', message.label, 'muted'));
  if (message.text) card.append(node('pre', message.text, 'message'));
  const controls = node('div', undefined, 'actions');
  if (message.gift_url) controls.append(anchor('Open this gift as recipient ↗', message.gift_url));
  if (message.status === 'accepted' && !message.receipt_at) controls.append(action('Record signed simulated receipt', async () => { await local('receipt', { id: message.id }); notice('A signed local receipt updated this channel. This is not an external delivery receipt.'); }, true));
  card.append(controls); return card;
}
async function refresh() {
  if (refreshing) return; refreshing = true;
  try {
    latest = await local('state');
    $('pause').textContent = latest.paused ? 'Resume worker' : 'Pause worker';
    $('worker-status').textContent = `${latest.paused ? 'Worker paused.' : 'Worker running.'} ${latest.lastWorker ? `Last run: ${new Date(latest.lastWorker.at).toLocaleTimeString()} · ${latest.lastWorker.error || `${latest.lastWorker.processed ?? 0} jobs processed`}` : 'Waiting for first run.'}`;
    $('orders').replaceChildren(...latest.records.orders.map(orderCard));
    if (!latest.records.orders.length) $('orders').append(node('p', 'No local gifts yet. Start with the form above.', 'muted'));
    $('messages').replaceChildren(...latest.messages.slice().reverse().map(messageCard));
    if (!latest.messages.length) $('messages').append(node('p', 'Your captured messages will appear here.', 'muted'));
    $('jobs').replaceChildren(...latest.operations.jobs.filter(job => ['failed', 'awaiting_configuration', 'awaiting_implementation'].includes(job.status)).map(job => {
      const card = node('article', undefined, 'card'); card.append(node('p', `${job.kind} · ${job.status}`), node('p', job.last_error || 'Waiting for configuration.', 'muted'));
      card.append(action('Retry this job safely', async () => { await api('admin.jobs.retry', { job_id: job.id }); notice('The original job was queued for retry.'); }, true)); return card;
    }));
  } finally { refreshing = false; }
}
$('create').onsubmit = async event => {
  event.preventDefault(); const button = event.submitter; button.disabled = true;
  try {
    const data = new FormData(event.target);
    const delivery = { email: data.get('email'), ...(data.get('whatsapp') ? { whatsapp: data.get('whatsapp') } : {}) };
    const { order } = await api('orders.draft', { product_id: 'xxx2', request_key: requestKey, delivery });
    await api('personalizations.update', { order_id: order.id, schema_version: 2, data: { recipient: data.get('recipient'), message: data.get('message'), music: [] } });
    await api('personalizations.lock', { order_id: order.id }); requestKey = crypto.randomUUID();
    notice('Personalization locked. Confirm the simulated local payment below to start gift preparation.'); await refresh();
  } catch (error) { notice(error.message); } finally { button.disabled = false; }
};
$('worker').onclick = async () => { try { await local('worker', {}); await refresh(); } catch (error) { notice(error.message); } };
$('pause').onclick = async () => { try { await local('pause', { paused: !latest?.paused }); await refresh(); } catch (error) { notice(error.message); } };
for (const channel of ['email', 'whatsapp']) $(`fail-${channel}`).onclick = async () => { try { await local('fail-next', { channel }); notice(`The next ${channel} submission will be refused once before acceptance.`); } catch (error) { notice(error.message); } };
await refresh().catch(error => notice(error.message));
setInterval(() => refresh().catch(error => notice(error.message)), 4000);
