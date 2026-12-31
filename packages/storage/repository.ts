import { unpack } from '../shared/decisions';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { blankItems, command, type Item, type Project, type Snapshot } from '../shared/review';

import { ReviewError } from '../inspector/failure';
export { ReviewError };
export class Workspace {
  private db: DatabaseSync;
  constructor(file: string) {
    this.db = new DatabaseSync(file);
    this.db.exec(`
      PRAGMA foreign_keys=ON;
      PRAGMA busy_timeout=2500;
      PRAGMA secure_delete=ON;
      CREATE TABLE IF NOT EXISTS projects(
        id TEXT PRIMARY KEY, name TEXT UNIQUE COLLATE NOCASE NOT NULL, release TEXT NOT NULL,
        revision INTEGER NOT NULL, updated TEXT NOT NULL, items TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS snapshots(
        id TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        name TEXT NOT NULL, release TEXT NOT NULL, saved TEXT NOT NULL, items TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS by_project ON snapshots(project);
    `);
  }
  close() {
    this.db.close();
  }
  all(): Project[] {
    const history = this.db.prepare(
      'SELECT id,project AS projectId,name,release,saved,items FROM snapshots WHERE project = ? ORDER BY rowid DESC'
    );
    return this.db
      .prepare('SELECT * FROM projects ORDER BY updated DESC,rowid DESC')
      .all()
      .map(
        (row) =>
          ({
            ...row,
            items: JSON.parse(String(row.items)),
            history: history
              .all(row.id)
              .map((s) => ({ ...s, items: JSON.parse(String(s.items)) }) as Snapshot),
          }) as Project
      );
  }
  apply(input: unknown): string | null {
    const parsed = command.safeParse(input);
    if (!parsed.success)
      throw new ReviewError(400, 'Use a valid project label, release and review choice.');
    const a = parsed.data;
    const now = new Date().toISOString();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      let selected: string | null;
      if (a.kind === 'create' || a.kind === 'import' || a.kind === 'rename') {
        const dupe = this.db
          .prepare('SELECT id FROM projects WHERE name=? AND id<>?')
          .get(a.name, a.kind === 'rename' ? a.id : '');
        if (dupe) throw new ReviewError(409, 'That project name is already in use.');
      }
      if (a.kind === 'create' || a.kind === 'import') {
        selected = randomUUID();
        this.db
          .prepare('INSERT INTO projects VALUES(?,?,?,0,?,?)')
          .run(
            selected,
            a.name,
            a.release,
            now,
            JSON.stringify(a.kind === 'import' ? unpack(a.decisions) : blankItems())
          );
      } else {
        selected = a.id;
        const row = this.db.prepare('SELECT * FROM projects WHERE id=?').get(a.id);
        if (!row) throw new ReviewError(404, 'This project no longer exists. Refresh the workspace.');
        if (row.revision !== a.revision)
          throw new ReviewError(409, 'Another tab changed this draft. Refresh before editing.');
        if (a.kind === 'delete') {
          this.db.prepare('DELETE FROM projects WHERE id=?').run(a.id);
          selected = null;
        } else {
          let name = String(row.name),
            release = String(row.release),
            items: Item[] = JSON.parse(String(row.items));
          switch (a.kind) {
            case 'rename':
              name = a.name;
              release = a.release;
              break;
            case 'restart': {
              const latest = this.db
                .prepare(
                  'SELECT items,release,name FROM snapshots WHERE project=? ORDER BY rowid DESC LIMIT 1'
                )
                .get(a.id);
              if (
                items.some((i) => i.state !== 'pending') &&
                (latest?.items !== row.items ||
                  latest?.release !== row.release ||
                  latest?.name !== row.name)
              )
                this.db
                  .prepare('INSERT INTO snapshots VALUES(?,?,?,?,?,?)')
                  .run(randomUUID(), a.id, name, release, now, row.items);
              release = a.release;
              items = blankItems();
              break;
            }
            case 'decide': {
              const item = items.find((i) => i.id === a.item);
              if (!item) throw new ReviewError(400, 'That item does not belong to this review.');
              item.state = a.state;
              break;
            }
            case 'removeSnapshot': {
              const result = this.db
                .prepare('DELETE FROM snapshots WHERE project=? AND id=?')
                .run(a.id, a.snapshot);
              if (result.changes !== 1)
                throw new ReviewError(404, 'The selected report is no longer available.');
              break;
            }
            case 'snapshot':
              this.db
                .prepare('INSERT INTO snapshots VALUES(?,?,?,?,?,?)')
                .run(randomUUID(), a.id, name, release, now, row.items);
              break;
          }
          this.db
            .prepare(
              'UPDATE projects SET name=?, release=?, items=?, updated=?, revision=revision+1 WHERE id=?'
            )
            .run(name, release, JSON.stringify(items), now, a.id);
        }
      }
      this.db.exec('COMMIT');
      return selected;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }
}

const globals = globalThis as typeof globalThis & { jasWorkspace?: Workspace };
export function workspace() {
  if (!globals.jasWorkspace) {
    const directory = resolve(process.env.VC_DATA_DIR || '.data');
    const pub = resolve('public');
    if (directory === pub || directory.startsWith(pub + '/') || directory.startsWith(pub + '\\'))
      throw Error('Use a private data folder.');
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    globals.jasWorkspace = new Workspace(join(directory, 'workspace.sqlite'));
  }
  return globals.jasWorkspace;
}
