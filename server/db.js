import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/* 학교 서버 저장소. 데이터는 DATA_DIR/vital.db 한 파일에 모입니다(백업은 이 파일과 files 폴더). */
const ROOT = path.dirname(fileURLToPath(import.meta.url))
export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, '..', 'data'))
export const FILE_DIR = path.join(DATA_DIR, 'files')
fs.mkdirSync(FILE_DIR, { recursive: true })

const db = new DatabaseSync(path.join(DATA_DIR, 'vital.db'))
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS docs (coll TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (coll, id));
  CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, uid TEXT NOT NULL, exp INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, uid TEXT NOT NULL, name TEXT NOT NULL, size INTEGER NOT NULL, mime TEXT, at TEXT NOT NULL);
`)

const q = {
  get: db.prepare('SELECT data FROM docs WHERE coll = ? AND id = ?'),
  put: db.prepare('INSERT INTO docs (coll, id, data, at) VALUES (?, ?, ?, ?) ON CONFLICT(coll, id) DO UPDATE SET data = excluded.data, at = excluded.at'),
  del: db.prepare('DELETE FROM docs WHERE coll = ? AND id = ?'),
  list: db.prepare('SELECT data FROM docs WHERE coll = ?'),
  prefix: db.prepare('SELECT data FROM docs WHERE coll = ? AND id >= ? AND id < ?'),
}

export const store = {
  async get(coll, id) { const r = q.get.get(coll, String(id)); return r ? JSON.parse(r.data) : null },
  async put(coll, id, obj) { q.put.run(coll, String(id), JSON.stringify(obj), new Date().toISOString()) },
  async del(coll, id) { q.del.run(coll, String(id)) },
  async list(coll, opt = {}) {
    const rows = opt.prefix ? q.prefix.all(coll, opt.prefix, opt.prefix + '￿') : q.list.all(coll)
    return rows.map(r => JSON.parse(r.data))
  },
}

export const sql = db
