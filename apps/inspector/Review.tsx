import { useEffect, useState, type ReactNode } from 'react';
import { Activity, ArrowDownRight, ClipboardCheck, ShieldCheck, ChevronDown } from 'lucide-react';
import type { Report, Kind } from '../../packages/inspector/model';
import { checks, states, type ReviewState, riskPrompt } from '../../packages/inspector/readiness';
export interface Edition {
  page: (url: string, signal: AbortSignal) => Promise<{ name: string; text: string }>;
  save: (report: Report, kind: Kind, review: ReviewState[]) => ReactNode;
}
export async function readPublic(url: string, signal: AbortSignal, edition?: Edition) {
  const start = performance.now();
  const data = edition
    ? await edition.page(url, signal)
    : await (async () => {
        const res = await fetch('/api/page', {
          method: 'POST',
          signal,
          headers: { 'Content-Type': 'application/json', 'X-VC-Workspace': '1' },
          body: JSON.stringify({ url, authorized: true }),
        });
        const value = await res.json();
        if (!res.ok) throw Error(value.error || 'Could not read this page.');
        return value;
      })();
  const duration = Math.round(performance.now() - start);
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data.text));
  return {
    name: data.name as string,
    text: data.text as string,
    duration,
    digest: Array.from(new Uint8Array(hash)).join('.'),
  };
}
export type LiveInfo = { url: string; digest: string };
function Watch({ page, edition }: { page: LiveInfo; edition?: Edition }) {
  const [on, setOn] = useState(false),
    [notify, setNotify] = useState(false),
    [events, setEvents] = useState<string[]>([]),
    [note, setNote] = useState('');
  useEffect(() => {
    if (!on) return;
    const controller = new AbortController();
    let previous = page.digest;
    async function check() {
      let status: string,
        alert = false;
      try {
        const next = await readPublic(page.url, controller.signal, edition);
        alert = previous !== next.digest;
        previous = next.digest;
        status = 'HTTP 200 · ' + next.duration + ' ms · ' + (alert ? 'HTML changed' : 'Same HTML');
      } catch {
        alert = true;
        status = 'Check failed. Confirm access and availability manually.';
      }
      if (controller.signal.aborted) return;
      setEvents((old) => [new Date().toLocaleTimeString() + ' · ' + status, ...old].slice(0, 6));
      if (
        notify &&
        alert &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification('VIBECODRR · JAS Studios', { body: status });
        } catch {
          setNote('Your browser only supports alerts in this tab.');
        }
      }
    }
    const id = setInterval(check, 300000);
    return () => {
      controller.abort();
      clearInterval(id);
    };
  }, [on, page, notify, edition]);
  return (
    <details className="v3-review monitor">
      <summary>
        <Activity size={18} />
        Page monitoring <span>{on ? 'Watching · 5 min' : 'Off'}</span>
        <ChevronDown size={17} />
      </summary>
      <p>
        Recheck this authorized public page every five minutes while these results stay open. Background
        tabs can delay checks. Changes include dynamic HTML. Run a new inspection to refresh findings.
      </p>
      <div className="v3-watch">
        <button className="btn outline small" onClick={() => setOn((v) => !v)}>
          {on ? 'Stop monitoring' : 'Start monitoring'}
        </button>
        <button
          className="textBtn"
          onClick={async () => {
            setNote('');
            if (notify) {
              setNotify(false);
              return;
            }
            try {
              if (
                typeof Notification !== 'undefined' &&
                (await Notification.requestPermission()) === 'granted'
              ) {
                setNotify(true);
                return;
              }
            } catch {}
            setNote('Notifications are unavailable. Checks still appear here.');
          }}
        >
          {notify ? 'Disable alerts' : 'Enable browser alerts'}
        </button>
      </div>
      <p role="status">{note}</p>
      <ul aria-live="polite">
        {events.map((e, i) => (
          <li key={i}>{e}</li>
        ))}
      </ul>
    </details>
  );
}
const size = (n: number) =>
  n > 1048575 ? (n / 1048576).toFixed(1) + ' MiB' : Math.ceil(n / 1024) + ' KiB';
export function Overview({
  report: r,
  previous,
  review,
  answer,
  preview,
  live,
  edition,
}: {
  report: Report;
  previous?: Report;
  review: ReviewState[];
  answer: (i: number, v: ReviewState) => void;
  preview: (prompt: string) => void;
  live?: LiveInfo;
  edition?: Edition;
}) {
  const o = r.overview;
  const pending = review.filter((x) => x === 'Unchecked').length,
    follow = review.filter((x) => x === 'Needs work').length;
  return (
    <>
      {o && (
        <div className="v3-metrics">
          {(r.mode === 'Live page'
            ? [
                ['HTML size', size(o.htmlBytes || 0)],
                ['Request time', (o.responseMs ?? '–') + ' ms'],
                ['Pages read', 1],
                ['Linked files', 'Unverified'],
              ]
            : [
                ['Code files', o.code],
                ['HTML pages', o.pages],
                ['Media assets', o.media],
                ['Media size', size(o.bytes)],
              ]
          ).map(([name, value]) => (
            <div key={name}>
              <small>{name}</small>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      )}
      {o?.largest && (
        <p className="v3-limit">
          <ArrowDownRight size={15} />
          Largest media file · {o.largest.path} · {size(o.largest.size)}. Indexed size can differ from
          the deployed transfer size.
        </p>
      )}
      {live && <Watch page={live} edition={edition} />}
      <details className="v3-review" id="manual-review">
        <summary>
          <ShieldCheck size={19} />
          <b>Security &amp; launch review</b>
          <span>
            {pending} unchecked{follow ? ' · ' + follow + ' need work' : ''}
          </span>
          <ChevronDown size={17} />
        </summary>
        <p>
          Record your own checks. The inspector cannot verify live permissions, detect breaches or
          confirm a backup. Your answers appear separately in exports.
        </p>
        {checks.map(([label, description], i) => (
          <div className="v3-row" key={label}>
            <div>
              <strong>{label}</strong>
              <p>{description}</p>
            </div>
            <div className="selectBox">
              <select
                aria-label={label}
                value={review[i]}
                onChange={(e) => answer(i, e.target.value as ReviewState)}
              >
                {states.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <ChevronDown size={15} />
            </div>
          </div>
        ))}
        {pending + follow > 0 && (
          <button
            type="button"
            className="btn outline small"
            onClick={() => preview(riskPrompt(r, review))}
          >
            <ClipboardCheck size={17} />
            Preview test plan prompt
          </button>
        )}
      </details>
      {previous && (
        <p className="v3-limit">
          Compared by project name, input method and location. Recheck changed lines before treating a
          finding as resolved.
        </p>
      )}
    </>
  );
}
