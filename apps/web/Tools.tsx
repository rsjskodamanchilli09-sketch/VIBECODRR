'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  Database,
  PanelsTopLeft,
  RotateCcw,
  Download,
  FileCode2,
  Info,
  LockKeyhole,
} from 'lucide-react';
import {
  makePolicy,
  defaultPolicy,
  makeHeaders,
  defaultHeaders,
  type Policy,
  type HeadersConfig,
} from '@/packages/tools/config';
import { saveFile } from '@/packages/reporting/export';
import { Select, CopyButton, Tick } from './components/Controls';

export function Tools({ initial }: { initial: 'policy' | 'headers' | 'environment' }) {
  const [p, setP] = useState(defaultPolicy);
  const [h, setH] = useState(defaultHeaders);
  const [error, setError] = useState('');
  const policy = initial === 'policy';
  const environment = initial === 'environment';
  const result = policy ? makePolicy(p) : makeHeaders(h);
  function download() {
    if (!result.ok) return;
    try {
      saveFile(new Blob([result.text], { type: 'text/plain;charset=utf-8' }), result.filename);
      setError('');
    } catch {
      setError('The download failed. Select the draft text or use Copy.');
    }
  }
  return (
    <div className="wrap section">
      <div className="sectionHead">
        <h1>Configuration tools</h1>
        <p>Build a draft in your browser. Nothing is applied or sent to a provider.</p>
      </div>
      <nav className="tabs" aria-label="Configuration tools">
        <Link href="/tools?view=policy" scroll={false} aria-current={policy ? 'page' : undefined}>
          <Database size={18} />
          Supabase policies
        </Link>
        <Link
          href="/tools?view=headers"
          scroll={false}
          aria-current={initial === 'headers' ? 'page' : undefined}
        >
          <PanelsTopLeft size={18} />
          Security headers
        </Link>
        <Link
          href="/tools?view=environment"
          scroll={false}
          aria-current={environment ? 'page' : undefined}
        >
          <LockKeyhole size={18} />
          Environment
        </Link>
      </nav>
      {environment ? (
        <Environment />
      ) : (
        <div className="builder">
          <div className="panel pad">
            <div className="between">
              <h2>{policy ? 'Table access' : 'Browser policy'}</h2>
              <button
                className="iconBtn"
                aria-label="Reset choices"
                title="Reset choices"
                onClick={() => {
                  setError('');
                  if (policy) setP(defaultPolicy);
                  else setH(defaultHeaders);
                }}
              >
                <RotateCcw />
              </button>
            </div>
            {policy ? (
              <div className="fields">
                <p>
                  For a new Supabase table in the <code>public</code> schema. Use a non-null UUID column
                  for the owner.
                </p>
                <label>
                  Table name
                  <input
                    type="text"
                    autoComplete="off"
                    maxLength={48}
                    value={p.table}
                    onChange={(e) => setP({ ...p, table: e.target.value, publicAcknowledged: false })}
                  />
                </label>
                <label>
                  Owner column
                  <input
                    type="text"
                    autoComplete="off"
                    maxLength={48}
                    value={p.owner}
                    onChange={(e) => setP({ ...p, owner: e.target.value })}
                  />
                </label>
                <label>
                  Who can read rows?
                  <Select
                    value={p.read}
                    onChange={(e) => {
                      const read = e.target.value as Policy['read'];
                      setP({
                        ...p,
                        read,
                        publicAcknowledged: false,
                        update: read !== 'none' && p.update,
                        remove: read !== 'none' && p.remove,
                      });
                    }}
                  >
                    <option value="owner">Only the row owner</option>
                    <option value="public">Everyone, including visitors</option>
                    <option value="none">No client reads</option>
                  </Select>
                </label>
                {p.read === 'public' && (
                  <div className="caution">
                    <Tick
                      value={p.publicAcknowledged}
                      onChange={(v) => setP({ ...p, publicAcknowledged: v })}
                    >
                      I intend to make every row and column public.
                    </Tick>
                  </div>
                )}
                <fieldset>
                  <legend>Signed-in owners can</legend>
                  <Tick value={p.insert} onChange={(v) => setP({ ...p, insert: v })}>
                    Create their own rows
                  </Tick>
                  <Tick
                    disabled={p.read === 'none'}
                    value={p.update}
                    onChange={(v) => setP({ ...p, update: v })}
                  >
                    Update their own rows
                  </Tick>
                  <Tick
                    disabled={p.read === 'none'}
                    value={p.remove}
                    onChange={(v) => setP({ ...p, remove: v })}
                  >
                    Delete their own rows
                  </Tick>
                  {p.read === 'none' && (
                    <p className="meta">Updates and deletes need read access in this template.</p>
                  )}
                </fieldset>
              </div>
            ) : (
              <div className="fields">
                <p>
                  For static sites that host their own assets and keep scripts and styles in separate
                  files.
                </p>
                <label>
                  Export format
                  <Select
                    value={h.format}
                    onChange={(e) => setH({ ...h, format: e.target.value as HeadersConfig['format'] })}
                  >
                    <option value="netlify">Netlify · _headers</option>
                    <option value="vercel">Vercel · vercel.json</option>
                    <option value="plain">Plain HTTP headers</option>
                  </Select>
                </label>
                <label>
                  Who can frame the site?
                  <Select
                    value={h.frames}
                    onChange={(e) => setH({ ...h, frames: e.target.value as HeadersConfig['frames'] })}
                  >
                    <option value="none">Nobody</option>
                    <option value="self">Only this origin</option>
                  </Select>
                </label>
                <fieldset>
                  <legend>Content permissions</legend>
                  <Tick value={h.images} onChange={(v) => setH({ ...h, images: v })}>
                    Allow embedded data images
                  </Tick>
                  <Tick value={h.forms} onChange={(v) => setH({ ...h, forms: v })}>
                    Allow forms to submit to this origin
                  </Tick>
                </fieldset>
                <div className="note">
                  <Info size={18} />
                  <p>
                    This preset also disables camera, microphone, and geolocation requests. It can block
                    third-party resources, inline code, or external payment forms.
                  </p>
                </div>
              </div>
            )}
          </div>
          <section className="preview panel" aria-labelledby="preview-head">
            <div className="between previewTop">
              <h3 className="flex" id="preview-head">
                <FileCode2 size={19} />
                {result.ok ? result.filename : 'Draft'}
              </h3>
              {result.ok && (
                <div className="flex">
                  <CopyButton text={result.text} />
                  <button onClick={download} className="btn primary small">
                    <Download size={17} />
                    Download
                  </button>
                </div>
              )}
            </div>
            {result.ok ? (
              <pre tabIndex={0} aria-label="Configuration draft">
                {result.text}
              </pre>
            ) : (
              <div role="alert" className="caution">
                {result.error}
              </div>
            )}
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <div className="note">
              <LockKeyhole size={18} />
              <p>
                {policy
                  ? 'This draft changes table grants and adds policies. Existing grants or policies can change the outcome. Review privately in a test project before use.'
                  : 'Merge this draft into your existing configuration. Check the result in a test deployment before release.'}
              </p>
            </div>
          </section>
        </div>
      )}
      <div className="actions">
        <Link href="/guide#tools" className="textBtn">
          Read the generator guide
        </Link>
      </div>
    </div>
  );
}

