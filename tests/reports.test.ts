import { test, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { record, downloadReport, formats, handoff, textExport } from '../packages/reporting/export';
import { type Snapshot, blankItems } from '../packages/shared/review';
const sample: Snapshot = {
  id: 'internal-note',
  projectId: 'internal-project',
  name: 'Restricted Project',
  release: 'v0.18-beta',
  saved: '2026-12-30T00:00:00.000Z',
  items: blankItems(),
};
sample.items[0].state = 'followup';
sample.items[2].state = 'confirmed';
sample.items[8].state = 'skipped';
test('counts distinguish answered, confirmed, skipped and pending', () => {
  expect(record(sample).counts).toEqual({
    answered: 3,
    confirmed: 1,
    pending: 9,
    followup: 1,
    skipped: 1,
    total: 12,
    percent: 25,
  });
  expect(record(sample).status).toBe('Incomplete');
  expect(handoff(sample)).not.toContain(sample.items[2].title);
  expect(handoff(sample)).toContain(sample.items[0].title);
});
test('every text export hides internal IDs and labels by default', async () => {
  for (const format of formats) {
    if (format === 'pdf') continue;
    const r = await (await downloadReport(sample, format)).text();
    for (const hidden of [sample.id, sample.projectId, sample.name, sample.release])
      expect(r).not.toContain(hidden);
    expect(r).toContain('Incomplete');
    expect(r).toContain('Manual release review');
    expect(r).toContain(sample.items[11].title);
    expect(textExport(record(sample, true), format)).toContain(sample.name);
  }
});
test('SARIF distinguishes manual review notes from code findings', () => {
  const r = JSON.parse(textExport(record(sample), 'sarif'));
  expect(r.version).toBe('2.1.0');
  expect(r.runs[0].results).toMatchObject([{ kind: 'review', level: 'none' }]);
  expect(r.runs[0].properties.review.items).toHaveLength(12);
  expect(r.runs[0].results[0].locations).toBeUndefined();
});
test('downloaded PDF reopens and has a complete page set', async () => {
  const r = await downloadReport(
    { ...sample, name: 'W'.repeat(44), release: 'W'.repeat(28) },
    'pdf',
    true
  );
  expect(r.type).toBe('application/pdf');
  const doc = await PDFDocument.load(await r.arrayBuffer());
  expect(doc.getPageCount()).toBe(2);
  expect(doc.getTitle()).toBe('Manual release review');
});
test('HTML output escapes labels even when called outside the UI', () => {
  const text = textExport(record({ ...sample, name: '<name>&' }, true), 'html');
  expect(text).toContain('&lt;name&gt;&amp;');
  expect(text).not.toContain('<name>');
});
