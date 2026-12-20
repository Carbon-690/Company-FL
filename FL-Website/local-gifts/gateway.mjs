// Local-only gateway helpers; never imported by the production API.
export function validateLocalSettings(settings) {
  if (settings.API_URL !== 'http://127.0.0.1:55321' || settings.MAILPIT_URL !== 'http://127.0.0.1:55324') {
    throw new Error('The gift runtime requires the isolated local Supabase stack.');
  }
}

export async function localGiftResponse(response, storageBase) {
  if (!response.headers.get('content-type')?.includes('application/json')) return response;
  const value = await response.json();
  // gifts.ts creates media URLs from its Storage origin. Only those generated
  // URL fields are routed back through this local recipient gateway.
  for (const item of [value.data?.payload?.attachment, ...(value.data?.payload?.photos ?? []), ...(value.data?.payload?.voice ?? []), ...(Array.isArray(value.data?.payload?.music) ? value.data.payload.music : [value.data?.payload?.music])]) {
    if (typeof item?.url === 'string' && item.url.startsWith(`${storageBase}/functions/v1/foreverlink-api/gift/media/`)) {
      item.url = item.url.replace(storageBase, 'https://localhost');
    }
  }
  return Response.json(value, { status: response.status, headers: response.headers });
}
