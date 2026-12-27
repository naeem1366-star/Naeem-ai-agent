import { LIMIT as plotLimit } from '../shared/city.js';
import { readFileSync } from 'node:fs';
import { randomUUID, createHash } from 'node:crypto';
import { check, shape, number } from './rules.mjs';
import { feedback } from '../shared/academy.js';
import { dayOf } from '../shared/life.js';
import { board, safeCopy } from './curriculum.mjs';
const DAY = 86400000,
  digest = (s) => createHash('sha256').update(s).digest('hex');
const memberOnly = 'این فعالیت به ورود از برنامه و اجازهٔ خانواده نیاز دارد.';
const cols =
  'id,day,slot,title,prompt,grp,minutes,pay,opened,state,submitted,reviewed,source,reply,opt,witness IS NOT NULL witnessed';
export function academicStore({ db, q, tx, context, account, once, entry, clock, row, blocks }) {
  tx(() => db.exec(readFileSync(new URL('./academy.sql', import.meta.url), 'utf8')));
  const record = (r, id) => {
    check(typeof id === 'string' && id.length === 36);
    const a = q('SELECT * FROM ac_work WHERE r=? AND id=?').get(r, id);
    check(a, 'این گزارش پیدا نشد.', 404);
    return a;
  };
  const log = (r, id, actor, action, ref = null) =>
    q('INSERT INTO ac_decision(r,work,actor,op,stamp,ref) VALUES(?,?,?,?,?,?)').run(
      r,
      id,
      actor,
      action,
      clock(),
      ref,
    );
  const load = (r, d, all = false) =>
    q(
      'SELECT slot,title,prompt,accepted FROM ac_ideas WHERE r=? AND day=? AND (accepted=1 OR ?=1) ORDER BY slot',
    ).all(r, d, +all);
  function curriculum(r, day) {
    const cards = board(day, load(r, day));
    for (const t of q('SELECT slot,pay FROM ac_reward WHERE r=? AND day=?').all(r, day))
      cards[t.slot].pay = t.pay;
    return cards;
  }
  function clean() {
    const t = clock();
    tx(() => {
      q('DELETE FROM ac_evidence WHERE expires<=?').run(t);
      q('DELETE FROM ac_seen WHERE expires<=?').run(t);
      q(
        "UPDATE ac_work SET state='expired',body='',opt=0 WHERE state IN ('pending','draft') AND COALESCE(submitted,opened)<=?",
      ).run(t - 7 * DAY);
      q("UPDATE ac_work SET body='' WHERE reviewed<=? AND body<>''").run(t - 7 * DAY);
      q('UPDATE ac_work SET textkey=NULL WHERE submitted<=? AND textkey IS NOT NULL').run(t - 30 * DAY);
    });
  }
  function permissions(s) {
    const { id, room: r } = s;
    q(
      "UPDATE ac_work SET guardian=NULL,witness=NULL WHERE r=? AND uid=? AND guardian IS NOT NULL AND guardian IS NOT ? AND state='pending'",
    ).run(r, id, account(r, id).family);
    if (!s.canPhoto || !s.canResearch)
      q('DELETE FROM ac_evidence WHERE work IN (SELECT id FROM ac_work WHERE r=? AND uid=?)').run(r, id);
    if (!s.canPublish || !s.canResearch) {
      q(
        "UPDATE ac_article SET live=0,excerpt='' WHERE live=1 AND work IN (SELECT id FROM ac_work WHERE r=? AND uid=?)",
      ).run(r, id);
      q('UPDATE ac_work SET opt=0 WHERE r=? AND uid=? AND opt=1').run(r, id);
    }
    if (!s.canResearch)
      q(
        "UPDATE ac_work SET body='', state=CASE WHEN state IN('pending','draft') THEN 'cancel' ELSE state END WHERE r=? AND uid=?",
      ).run(r, id);
  }
  const count = (r, id, day) =>
    q('SELECT count(*) n FROM ac_work WHERE r=? AND uid=? AND submitday=?').get(r, id, day).n;
  function week(r, id, day) {
    return q(
      "SELECT submitday day,pay, 'yes' decision FROM ac_work WHERE r=? AND uid=? AND state='yes' AND submitday>? ",
    ).all(r, id, day - 7);
  }
  function state(s) {
    const { room: r, id } = s,
      now = clock(),
      day = dayOf(now);
    const items = curriculum(r, day);
    const mine = q(
      `SELECT ${cols}, CASE WHEN state='draft' THEN body ELSE '' END note, EXISTS(SELECT 1 FROM ac_article WHERE work=id AND live=1) published FROM ac_work WHERE r=? AND uid=? ORDER BY (state='draft') DESC,opened DESC LIMIT 60`,
    ).all(r, id);
    const library = q(
      `SELECT w.id,w.uid,w.title,w.grp,b.excerpt,b.at FROM ac_article b JOIN ac_work w ON w.id=b.work JOIN resident z ON z.room=w.r AND z.id=w.uid WHERE b.r=? AND b.live=1 AND w.opt=1 AND w.state='yes' AND z.banned=0 ORDER BY b.at DESC LIMIT 250`,
    ).all(r);
    const muted = blocks(r, id);
    return {
      now,
      day,
      items,
      mine,
      used: count(r, id, day),
      library: library.filter((a) => !muted.has(a.uid)).map(({ uid, ...a }) => a),
      write: !!s.canResearch,
      photo: !!s.canPhoto,
      publish: !!s.canPublish,
      linked: !!account(r, id).family,
    };
  }
  function child(s, b, photo) {
    const { room: r, id } = s;
    if (b.action === 'state') {
      shape(b, ['action']);
      return state(s);
    }
    shape(b, ['action', 'key', 'data']);
    const d = b.data;
    check(s.canResearch, memberOnly, 403);
    const receipt = tx(() => {
      const c = context(s),
        { day, now } = c;
      return once(c, 'scholar:' + id, b, () => {
        if (b.action === 'start') {
          shape(d, ['day', 'slot']);
          check(day === d.day, 'برنامهٔ روز عوض شده است. دوباره باز کن.', 409);
          const t = curriculum(r, day)[number(d.slot, 0, 22)];
          check(
            !q('SELECT 1 FROM ac_work WHERE r=? AND uid=? AND day=? AND slot=?').get(r, id, day, t.slot),
            'این موضوع را قبلاً انتخاب کرده‌ای.',
            409,
          );
          check(
            q("SELECT count(*) n FROM ac_work WHERE r=? AND uid=? AND state='draft'").get(r, id).n < 3,
            'سه یادداشت باز داری. یکی را کامل کن یا کنار بگذار.',
          );
          q(
            `INSERT INTO ac_work(id,r,uid,day,slot,title,prompt,grp,minutes,pay,opened,state) VALUES(?,?,?,?,?,?,?,?,?,?,?,'draft')`,
          ).run(randomUUID(), r, id, day, t.slot, t.title, t.prompt, t.group, t.minutes, t.pay, now);
          return;
        }
        const a = record(r, d?.id);
        check(a.uid === id, 'اجازه نداری.', 403);
        if (b.action === 'withdraw') {
          shape(d, ['id']);
          check(['draft', 'pending', 'yes'].includes(a.state));
          q("UPDATE ac_article SET live=0,excerpt='' WHERE work=?").run(a.id);
          q(
            "UPDATE ac_work SET body='',opt=0,state=CASE WHEN state='yes' THEN state ELSE 'cancel' END WHERE id=?",
          ).run(a.id);
          q('DELETE FROM ac_evidence WHERE work=?').run(a.id);
          log(r, a.id, 'child:' + id, 'withdraw');
          return;
        }
        check(a.state === 'draft' && a.opened > now - 7 * DAY, 'یادداشت بسته شده است.', 409);
        if (b.action === 'save') {
          shape(d, ['id', 'body']);
          const note = d.body === '' ? '' : safeCopy(d.body, 1, 1200);
          q('UPDATE ac_work SET body=? WHERE id=?').run(note, a.id);
          return;
        }
        check(b.action === 'send');
        shape(d, ['id', 'body', 'opt', 'source', 'photo']);
        const moving = a.grp === 5;
        check(!moving || now - a.opened >= a.minutes * 60000, 'زمان تمرین هنوز تمام نشده. عجله نکن.');
        check(count(r, id, day) < 3, 'امروز سه گزارش فرستادی. یادداشتت را ذخیره کن.');
        const text = safeCopy(d.body, moving ? 24 : 60, 1200),
          fingerprint = digest(text.replace(/[^\p{L}]/gu, '').toLowerCase());
        check(text.split(' ').length >= (moving ? 4 : 10), 'چند جمله با کلمه‌های خودت بنویس.');
        check(typeof d.opt === 'boolean' && (!d.opt || (!moving && s.canPublish)), 'اشتراک مجاز نیست.', 403);
        if (moving) check(d.source === 4);
        else number(d.source, 0, 3);
        check(
          !q('SELECT 1 FROM ac_work WHERE r=? AND uid=? AND textkey=? AND submitted>?').get(
            r,
            id,
            fingerprint,
            now - 30 * DAY,
          ),
          'این متن را قبلاً فرستاده‌ای.',
        );
        if (d.photo !== undefined) {
          check(photo && s.canPhoto && [1, 2].includes(a.grp), 'برای این موضوع عکس مجاز نیست.', 403);
          check(
            !q('SELECT 1 FROM ac_seen WHERE r=? AND uid=? AND fingerprint=? AND expires>?').get(
              r,
              id,
              photo.hash,
              now,
            ),
            'عکس تکراری است. بدون عکس هم می‌توانی بفرستی.',
          );
          q('INSERT OR REPLACE INTO ac_seen VALUES(?,?,?,?)').run(r, id, photo.hash, now + 7 * DAY);
          q('INSERT INTO ac_evidence VALUES(?,?,?)').run(a.id, photo.bytes, now + 2 * DAY);
        }
        q(
          "UPDATE ac_work SET body=?,textkey=?,source=?,opt=?,state='pending',submitted=?,submitday=?,guardian=? WHERE id=?",
        ).run(text, fingerprint, d.source, +d.opt, now, day, moving ? c.a.family : null, a.id);
        log(r, a.id, 'child:' + id, 'submit', c.ref);
      });
    });
    return { ...state(s), ...receipt };
  }
  function family(s, b) {
    const { room: r, id } = s;
    check(account(r, id)?.family === s.digest && !row(r, id).banned, 'اجازه در دسترس نیست.', 403);
    if (b.action === 'witness') {
      shape(b, ['action', 'id']);
      tx(() => {
        const a = record(r, b.id);
        check(
          a.uid === id &&
            a.guardian === s.digest &&
            a.grp === 5 &&
            a.state === 'pending' &&
            a.submitted > clock() - 7 * DAY &&
            !a.witness,
          'گزارش در صف نیست.',
          409,
        );
        q('UPDATE ac_work SET witness=? WHERE id=?').run(s.digest, a.id);
        log(r, a.id, 'family', 'witness');
      });
    } else {
      shape(b, ['action']);
      check(b.action === 'list', 'واریز فقط با مدیر است.', 403);
    }
    return {
      academy: true,
      id,
      items: q(
        `SELECT id,title,minutes,body,witness IS NOT NULL witnessed FROM ac_work WHERE r=? AND uid=? AND grp=5 AND guardian=? AND state='pending' AND submitted>? ORDER BY submitted DESC LIMIT 24`,
      ).all(r, id, s.digest, clock() - 7 * DAY),
    };
  }
  function purchase(r, subject, receipt, sku) {
    const amount = { small: 50, medium: 100, large: 250 }[sku];
    check(Number.isInteger(amount));
    return tx(() => {
      const member = q('SELECT id FROM resident WHERE room=? AND subject=? AND banned=0').get(r, subject);
      check(member && account(r, member.id), 'حساب شهر فعال نیست.', 409);
      const id = member.id;
      const prev = q('SELECT * FROM ac_payment WHERE receipt=?').get(receipt);
      if (prev) {
        check(prev.r === r && prev.uid === id && prev.sku === sku, 'رسید قبلاً ثبت شده است.', 409);
        return { ref: prev.ref, duplicate: true };
      }
      const ref = randomUUID(),
        now = clock();
      q('INSERT INTO ac_payment VALUES(?,?,?,?,?,?)').run(receipt, r, id, sku, ref, now);
      entry(r, id, ref, 'tuition', amount, 0, now);
      q('UPDATE life_user SET bought=bought+? WHERE r=? AND uid=?').run(amount, r, id);
      return { ref, duplicate: false };
    });
  }
  function desk(who, b) {
    const { room: r, actor } = who,
      now = clock(),
      day = dayOf(now);
    if (b.action === 'list') {
      shape(b, ['action', 'filter', 'offset']);
      const filter = b.filter || 'pending',
        off = number(b.offset ?? 0, 0, 1e7);
      check(['pending', 'yes', 'no', 'live'].includes(filter));
      const clause =
        filter === 'live'
          ? "state='yes' AND EXISTS (SELECT 1 FROM ac_article WHERE work=id AND live=1)"
          : 'state=?';
      const params = filter === 'live' ? [r] : [r, filter];
      const items = q(
        `SELECT ${cols},uid,EXISTS(SELECT 1 FROM ac_evidence WHERE work=id AND expires>?) photo FROM ac_work WHERE r=? AND ${clause} ORDER BY submitted ${filter === 'pending' ? 'ASC' : 'DESC'},id LIMIT 20 OFFSET ?`,
      ).all(now, ...params, off);
      const total = q(`SELECT count(*) n FROM ac_work WHERE r=? AND ${clause}`).get(...params).n;
      return {
        day,
        items,
        total,
        offset: off,
        filter,
        tomorrow: curriculum(r, day + 1),
        ideas: load(r, day + 1, true),
      };
    }
    if (b.action === 'reward') {
      shape(b, ['action', 'day', 'slot', 'pay']);
      check(day + 1 === b.day, 'این روز شروع شده؛ دوباره باز کنید.', 409);
      number(b.slot, 0, 22);
      check([10, 20, 30, 40, 50].includes(b.pay));
      tx(() => {
        q('INSERT INTO ac_reward VALUES(?,?,?,?) ON CONFLICT(r,day,slot) DO UPDATE SET pay=excluded.pay').run(
          r,
          b.day,
          b.slot,
          b.pay,
        );
        log(r, b.day + ':' + b.slot, actor, 'reward:' + b.pay);
      });
      return { ok: true };
    }
    if (b.action === 'topic') {
      shape(b, ['action', 'day', 'slot', 'accept']);
      check(day + 1 === b.day && typeof b.accept === 'boolean');
      number(b.slot, 0, 19);
      tx(() => {
        check(
          q('UPDATE ac_ideas SET accepted=? WHERE r=? AND day=? AND slot=?').run(+b.accept, r, b.day, b.slot)
            .changes === 1,
        );
        log(r, b.day + ':' + b.slot, actor, b.accept ? 'topic-yes' : 'topic-no');
      });
      return { ok: true };
    }
    const a = record(r, b.id);
    if (b.action === 'read') {
      shape(b, ['action', 'id']);
      check(['pending', 'yes', 'no'].includes(a.state), 'این گزارش بسته است.');
      const article = q('SELECT excerpt FROM ac_article WHERE work=? AND live=1').get(a.id);
      const { textkey, witness, guardian, r: room, ref, ...item } = a;
      check((a.reviewed ?? a.submitted) > now - 7 * DAY || a.state !== 'pending', 'مهلت تمام شد.');
      if (a.reviewed && a.reviewed <= now - 7 * DAY) item.body = '';
      return {
        item,
        live: article?.excerpt || '',
        witnessed: !!witness && witness === account(r, a.uid).family,
        hasPhoto: !!q('SELECT 1 FROM ac_evidence WHERE work=? AND expires>?').get(a.id, now),
      };
    }
    if (b.action === 'photo') {
      shape(b, ['action', 'id']);
      check(a.state === 'pending');
      const pic = q('SELECT photo FROM ac_evidence WHERE work=? AND expires>?').get(a.id, now);
      check(pic, 'عکس حذف یا منقضی شده است.', 404);
      log(r, a.id, actor, 'view-photo');
      return { jpeg: Buffer.from(pic.photo).toString('base64') };
    }
    check(['review', 'publish', 'remove'].includes(b.action));
    return tx(() => {
      const c = context({ room: r, id: a.uid });
      return once(c, 'desk:' + actor, b, () => {
        if (b.action === 'review') {
          shape(b, ['action', 'id', 'key', 'approve', 'reply']);
          check(
            a.state === 'pending' && a.submitted > now - 7 * DAY,
            'قبلاً بررسی شده یا مهلت تمام شده است.',
            409,
          );
          check(typeof b.approve === 'boolean');
          number(b.reply, 0, feedback.length - 1);
          check(b.approve === !b.reply, 'نتیجه با بازخورد هم‌خوانی ندارد.');
          if (b.approve) check(!row(r, a.uid).banned, 'حساب متوقف است.', 403);
          const ok = q(
            `UPDATE ac_work SET state=?,reply=?,reviewed=?,ref=?,body=CASE WHEN opt=1 AND ?=1 THEN body ELSE '' END WHERE id=? AND state='pending'`,
          ).run(b.approve ? 'yes' : 'no', b.reply, now, c.ref, +b.approve, a.id);
          check(ok.changes === 1, 'گزارش بررسی شده است.', 409);
          q('DELETE FROM ac_evidence WHERE work=?').run(a.id);
          if (b.approve) {
            c.post('study', a.pay);
            c.p.real[a.grp === 5 ? 0 : a.grp === 1 || a.grp === 2 ? 1 : 3]++;
          }
          log(r, a.id, actor, b.approve ? 'approve' : 'reject', c.ref);
        } else if (b.action === 'publish') {
          shape(b, ['action', 'id', 'key', 'excerpt', 'checked']);
          check(
            a.state === 'yes' &&
              a.opt &&
              a.grp !== 5 &&
              a.body &&
              a.reviewed > now - 7 * DAY &&
              b.checked === true &&
              !row(r, a.uid).banned,
            'این پژوهش مجوز انتشار ندارد.',
            403,
          );
          const excerpt = safeCopy(b.excerpt, 40, 900);
          check(!q('SELECT 1 FROM ac_article WHERE work=?').get(a.id), 'قبلاً منتشر یا برداشته شده است.', 409);
          q('INSERT INTO ac_article VALUES(?,?,?,?,1)').run(a.id, r, excerpt, now);
          q("UPDATE ac_work SET body='' WHERE id=?").run(a.id);
          log(r, a.id, actor, 'publish', c.ref);
        } else {
          shape(b, ['action', 'id', 'key']);
          check(
            q("UPDATE ac_article SET live=0,excerpt='' WHERE work=? AND live=1").run(a.id).changes,
            'این مطلب در دانشگاه نیست.',
            409,
          );
          log(r, a.id, actor, 'remove', c.ref);
        }
      });
    });
  }
  function proposals(r, d, rows) {
    check(d === dayOf(clock()) + 1 && rows.length === 20);
    tx(() => {
      check(!load(r, d, true).length, 'پیشنهادهای این روز از قبل آماده است.', 409);
      for (const x of rows)
        q('INSERT INTO ac_ideas(r,day,slot,title,prompt) VALUES(?,?,?,?,?)').run(
          r,
          d,
          x.slot,
          x.title,
          x.prompt,
        );
    });
    return { ok: true };
  }
  function limit(r, id) {
    const p = JSON.parse(account(r, id).state);
    return Math.min(plotLimit, p.capacity || 24);
  }
  return { desk, load, proposals, child, week, clean, permissions, family, purchase, limit };
}
