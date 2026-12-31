import { crc32, deflateRawSync } from 'node:zlib';
// Small independent fixture writer. The browser reader uses the native streaming decompressor.
export function archive(entries: [string, string][], method = 8) {
  const locals: Buffer[] = [],
    records: Buffer[] = [];
  let offset = 0;
  for (const [p, s] of entries) {
    const name = Buffer.from(p),
      data = Buffer.from(s),
      payload = method === 8 ? deflateRawSync(data) : data;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(2048, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(crc32(data), 14);
    local.writeUInt32LE(payload.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    const record = Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50);
    local.copy(record, 6, 4);
    record.writeUInt32LE(offset, 42);
    locals.push(local, name, payload);
    records.push(record, name);
    offset += local.length + name.length + payload.length;
  }
  const dir = Buffer.concat(records),
    footer = Buffer.alloc(22);
  footer.writeUInt32LE(0x06054b50);
  footer.writeUInt16LE(entries.length, 8);
  footer.writeUInt16LE(entries.length, 10);
  footer.writeUInt32LE(dir.length, 12);
  footer.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, dir, footer]);
}
export const cleanHTML =
  '<!doctype html><html lang="en"><head><title>Welcome</title><meta name="viewport" content="width=device-width"><meta name="description" content="intro"></head><body><h1>Welcome</h1><a href="#faq">FAQ</a><section id="faq">Info</section></body></html>';
