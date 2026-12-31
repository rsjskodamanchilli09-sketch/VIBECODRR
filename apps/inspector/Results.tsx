import { Overview, type LiveInfo, type Edition } from './Review';
import { manual as manualReview, type ReviewState } from '../../packages/inspector/readiness';
import { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  CheckCircle2,
  Clipboard,
  Check,
  X,
  FilePenLine,
  WandSparkles,
  Download,
  FileCode2,
  FileText,
  Info,
  Lightbulb,
  OctagonX,
  Printer,
  Search,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import {
  kinds,
  levels,
  type Report,
  type Kind,
  type Issue,
  type Group,
  type Level,
} from '../../packages/inspector/model';
import { position, exportText, findings, prompt } from '../../packages/inspector/report';
import Link from 'next/link';

const label = { Error: 'Errors', Warning: 'Warnings', Suggestion: 'Suggestions' };
const icon = { Error: OctagonX, Warning: TriangleAlert, Suggestion: Lightbulb };
function entry(i: Issue) {
  return JSON.stringify([i.path, i.title, i.target, i.line, i.column]);
}
function download(r: Report, k: Kind, f: 'md' | 'json', review: ReviewState[]) {
  const url = URL.createObjectURL(
    new Blob([exportText(r, k, f, review)], {
      type: f === 'json' ? 'application/json' : 'text/markdown;charset=utf-8',
    })
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = 'VIBECODRR-JAS-Studios-report.' + f;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export function Results({
  report: r,
  edition,
  review,
  answer,
  live,
  previous,
  back,
}: {
  report: Report;
  edition?: Edition;
  live?: LiveInfo;
  review: ReviewState[];
  answer: (i: number, v: ReviewState) => void;
  previous?: Report;
  back: () => void;
}) {
  const [kind, setKind] = useState<Kind>(r.kind),
    [filter, setFilter] = useState<Level | 'All'>('All'),
    [query, setQuery] = useState(''),
    [count, setCount] = useState(40);
  const [message, setMessage] = useState(''),
    [draft, setDraft] = useState(''),
    [manual, setManual] = useState(false),
    [selection, setSelection] = useState<Set<string>>(new Set()),
    [copied, setCopied] = useState(''),
    [advice, setAdvice] = useState(''),
    [busy, setBusy] = useState(false);
  const items = findings(r, kind);
  const chosen = items.filter(
    (i) =>
      (filter === 'All' || i.level === filter) &&
      [i.path, i.target, i.title, i.group, i.fix]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase().trim())
  );
  const compare = previous && previous !== r && r.name === previous.name && r.mode === previous.mode;
  const before = compare ? new Set(previous.issues.map(entry)) : new Set<string>();
  const current = new Set(r.issues.map(entry));
  const dialog = useRef<HTMLDialogElement>(null);
  const textArea = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const handoff = selection.size ? items.filter((i) => selection.has(entry(i))) : chosen;
  function edit(text: string, mustSelect = false) {
    setMessage('');
    setManual(mustSelect);
    setDraft(text);
    if (!dialog.current?.open) dialog.current?.showModal();
    if (mustSelect)
      requestAnimationFrame(() => {
        textArea.current?.focus();
        textArea.current?.select();
      });
  }
  async function copy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      if (dialog.current?.open) dialog.current?.close();
      setMessage('Prompt copied. Paste it into your AI chat.');
      setCopied(key);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        setMessage('');
        setCopied('');
      }, 3300);
    } catch {
      edit(text, true);
    }
  }
  function toggle(id: string) {
    setAdvice('');
    setSelection((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  async function coach(group: Group) {
    setBusy(true);
    setAdvice('');
    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'X-VC-Workspace': '1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'coach', category: kind, group }),
        signal: AbortSignal.timeout(95000),
      });
      const data = await res.json();
      setAdvice(
        res.ok
          ? 'General AI advice · ' + data.text + (data.truncated ? ' (Truncated)' : '')
          : data.error || 'Could not reach Ollama.'
      );
    } catch {
      setAdvice('Could not reach the local model. See Docs for setup.');
    } finally {
      setBusy(false);
    }
  }
  function clear() {
    setQuery('');
    setFilter('All');
    setCount(40);
    setMessage('');
    setSelection(new Set());
    setCopied('');
    setAdvice('');
  }
  return (
    <>
      <div className="vc-back">
        <button className="textBtn" onClick={back}>
          <ArrowLeft size={17} />
          New inspection
        </button>
        <span>
          {r.mode} · {new Date(r.date).toLocaleString()}
        </span>
      </div>
      <section className="vc-summary">
        <div className="vc-overview">
          <div>
            <span className="vc-eyebrow">
              <CheckCircle2 size={15} /> Inspection complete
            </span>
            <h2>{r.name}</h2>
            <p>
              {r.checked} {r.checked === 1 ? 'file' : 'files'} reviewed · {r.indexed} indexed ·{' '}
              {r.skipped} skipped
            </p>
          </div>
          <div className="vc-kind">
            <label htmlFor="kind">Project type</label>
            <div className="selectBox">
              <select
                id="kind"
                value={kind}
                disabled={busy}
                onChange={(e) => {
                  clear();
                  setKind(e.target.value as Kind);
                }}
              >
                {kinds.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              <ChevronDown size={16} />
            </div>
          </div>
        </div>
        <div className="vc-tags">
          {r.stack.map((t) => (
            <span key={t}>{t}</span>
          ))}
          <p>
            {kind !== r.kind
              ? 'You changed the detected type from ' + r.kind + '.'
              : r.reasons.length
                ? 'Based on ' + r.reasons.join(' · ')
                : 'Type uncertain. Select a category for tailored suggestions.'}
          </p>
        </div>
        {compare && (
          <p className="vc-diff">
            Compared with the previous scan, {[...current].filter((k) => !before.has(k)).length} new and{' '}
            {[...before].filter((k) => !current.has(k)).length} no longer listed. Moving a line counts as
            a change.
          </p>
        )}
        {compare && previous.issues.length > 0 && (
          <details className="v3-review v3-changes">
            <summary>
              Previous findings<span>{[...before].filter((k) => current.has(k)).length} unchanged</span>
              <ChevronDown size={17} />
            </summary>
            <ul>
              {previous.issues.map((item, n) => (
                <li key={n}>
                  <strong>{current.has(entry(item)) ? 'Still listed' : 'No longer listed'}</strong> ·{' '}
                  {item.title} · {position(item)} {item.target}
                </li>
              ))}
            </ul>
          </details>
        )}
        <Overview
          report={r}
          previous={previous}
          review={review}
          answer={answer}
          preview={edit}
          live={live}
          edition={edition}
        />
        {edition?.save(r, kind, review)}
        <details
          className="vc-notes"
          open={
            r.mode === 'Live page' || r.notes.some((n) => n.includes('limited') || n.includes('up to'))
          }
        >
          <summary>
            <Info size={15} />
            Scan coverage and limits
          </summary>
          <ul>
            {r.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
            <li>
              Static quality checks only. Test important flows in a running app. This report cannot
              certify security.
            </li>
          </ul>
        </details>
      </section>
      <section className="vc-findings">
        <div className="vc-headrow">
          <h2>
            Findings <span>{items.length}</span>
          </h2>
          <div className="vc-actions">
            <button className="btn outline small" onClick={() => download(r, kind, 'md', review)}>
              <FileText size={16} />
              Markdown
            </button>
            <button className="btn outline small" onClick={() => download(r, kind, 'json', review)}>
              <Download size={16} />
              JSON
            </button>
            <button
              className="iconBtn"
              aria-label="Print or save as PDF"
              title="Print or save as PDF"
              onClick={() => window.print()}
            >
              <Printer size={16} />
            </button>
          </div>
        </div>
        {items.length > 0 && (
          <div className="vc-filter">
            <div className="vc-pills">
              {(['All', ...levels] as const).map((l) => (
                <button
                  key={l}
                  aria-pressed={filter === l}
                  onClick={() => {
                    setFilter(l);
                    setCount(40);
                    setAdvice('');
                  }}
                >
                  {l === 'All' ? 'All' : label[l] + ' ' + items.filter((i) => i.level === l).length}
                </button>
              ))}
            </div>
            <div className="vc-search">
              <Search size={16} />
              <input
                type="text"
                aria-label="Search findings"
                placeholder="Find a file or issue"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCount(40);
                  setAdvice('');
                }}
              />
            </div>
          </div>
        )}
        {handoff.length > 0 && (
          <div className="vc-handoff">
            <div className="ai-strip">
              <div>
                <span className="wand">
                  <WandSparkles size={21} />
                </span>
                <div>
                  <h3>
                    {selection.size
                      ? selection.size + ' selected'
                      : handoff.length === 1
                        ? 'Fix this finding'
                        : 'Fix ' + handoff.length + ' findings'}
                  </h3>
                  <p>
                    {selection.size
                      ? 'Includes selected items across filters.'
                      : 'Use all matching findings or select individual ones.'}
                  </p>
                </div>
              </div>
              <div className="ai-buttons">
                <button
                  className="btn primary small"
                  onClick={() => copy(prompt(kind, handoff, r), 'all')}
                >
                  {copied === 'all' ? <Check size={17} /> : <Clipboard size={17} />}
                  {copied === 'all' ? 'Copied' : 'Copy AI prompt'}
                </button>
                <button className="btn outline small" onClick={() => edit(prompt(kind, handoff, r))}>
                  <FilePenLine size={16} />
                  Preview &amp; edit
                </button>
              </div>
            </div>
            <div className="extra-actions">
              <p>Includes paths and fix suggestions. Check before sharing.</p>
              {!!selection.size && (
                <button
                  className="textBtn"
                  onClick={() => {
                    setAdvice('');
                    setSelection(new Set());
                  }}
                >
                  Clear selection
                </button>
              )}
              {!edition && (
                <details className="local-coach">
                  <summary>
                    <Sparkles size={15} />
                    Local AI
                  </summary>
                  <p>
                    Ollama receives just the project type and the “{handoff[0].group}” category. Its
                    advice may be inaccurate.
                  </p>
                  <button className="textBtn" disabled={busy} onClick={() => coach(handoff[0].group)}>
                    {busy ? 'Asking Ollama…' : 'Ask local AI'}
                  </button>
                  <Link href="/guide#assistant">Setup</Link>
                  {advice && (
                    <div className="vc-response" role="status">
                      {advice}
                    </div>
                  )}
                </details>
              )}
            </div>
          </div>
        )}
        {message && (
          <div className="vc-toast vc-response" role="status">
            <CheckCircle2 size={18} />
            {message}
          </div>
        )}
        <dialog
          className="vc-dialog prompt-dialog"
          aria-labelledby="preview-title"
          ref={dialog}
          onClick={(e) => {
            if (e.currentTarget === e.target) dialog.current?.close();
          }}
        >
          <div className="dialog-inner">
            <div className="modal-heading">
              <h2 id="preview-title">Your AI prompt</h2>
              <button
                aria-label="Close prompt"
                className="iconBtn"
                onClick={() => dialog.current?.close()}
              >
                <X size={18} />
              </button>
            </div>
            <p>
              Personalize this request or remove private file paths. Only the text below will be copied.
            </p>
            <textarea
              ref={textArea}
              value={draft}
              onChange={(e) => setDraft(e.currentTarget.value)}
              spellCheck={false}
              aria-label="Editor prompt"
            />
            {manual && (
              <p className="manual-copy" role="status">
                Clipboard access is unavailable. Select the text and press Ctrl+C or use your device’s
                Copy action.
              </p>
            )}
            <div className="modal-heading">
              <span>JAS Studios · {draft.length.toLocaleString()} characters</span>
              <button
                className="btn primary small"
                disabled={!draft.trim()}
                onClick={() => copy(draft, 'draft')}
              >
                <Clipboard size={16} />
                Copy prompt
              </button>
            </div>
          </div>
        </dialog>
        <div className="vc-list">
          {chosen.slice(0, count).map((i, n) => {
            const Icon = icon[i.level];
            const id = entry(i);
            return (
              <article
                key={id + n}
                className={'vc-issue vc-' + i.level + (selection.has(id) ? ' selected' : '')}
              >
                <div className="issue-head">
                  <input
                    type="checkbox"
                    aria-label={'Select ' + i.title + ' ' + position(i)}
                    checked={selection.has(id)}
                    onChange={() => toggle(id)}
                  />
                  <div className="vc-badge">
                    <Icon size={15} />
                    {i.level}
                  </div>
                  <span>{i.group}</span>
                  {compare && i.group !== 'User journey' && !before.has(id) && <small>New</small>}
                </div>
                <div className="vc-detail">
                  <h3>{i.title}</h3>
                  {i.path && (
                    <div className="vc-path">
                      <FileCode2 size={15} />
                      <code>{position(i)}</code>
                      {i.target && (
                        <>
                          <ArrowRight size={15} />
                          <code>{i.target}</code>
                        </>
                      )}
                    </div>
                  )}
                  <p>{i.fix}</p>
                </div>
                <button
                  className="btn outline small issue-copy"
                  aria-label={'Copy AI prompt for ' + i.title + ' ' + position(i)}
                  onClick={() => copy(prompt(kind, [i], r), id)}
                >
                  {copied === id ? <Check size={16} /> : <Clipboard size={16} />}
                  {copied === id ? 'Copied' : 'Copy AI prompt'}
                </button>
              </article>
            );
          })}
        </div>
        {!chosen.length && (
          <div className="vc-empty">
            {items.length ? (
              <>
                <p>No findings match this filter.</p>
                <button className="textBtn" onClick={clear}>
                  Clear filters
                </button>
              </>
            ) : (
              <>
                <CheckCircle2 size={25} />
                <h3>No issues found in these checks</h3>
                <p>Try the main user journey on mobile and desktop before release.</p>
              </>
            )}
          </div>
        )}
        {chosen.length > count && (
          <button className="btn outline" onClick={() => setCount(count + 40)}>
            Show more ({chosen.length - count} left)
          </button>
        )}
      </section>
      <p className="vc-fine">
        Suggestions are ideas to verify. Reports include project and file names. Check them before
        sharing.
      </p>
      {!edition && (
        <Link className="textBtn vc-release" href="/workspace?new=1">
          Start a release review <ArrowRight size={16} />
        </Link>
      )}
      <section className="vc-print">
        <h2>VIBECODRR · JAS Studios</h2>
        <p>
          {r.name} · {kind} · {r.mode} · {new Date(r.date).toLocaleString()}
        </p>
        <p>
          {r.checked} reviewed · {r.indexed} indexed · {r.skipped} skipped
        </p>
        {items.length === 0 && <p>No issues found in these checks.</p>}
        {items.map((i, n) => (
          <article key={n}>
            <h3>
              {i.level} · {i.title}
            </h3>
            <code>
              {position(i)} {i.target}
            </code>
            <p>{i.fix}</p>
          </article>
        ))}
        <h3>Manual release review</h3>
        {manualReview(review).map((x) => (
          <p key={x.name}>
            {x.name} — {x.state}
          </p>
        ))}
        {r.notes.map((n) => (
          <p key={n}>{n}</p>
        ))}
        <p>Static quality checks only. This report cannot certify security.</p>
      </section>
    </>
  );
}
