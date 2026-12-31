import type { Input, Source } from './model';
const MB = 1024 * 1024;
export const ignoredDir =
  /^(node_modules|\.git|\.hg|\.svn|\.next|\.nuxt|\.cache|out|dist|build|coverage|vendor|__MACOSX|\.venv|\.turbo|\.vercel|\.data|\.output|target|__pycache__)$/i;
function sensitive(file: string) {
  return /^(?:\.env(?:[.].*)?|\.npmrc|\.netrc|\.git-credentials|(?:credentials?|secrets?|service[-_]?account|firebase[-_]?adminsdk|private[-_]?key).*|.*(?:\.pem|\.key|\.pfx|\.p12|\.keystore|\.crt))$/i.test(
    file
  );
}
function readable(path: string) {
  return (
    /\.(?:[cm]?[jt]sx?|html?|css|jsonc?|webmanifest|vue|svelte|astro|mdx?|scss)$/i.test(path) &&
    !/(?:-lock\.json|\.min\.(?:js|css)|\.bundle\.js|\.d\.[cm]?ts)$/i.test(path)
  );
}
export function safePath(name: string) {
  const path = name.replaceAll('\\', '/');
  if (
    !path ||
    path.length > 1024 ||
    /[\x00-\x1f\x7f:\u202a-\u202e\u2066-\u2069]/.test(path) ||
    path.split('/').some((s) => s === '..' || s === '.' || s === '')
  )
    throw Error('Invalid path. Choose an ordinary project folder or export a new ZIP.');
  return path;
}
type Entry = { path: string; size: number; read: () => Promise<Uint8Array> };
const utf8 = new TextDecoder('utf-8', { fatal: true });
const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  let k = i;
  for (let j = 0; j < 8; j++) k = (k >>> 1) ^ (k & 1 ? 0xedb88320 : 0);
  return k;
});
function crc32(bytes: Uint8Array) {
  let c = 0xffffffff;
  for (const b of bytes) c = (c >>> 8) ^ crcTable[(c ^ b) & 255];
  return (c ^ 0xffffffff) >>> 0;
}
const zipError = () =>
  Error(
    'Cannot read this archive. Use a standard, unencrypted ZIP with UTF-8 filenames, or select the folder.'
  );
