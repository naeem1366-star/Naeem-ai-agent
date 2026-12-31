import { motorStore } from './motors.mjs';
import { LIMIT as plotLimit } from '../shared/city.js';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { check, shape, number } from './rules.mjs';
import { tasks, dayOf, stageOf, goods, fees, reports, replies, guide } from '../shared/life.js';
import { properties, prices, byKey } from '../shared/district.js';
import { academicStore } from './academy.mjs';
import { cost } from '../shared/academy.js';
import { market } from './market.mjs';
const hash = (x) => createHash('sha256').update(x).digest('hex');
const DAY = 86400000;
export function lifeStore(
  { db, q, tx, bump, mine, row, blocks, lock },
  stage,
  clock = Date.now,
  strict = false,
  starterCredits = 1,
) {
  check(Number.isSafeInteger(starterCredits) && starterCredits >= 1 && starterCredits <= 10000, 'IMA_START_CREDITS: 1..10000');
  tx(() => db.exec(readFileSync(new URL('./living.sql', import.meta.url), 'utf8')));
  const account = (r, id) => q('SELECT * FROM life_user WHERE r=? AND uid=?').get(r, id);
  const state = (a) => JSON.parse(a.state);
  const save = (r, id, p) =>
    q('UPDATE life_user SET state=? WHERE r=? AND uid=?').run(JSON.stringify(p), r, id);
  function entry(r, id, ref, kind, amount, saved, at, peer = null) {
    if (strict && amount + saved > 0)
      check(['study', 'tuition', 'start'].includes(kind) && !peer, 'درآمد فقط از فعالیت تأییدشده، اعتبار آغازین یا خرید است.', 403);
    const a = account(r, id);
    check(a, 'حساب فعال نیست.');
    const pocket = a.pocket + amount,
      vault = a.vault + saved;
    check(
      [pocket, vault].every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 10000000),
      'موجودی کافی نیست یا حساب به سقف مجاز رسیده است.',
      409,
    );
    q('UPDATE life_user SET pocket=?,vault=? WHERE r=? AND uid=?').run(pocket, vault, r, id);
    q(
      'INSERT INTO life_entry(r,uid,ref,at,kind,peer,amount,saved,balance,bank,source) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
    ).run(
      r,
      id,
      ref,
      at,
      kind,
      peer,
      amount,
      saved,
      pocket,
      vault,
      kind === 'tuition' ? 'paid' : kind === 'study' ? 'education' : strict ? 'internal' : 'earned',
    );
  }
  function enroll(s) {
    const { room: r, id } = s,
      family = s.family ? hash(r + '|' + s.family) : null;
    tx(() => {
      let a = account(r, id);
      if (!a) {
        const p = {
          intro: 0,
          notify: true,
          interest: 0,
          rank: 2,
          finish: 0,
          theme: 0,
          slots: [0, 1, null, null, null, null],
          bag: [0, 0, 0, 0, 0, 0, 1, 1],
          shop: 1,
          helper: false,
          sales: 0,
          skills: {},
          real: [0, 0, 0, 0, 0],
          team: 0,
          help: 0,
          work: null,
          trade: !!s.trade && !!s.build,
        };
        q('INSERT INTO life_user(r,uid,state,family) VALUES(?,?,?,?)').run(r, id, JSON.stringify(p), family);
        entry(r, id, 'starter-one:' + id, 'start', starterCredits, 0, clock());
      } else {
        const p = state(a);
        p.trade = !!s.trade && !!s.build;
        if (!p.trade) {
          p.showRoom = false;
          q('UPDATE life_order SET open=0,rev=rev+1 WHERE r=? AND customer=? AND open=1').run(r, id);
          q(
            "UPDATE life_property SET mode='',price=0,want=0,rev=rev+1 WHERE r=? AND owner=? AND mode<>''",
          ).run(r, id);
          for (const o of q('SELECT sku,qty FROM life_offer WHERE r=? AND uid=? AND qty>0').all(r, id))
            p.bag[o.sku] += o.qty;
          q('UPDATE life_offer SET qty=0,rev=rev+1 WHERE r=? AND uid=? AND qty>0').run(r, id);
        }
        if (a.family !== family) {
          q('UPDATE life_user SET family=? WHERE r=? AND uid=?').run(family, r, id);
          q(
            "UPDATE life_report SET decision='cancelled',family=NULL WHERE r=? AND uid=? AND decision='pending'",
          ).run(r, id);
        }
        save(r, id, p);
        // Existing zero-balance players receive the starter credit once,
        // even if an older welcome ledger entry exists.
        const starterRef = 'starter-one:' + id;
        if (!q('SELECT 1 FROM life_entry WHERE r=? AND uid=? AND ref=?').get(r, id, starterRef)) {
          const balance = account(r, id).pocket;
          entry(r, id, starterRef, 'start', balance === 0 ? starterCredits : 0, 0, clock());
        }
      }
      if (strict) {
        const p = state(account(r, id));
        p.capacity = Math.max(p.capacity || 24, mine(r, id).bp.items.length);
        save(r, id, p);
        school.permissions(s);
      }
      if (stage >= 2)
        for (const { pid } of properties)
          q("INSERT OR IGNORE INTO life_property(r,pid,mode,price) VALUES(?,?,'sale',?)").run(
            r,
            pid,
            prices(pid),
          );
    });
    bump(r);
  }
  function context(s) {
    const r = s.room,
      id = s.id,
      now = clock(),
      day = dayOf(now),
      a = account(r, id),
      p = state(a),
      cycle = stage >= 4 ? Math.floor(day / 28) : 0;
    const ref = randomUUID();
    const banned = blocks(r, id);
    const canPeer = (other) => {
      if (other === id || banned.has(other)) return false;
      const u = row(r, other),
        b = account(r, other);
      return !!(u && !u.banned && b && p.trade && state(b).trade);
    };
    function peer(other) {
      number(other, 1, 360);
      check(canPeer(other), 'معامله با این شهروند مجاز نیست.', 403);
      return state(account(r, other));
    }
    const post = (kind, n, bank = 0, other = null) => entry(r, id, ref, kind, n, bank, now, other);
    const pay = (other, n, kind) => {
      check(n > 0 && Number.isSafeInteger(n));
      if (other) peer(other);
      post(kind, -n, 0, other);
      if (other) entry(r, other, ref, kind, n, 0, now, id);
    };
    const charge = (customer, n) => {
      peer(customer);
      entry(r, customer, ref, 'order', -n, 0, now, id);
      post('order', n, 0, customer);
    };
    const building = !!mine(r, id).bp.items.some((o) =>
      ['house', 'villa', 'tower', 'castle', 'cafe', 'shop', 'hospital', 'school', 'library'].includes(o.kind),
    );
    const age = s.ageBand || 10;
    const list = p.real.map((_, i) => {
      const choices = tasks.filter((v) => v.group === i && age >= v.age);
      return choices[(day + id + i * 2) % choices.length].id;
    });
    if (stage >= 4)
      list.sort((a, b) => Number(tasks[b].group === p.interest) - Number(tasks[a].group === p.interest));
    const today = q('SELECT * FROM life_report WHERE r=? AND uid=? AND day=?').all(r, id, day);
    const priceList = goods.map((k, i) => fees[k] + (stage === 4 ? ((i + day) % 3) - 1 : 0));
    return {
      r,
      id,
      p,
      a,
      age,
      day,
      cycle,
      now,
      list,
      stage,
      today,
      post,
      pay,
      charge,
      peer,
      ref,
      canPeer,
      building,
      q,
      save,
      priceList,
      strict,
    };
  }
  const count = (r, cycle) => q('SELECT count(*) n FROM life_garden WHERE r=? AND cycle=?').get(r, cycle).n;
  function world(r) {
    const cycle = stage >= 4 ? Math.floor(dayOf(clock()) / 28) : 0;
    return {
      gardens: stage >= 3 ? stageOf(count(r, cycle)) : 0,
      ranks:
        stage >= 2
          ? q('SELECT rank FROM life_property WHERE r=? ORDER BY pid')
              .all(r)
              .map((x) => x.rank)
          : [],
      homes: Object.fromEntries(
        q("SELECT uid,json_extract(state,'$.rank') rank FROM life_user WHERE r=?")
          .all(r)
          .map((v) => [v.uid, v.rank]),
      ),
    };
  }
  function view(c, ref, duplicate = false) {
    const { r, id, p, a, now, list, age, stage, cycle, day, building, canPeer, priceList } = c;
    const rows = q(
      'SELECT day,task,decision,reply,pay FROM life_report WHERE r=? AND uid=? ORDER BY day DESC,submitted DESC LIMIT 30',
    ).all(r, id);
    const ledger = q('SELECT * FROM life_entry WHERE r=? AND uid=? ORDER BY n DESC LIMIT 50')
      .all(r, id)
      .map(({ r, uid, ...e }) => e);
    const totals = q(
      'SELECT coalesce(sum(max(amount+saved,0)),0) income,coalesce(sum(max(-amount-saved,0)),0) cost FROM life_entry WHERE r=? AND uid=?',
    ).get(r, id);
    const deals =
      stage >= 2
        ? q('SELECT * FROM life_property WHERE r=? ORDER BY pid')
            .all(r)
            .map(({ r, ...d }) => ({
              ...d,
              allowed: !d.owner || d.owner === id || ((!strict || d.mode === 'swap') && canPeer(d.owner)),
            }))
        : [];
    const history =
      stage >= 2
        ? q(
            'SELECT pid,kind,seller,buyer,at,amount,ref FROM life_title WHERE r=? AND (buyer=? OR seller=?) ORDER BY n DESC LIMIT 30',
          ).all(r, id, id)
        : [];
    const offers =
      stage >= 2
        ? q('SELECT uid,sku,qty,price,rev FROM life_offer WHERE r=? AND qty>0 ORDER BY uid,sku')
            .all(r)
            .filter((o) => o.uid === id || canPeer(o.uid))
        : [];
    const eligible = p.trade
      ? q('SELECT uid FROM life_user WHERE r=?')
          .all(r)
          .map((o) => o.uid)
          .filter(canPeer)
      : [];
    const board =
      stage >= 3
        ? q('SELECT team,count(*) n FROM life_garden WHERE r=? AND cycle=? GROUP BY team').all(r, cycle)
        : [];
    const orders =
      stage >= 2
        ? q('SELECT customer,job,fee,rev FROM life_order WHERE r=? AND open=1')
            .all(r)
            .filter((o) => o.customer === id || canPeer(o.customer))
        : [];
    const neighbors =
      stage >= 2
        ? q(
            "SELECT uid,json_extract(state,'$.theme') theme,json_extract(state,'$.slots') slots,json_extract(state,'$.rank') rank FROM life_user WHERE r=? AND json_extract(state,'$.showRoom')=1",
          )
            .all(r)
            .filter((v) => canPeer(v.uid))
            .map((x) => ({ ...x, slots: JSON.parse(x.slots) }))
        : [];
    return {
      ref,
      strict,
      studyWeek: strict ? school.week(r, id, day) : [],
      duplicate,
      now,
      orders,
      neighbors,
      day,
      age,
      list,
      stage,
      cycle,
      building,
      profile: p,
      priceList,
      rows,
      linked: !!a.family,
      pocket: a.pocket,
      vault: a.vault,
      bought: a.bought,
      ledger,
      totals,
      deals,
      history,
      eligible,
      offers,
      board,
      garden: count(r, cycle),
      planted: !!q('SELECT 1 FROM life_garden WHERE r=? AND uid=? AND day=?').get(r, id, day),
    };
  }
  function once(c, actor, b, fn) {
    const { r, id, p, ref, now } = c;
    check(typeof b.key === 'string' && /^[a-zA-Z0-9_-]{16,80}$/.test(b.key), 'شناسهٔ درخواست معتبر نیست.');
    const fingerprint = hash(JSON.stringify(b));
    const old = q('SELECT * FROM life_request WHERE r=? AND actor=? AND k=?').get(r, actor, b.key);
    if (old) {
      check(old.fingerprint === fingerprint, 'این شناسه قبلاً استفاده شده است.', 409);
      return { ref: old.ref, duplicate: true };
    }
    fn();
    save(r, id, p);
    q('INSERT INTO life_request VALUES(?,?,?,?,?,?)').run(r, actor, b.key, fingerprint, ref, now);
    return { ref, duplicate: false };
  }
  function act(s, b) {
    const r = s.room,
      id = s.id;
    if (b.action === 'state') {
      shape(b, ['action']);
      return view(context(s));
    }
    shape(b, ['action', 'key', 'data']);
    const result = tx(() => {
      const c = context(s),
        { now, day, p, post, peer, pay } = c,
        d = b.data || {};
      return once(c, 'child:' + id, b, () => {
        if (strict) {
          check(
            !['report', 'gift', 'request', 'fulfill', 'buy', 'helper', 'grow'].includes(b.action),
            'این گزینه در اقتصاد آموزشی خاموش است.',
            403,
          );
          if (b.action === 'offer') check(d.qty === 0, 'فقط پس گرفتن کالا مجاز است.', 403);
          if (b.action === 'list') check(['swap', ''].includes(d.mode), 'فقط معاوضهٔ بدون پول مجاز است.', 403);
        }
        const free = ['intro', 'notify', 'interest', 'report', 'save', 'take'];
        if (!free.includes(b.action) && b.action !== 'hideRoom')
          check(s.build && !lock(r), 'این بخش موقتاً بسته است.', 403);
        switch (b.action) {
          case 'intro':
            shape(d, ['step']);
            p.intro = number(d.step, 0, guide.length);
            break;
          case 'notify':
            shape(d, ['on']);
            check(typeof d.on === 'boolean');
            p.notify = d.on;
            break;
          case 'interest':
            shape(d, ['group']);
            check(stage >= 4);
            p.interest = number(d.group, 0, 4);
            break;
          case 'report': {
            shape(d, ['task', 'report', 'day']);
            check(day === d.day && c.list.includes(d.task), 'فهرست امروز عوض شده است.', 409);
            check(
              c.today.filter((a) => a.decision !== 'cancelled').length < 3,
              'سه گزارش برای امروز کافی است.',
            );
            check(!c.today.some((a) => a.task === d.task), 'قبلاً ثبت شده است.', 409);
            check(c.a.family || r === 'demo', 'بزرگ‌ترت باید ابتدا از برنامه متصل شود.', 403);
            number(d.report, 0, reports.length - 1);
            q('INSERT INTO life_report VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(
              r,
              id,
              day,
              d.task,
              d.report,
              now,
              c.a.family ? 'pending' : 'practice',
              null,
              tasks[d.task].pay,
              null,
              c.a.family,
            );
            break;
          }
          case 'save':
          case 'take': {
            shape(d, ['amount']);
            const n = number(d.amount, 1, 10000) * (b.action === 'save' ? 1 : -1);
            post(b.action, -n, n);
            break;
          }
          case 'gift': {
            shape(d, ['to', 'amount']);
            check(stage >= 2);
            const n = number(d.amount, 1, 15);
            check(
              q(
                "SELECT coalesce(sum(-amount),0) n FROM life_entry WHERE r=? AND uid=? AND kind='gift' AND amount<0 AND at>=?",
              ).get(r, id, day * DAY - 12600000).n +
                n <=
                30,
              'سقف هدیهٔ روزانه ۳۰ است.',
            );
            number(d.to, 1, 360);
            pay(d.to, n, 'gift');
            break;
          }
          case 'expand': {
            shape(d, ['capacity']);
            check(strict && p.capacity === d.capacity && p.capacity < plotLimit, 'ظرفیت را تازه کن.', 409);
            post('expand', -cost.block);
            p.capacity = Math.min(plotLimit, p.capacity + 4);
            break;
          }
          case 'upgrade':
          case 'collect':
          case 'speed': {
            shape(d, ['rank', 'useBrick']);
            check(c.building, 'اول در کارگاه یک ساختمان بساز.');
            check(p.rank < 5 && p.rank === d.rank, 'سطح فعلی را بررسی کن.', 409);
            if (b.action === 'upgrade') {
              check(!p.finish, 'ارتقا آغاز شده است.', 409);
              const real = p.real.reduce((a, b) => a + b, 0);
              check(
                p.rank === 2 || real >= (p.rank === 3 ? 1 : 3),
                'برای این سطح به تأیید فعالیت واقعی نیاز داری.',
              );
              if (d.useBrick) {
                check(p.bag[6] > 0, 'مصالح کافی نداری.');
                p.bag[6]--;
              }
              if (strict) post('homeLevel', -cost.home[p.rank]);
              p.finish = now + DAY / (d.useBrick ? 2 : 1);
            } else {
              check(p.finish > 0);
              if (b.action === 'speed') {
                check(now < p.finish, 'بدون هزینه تحویل بگیر.');
                post('speed', -10);
              } else check(now >= p.finish, 'هنوز آماده نشده.');
              p.finish = 0;
              p.rank++;
              p.bag[(p.rank + 1) % 6]++;
            }
            break;
          }
          case 'hideRoom':
            shape(d, []);
            p.showRoom = false;
            break;
          case 'shareRoom':
            shape(d, []);
            check(stage >= 2 && p.trade);
            p.showRoom = true;
            break;
          case 'theme':
            shape(d, ['color']);
            p.theme = number(d.color, 0, 3);
            break;
          default:
            check(stage >= 2);
            market(c, b.action, d);
        }
      });
    });
    if (
      !result.duplicate &&
      ['collect', 'speed', 'plant', 'completeProperty', 'buyProperty', 'swap'].includes(b.action)
    )
      bump(r);
    return view(context(s), result.ref, result.duplicate);
  }
  function guardian(room, subject, family) {
    const member = q('SELECT id FROM resident WHERE room=? AND subject=? AND banned=0').get(room, subject);
    const digest = hash(room + '|' + family);
    check(member && account(room, member.id)?.family === digest, 'ارتباط خانوادگی تأیید نشد.', 403);
    return { room, id: member.id, digest };
  }
  function review(s, b) {
    if (strict) return school.family(s, b);
    const r = s.room,
      id = s.id,
      a = account(r, id);
    check(a?.family === s.digest && !row(r, id).banned, 'دسترسی به این کودک فعال نیست.', 403);
    let receipt = {};
    if (b.action === 'review') {
      shape(b, ['action', 'key', 'day', 'task', 'approve', 'reply']);
      receipt = tx(() => {
        const c = context(s);
        return once(c, 'adult:' + id + ':' + s.digest, b, () => {
          check(typeof b.approve === 'boolean');
          number(b.reply, 0, replies.length - 1);
          number(b.task, 0, tasks.length - 1);
          number(b.day, 0, c.day);
          const rec = q(
            "SELECT * FROM life_report WHERE r=? AND uid=? AND day=? AND task=? AND family=? AND decision='pending'",
          ).get(r, id, b.day, b.task, s.digest);
          check(rec, 'گزارش قبلاً بررسی شده یا مجاز نیست.', 409);
          q(
            'UPDATE life_report SET decision=?,reply=?,reviewed=? WHERE r=? AND uid=? AND day=? AND task=?',
          ).run(b.approve ? 'yes' : 'no', b.reply, c.now, r, id, b.day, b.task);
          if (b.approve) {
            c.post('family', rec.pay);
            c.p.real[tasks[rec.task].group]++;
          }
        });
      });
    } else {
      shape(b, ['action']);
      check(b.action === 'list');
    }
    return {
      ...receipt,
      id,
      day: dayOf(clock()),
      items: q(
        "SELECT day,task,report,pay,decision,reply FROM life_report WHERE r=? AND uid=? AND family=? ORDER BY (decision='pending') DESC,submitted DESC LIMIT 50",
      ).all(r, id, s.digest),
    };
  }
  const school = strict
    ? academicStore({ db, q, tx, context, account, once, entry, clock, row, blocks })
    : null;
  const motors = stage >= 2 ? motorStore({ db, q, tx, context, once, bump, lock, row }) : null;
  return { enroll, act, world, guardian, review, school, motors };
}
