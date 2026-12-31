'use client';
import { useState } from 'react';
import { Download, Files, History, NotebookPen, FileText } from 'lucide-react';
import { caption, compare, summary, type Snapshot } from '@/packages/shared/review';
import {
  record,
  downloadReport,
  handoff,
  formats,
  formatNames,
  saveFile,
  type Format,
} from '@/packages/reporting/export';
import { CopyButton, Select, Tick } from './Controls';
import { Assistant } from './Assistant';
import { Progress } from './Checklist';

const stamp = (s: string) =>
  new Date(s).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const title = (s: Snapshot, index: number) => `#${index} · ${s.release} · ${stamp(s.saved)}`;
export function Reports({
  history,
  edit,
  remove,
  busy: writing,
}: {
  history: Snapshot[];
  edit: () => void;
  remove: (id: string) => void;
  busy: boolean;
}) {
  const [mode, switchMode] = useState<'report' | 'local' | 'mcp'>('report');
  const [current, choose] = useState(0);
  const [prior, pickPrior] = useState(1);
  const [labels, useLabels] = useState(false);
  const [format, pickFormat] = useState<Format>('pdf');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const s = history[current];
  if (!s)
    return (
      <div className="panel empty">
        <span className="glyph">
          <Files />
        </span>
        <h2>No reports saved yet</h2>
        <p>
          Save a copy of the checklist to freeze your decisions and compare them with later releases.
        </p>
        <button className="btn primary" onClick={edit}>
          <NotebookPen size={18} />
          Open checklist
        </button>
      </div>
    );
  const before = history[prior];
  const changes = before ? compare(s, before) : [];
  async function download() {
    setError('');
    setBusy(true);
    try {
      const file = await downloadReport(s, format, labels);
      const timestamp = s.saved.replace(/[:.]/g, '-');
      saveFile(file, `release-review-${timestamp}.${format}`);
    } catch {
      setError('Export failed. Try again or select another format.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="reviewGrid">
      <div className="mainReview">
        <div className="checklistHead">
          <h2>Saved reports</h2>
          <p className="meta">Manual reviews · {history.length} saved</p>
        </div>
        <div className="panel pad stack">
          <label>
            Viewing report
            <Select
              value={current}
              onChange={(e) => {
                const n = Number(e.target.value);
                choose(n);
                pickPrior(n + 1);
                useLabels(false);
                setError('');
              }}
            >
              {history.map((h, i) => (
                <option key={h.id} value={i}>
                  {title(h, history.length - i)}
                </option>
              ))}
            </Select>
          </label>
          <div>
            <div className="between wrapRow">
              <h3 className="long">
                {s.name} · {s.release}
              </h3>
              <span className={summary(s.items).pending ? 'followup' : 'muted'}>{record(s).status}</span>
            </div>
            <p className="meta">
              Saved {stamp(s.saved)}. This copy records your choices without running an automated scan.
            </p>
          </div>
          <div className="subtabs" role="group" aria-label="Report views">
            <button aria-pressed={mode === 'report'} onClick={() => switchMode('report')}>
              Decisions
            </button>
            <button aria-pressed={mode === 'local'} onClick={() => switchMode('local')}>
              Local AI
            </button>
            <button aria-pressed={mode === 'mcp'} onClick={() => switchMode('mcp')}>
              MCP setup
            </button>
          </div>
          {mode === 'report' ? (
            <div className="reportRows">
              {s.items.map((item) => (
                <details key={item.id}>
                  <summary>
                    <span>{item.title}</span>
                    <span className={item.state}>{caption[item.state]}</span>
                  </summary>
                  <p className="meta">
                    {item.group} · {item.guide}
                  </p>
                </details>
              ))}
            </div>
          ) : (
            <Assistant mode={mode} items={s.items} key={s.id + mode} />
          )}
        </div>
        <section className="panel pad stack">
          <h3 className="flex">
            <History size={20} />
            Changes over time
          </h3>
          {before ? (
            <>
              <label>
                Compare with an earlier report
                <Select value={prior} onChange={(e) => pickPrior(Number(e.target.value))}>
                  {history.map((h, i) =>
                    i > current ? (
                      <option key={h.id} value={i}>
                        {title(h, history.length - i)}
                      </option>
                    ) : null
                  )}
                </Select>
              </label>
              {changes.length ? (
                changes.map((change) => (
                  <div key={change.id} className="between diff">
                    <span>{change.title}</span>
                    <span>
                      {change.from ? caption[change.from] : 'New'} to{' '}
                      <b className={change.to}>{change.to ? caption[change.to] : 'Removed'}</b>
                    </span>
                  </div>
                ))
              ) : (
                <p>No decisions changed between these reports.</p>
              )}
            </>
          ) : (
            <p>This is the first saved review. Select a later report to compare decisions.</p>
          )}
        </section>
      </div>
      <aside className="summary reportSide">
        <div className="panel pad stack">
          <h3 className="flex">
            <FileText size={19} />
            Export report
          </h3>
          <Tick value={labels} onChange={useLabels}>
            Include project and release names
          </Tick>
          <label>
            File format
            <Select value={format} onChange={(e) => pickFormat(e.target.value as Format)}>
              {formats.map((f) => (
                <option key={f} value={f}>
                  {formatNames[f]}
                </option>
              ))}
            </Select>
          </label>
          {format === 'sarif' && (
            <p className="meta">
              Only manual follow-ups appear as review notes. All answers are in the run properties.
            </p>
          )}
          <button className="btn primary small" disabled={busy} onClick={download}>
            <Download size={18} />
            {busy ? 'Preparing…' : 'Download ' + formatNames[format]}
          </button>
          <CopyButton text={handoff(s, labels)} title="Copy open items" />
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </div>
        <Progress items={s.items} />
        <button
          type="button"
          className="textBtn removeReport"
          disabled={busy || writing}
          onClick={() => {
            if (
              window.confirm(
                'Permanently delete this saved report? The current draft, downloads and editor copies will remain.'
              )
            )
              remove(s.id);
          }}
        >
          Delete saved report
        </button>
      </aside>
    </div>
  );
}
