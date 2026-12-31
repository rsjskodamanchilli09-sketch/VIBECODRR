'use client';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ArrowRight,
  CircleAlert,
  FileArchive,
  FolderOpen,
  FolderCode,
  Globe2,
  ScanLine,
  LockKeyhole,
  History,
  X,
  ShieldCheck,
  Undo2,
} from 'lucide-react';
import { type Report, type Out, type Input } from '../../packages/inspector/model';
import { FolderArt } from './FolderArt';
import { dropped } from './drop';
import { readPublic, type LiveInfo, type Edition } from './Review';
import { checks, type ReviewState } from '../../packages/inspector/readiness';
import { Results } from './Results';
import Link from 'next/link';

type Choice = Input | { mode: 'Live page'; url: string } | { mode: 'Drop'; transfer: DataTransfer };
export function Inspector({ edition }: { edition?: Edition } = {}) {
  const livePages = useRef(new WeakMap<Report, LiveInfo>());
  const [reviews, setReviews] = useState<Record<string, ReviewState[]>>({});

  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [live, setLive] = useState(false),
    [url, setUrl] = useState(''),
    [agreed, setAgreed] = useState(false);
  const folder = useRef<HTMLInputElement>(null),
    zip = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false),
    [step, setStep] = useState(''),
    [error, setError] = useState('');
  const [report, setReport] = useState<Report>();
  const [history, setHistory] = useState<Report[]>([]);
  const historyDialog = useRef<HTMLDialogElement>(null);
  const previous = report
    ? history
        .slice(history.indexOf(report) + 1)
        .find((other) => other.name === report.name && other.mode === report.mode)
    : undefined;
  const cancel = useRef<() => void>(() => {});
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(
    () => () => {
      cancel.current();
    },
    []
  );
  useEffect(() => {
    if (report) {
      window.scrollTo(0, 0);
      heading.current?.focus();
    }
  }, [report]);
  function switchMode(next: boolean) {
    setLive(next);
    setError('');
    setDrag(false);
  }
  async function start(choice: Choice) {
    cancel.current();
    setDrag(false);
    setError('');
    setStep(choice.mode === 'Live page' ? 'Reading the public page' : 'Opening project');
    const controller = new AbortController();
    let worker: Worker | undefined;
    const timer = setTimeout(
      () => fail('This check took too long. Choose a smaller folder or retry.'),
      60000
    );
    function stop() {
      clearTimeout(timer);
      controller.abort();
      worker?.terminate();
    }
    cancel.current = stop;
    function fail(message: string) {
      if (controller.signal.aborted) return;
      stop();
      setStep('');
      setError(message);
    }
    try {
      let payload, publicInfo: (LiveInfo & { duration: number }) | undefined;
      if (choice.mode === 'Live page') {
        if (!agreed) return fail('Confirm that you have permission to check this page.');
        try {
          const data = await readPublic(choice.url, controller.signal, edition);
          payload = { mode: 'Live page', name: data.name, text: data.text };
          publicInfo = { duration: data.duration, url: choice.url, digest: data.digest };
        } catch (err) {
          return fail(err instanceof Error ? err.message : 'Could not read this page.');
        }
      } else payload = choice.mode === 'Drop' ? await dropped(choice.transfer) : choice;
      if (controller.signal.aborted) return;
      worker = new Worker('/inspector-worker.js');
      worker.onerror = () => fail('Could not start the inspector. Reopen the local app and try again.');
      worker.onmessage = ({ data }: MessageEvent<Out>) => {
        if (controller.signal.aborted) return;
        if ('step' in data) return setStep(data.step);
        if ('error' in data) return fail(data.error);
        stop();
        setStep('');
        if (publicInfo) {
          livePages.current.set(data.report, publicInfo);
          if (data.report.overview) data.report.overview.responseMs = publicInfo.duration;
        }
        setHistory((list) => [data.report, ...list].slice(0, 6));
        setReport(data.report);
      };
      worker.postMessage(payload);
    } catch (e) {
      fail(
        choice.mode === 'Drop' && e instanceof Error && e.constructor === Error
          ? e.message
          : 'Could not start this check. Reopen VIBECODRR and select your project again.'
      );
    }
  }
  if (report)
    return (
      <div className="wrap vc vc-results">
        <h1 className="vc-sr" tabIndex={-1} ref={heading}>
          Inspection results
        </h1>
        <Results
          report={report}
          edition={edition}
          live={livePages.current.get(report)}
          review={reviews[report.date] ?? checks.map(() => 'Unchecked')}
          answer={(i, v) =>
            setReviews((prev) => {
              const a: ReviewState[] = [
                ...(prev[report.date] ?? checks.map(() => 'Unchecked' as const)),
              ];
              a[i] = v;
              return { ...prev, [report.date]: a };
            })
          }

          previous={previous}
          back={() => {
            setReport(undefined);
            setAgreed(false);
            window.scrollTo(0, 0);
          }}
        />
      </div>
    );
  return (
    <div className="wrap vc vc-home">
      <div className="vc-intro">
        <div className="vc-kicker">
          <ScanLine size={16} />
          Project inspector
        </div>
        <h1>
          You vibe. <em>We verify.</em>
        </h1>
        <p>Catch missing files, broken links and code errors before you ship.</p>
      </div>
      <section className="vc-console" aria-label="Scan a project">
        <div className="vc-modebar">
          <div role="group" aria-label="Input type" className="vc-modes" data-live={live}>
            <button aria-pressed={!live} onClick={() => switchMode(false)} disabled={!ready || !!step}>
              <FolderCode size={18} />
              Project files
            </button>
            <button aria-pressed={live} onClick={() => switchMode(true)} disabled={!ready || !!step}>
              <Globe2 size={17} />
              Website URL
            </button>
          </div>
          <span className="vc-private">
            <LockKeyhole size={15} />
            {live ? 'One public page' : 'Files stay on this device'}
          </span>
        </div>
        {ready && (
          <>
            <input
              hidden
              type="file"
              aria-label="Project folder"
              ref={folder}
              {...{ webkitdirectory: '' }}
              multiple
              onChange={(e) => {
                const files = Array.from(e.currentTarget.files || [], (file) => ({
                  file,
                  path: file.webkitRelativePath || file.name,
                }));
                e.currentTarget.value = '';
                if (files.length) void start({ mode: 'Folder', files });
              }}
            />
            <input
              hidden
              type="file"
              aria-label="Project ZIP"
              ref={zip}
              accept=".zip,application/zip"
              onChange={(e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                if (file) void start({ mode: 'ZIP', file });
              }}
            />
          </>
        )}
        {step ? (
          <div className="vc-drop vc-progress" role="status">
            <div className="scan-mark" aria-hidden="true">
              <FolderCode size={46} />
              <i />
            </div>
            <h2>{step}</h2>
            <button
              className="textBtn"
              onClick={() => {
                cancel.current();
                setStep('');
              }}
            >
              <X size={16} /> Cancel
            </button>
          </div>
        ) : live ? (
          <form
            className="vc-drop vc-live"
            onSubmit={(e) => {
              e.preventDefault();
              if (agreed) void start({ mode: 'Live page', url: url.trim() });
            }}
          >
            <h2>Review a live page</h2>
            <p>
              Review one public HTTPS page, including free Netlify, Vercel and GitHub Pages subdomains.
            </p>
            <div className="vc-formline">
              <input
                aria-label="Public HTTPS URL"
                required
                type="url"
                maxLength={1500}
                value={url}
                onChange={(e) => setUrl(e.currentTarget.value)}
                placeholder="https://your-project.netlify.app"
                autoComplete="off"
                spellCheck={false}
              />
              <button className="btn primary" disabled={!agreed || !url.trim()}>
                <ScanLine size={18} />
                Check page
              </button>
            </div>
            <label>
              <input
                type="checkbox"
                required
                checked={agreed}
                onChange={(e) => setAgreed(e.currentTarget.checked)}
              />
              I own this page or have permission to check it.
            </label>
            <small>
              VIBECODRR sends one request to the final public HTTPS address. Leave out tracking codes and
              fragments.
            </small>
          </form>
        ) : (
          <div
            className={'vc-drop vc-upload' + (drag ? ' is-over' : '')}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
              e.dataTransfer.dropEffect = 'copy';
            }}
            onDragLeave={(e) => {
              if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget))
                setDrag(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              void start({ mode: 'Drop', transfer: e.dataTransfer });
            }}
          >
            <div className="vc-select">
              <h2>{drag ? 'Release to inspect' : 'Drop your project here'}</h2>
              <p>Select a folder or ZIP to scan it in your browser.</p>
              <div className="vc-buttons">
                <button
                  className="btn primary"
                  disabled={!ready}
                  onClick={() => folder.current?.click()}
                >
                  <FolderOpen size={19} />
                  Choose folder
                </button>
                <button className="btn outline" disabled={!ready} onClick={() => zip.current?.click()}>
                  <FileArchive size={18} />
                  Select ZIP
                </button>
              </div>
              <small>
                HTML, CSS, JS, TS, React &amp; more <i /> ZIP up to 100 MB
              </small>
            </div>
            <div className="vc-illustration">
              <FolderArt />
            </div>
          </div>
        )}
        {error && (
          <div role="alert" className="vc-error">
            <CircleAlert size={18} />
            {error}
          </div>
        )}
      </section>
      <div className="vc-under">
        <span>
          <ShieldCheck size={16} />
          {live ? 'No cookies or sign-in details' : 'Your code is never executed'}
        </span>
        {history.length > 0 && (
          <button onClick={() => historyDialog.current?.showModal()}>
            <History size={16} />
            Recent scans ({history.length})
          </button>
        )}
        <Link href={edition ? '/guide' : '/guide#inspector'}>
          How it works <ArrowUpRight size={15} />
        </Link>
      </div>
      <dialog
        ref={historyDialog}
        className="vc-dialog"
        aria-labelledby="recent-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) historyDialog.current?.close();
        }}
      >
        <div className="dialog-inner">
          <div className="modal-heading">
            <h2 id="recent-title">Recent scans</h2>
            <button
              className="iconBtn"
              aria-label="Close history"
              onClick={() => historyDialog.current?.close()}
            >
              <X size={18} />
            </button>
          </div>
          <p>
            Up to six reports stay in this tab until you leave the inspector or reload. Source files are
            not saved.
          </p>
          {history.map((item) => (
            <button
              key={item.date}
              className="history-line"
              onClick={() => {
                historyDialog.current?.close();
                setReport(item);
              }}
            >
              <span>
                <strong>{item.name}</strong>
                <small>
                  {item.mode} · {new Date(item.date).toLocaleTimeString()} · {item.checked} reviewed
                </small>
              </span>
              <ArrowRight size={18} />
            </button>
          ))}
          <button
            className="btn outline small"
            onClick={() => {
              setHistory([]);
              setReviews({});
              historyDialog.current?.close();
            }}
          >
            <Undo2 size={16} />
            Clear history
          </button>
        </div>
      </dialog>
    </div>
  );
}
