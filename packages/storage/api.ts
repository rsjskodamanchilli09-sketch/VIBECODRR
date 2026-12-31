import { ReviewError, type Workspace } from './repository';
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const reply = (data: object, status = 200) => Response.json(data, { status, headers });
const bytes = 4096;

async function readCommand(req: Request): Promise<unknown> {
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')
    throw new ReviewError(415, 'Only JSON commands are accepted.');
  const tooBig = new ReviewError(413, 'Request exceeds the local limit.');
  if (Number(req.headers.get('content-length')) > bytes) throw tooBig;
  const stream = req.body?.getReader();
  if (!stream) throw new ReviewError(400, 'A command is required.');
  const group = new Uint8Array(bytes);
  let used = 0;
  try {
    for (;;) {
      const { done, value } = await stream.read();
      if (done) break;
      if (used + value.length > bytes) {
        await stream.cancel();
        throw tooBig;
      }
      group.set(value, used);
      used += value.length;
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(group.subarray(0, used)));
  } catch (error) {
    if (error instanceof ReviewError) throw error;
    throw new ReviewError(400, 'The command is incomplete.');
  } finally {
    stream.releaseLock();
  }
}

export function localHost(host: string) {
  const port = /^(?:127[.]0[.]0[.]1|localhost):([1-9][0-9]{0,4})$/.exec(host)?.[1];
  return !!port && Number(port) <= 65535;
}
export function localApi(
  handle: (action: unknown, req: Request) => Response | Promise<Response>,
  allowedHosts: string[] | null = null,
  now = Date.now
) {
  let start = now(),
    count = 0;
  return async (req: Request) => {
    try {
      const h = req.headers,
        host = h.get('host') || '',
        origin = h.get('origin');
      if (!localHost(host) || (allowedHosts && !allowedHosts.includes(host)))
        return reply({ error: 'Use 127.0.0.1 or localhost and the port shown at startup.' }, 403);
      if (
        h.get('x-vc-workspace') !== '1' ||
        (h.has('sec-fetch-site') && h.get('sec-fetch-site') !== 'same-origin') ||
        ((req.method !== 'GET' || origin !== null) &&
          origin !== 'http://' + host &&
          origin !== 'https://' + host)
      )
        return reply(
          {
            error:
              'The request did not come from this workspace. Reopen the dashboard at the local URL.',
          },
          403
        );
      if (req.method !== 'GET' && req.method !== 'POST')
        return reply({ error: 'Unsupported method.' }, 405);
      if (now() - start >= 60_000) {
        start = now();
        count = 0;
      }
      if (++count > 240) return reply({ error: 'Please wait a moment and retry.' }, 429);
      const action = req.method === 'POST' ? await readCommand(req) : undefined;
      return await handle(action, req);
    } catch (error) {
      if (error instanceof ReviewError) return reply({ error: error.message }, error.status);
      return reply({ error: 'Cannot access local storage. Check the data folder and retry.' }, 500);
    }
  };
}

export function api(
  getWorkspace: () => Workspace,
  allowedHosts: string[] | null = null,
  now = Date.now
) {
  return localApi(
    (action) => {
      const db = getWorkspace();
      const selected = action !== undefined ? db.apply(action) : undefined;
      return reply({ projects: db.all(), selected });
    },
    allowedHosts,
    now
  );
}