// Read only the central directory and requested text entries. Nothing is extracted to disk.
export async function zipEntries(file: Blob): Promise<Entry[]> {
  if (file.size > 100 * MB)
    throw Error('ZIP exceeds 100 MB. Exclude dependencies and build outputs, or choose a folder.');
  const buffer = await file.arrayBuffer(),
    view = new DataView(buffer),
    bytes = new Uint8Array(buffer);
  const u16 = (at: number) => view.getUint16(at, true),
    u32 = (at: number) => view.getUint32(at, true);
  let end = bytes.length - 22;
  for (; end >= Math.max(0, bytes.length - 65557); end--)
    if (u32(end) === 0x06054b50 && end + 22 + u16(end + 20) === bytes.length) break;
  if (end < 0 || u32(end) !== 0x06054b50 || u32(end + 4) !== 0 || u16(end + 8) !== u16(end + 10))
    throw zipError();
  const count = u16(end + 10),
    start = u32(end + 16),
    entries: Entry[] = [];
  if (count > 25000)
    throw Error('ZIP has over 25,000 entries. Remove dependencies or choose a smaller folder.');
  if (start + u32(end + 12) !== end) throw zipError();
  let pos = start;
  for (let n = 0; n < count; n++) {
    if (pos + 46 > end || u32(pos) !== 0x02014b50) throw zipError();
    const flags = u16(pos + 8),
      method = u16(pos + 10),
      crc = u32(pos + 16),
      length = u32(pos + 20),
      size = u32(pos + 24),
      nameLength = u16(pos + 28),
      local = u32(pos + 42);
    const rawName = bytes.subarray(pos + 46, pos + 46 + nameLength);
    pos += 46 + nameLength + u16(pos + 30) + u16(pos + 32);
    if (
      pos > end ||
      flags & 1 ||
      local + 30 > start ||
      u32(local) !== 0x04034b50 ||
      u16(local + 8) !== method ||
      u16(local + 6) & 1
    )
      throw zipError();
    const startData = local + 30 + u16(local + 26) + u16(local + 28);
    if (
      startData + length > start ||
      nameLength !== u16(local + 26) ||
      !rawName.every((v, i) => bytes[local + 30 + i] === v)
    )
      throw zipError();
    const name = utf8.decode(rawName);
    if (name.endsWith('/')) {
      safePath(name.slice(0, -1));
      continue;
    }
    const path = safePath(name);
    entries.push({
      path,
      size,
      read: async () => {
        if (size > MB || length > 2 * MB || ![0, 8].includes(method)) throw zipError();
        const payload = bytes.subarray(startData, startData + length);
        let output: Uint8Array = payload;
        if (method === 8) {
          const reader = new Blob([payload])
            .stream()
            .pipeThrough(new DecompressionStream('deflate-raw'))
            .getReader();
          output = new Uint8Array(size);
          let used = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (used + value.length > size) {
              await reader.cancel();
              throw zipError();
            }
            output.set(value, used);
            used += value.length;
          }
          if (used !== size) throw zipError();
        }
        if (output.length !== size || crc32(output) !== crc) throw zipError();
        return output;
      },
    });
  }
  if (pos !== end) throw zipError();
  return entries;
}
export async function intake(input: Input, progress: (s: string) => void) {
  let raw: Entry[];
  if (input.mode === 'ZIP') {
    try {
      raw = await zipEntries(input.file);
    } catch (e) {
      if (e instanceof Error && e.constructor === Error) throw e;
      throw zipError();
    }
  } else
    raw = input.files.map(({ path, file }) => ({
      path: safePath(path),
      size: file.size,
      read: async () => new Uint8Array(await file.arrayBuffer()),
    }));
  const first = raw.find((x) => !x.path.startsWith('__MACOSX/'));
  const root = first?.path.split('/')[0] || '';
  if (ignoredDir.test(root) && raw.every((e) => e.path.startsWith(root + '/')))
    throw Error(
      'No readable web source found. Choose the project root instead of a build or dependencies folder.'
    );
  const wrap =
    root && raw.every((x) => x.path.startsWith(root + '/') || x.path.startsWith('__MACOSX/'))
      ? root + '/'
      : '';
  const name =
    input.mode === 'ZIP' ? input.file.name.replace(/\.zip$/i, '') : wrap ? root : 'Selected files';
  const files: Source[] = [],
    seen = new Set<string>();
  let skipped = 0,
    total = 0,
    texts = 0;
  for (const entry of raw) {
    const path = entry.path.startsWith(wrap) ? entry.path.slice(wrap.length) : entry.path;
    const parts = path.split('/');
    if (
      parts.slice(0, -1).some((d) => ignoredDir.test(d)) ||
      sensitive(parts.at(-1)!) ||
      path.includes('/.ssh/') ||
      path.startsWith('.ssh/')
    ) {
      skipped++;
      continue;
    }
    if (seen.has(path))
      throw Error('Duplicate file path in the project. Keep one copy of each file and try again.');
    seen.add(path);
    if (seen.size > 12000) throw Error('Choose a smaller project with at most 12,000 indexed files.');
    const source: Source = { path, size: entry.size };
    files.push(source);
    if (!readable(path)) continue;
    if (entry.size > MB || total + entry.size > 16 * MB || texts >= 2000) {
      skipped++;
      continue;
    }
    total += entry.size;
    let data;
    try {
      data = await entry.read();
    } catch {
      throw Error('Could not read a project file. Re-export the ZIP or choose the original folder.');
    }
    if (data.includes(0)) {
      skipped++;
      continue;
    }
    try {
      source.text = utf8.decode(data);
    } catch {
      skipped++;
      continue;
    }
    if (++texts % 80 === 0) progress('Reading ' + texts + ' source files');
  }
  if (!texts)
    throw Error(
      'No readable web source found. Choose a project containing HTML, JavaScript, TypeScript or CSS files.'
    );
  return { name, files, skipped };
}