const templates = [
  {
    filename: 'gitignore-additions.txt',
    label: '.gitignore additions',
    text: '# Merge into .gitignore\n.env\n.env.*\n!.env.example\n.data/\n*.sqlite*\n*.log\nreports/\n',
  },
  {
    filename: '.env.example',
    label: 'Server variable names',
    text: '# Server-only placeholders. Supply real values privately at runtime.\nDATABASE_URL=\nSESSION_SECRET=\nMAIL_API_KEY=\n',
  },
];
function Environment() {
  const [index, setIndex] = useState(0);
  const template = templates[index];
  return (
    <div className="builder">
      <section className="panel pad stack">
        <h2>Private settings</h2>
        <p>Start with empty server variables or prepare ignore rules for new local files.</p>
        <label>
          Template
          <Select value={index} onChange={(e) => setIndex(Number(e.target.value))}>
            {templates.map((t, i) => (
              <option key={t.filename} value={i}>
                {t.label}
              </option>
            ))}
          </Select>
        </label>
        <p className="meta">
          Keep real values in your private server environment. Ignore rules only affect untracked files.
          Merge these drafts with your own settings.
        </p>
      </section>
      <section className="preview panel">
        <div className="between previewTop wrapRow">
          <h3 className="flex">
            <FileCode2 size={19} />
            {template.filename}
          </h3>
          <div className="flex">
            <CopyButton key={index} text={template.text} />
            <button
              type="button"
              className="btn primary small"
              onClick={() =>
                saveFile(new Blob([template.text], { type: 'text/plain' }), template.filename)
              }
            >
              <Download size={17} />
              Download
            </button>
          </div>
        </div>
        <pre aria-label="Environment draft" tabIndex={0}>
          {template.text}
        </pre>
        <div className="note">
          <LockKeyhole size={17} />
          <p>This generator never opens or changes a local configuration file.</p>
        </div>
      </section>
    </div>
  );
}
