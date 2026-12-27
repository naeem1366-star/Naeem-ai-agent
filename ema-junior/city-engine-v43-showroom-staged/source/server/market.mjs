import { check, shape, number } from './rules.mjs';
import { rentLength, offerValue, byKey, stopAt, productOf } from '../shared/district.js';
import { cost } from '../shared/academy.js';
import { jobPay } from '../shared/life.js';
function property(c, action, d) {
  const { r, id, p, now, ref, q, peer, pay } = c;
  const read = (pid) => q('SELECT * FROM life_property WHERE r=? AND pid=?').get(r, number(pid, 1, 12));
  const record = (v, buyer, kind, n = 0) =>
    q('INSERT INTO life_title(r,pid,kind,seller,buyer,amount,at,ref) VALUES(?,?,?,?,?,?,?,?)').run(
      r,
      v.pid,
      kind,
      v.owner,
      buyer,
      n,
      now,
      ref,
    );
  const update = (v, owner, mode = '', price = 0, want = 0, tenant = 0, until = 0) => {
    const ok = q(
      'UPDATE life_property SET owner=?,mode=?,price=?,want=?,tenant=?,until=?,rank=?,finish=?,rev=rev+1 WHERE r=? AND pid=? AND rev=?',
    ).run(owner, mode, price, want, tenant, until, v.rank, v.finish, r, v.pid, v.rev);
    check(ok.changes === 1, 'ملک تغییر کرد.', 409);
  };
  const v = read(d.pid);
  check(v && v.rev === d.rev, 'فهرست تغییر کرده؛ تازه‌سازی کن.', 409);
  check(v.until <= now, 'قرارداد اجاره هنوز فعال است.', 409);
  if (action === 'list') {
    shape(d, ['pid', 'rev', 'mode', 'price', 'want']);
    check(v.owner === id && !v.finish, 'مالک نیستی یا ارتقا در جریان است.', 403);
    check(['', 'sale', 'rent', 'swap'].includes(d.mode));
    if (!d.mode) return update(v, id);
    check(p.trade, 'تبادل فعال نیست.', 403);
    if (d.mode === 'swap') {
      const t = read(d.want);
      check(t.owner && t.owner !== id && t.until <= now && !t.finish);
      peer(t.owner);
      return update(v, id, 'swap', 0, t.pid);
    }
    return update(v, id, d.mode, number(d.price, 1, d.mode === 'rent' ? 25 : offerValue(v) * 2));
  }
  if (action === 'develop' || action === 'completeProperty') {
    shape(d, ['pid', 'rev']);
    check(v.owner === id && !v.mode && v.rank < 5, 'ملک باید آزاد و متعلق به تو باشد.');
    if (action === 'develop') {
      check(!v.finish && p.bag[6] > 0, 'یک بسته مصالح لازم داری.');
      if (c.strict) c.post('estateLevel', -cost.estate);
      p.bag[6]--;
      v.finish = now + rentLength;
    } else {
      check(v.finish && v.finish <= now, 'هنوز آماده نیست.');
      v.finish = 0;
      v.rank++;
    }
    return update(v, id);
  }
  check(!v.finish && v.owner !== id);
  if (action === 'swap') {
    shape(d, ['pid', 'rev', 'otherRev']);
    check(v.mode === 'swap');
    peer(v.owner);
    const my = read(v.want);
    check(
      my.owner === id && my.rev === d.otherRev && !my.mode && !my.finish && my.until <= now,
      'ملک درخواستی آزاد نیست.',
      409,
    );
    update(v, id);
    update(my, v.owner);
    record(v, id, 'swap');
    record(my, v.owner, 'swap');
    return;
  }
  check(action === 'buyProperty');
  shape(d, ['pid', 'rev', 'price', 'mode']);
  check(
    ['sale', 'rent'].includes(v.mode) && v.mode === d.mode && d.price === v.price,
    'قرارداد عوض شده است.',
    409,
  );
  check(!c.strict || !v.owner, 'خرید فقط از شهرداری است.', 403);
  pay(v.owner, v.price, v.mode);
  record(v, id, v.mode, v.price);
  if (v.mode === 'rent') update(v, v.owner, '', 0, 0, id, now + rentLength);
  else update(v, id);
}
export function market(c, action, d) {
  const { q, r, id, p, day, stage, now, pay, post, peer, save, priceList, cycle } = c;
  if (['buyProperty', 'swap', 'list', 'develop', 'completeProperty'].includes(action))
    return property(c, action, d);
  if (action === 'request') {
    shape(d, ['job', 'fee']);
    check(p.trade && byKey(d.job)?.job);
    number(d.fee, 1, 20);
    check(c.a.pocket >= d.fee, 'ابتدا کیف پولت را بررسی کن.');
    const result = q(
      'INSERT INTO life_order VALUES(?,?,?,?,1,1) ON CONFLICT(r,customer) DO UPDATE SET job=excluded.job,fee=excluded.fee,open=1,rev=rev+1 WHERE open=0',
    ).run(r, id, d.job, d.fee);
    check(result.changes === 1, 'از قبل سفارش فعال داری.', 409);
    return;
  }
  if (action === 'withdrawOrder') {
    shape(d, ['rev']);
    number(d.rev, 1, 1e9);
    check(
      q('UPDATE life_order SET open=0 WHERE r=? AND customer=? AND open=1 AND rev=?').run(r, id, d.rev)
        .changes,
      'سفارش دیگر باز نیست.',
      409,
    );
    return;
  }
  if (action === 'fulfill') {
    shape(d, ['customer', 'rev', 'fee', 'job']);
    const buyer = peer(d.customer);
    number(d.rev, 1, 1e9);
    number(d.fee, 1, 20);
    const job = byKey(d.job);
    check(job?.job && p.skills[job.key] > 0, 'اول یک بار همین کار را تمام کن.');
    const sku = productOf(job.key);
    check(p.bag[sku] > 0, 'این محصول در کوله نیست.');
    check(
      q('UPDATE life_order SET open=0 WHERE r=? AND customer=? AND open=1 AND rev=? AND job=? AND fee=?').run(
        r,
        d.customer,
        d.rev,
        d.job,
        d.fee,
      ).changes,
      'سفارش دیگر باز نیست.',
      409,
    );
    c.charge(d.customer, d.fee);
    p.bag[sku]--;
    p.sales++;
    buyer.bag[sku]++;
    save(r, d.customer, buyer);
    return;
  }
  if (action === 'supply') {
    shape(d, ['sku', 'price']);
    const i = number(d.sku, 0, 7);
    check(priceList[i] === d.price, 'قیمت امروز عوض شده است.', 409);
    check(p.bag[i] < 99, 'ظرفیت این وسیله پر است.');
    post('supply', -d.price);
    p.bag[i]++;
    return;
  }
  if (action === 'place') {
    shape(d, ['slot', 'sku', 'was']);
    const slot = number(d.slot, 0, Math.min(5, p.rank));
    const old = p.slots[slot];
    check(old === d.was, 'چیدمان تغییر کرده است.', 409);
    if (d.sku !== null) {
      number(d.sku, 0, 5);
      check(p.bag[d.sku] > 0, 'در کوله نیست.');
      p.bag[d.sku]--;
    }
    if (old !== null) p.bag[old]++;
    p.slots[slot] = d.sku;
    return;
  }
  if (action === 'grow' || action === 'helper') {
    shape(d, ['rank']);
    check(p.shop === d.rank && p.shop <= p.rank);
    if (action === 'grow') {
      check(p.shop < 5 && p.shop < p.rank, 'اول خانه‌ات را ارتقا بده.');
      post('grow', -12 * p.shop);
      p.shop++;
    } else {
      check(!p.helper && p.shop >= 2, 'برای دستیار به فروشگاه سطح دو نیاز داری.');
      post('helper', -18);
      p.helper = true;
    }
    return;
  }
  if (action === 'offer') {
    shape(d, ['price', 'sku', 'qty', 'rev']);
    check(p.trade, 'مجوز مبادله نداری.', 403);
    const i = number(d.sku, 0, 7),
      qty = number(d.qty, 0, 2 * p.shop),
      price = number(d.price, 1, 30);
    const old = q('SELECT * FROM life_offer WHERE r=? AND uid=? AND sku=?').get(r, id, i);
    if (old?.qty) check(old.rev === d.rev, 'موجودی تغییر کرده است.', 409);
    else check(!d.rev && qty > 0);
    p.bag[i] += (old?.qty || 0) - qty;
    check(p.bag[i] >= 0, 'موجودی کافی نیست.');
    q(
      'INSERT INTO life_offer(r,uid,sku,qty,price) VALUES(?,?,?,?,?) ON CONFLICT(r,uid,sku) DO UPDATE SET qty=excluded.qty,price=excluded.price,rev=rev+1',
    ).run(r, id, i, qty, price);
    return;
  }
  if (action === 'buy') {
    shape(d, ['seller', 'sku', 'price', 'rev']);
    const other = peer(d.seller),
      sku = number(d.sku, 0, 7);
    number(d.price, 1, 30);
    number(d.rev, 1, 1e9);
    const res = q(
      'UPDATE life_offer SET qty=qty-1,rev=rev+1 WHERE r=? AND uid=? AND sku=? AND qty>0 AND rev=? AND price=?',
    ).run(r, d.seller, sku, d.rev, d.price);
    check(res.changes === 1, 'آگهی تغییر کرده است.', 409);
    pay(d.seller, d.price, 'trade');
    p.bag[sku]++;
    other.sales++;
    save(r, d.seller, other);
    return;
  }
  if (action === 'plant') {
    shape(d, ['team']);
    check(stage >= 3 && p.bag[7] > 0, 'به یک بذر نیاز داری.');
    number(d.team, 0, 2);
    const ok = q('INSERT OR IGNORE INTO life_garden VALUES(?,?,?,?,?)').run(r, cycle, id, d.team, day);
    check(ok.changes === 1, 'امروز یک بذر کاشته‌ای.');
    p.bag[7]--;
    p.team = d.team;
    p.help++;
    return;
  }
  if (action === 'quit') {
    shape(d, []);
    p.work = null;
    return;
  }
  if (action === 'begin') {
    shape(d, ['job']);
    const j = byKey(d.job);
    check(j?.job && !p.work, 'اول کار قبلی را تمام یا لغو کن.');
    check(p.lastDay !== day || p.shifts < 3, 'برای امروز سه کار کافی است.');
    p.work = { job: j.key, step: 0, at: now };
    return;
  }
  const w = p.work;
  check(w, 'ابتدا یک کار بردار.');
  if (action === 'checkpoint') {
    shape(d, ['step', 'x', 'z']);
    check(w.step === d.step && w.step < 3, 'مرحله عوض شده است.', 409);
    const target = stopAt(w.job, w.step);
    check(
      Number.isFinite(d.x) && Number.isFinite(d.z) && Math.hypot(d.x - target.x, d.z - target.z) <= 2.6,
      'نزدیک نشان بایست.',
    );
    check(now - w.at >= 600, 'کمی صبر کن.');
    w.step++;
    w.at = now;
    return;
  }
  check(action === 'answer' && w.step === 3);
  shape(d, ['answer']);
  const j = byKey(w.job);
  check(j.correct === d.answer, 'یک بار دیگر فکر کن؛ می‌توانی دوباره امتحان کنی.');
  const skill = p.skills[w.job] || 0;
  if (p.lastDay !== day) {
    p.lastDay = day;
    p.shifts = 0;
  }
  check(p.shifts < 3, 'امروز سه کار را تمام کرده‌ای.');
  const bonus = q(
    'SELECT coalesce(max(rank),0) rank FROM life_property WHERE r=? AND ((owner=? AND until<=?) OR (tenant=? AND until>?))',
  ).get(r, id, now, id, now).rank;
  if (!c.strict) post('work', jobPay(skill, p.helper) + bonus);
  p.shifts++;
  p.skills[w.job] = skill + 1;
  p.bag[productOf(w.job)]++;
  p.work = null;
}
