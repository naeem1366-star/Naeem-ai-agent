-- Append-only decisions; personal text and evidence are short-lived.
CREATE TABLE IF NOT EXISTS ac_work(
 id TEXT PRIMARY KEY,r TEXT NOT NULL,uid INTEGER NOT NULL,day INTEGER NOT NULL,slot INTEGER NOT NULL,
 title TEXT NOT NULL, prompt TEXT NOT NULL,grp INTEGER NOT NULL,minutes INTEGER NOT NULL,pay INTEGER NOT NULL,
 opened INTEGER NOT NULL,state TEXT NOT NULL CHECK(state IN('draft','pending','yes','no','expired','cancel')),
 body TEXT NOT NULL DEFAULT '', source INTEGER, opt INTEGER NOT NULL DEFAULT 0,
 submitted INTEGER, submitday INTEGER, reviewed INTEGER,reply INTEGER,ref TEXT UNIQUE, textkey TEXT, witness TEXT, guardian TEXT,
 UNIQUE(r,uid,day,slot));
CREATE INDEX IF NOT EXISTS ac_queue ON ac_work(r,state,submitted);
CREATE INDEX IF NOT EXISTS ac_member ON ac_work(r,uid,submitday);
CREATE TABLE IF NOT EXISTS ac_evidence(work TEXT PRIMARY KEY,photo BLOB NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ac_seen(r TEXT,uid INTEGER,fingerprint TEXT,expires INTEGER,PRIMARY KEY(r,uid,fingerprint));
CREATE TABLE IF NOT EXISTS ac_article(work TEXT PRIMARY KEY,r TEXT NOT NULL,excerpt TEXT NOT NULL,at INTEGER NOT NULL,live INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ac_library ON ac_article(r,live,at);
CREATE TABLE IF NOT EXISTS ac_decision(n INTEGER PRIMARY KEY, r TEXT,work TEXT,actor TEXT,op TEXT,stamp INTEGER,ref TEXT);
CREATE TABLE IF NOT EXISTS ac_ideas(r TEXT,day INTEGER,slot INTEGER,title TEXT,prompt TEXT,accepted INTEGER DEFAULT 0, PRIMARY KEY(r,day,slot));
CREATE TABLE IF NOT EXISTS ac_payment(receipt TEXT PRIMARY KEY,r TEXT,uid INTEGER,sku TEXT,ref TEXT UNIQUE,at INTEGER);
CREATE TRIGGER IF NOT EXISTS ac_no_change BEFORE UPDATE ON ac_decision BEGIN SELECT RAISE(ABORT,'immutable'); END;
CREATE TRIGGER IF NOT EXISTS ac_no_remove BEFORE DELETE ON ac_decision BEGIN SELECT RAISE(ABORT,'immutable'); END;

CREATE TABLE IF NOT EXISTS ac_reward(r TEXT,day INTEGER,slot INTEGER,pay INTEGER NOT NULL CHECK(pay IN(10,20,30,40,50)),PRIMARY KEY(r,day,slot));
