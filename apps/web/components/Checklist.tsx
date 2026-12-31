'use client';
import { useState } from 'react';
import {
  FilePlus2,
  CircleCheck,
  CircleDashed,
  Flag,
  CircleMinus,
  UserRound,
  Package,
  LockKeyhole,
  Undo2,
} from 'lucide-react';
import { caption, states, summary, type Item, type State } from '@/packages/shared/review';
import { Select } from './Controls';
export const groups = [
  { name: 'Access', icon: UserRound, description: 'Who owns the data and who can use it?' },
  {
    name: 'Privacy',
    icon: LockKeyhole,
    description: 'What information stays on file and for how long?',
  },
  { name: 'Delivery', icon: Package, description: 'Who approved the changes and release settings?' },
  { name: 'Recovery', icon: Undo2, description: 'Who can roll back a release or handle a concern?' },
];
const icons = { pending: CircleDashed, confirmed: CircleCheck, followup: Flag, skipped: CircleMinus };
export function Progress({ items }: { items: Item[] }) {
  const counts = summary(items);
  return (
    <div className="panel pad progress">
      <h3>Review progress</h3>
      <div
        className="ring"
        style={{ background: `conic-gradient(var(--mint) ${counts.percent}%,var(--line) 0)` }}
      >
        <div>
          <strong>{counts.percent}%</strong>
          <span>answered</span>
        </div>
      </div>
      <div className="stats">
        {(['confirmed', 'followup', 'skipped', 'pending'] as State[]).map((s) => {
          const Icon = icons[s];
          return (
            <div className="between" key={s}>
              <span className="flex">
                <Icon size={17} className={s} />
                {caption[s]}
              </span>
              <b>{counts[s]}</b>
            </div>
          );
        })}
      </div>
      <p className="meta">This measures checklist completion. It does not certify security.</p>
    </div>
  );
}

export function Checklist({
  items,
  onChange,
  onSave,
  busy,
}: {
  items: Item[];
  onChange: (id: string, state: State) => void;
  onSave: () => void;
  busy: boolean;
}) {
  const [filter, setFilter] = useState('all');
  const visible = items.filter((i) => filter === 'all' || filter === i.state);
  const c = summary(items);
  return (
    <div className="reviewGrid">
      <div className="mainReview">
        <div className="between checklistHead">
          <div>
            <h2>Release checklist</h2>
            <p className="meta" aria-live="polite">
              {c.answered} of {c.total} answered · {busy ? 'Saving…' : 'Changes save locally'}
            </p>
          </div>
          <Select
            aria-label="Filter decisions"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All decisions</option>
            {states.map((s) => (
              <option key={s} value={s}>
                {caption[s]}
              </option>
            ))}
          </Select>
        </div>
        {!visible.length && (
          <div className="panel empty">
            <h3>No items with this status</h3>
            <button className="textBtn" onClick={() => setFilter('all')}>
              Show all decisions
            </button>
          </div>
        )}
        {groups.map(({ name, icon: Icon }) => {
          const controls = visible.filter((i) => i.group === name);
          if (!controls.length) return null;
          return (
            <section className="panel group" key={name}>
              <h3 className="flex">
                <Icon size={19} />
                {name}
              </h3>
              {controls.map((i) => (
                <div className="row" key={i.id}>
                  <div>
                    <label id={'q-' + i.id} htmlFor={i.id}>
                      {i.title}
                    </label>
                    <p>{i.guide}</p>
                  </div>
                  <Select
                    id={i.id}
                    className={i.state}
                    aria-labelledby={'q-' + i.id}
                    value={i.state}
                    disabled={busy}
                    onChange={(e) => onChange(i.id, e.target.value as State)}
                  >
                    {states.map((s) => (
                      <option key={s} value={s}>
                        {caption[s]}
                      </option>
                    ))}
                  </Select>
                </div>
              ))}
            </section>
          );
        })}
      </div>
      <aside className="summary">
        <Progress items={items} />
        <button className="btn primary" disabled={busy} onClick={onSave}>
          <FilePlus2 size={18} />
          Save report
        </button>
        <p className="meta">
          Keep a dated copy of your answers. Pending items will be marked incomplete.
        </p>
      </aside>
    </div>
  );
}
