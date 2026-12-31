import { PDFDocument, rgb, StandardFonts, type PDFFont } from 'pdf-lib';
import { caption } from '../shared/review';
import { type RecordView, rundown } from './export';
export async function pdfReport(r: RecordView) {
  const doc = await PDFDocument.create();
  doc.setTitle('Manual release review');
  doc.setAuthor('JAS Studios');
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const navy = rgb(0.043, 0.071, 0.125),
    light = rgb(0.81, 0.85, 0.89),
    gray = rgb(0.26, 0.33, 0.39),
    green = rgb(0.02, 0.39, 0.29),
    mint = rgb(0.204, 0.827, 0.6);
  const max = 6,
    pages = Math.max(1, Math.ceil(r.items.length / max));
  for (let n = 0; n < pages; n++) {
    const p = doc.addPage([595, 842]);
    const label = (
      txt: string,
      x: number,
      y: number,
      size: number,
      font: PDFFont = regular,
      color = navy,
      width = 499
    ) => {
      let fit = size;
      while (font.widthOfTextAtSize(txt, fit) > width && fit > 9) fit -= 0.5;
      p.drawText(txt, { x, y, size: fit, font, color });
    };
    p.drawRectangle({ x: 0, y: 662, width: 595, height: 180, color: navy });
    label('V I B E C O D R R     /     J A S   S T U D I O S', 44, 798, 10, bold, mint);
    label('MANUAL RELEASE REVIEW', 410, 798, 9, bold, light);
    label(r.project, 44, 754, 25, bold, rgb(1, 1, 1));
    label(
      r.release + '    /    ' + r.saved.slice(0, 19).replace('T', ' ') + ' UTC',
      44,
      727,
      12,
      regular,
      light
    );
    label(r.status, 44, 691, 15, bold, mint);
    label(rundown(r), 44, 630, 12, bold);
    label(
      'Counts reflect reviewer decisions. No automated tests or scans were performed.',
      44,
      605,
      11,
      regular,
      gray
    );
    r.items.slice(n * max, (n + 1) * max).forEach((item, j) => {
      const top = 578 - 83 * j;
      p.drawLine({ start: { x: 44, y: top }, end: { x: 550, y: top }, color: light, thickness: 1 });
      label(item.group.toUpperCase(), 44, top - 18, 9, bold, gray);
      const color =
        item.state === 'confirmed' ? green : item.state === 'followup' ? rgb(0.65, 0.28, 0.04) : gray;
      const status = caption[item.state];
      label(status, 550 - bold.widthOfTextAtSize(status, 11), top - 38, 11, bold, color);
      label(item.title, 44, top - 38, 14, bold, navy, 386);
      label(item.guide, 44, top - 59, 11, regular, gray, 506);
    });
    label('Manual record only. Review outstanding decisions with your team.', 44, 48, 10, regular, gray);
    label(`${n + 1} / ${pages}`, 521, 48, 10, bold, green);
  }
  return doc.save();
}
