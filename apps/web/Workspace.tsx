'use client';
import { useEffect, useState, useRef } from 'react';
import {
  ClipboardCheck,
  Plus,
  Pencil,
  Trash2,
  Files,
  Folder,
  RotateCw,
  NotebookPen,
  CircleAlert,
  X,
} from 'lucide-react';
import { type Project, type Command } from '@/packages/shared/review';
import { importReport } from '@/packages/shared/decisions';
import { Checklist, groups } from './components/Checklist';
import { Reports } from './components/Reports';
import { Select } from './components/Controls';

type Mode = 'create' | 'rename' | 'delete' | 'restart';
type View = 'checklist' | 'history';
const forms = {
  create: ['New project', 'Create project'],
  rename: ['Edit project', 'Save changes'],
  delete: ['Delete project?', 'Delete project'],
  restart: ['New release', 'Start new release'],
};
async function request(command?: Command) {
  const response = await fetch('/api/workspace', {
    method: command ? 'POST' : 'GET',
    cache: 'no-store',
    headers: { 'X-VC-Workspace': '1', ...(command ? { 'Content-Type': 'application/json' } : {}) },
    body: command ? JSON.stringify(command) : undefined,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not open local data.');
  return result as { projects: Project[]; selected?: string | null };
}

export function Workspace({ startNew }: { startNew: boolean }) {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [active, setActive] = useState(''),
    [view, setView] = useState<View>('checklist');
  const [mode, setMode] = useState<Mode | null>(startNew ? 'create' : null);
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [imported, setImported] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  async function readReport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    setImportBusy(true);
    setError('');
    setImported('');
    try {
      if (!file.name.toLowerCase().endsWith('.json') || file.size > 131072) throw Error();
      const code = importReport(JSON.parse(await file.text()));
      setImported(code);
    } catch {
      setError('Select a VIBECODRR manual JSON report under 128 KB with all 12 unique decisions.');
    } finally {
      setImportBusy(false);
    }
  }
  const inFlight = useRef(false);
  useEffect(() => {
    let live = true;
    request()
      .then((x) => {
        if (live) {
          setProjects(x.projects);
          setActive(x.projects[0]?.id || '');
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, []);
  const project = projects?.find((p) => p.id === active) ?? projects?.[0];
  const form = project ? mode : 'create';
  function changeMode(next: Mode | null) {
    setError('');
    setNotice('');
    setMode(next);
    setImported('');
    if (startNew) window.history.replaceState(window.history.state, '', '/workspace');
  }
  async function send(c: Command) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const x = await request(c);
      setProjects(x.projects);
      setActive(x.selected || x.projects[0]?.id || '');
      if (c.kind !== 'decide') {
        changeMode(null);
        setView(c.kind === 'snapshot' || c.kind === 'removeSnapshot' ? 'history' : 'checklist');
        setNotice(
          {
            import: 'Imported 12 decisions into a new draft. Save a report to keep a snapshot.',
            removeSnapshot: 'Saved report removed. Your current draft is unchanged.',
            rename: 'Project updated.',
            create: 'Project created.',
            restart: 'New release started.',
            delete: 'Project removed.',
            snapshot: 'Report saved locally.',
          }[c.kind]
        );
        window.scrollTo(0, 0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save. Try again.');
      window.scrollTo(0, 0);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get('name') || '').trim(),
      release = String(fields.get('release') || '').trim();
    if (form === 'create') {
      void send(
        imported
          ? { kind: 'import', name, release, decisions: imported }
          : { kind: 'create', name, release }
      );
      return;
    }
    if (!project) return;
    const { id, revision } = project;
    if (form === 'rename') void send({ kind: 'rename', name, release, id, revision });
    if (form === 'restart') void send({ kind: 'restart', release, id, revision });
    if (form === 'delete') void send({ kind: 'delete', id, revision });
  }
  if (!projects && !error)
    return (
      <div className="loader" aria-label="Loading workspace" role="status">
        JAS
      </div>
    );
  const issue = error ? (
    <div className="between errorBox wrapRow" role="alert">
      <span className="flex">
        <CircleAlert size={18} />
        {error}
      </span>
      <button className="textBtn" onClick={() => window.location.reload()}>
        <RotateCw size={16} />
        Refresh
      </button>
    </div>
  ) : null;
  if (!projects) return <div className="wrap section">{issue}</div>;
  return (
    <div className="wrap section dash">
      <div className="between wrapRow dashHeading">
        <h1>Release desk</h1>
        {project && !form && (
          <div className="flex wrapRow">
            <div className="projectSelect">
              <Folder size={17} />
              <Select
                aria-label="Active project"
                disabled={busy}
                value={project.id}
                onChange={(e) => {
                  setActive(e.target.value);
                  setView('checklist');
                  setError('');
                  setNotice('');
                }}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>
            <button className="btn primary small" disabled={busy} onClick={() => changeMode('create')}>
              <Plus size={18} />
              New project
            </button>
          </div>
        )}
      </div>
      {issue}
      {notice && (
        <div className="notice between" role="status">
          {notice}
          <button aria-label="Dismiss" className="flex" onClick={() => setNotice('')}>
            <X size={16} />
          </button>
        </div>
      )}
      {form ? (
        <div className="newGrid">
          <form key={form} className="panel pad stack" onSubmit={submit}>
            <h2>{forms[form][0]}</h2>
            {form === 'delete' ? (
              <p>
                This will remove <strong className="long">{project?.name}</strong>, its active draft, and
                all {project?.history.length} saved reports from this workspace. Any files you downloaded
                will remain. This cannot be undone.
              </p>
            ) : (
              <>
                <p>
                  {form === 'restart'
                    ? 'Start with a blank checklist. A copy of any changed draft will be kept in Reports.'
                    : 'Use short labels you can share. Keep personal details and credentials out of project names.'}
                </p>
                {form === 'create' && (
                  <details
                    className="importBox"
                    onToggle={(e) => {
                      if (!e.currentTarget.open) setImported('');
                    }}
                  >
                    <summary>Import an earlier JSON report</summary>
                    <p className="meta">
                      Restore only the 12 decisions in a new draft. Use fresh labels below. Names and
                      history stay out of the import.
                    </p>
                    <label className="importField">
                      Select JSON
                      <input
                        type="file"
                        accept=".json,application/json"
                        aria-label="Import JSON"
                        disabled={busy || importBusy}
                        onChange={readReport}
                      />
                    </label>
                    {imported && (
                      <div className="between wrapRow">
                        <span className="confirmed">12 decisions ready</span>
                        <button type="button" className="textBtn" onClick={() => setImported('')}>
                          Clear import
                        </button>
                      </div>
                    )}
                  </details>
                )}
                {form !== 'restart' && (
                  <label>
                    Project name
                    <input
                      required
                      type="text"
                      name="name"
                      maxLength={44}
                      autoComplete="off"
                      placeholder="My web app"
                      pattern="[A-Za-z0-9][A-Za-z0-9 ._\-]*"
                      title="Start with a letter or digit. Use English letters, numbers, spaces, dots, underscores or hyphens."
                      defaultValue={form === 'rename' ? project?.name : ''}
                    />
                  </label>
                )}
                <label>
                  Release label
                  <input
                    required
                    type="text"
                    name="release"
                    autoComplete="off"
                    maxLength={28}
                    pattern="[A-Za-z0-9][A-Za-z0-9 ._\-]*"
                    title="Start with a letter or digit. Use English letters, numbers, spaces, dots, underscores or hyphens."
                    placeholder="v1.0"
                    defaultValue={form === 'rename' ? project?.release : form === 'create' ? 'v0.1' : ''}
                  />
                </label>
                <div className="meta">
                  Use English letters, numbers, spaces, dots, underscores, and hyphens. Start with a
                  letter or number.
                </div>
              </>
            )}
            <div className="flex wrapRow">
              <button
                type="submit"
                className={'btn ' + (form === 'delete' ? 'danger' : 'primary')}
                disabled={busy || importBusy}
              >
                {busy
                  ? 'Saving…'
                  : importBusy
                    ? 'Reading…'
                    : imported
                      ? 'Import decisions'
                      : forms[form][1]}
              </button>
              {project && (
                <button
                  type="button"
                  className="btn outline"
                  disabled={busy}
                  onClick={() => changeMode(null)}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
          <aside className="newIntro">
            <h2>What you’ll review</h2>
            <p>12 decisions for your team. You answer the questions and choose what needs follow-up.</p>
            {groups.map(({ name, icon: Icon, description }) => (
              <div key={name} className="flex">
                <span className="glyph">
                  <Icon />
                </span>
                <div>
                  <b>{name}</b>
                  <p>{description}</p>
                </div>
              </div>
            ))}
          </aside>
        </div>
      ) : (
        project && (
          <>
            <div className="between wrapRow projectLine">
              <h2 className="long">
                {project.name} <span className="muted">/ {project.release}</span>
              </h2>
              <div className="flex wrapRow">
                <button
                  className="btn small outline"
                  disabled={busy}
                  onClick={() => changeMode('restart')}
                >
                  <NotebookPen size={17} />
                  New release
                </button>
                <button
                  className="iconBtn"
                  title="Edit project"
                  aria-label="Edit project"
                  disabled={busy}
                  onClick={() => changeMode('rename')}
                >
                  <Pencil />
                </button>
                <button
                  className="iconBtn deleteBtn"
                  title="Delete project"
                  aria-label="Delete project"
                  disabled={busy}
                  onClick={() => changeMode('delete')}
                >
                  <Trash2 />
                </button>
              </div>
            </div>
            <div className="tabs">
              <button
                aria-pressed={view === 'checklist'}
                disabled={busy}
                onClick={() => {
                  setView('checklist');
                  setNotice('');
                }}
              >
                <ClipboardCheck size={18} />
                Checklist
              </button>
              <button
                aria-pressed={view === 'history'}
                disabled={busy}
                onClick={() => {
                  setView('history');
                  setNotice('');
                }}
              >
                <Files size={18} />
                Reports ({project.history.length})
              </button>
            </div>
            {view === 'checklist' ? (
              <Checklist
                key={project.id}
                items={project.items}
                busy={busy}
                onSave={() => send({ kind: 'snapshot', id: project.id, revision: project.revision })}
                onChange={(item, state) =>
                  send({
                    kind: 'decide',
                    item: item as Extract<Command, { kind: 'decide' }>['item'],
                    state,
                    id: project.id,
                    revision: project.revision,
                  })
                }
              />
            ) : (
              <Reports
                key={project.id + ':' + project.revision}
                history={project.history}
                edit={() => setView('checklist')}
                busy={busy}
                remove={(snapshot) =>
                  send({ kind: 'removeSnapshot', id: project.id, revision: project.revision, snapshot })
                }
              />
            )}
          </>
        )
      )}
    </div>
  );
}
