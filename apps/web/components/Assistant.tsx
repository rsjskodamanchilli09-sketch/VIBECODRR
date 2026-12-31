'use client';
import { useState } from 'react';
import { Sparkles, Plug, Terminal, Check, ArrowRight } from 'lucide-react';
import { type Item, catalog, caption, summary } from '@/packages/shared/review';
import { pack, handoffPrompt, openItems, unpack } from '@/packages/shared/decisions';
import { Select, CopyButton } from './Controls';

async function request(body: object) {
  const response = await fetch('/api/assistant', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'X-VC-Workspace': '1' },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'Reopen VIBECODRR and try again.');
  return data;
}
type Mode = 'local' | 'mcp';
export function Assistant({ items, mode }: { items: Item[]; mode: Mode }) {
  const [focus, setFocus] = useState('summary');
  const [working, setWorking] = useState('');
  const [failure, setFailure] = useState('');
  const [result, setResult] = useState('');
  const [modelStatus, status] = useState('');
  const [editor, setEditor] = useState('standard');
  const [config, saveConfig] = useState<{ command: string; args: string[] } | null>(null);
  let code: string;
  try {
    code = pack(items);
  } catch {
    return (
      <p role="alert" className="error">
        These saved decisions do not match the current checklist.
      </p>
    );
  }
  async function run(kind: 'check' | 'explain' | 'config') {
    if (working) return;
    setWorking(kind);
    setFailure('');
    if (kind === 'explain') setResult('');
    if (kind === 'check') status('');
    try {
      const data = await request(
        kind === 'check' ? { kind } : kind === 'config' ? { kind, code } : { kind, code, focus }
      );
      if (kind === 'config') saveConfig(data.mcpServers.vibecodrr);
      if (kind === 'check')
        status(
          data.installed
            ? 'Model ready on this computer.'
            : 'Ollama is running. Download the model using the command below.'
        );
      if (kind === 'explain') {
        status('');
        setResult(data.text + (data.truncated ? '\n\nResponse length limit reached.' : ''));
      }
    } catch (err) {
      setFailure(err instanceof Error ? err.message : 'The local service could not respond.');
    } finally {
      setWorking('');
    }
  }
  const problem = failure ? (
    <div role="alert" className="caution">
      {failure}
    </div>
  ) : null;
  if (mode === 'mcp') {
    const json = config
      ? JSON.stringify(
          editor === 'vscode'
            ? { servers: { vibecodrr: { type: 'stdio', ...config } } }
            : { mcpServers: { vibecodrr: config } },
          null,
          2
        )
      : '';
    return (
      <section className="stack helper" aria-label="MCP connection">
        <div className="between wrapRow">
          <h3 className="flex">
            <Plug size={20} />
            Connect an editor
          </h3>
          <span className="badge">Read only</span>
        </div>
        <p>
          Share a fixed copy of these 12 decisions with an MCP client. The server uses no website,
          project files, or database connection.
        </p>
        <div className="toolList">
          <p>
            <code>vibecodrr_summary</code> Decision counts and titles
          </p>
          <p>
            <code>vibecodrr_next_steps</code> Follow-ups and pending items
          </p>
          <p>
            <code>vibecodrr_handoff</code> A checklist for your editor
          </p>
        </div>
        <p className="meta">
          The configuration includes local paths that can show your Windows username. Keep it private.
          Your editor may send the tool output to its AI provider.
        </p>
        <label>
          Configuration format
          <Select value={editor} onChange={(e) => setEditor(e.target.value)}>
            <option value="standard">mcpServers · local stdio</option>
            <option value="vscode">VS Code · servers</option>
          </Select>
        </label>
        {!config ? (
          <button disabled={!!working} className="btn primary small" onClick={() => run('config')}>
            {working ? 'Preparing…' : 'Show local configuration'}
            <ArrowRight size={17} />
          </button>
        ) : (
          <>
            <pre tabIndex={0} aria-label="MCP configuration">
              {json}
            </pre>
            <CopyButton key={editor} text={json} title="Copy configuration" />
            <ol>
              <li>
                Merge the vibecodrr entry into your editor’s MCP settings. Preserve existing entries.
              </li>
              <li>
                Enable the server and ask for <code>vibecodrr_summary</code>. Compare the counts here.
              </li>
              <li>
                Generate a fresh entry for a different report. To stop, remove the entry and restart your
                editor.
              </li>
            </ol>
            <p className="meta">Deleting the report cannot recall a copy held by an editor.</p>
          </>
        )}
        {problem}
      </section>
    );
  }
  const prompt = handoffPrompt(code);
  const counts = summary(unpack(code)),
    open = openItems(code);
  const selected = focus === 'summary' ? open[0] : catalog.find((t) => t.id === focus);
  return (
    <section className="stack helper" aria-label="Local AI guidance">
      <div className="between wrapRow">
        <h3 className="flex">
          <Sparkles size={19} />
          Local AI
        </h3>
        <span className="badge">Ollama · optional</span>
      </div>
      <p>
        VIBECODRR counts your decisions and puts follow-ups first. Ollama receives the built-in wording
        for one topic, without aliases or report data.
      </p>
      <label>
        Review topic
        <Select
          value={focus}
          disabled={!!working}
          onChange={(e) => {
            setFocus(e.target.value);
            setResult('');
            setFailure('');
          }}
        >
          <option value="summary">Release summary · {open.length} open</option>
          {catalog.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </Select>
      </label>
      {focus === 'summary' && (
        <div className="decisionFacts">
          <h4>From your saved report</h4>
          <p className="meta">
            {counts.confirmed} confirmed · {counts.followup} follow up · {counts.pending} pending ·{' '}
            {counts.skipped} not applicable
          </p>
          {open.length ? (
            <ol>
              {open.slice(0, 3).map((t) => (
                <li key={t.id}>
                  {t.title} <span className={t.state}>· {caption[t.state]}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="meta">No open items. Review the recorded choices before release.</p>
          )}
        </div>
      )}
      <p className="meta">
        Ask for guidance on <strong>{selected?.title || 'Reviewing the checklist'}</strong>.
      </p>
      <div className="flex wrapRow">
        <button className="btn primary small" disabled={!!working} onClick={() => run('explain')}>
          <Sparkles size={17} />
          {working === 'explain' ? 'Generating…' : 'Ask Ollama'}
        </button>
        <button className="btn outline small" disabled={!!working} onClick={() => run('check')}>
          {working === 'check' ? 'Checking…' : 'Check model'}
        </button>
      </div>
      {problem}
      <div aria-live="polite" className="stack">
        {modelStatus && <p className="meta">{modelStatus}</p>}
        {result && (
          <>
            <div className="aiResult">
              <h4 className="flex">
                <Check size={16} />
                AI suggestion · qwen2.5:1.5b
              </h4>
              <p>{result}</p>
            </div>
            <CopyButton text={result} title="Copy suggestion" />
          </>
        )}
      </div>
      <div className="modelSetup">
        <h4 className="flex">
          <Terminal size={17} />
          One-time model setup
        </h4>
        <p className="meta">
          Install Ollama and start it. Run this in PowerShell to download the model.
        </p>
        <code>ollama pull qwen2.5:1.5b</code>
      </div>
      <p className="meta">
        AI can make mistakes. Read the suggestion before using it. Replies stay in this view and no
        changes are applied.
      </p>
      <details>
        <summary>Editor prompt · works without Ollama</summary>
        <pre tabIndex={0}>{prompt}</pre>
        <CopyButton text={prompt} title="Copy editor prompt" />
      </details>
    </section>
  );
}
