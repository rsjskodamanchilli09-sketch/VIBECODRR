import { caption, disclosure, summary, type Snapshot } from '../shared/review';

export const formats = ['pdf', 'md', 'json', 'html', 'sarif'] as const;
export type Format = (typeof formats)[number];
export const formatNames = { pdf: 'PDF', md: 'Markdown', json: 'JSON', html: 'HTML', sarif: 'SARIF' };
export function record(s: Snapshot, labels = false) {
  const counts = summary(s.items);
  const status = counts.pending
    ? 'Incomplete'
    : counts.followup
      ? 'Answered with follow-ups'
      : 'All questions answered';
  return {
    source: 'Manual review',
    publisher: 'VIBECODRR by JAS Studios',
    version: 1,
    disclosure,
    status,
    project: labels ? s.name : 'Private project',
    release: labels ? s.release : 'Private release',
    saved: s.saved,
    counts,
    items: s.items.map(({ id, group, title, guide, state }) => ({ id, group, title, guide, state })),
  };
}
export type RecordView = ReturnType<typeof record>;
const htmlEscape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x]!
  );
const md = (s: string) => s.replace(/([\\`*_<>\[\]#])/g, '\\$1');
export function rundown(r: RecordView) {
  const c = r.counts;
  return `${c.answered} of ${c.total} answered · ${c.confirmed} confirmed · ${c.followup} follow up · ${c.skipped} not applicable · ${c.pending} pending`;
}
export function handoff(s: Snapshot, labels = false) {
  const r = record(s, labels);
  return [
    `${r.project} / ${r.release} — ${r.status}`,
    'VIBECODRR by JAS Studios',
    r.disclosure,
    rundown(r),
    '',
    ...r.items
      .filter((i) => i.state === 'followup' || i.state === 'pending')
      .map((i) => `- ${caption[i.state]} | ${i.title}. ${i.guide}`),
  ]
    .join('\n')
    .trim();
}

export function textExport(r: RecordView, format: Exclude<Format, 'pdf'>) {
  if (format === 'json') return JSON.stringify(r, null, 2);
  if (format === 'md')
    return (
      [
        '# Manual release review',
        'VIBECODRR by JAS Studios',
        `## ${md(r.project)} / ${md(r.release)}`,
        r.saved,
        r.disclosure,
        '**' + r.status + '**',
        rundown(r),
        ...r.items.map((i) => `### ${i.group} · ${i.title}\n\n**${caption[i.state]}** — ${i.guide}`),
      ].join('\n\n') + '\n'
    );
  if (format === 'sarif')
    return JSON.stringify(
      {
        version: '2.1.0',
        runs: [
          {
            tool: { driver: { name: 'JAS Studios manual review', version: '2.0.0' } },
            properties: { review: r },
            results: r.items
              .filter((i) => i.state === 'followup')
              .map((i) => ({
                kind: 'review',
                level: 'none',
                message: { text: 'Manual follow-up: ' + i.title + '. ' + i.guide },
                properties: { reviewItem: i.id },
              })),
          },
        ],
      },
      null,
      2
    );
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
    <title>Manual release review</title><style>body{max-width:48rem;margin:3rem auto;padding:0 1rem;color:#142437;font:1rem/1.6 system-ui}
    small{color:#156749;letter-spacing:.1em}h1{line-height:1.2}article{border-top:1px solid #c5d2db;padding:1rem 0;break-inside:avoid}
    p{overflow-wrap:anywhere}article p{margin:.4rem 0}strong{color:#145740}</style></head><body>
    <small>JAS STUDIOS / MANUAL RELEASE REVIEW</small><h1>${htmlEscape(r.project)} · ${htmlEscape(r.release)}</h1>
    <p>${htmlEscape(r.saved)}</p><p>${r.disclosure}</p><h2>${r.status}</h2><p>${rundown(r)}</p>
    ${r.items.map((i) => `<article><small>${htmlEscape(i.group)}</small><p><b>${htmlEscape(i.title)}</b> · <strong>${caption[i.state]}</strong></p><p>${htmlEscape(i.guide)}</p></article>`).join('')}</body></html>`;
}
export async function downloadReport(snapshot: Snapshot, format: Format, labels = false) {
  const r = record(snapshot, labels);
  if (format === 'pdf') {
    const bytes = await (await import('./pdf')).pdfReport(r);
    return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
  }
  const type = {
    md: 'text/markdown',
    html: 'text/html',
    sarif: 'application/sarif+json',
    json: 'application/json',
  }[format];
  return new Blob([textExport(r, format)], { type: type + ';charset=utf-8' });
}
export function saveFile(file: Blob, name: string) {
  const object = URL.createObjectURL(file);
  const anchor = document.createElement('a');
  anchor.href = object;
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(object), 30000);
}
