import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { isIP } from 'node:net';
import ipaddr from 'ipaddr.js';
import { z } from 'zod';
import { ReviewError } from './failure';

const requestBody = z.strictObject({
  url: z.string().trim().min(1).max(1500),
  authorized: z.literal(true),
});
const bad = () =>
  new ReviewError(
    400,
    'Enter the final public HTTPS address without sign-in details, a port, query or fragment.'
  );
export function pageURL(value: string) {
  let target: URL;
  try {
    target = new URL(value);
  } catch {
    throw bad();
  }
  if (
    target.protocol !== 'https:' ||
    target.port ||
    target.username ||
    target.password ||
    /[?#\\\s]/.test(value) ||
    !target.hostname.includes('.') ||
    isIP(target.hostname) ||
    !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(target.hostname) ||
    /\.(?:local|localhost|internal|lan|home|test|invalid|example)$/i.test(target.hostname)
  )
    throw bad();
  return target;
}
export function publicAddress(address: string) {
  if (!isIP(address)) return false;
  const parsed = ipaddr.parse(address);
  return (
    parsed.range() === 'unicast' && (parsed.kind() === 'ipv4' || /^[23][0-9a-f]{3}:/i.test(address))
  );
}
type Address = { address: string; family: number };
type Resolve = (hostname: string) => Promise<Address[]>;
type FetchPage = (url: URL, ip: Address, signal: AbortSignal) => Promise<string>;
const tooLarge = () => new ReviewError(413, 'The page exceeds 2 MB. Choose a project folder instead.');
// Pin the vetted address for the connection. TLS certificate verification still uses the original hostname.
export const fetchPage: FetchPage = (url, ip, signal) =>
  new Promise((resolve, reject) => {
    const req = request(
      {
        hostname: ip.address,
        family: ip.family,
        servername: url.hostname,
        port: 443,
        path: url.pathname,
        agent: false,
        signal,
        method: 'GET',
        maxHeaderSize: 16384,
        headers: {
          Host: url.hostname,
          Accept: 'text/html',
          'Accept-Encoding': 'identity',
          'User-Agent': 'VIBECODRR/3.0 (JAS Studios page preview)',
        },
      },
      (res) => {
        const status = res.statusCode || 0;
        const fail = (e: Error) => {
          reject(e);
          res.destroy();
        };
        if (status >= 300 && status < 400)
          return fail(
            new ReviewError(
              422,
              'This URL redirects. Open it in a browser and paste the final HTTPS address.'
            )
          );
        if (status !== 200)
          return fail(
            new ReviewError(
              422,
              'The page returned HTTP ' +
                status +
                '. Choose a public page that loads without signing in.'
            )
          );
        const type = res.headers['content-type'] || '';
        if (
          !/^text\/html(?:\s*;|$)/i.test(type) ||
          !['identity', undefined].includes(res.headers['content-encoding'])
        )
          return fail(
            new ReviewError(415, 'Use a public HTML page that supports an uncompressed response.')
          );
        if (Number(res.headers['content-length']) > 2097152) return fail(tooLarge());
        const chunks: Buffer[] = [];
        let size = 0;
        res.on('error', reject);
        res.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size > 2097152) return fail(tooLarge());
          chunks.push(chunk);
        });
        res.on('end', () => {
          if (res.complete && size > 0) resolve(Buffer.concat(chunks).toString('utf8'));
          else reject(new ReviewError(422, 'The page was empty or incomplete.'));
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
export function createPageReader(
  resolve: Resolve = (hostname) => lookup(hostname, { all: true }),
  download = fetchPage
) {
  let busy = false,
    last = 0;
  return async (action: unknown, req: Request) => {
    if (req.method !== 'POST') throw new ReviewError(405, 'Use POST.');
    const body = requestBody.safeParse(action);
    if (!body.success) throw new ReviewError(400, 'Enter a page you own or have permission to check.');
    const target = pageURL(body.data.url);
    if (busy || Date.now() - last < 1500)
      throw new ReviewError(429, 'Wait a moment before checking another page.');
    busy = true;
    last = Date.now();
    const signal = AbortSignal.any([req.signal, AbortSignal.timeout(12000)]);
    try {
      const result = await Promise.race([
        resolve(target.hostname),
        new Promise<never>((_, reject) =>
          signal.addEventListener('abort', () => reject(Error('timeout')), { once: true })
        ),
      ]);
      if (!result.length || !result.every((a) => publicAddress(a.address)))
        throw new ReviewError(
          400,
          'Use a public domain. For private or local projects, choose a folder.'
        );
      const text = await download(target, result.find((a) => a.family === 4) || result[0], signal);
      return Response.json(
        { name: target.hostname + (target.pathname === '/' ? '' : target.pathname), text },
        { headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } }
      );
    } catch (e) {
      if (e instanceof ReviewError) throw e;
      throw new ReviewError(
        502,
        signal.aborted
          ? 'This page took too long. Try a smaller page.'
          : 'Could not load this HTTPS page. Check the final address or choose project files.'
      );
    } finally {
      busy = false;
    }
  };
}
