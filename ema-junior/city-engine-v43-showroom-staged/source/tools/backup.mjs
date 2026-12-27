// Offline or online SQLite snapshot, created by VACUUM INTO and checked by reopening the copy.
// This tool never writes to the original and never overwrites an existing file.
import { DatabaseSync } from 'node:sqlite';
import { closeSync, openSync, chmodSync, existsSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
const [, , source, target] = process.argv;
if (!source || !target || !existsSync(source) || [target, target + '-shm', target + '-wal'].some(existsSync))
  throw Error('Use: node tools/backup.mjs <existing.sqlite> <new-private-file.sqlite>');
process.umask(0o077);
const db = new DatabaseSync(resolve(source), { readOnly: true });
let linked = false;
try {
  if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok')
    throw Error('Source integrity failed');
  closeSync(openSync(target, 'wx', 0o600));
  linked = true;
  db.prepare('VACUUM INTO ?').run(resolve(target));
  chmodSync(target, 0o600);
  const restored = new DatabaseSync(resolve(target), { readOnly: true });
  try {
    const ok = restored.prepare('PRAGMA integrity_check').get().integrity_check;
    if (ok !== 'ok') throw Error('Snapshot integrity failed');
    const names = restored
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all()
      .map((a) => a.name);
    if (!['resident', 'design', 'policy'].every((t) => names.includes(t))) throw Error('Not a city database');
    console.log(
      'Verified SQLite snapshot; tables:',
      names.length,
      'residents:',
      restored.prepare('SELECT count(*) n FROM resident').get().n,
    );
  } finally {
    restored.close();
  }
} catch (e) {
  if (linked && existsSync(target)) unlinkSync(target);
  throw e;
} finally {
  db.close();
}
