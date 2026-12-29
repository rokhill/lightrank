import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { config } from "./config";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS wallets (
  address TEXT PRIMARY KEY, live TEXT, live_at INTEGER DEFAULT 0,
  facts TEXT, history_at INTEGER DEFAULT 0, warnings TEXT DEFAULT '[]', brief TEXT
);
CREATE TABLE IF NOT EXISTS events (
  address TEXT, chain TEXT, hash TEXT, ts INTEGER, body TEXT,
  PRIMARY KEY (address, chain, hash)
);
CREATE INDEX IF NOT EXISTS events_ts ON events(address, ts DESC);
CREATE TABLE IF NOT EXISTS cards (
  address TEXT, card TEXT, unlocked_at INTEGER, seen_at INTEGER, observed INTEGER,
  evidence_chain TEXT, evidence_hash TEXT, rank INTEGER, stats TEXT,
  status TEXT DEFAULT 'idle', status_at INTEGER DEFAULT 0, flavor TEXT, proof TEXT,
  PRIMARY KEY (address, card)
);
CREATE TABLE IF NOT EXISTS card_text (
  card TEXT PRIMARY KEY, line TEXT, proof TEXT, status TEXT DEFAULT 'idle', status_at INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, done INTEGER DEFAULT 0,
  holders INTEGER DEFAULT 0, floor REAL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS holders (
  snapshot INTEGER, address TEXT, eth REAL DEFAULT 0, lcai REAL DEFAULT 0, total REAL DEFAULT 0,
  contract INTEGER DEFAULT 0, PRIMARY KEY (snapshot, address)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS holders_total ON holders(snapshot, contract, total DESC);
CREATE TABLE IF NOT EXISTS eth_token (address TEXT PRIMARY KEY, bal TEXT NOT NULL, amt REAL NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS eth_token_amt ON eth_token(amt DESC);
CREATE TABLE IF NOT EXISTS eth_code (address TEXT PRIMARY KEY, contract INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS supply (at INTEGER PRIMARY KEY, body TEXT NOT NULL, note TEXT);
CREATE TABLE IF NOT EXISTS moves (
  id TEXT PRIMARY KEY, chain TEXT, hash TEXT, ts INTEGER, sender TEXT, receiver TEXT, lcai REAL, kind TEXT
);
CREATE INDEX IF NOT EXISTS moves_ts ON moves(ts DESC);
CREATE TABLE IF NOT EXISTS forge_events (
  hash TEXT, idx INTEGER, forge TEXT, ts INTEGER, kind TEXT, token TEXT, wallet TEXT, buy INTEGER, lcai REAL, symbol TEXT, PRIMARY KEY (hash, idx)
);
CREATE INDEX IF NOT EXISTS forge_wallet ON forge_events(wallet, ts);
CREATE INDEX IF NOT EXISTS forge_token ON forge_events(token, kind, ts);
CREATE TABLE IF NOT EXISTS set_acts (
  setkey TEXT, contract TEXT, hash TEXT, idx INTEGER, n INTEGER, ts INTEGER, act TEXT, wallet TEXT, ref TEXT, lcai REAL, note TEXT, PRIMARY KEY (setkey, hash, idx, n)
);
CREATE INDEX IF NOT EXISTS set_wallet ON set_acts(setkey, act, wallet, ts);
CREATE TABLE IF NOT EXISTS notes (k TEXT PRIMARY KEY, at INTEGER, text TEXT NOT NULL, proof TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ideas (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, name TEXT NOT NULL, rule TEXT NOT NULL, rarity TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS ai_calls (
  id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, address TEXT, model TEXT,
  job_id TEXT, tx_hash TEXT, worker TEXT, at INTEGER, ok INTEGER, note TEXT
);
CREATE INDEX IF NOT EXISTS ai_at ON ai_calls(at DESC);
`;

const g = globalThis as unknown as { __lrdb?: Database.Database };

export function db(): Database.Database {
  if (!g.__lrdb) {
    mkdirSync(dirname(config.dbPath), { recursive: true });
    const d = new Database(config.dbPath);
    d.pragma("journal_mode = WAL");
    d.pragma("busy_timeout = 5000");
    d.exec(SCHEMA);
    g.__lrdb = d;
  }
  return g.__lrdb;
}
