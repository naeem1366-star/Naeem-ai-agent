import { fresh, onPitch, evolve, pitch } from '../shared/field.js';
import { T, Form, group, bright, vec } from './core.js';
import { fa, distance, landmarks, center } from '../shared/city.js';
import { seals, trails, siteName, festivalAt, blankLog } from '../shared/trails.js';
import { add, btn, $ } from './forms.js';
const text = (el, v) => {
  if (el.textContent !== v) el.textContent = v;
};
const pretty = (seconds) =>
  fa(Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0'));
const terms = { clear: 'صاف', rain: 'بارانی', storm: 'طوفانی', snow: 'برفی', fog: 'مه‌آلود' };
export function confetti() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const layer = $('celebrate');
  layer.replaceChildren();
  for (let i = 0; i < 46; i++) {
    const bit = add(layer, 'i');
    bit.style.background = ['#ffca36', '#45e3bf', '#fff', '#a47bfa', '#ff8670'][i % 5];
    bit.style.setProperty('--dx', (Math.random() - 0.5) * 72 + 'vw');
    bit.style.setProperty('--dy', -18 - Math.random() * 35 + 'vh');
    bit.style.animationDelay = Math.random() * 0.15 + 's';
    bit.onanimationend = () => bit.remove();
  }
}
export function expedition(w, link, audio, { travel, open, toast, canTravel }) {
  const { S } = w;
  const point = group(S.world),
    hoop = group(S.world);
  const ball = new Form().ball(0, 0, 0, 0.44, 0.44, 0.44, 0xfaf6df);
  for (const [x, y, z] of [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ])
    ball.stone(0.381 * x, 0.381 * y, 0.381 * z, 0.119, 0.119, 0.119, 0x2c2e59);
  const soccer = ball.make(S.world);
  let previousGoal = 0;
  async function shoot() {
    if (submitting) return;
    submitting = true;
    try {
      const { ball } = await link.call('kick', { pos: w.position(), yaw: S.yaw });
      if (!link.ball || ball.at >= link.ball.at) link.ball = ball;
      audio.tone('jump');
    } catch (e) {
      toast(e.status ? e.message : 'ارتباط با شهر قطع شد.');
    } finally {
      submitting = false;
    }
  }
  function fieldFrame() {
    const active = onPitch(S.pos) && !S.build && !S.onRoute && !w.game.goal();
    soccer.visible = distance(pitch, S.pos) < 70;
    if (!soccer.visible) {
      $('scoreboard').hidden = true;
      return false;
    }
    const state = link.ball ? evolve({ ...link.ball }, now()) : fresh(now());
    soccer.position.set(state.x, 0.621, state.z);
    soccer.rotation.z = -state.x * 2.2;
    soccer.rotation.x = state.z * 2.2;
    $('scoreboard').hidden = !active;
    if (active) {
      text(
        $('scoreboard'),
        state.reset
          ? 'پایان دور! ' + fa(state.left) + ' : ' + fa(state.right)
          : 'چپ ' + fa(state.left) + '  |  ' + fa(state.right) + ' راست · نزدیک توپ، رو به دروازه شوت کن',
      );
      if (state.goal > previousGoal && now() - state.goal < 2500) {
        audio.tone('win');
        confetti();
      }
      previousGoal = Math.max(previousGoal, state.goal);
    }
    return active;
  }
  const bookDefault = blankLog();
  let book = link.book || bookDefault,
    run = link.run || null,
    serial = 0,
    busy = false,
    last = 0,
    focus = null,
    submitting = false;
  const ring = new T.Mesh(
    new T.TorusGeometry(2.24, 0.137, 7, 40),
    new T.MeshBasicMaterial({ color: 0xffd753 }),
  );
  hoop.add(ring);
  const rim = new T.Mesh(
    new T.TorusGeometry(2.56, 0.04, 5, 40),
    new T.MeshBasicMaterial({ color: 0xfffbd5 }),
  );
  hoop.add(rim);
  const chip = new Form()
    .star(0, 0, 0, 0.68, 0.17, 0xffc125)
    .star(0, 0, 0.12, 0.43, 0.099, 0xffef80)
    .make(point, 0, 1.89, 0, bright);
  new Form()
    .tube(0, 0.22, 0, 0.54, 0.77, 0.38, 9, 0x6648db)
    .tube(0, 0.45, 0, 0.51, 0.55, 0.17, 9, 0x24d1b6)
    .tube(0, 0.62, 0, 0.31, 0.34, 0.22, 9, 0x293567)
    .make(point);
  const halo = new T.Mesh(
    new T.RingGeometry(1.35, 1.47, 32).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffef66, side: T.DoubleSide }),
  );
  halo.position.y = 0.13;
  point.add(halo);
  point.visible = hoop.visible = false;
  const now = () => link.now();
  function updateBook(r) {
    if (r.book) book = r.book;
    text($('stampCount'), fa(book.seals.length) + ' / ' + fa(seals.length));
    if (r.reward) {
      confetti();
      audio.tone('win');
    }
  }
  updateBook({});
  const api = (body) => link.call('journey', { ...body, pos: w.position() });
  function clear() {
    serial++;
    busy = false;
    run = null;
    hoop.visible = false;
    focus = null;
    $('routeHud').hidden = true;
    S.onRoute = false;
  }
  function stop() {
    if (run) api({ action: 'stop', id: run.id, step: run.start }).catch(() => {});
    clear();
  }
  function face(goal) {
    S.yaw = Math.atan2(S.pos.x - goal.x, S.pos.z - goal.z);
    S.pos.a = S.yaw + Math.PI;
  }
  async function start(tr) {
    if (busy || !canTravel()) return;
    travel(tr.pts[0].id);
    w.game.end();
    if (tr.mode === 'car') w.game.drive();
    face(tr.pts[1]);
    const marker = ++serial;
    busy = true;
    try {
      const r = await api({ action: 'start', id: tr.id });
      if (marker !== serial) return;
      run = r.run;
      S.onRoute = true;
      audio.tone('win');
      toast(tr.title + ' · از حلقه‌های طلایی رد شو');
    } catch (e) {
      if (marker === serial) toast(e.message);
    } finally {
      if (serial === marker) busy = false;
    }
  }
  async function next() {
    const mark = serial;
    busy = true;
    try {
      const r = await api({ action: 'gate', id: run.id, step: run.next });
      if (mark !== serial) return;
      if (r.book) {
        clear();
        updateBook(r);
        toast('خط پایان! ' + fa((r.elapsed / 1000).toFixed(1)) + ' ثانیه · ' + fa(r.reward) + ' امتیاز سفر');
      } else {
        run = r.run;
        audio.tone('win');
      }
    } catch (e) {
      if (mark === serial) {
        if (e.status === 409) clear();
        toast(e.status ? e.message : 'ارتباط برقرار نشد. دوباره نزدیک حلقه شو.');
      }
    } finally {
      if (mark === serial) busy = false;
    }
  }
  function nearest() {
    let i = 0,
      d = Infinity;
    for (let k = 0; k < seals.length; k++) {
      const r = distance(seals[k], S.pos);
      if (r < d) {
        i = k;
        d = r;
      }
    }
    return { q: seals[i], i, d };
  }
  async function interact() {
    if (S.build || submitting) return;
    S.waveUntil = performance.now() / 1000 + 1.2;
    if (S.rest) {
      S.rest = false;
      toast('بزن بریم!');
      return;
    }
    if (S.rideStart) {
      S.rideStart = 0;
      toast('پیاده شدی.');
      return;
    }
    if (onPitch(S.pos) && !S.onRoute && !w.game.goal()) return shoot();
    const near = nearest();
    if (
      near.d < 4.8 &&
      !S.onRoute &&
      !w.game.goal() &&
      !(S.place === -1 && Math.hypot(S.pos.x + 0.58, S.pos.z - 8.226) < 2.8)
    ) {
      submitting = true;
      try {
        const r = await api({ action: 'seal', id: near.i });
        updateBook(r);
        toast(
          r.reward
            ? siteName(near.q.id) + ' · ' + fa(r.reward) + ' امتیاز سفر!'
            : 'نشان این محله را قبلاً گرفته‌ای.',
        );
        if (!r.reward) open('journey');
      } catch (e) {
        toast(e.status ? e.message : 'اینترنت را بررسی کن.');
      } finally {
        submitting = false;
      }
      return;
    }
    if (
      S.place === -1 &&
      Math.hypot(S.pos.x + 1, S.pos.z + 4.74) < 8 &&
      !S.pos.car &&
      !S.onRoute &&
      !w.game.goal()
    ) {
      S.rideStart = S.rideStart ? 0 : performance.now();
      toast(S.rideStart ? 'یک دور با چرخ‌وفلک! برای پیاده شدن دوباره تعامل را بزن.' : 'پیاده شدی.');
      return;
    }
    const plot = S.land.get(S.place),
      thing = (
        S.place === -1
          ? [-1, 1].map((side) => ({ kind: 'bench', x: side * 6.762, z: 6.15, turn: 0 }))
          : plot?.items || []
      ).find(
        (q) =>
          Math.hypot(q.x + plot.root.position.x - S.pos.x, q.z + plot.root.position.z - S.pos.z) < 3.8 &&
          [
            'car',
            'target',
            'star',
            'gate',
            'pad',
            'boost',
            'fountain',
            'bench',
            'pond',
            'pool',
            'rocket',
          ].includes(q.kind),
      );
    if (thing?.kind === 'car') return w.game.drive();
    if (thing?.kind === 'target' && w.game.goal()) return w.game.tools();
    if (thing && ['target', 'star', 'gate'].includes(thing.kind) && !w.game.goal())
      return w.game.tryTask(S.place);
    if (thing?.kind === 'rocket') {
      S.launchId = thing.id;
      S.launchPlace = S.place;
      S.launch = performance.now();
      audio.tone('jump');
      toast('پرتاب فضایی!');
      return;
    }
    if (thing?.kind === 'bench' && !S.pos.car) {
      S.rest = !S.rest;
      if (S.rest) {
        const a = (thing.turn * Math.PI) / 2;
        S.pos.x = plot.root.position.x + thing.x + Math.sin(a) * 0.38;
        S.pos.z = plot.root.position.z + thing.z + Math.cos(a) * 0.38;
        S.pos.a = a;
      }
      toast(S.rest ? 'وقت استراحت! برای بلند شدن حرکت کن.' : 'بزن بریم!');
      return;
    }
    if (S.place === -1 && Math.hypot(S.pos.x + 0.58, S.pos.z - 8.226) < 3.2) {
      S.splash = performance.now();
      audio.tone('jump');
      return;
    }
    if (thing && ['pool', 'pond', 'fountain'].includes(thing.kind)) {
      S.splash = performance.now();
      audio.tone('jump');
      return;
    }
    if (near.d < 26 && !book.seals.includes(near.i)) {
      face(near.q);
      toast('به ستارهٔ طلایی نزدیک شو و تعامل را بزن.');
      return;
    }
    open('journey');
  }
  function panel(host) {
    const event = festivalAt(now());
    const stats = add(host, 'section', 'journalTop');
    add(stats, 'b', '', fa(book.points) + ' امتیاز سفر');
    add(
      stats,
      'span',
      '',
      fa(book.seals.length) + ' از ' + fa(seals.length) + ' نشان · ' + fa(book.stars) + ' جایزهٔ ویژه',
    );
    const promo = add(host, 'div', 'journalEvent');
    const st = seals[event.site];
    add(
      promo,
      'b',
      '',
      book.event === event.epoch ? 'جایزهٔ این دور را گرفتی' : 'ستارهٔ ویژه در ' + siteName(st.id),
    );
    add(promo, 'small', '', 'هر پنج دقیقه در یک محله · ۴۰ امتیاز اضافه');
    btn(promo, 'سفر', () => travel(st.id), 'visit');
    const soccerRow = add(host, 'div', 'mission');
    const note = add(soccerRow, 'div');
    add(note, 'b', '', 'فوتبال مشترک');
    add(
      note,
      'small',
      '',
      'به نیمهٔ پشتی باشگاه ستاره برو. نزدیک توپ با کشیدن تصویر نشانه بگیر و شوت کن؛ پنج گل در هر دور.',
    );
    btn(soccerRow, 'باشگاه', () => travel(-3), 'go');
    add(host, 'h3', '', 'مسیرهای زمان‌دار');
    add(
      host,
      'p',
      '',
      'دنبال حلقه‌های طلایی برو. رکوردها شخصی‌اند. با سفر سریع یا رفتن به ساخت، مسیر متوقف می‌شود.',
    );
    for (const tr of trails) {
      const row = add(host, 'div', 'mission'),
        desc = add(row, 'div');
      add(desc, 'b', '', tr.title + ' · ' + fa(tr.seconds) + ' ثانیه');
      add(desc, 'small', '', tr.about);
      add(
        desc,
        'em',
        '',
        book.scores[tr.id]
          ? 'رکورد: ' + fa((book.scores[tr.id] / 1000).toFixed(1)) + ' ثانیه · تکرار: ۱۰ امتیاز'
          : fa(tr.reward) + ' امتیاز',
      );
      btn(row, 'شروع', () => start(tr), 'go').dataset.trail = tr.id;
    }
    add(host, 'h3', '', 'گذرنامهٔ شهر');
    add(
      host,
      'p',
      '',
      'در هر محله به ستارهٔ طلایی برس و تعامل را بزن. هر نشان تازه ۲۵ امتیاز دارد. در میدان شادی کنار چرخ‌وفلک هم تعامل را امتحان کن.',
    );
    const places = add(host, 'div', 'stamps');
    seals.forEach((q, i) =>
      btn(
        places,
        (book.seals.includes(i) ? '✓ ' : '') + siteName(q.id),
        () => travel(q.id),
        book.seals.includes(i) ? 'collected' : '',
      ),
    );
  }
  function frame(t, challenge) {
    const near = nearest(),
      event = festivalAt(now());
    const q = near.q;
    text($('cityTime'), pretty(S.hour * 60) + '  ·  ' + terms[S.weather]);
    point.visible = !S.build && !run && !challenge && near.d < 64;
    if (point.visible) {
      point.position.set(q.x, 0, q.z);
      chip.rotation.y = Math.sin(t * 1.1) * 0.75 + S.yaw;
      chip.position.y = 1.98 + Math.sin(t * 2.38) * 0.23;
      halo.material.color.set(
        event.site === near.i && book.event !== event.epoch
          ? 0xf055f4
          : book.seals.includes(near.i)
            ? 0x18ffd4
            : 0xffef66,
      );
    }
    const riding = !!S.rideStart;
    const label = fieldFrame()
      ? 'شوت'
      : S.rest
        ? 'بلند شو'
        : riding
          ? 'پیاده شو'
          : S.place === -1 && Math.hypot(S.pos.x + 0.58, S.pos.z - 8.226) < 2.8
            ? 'آب‌بازی'
            : near.d < 4.8 && !S.onRoute && !challenge
              ? 'نشان'
              : S.place === -1 &&
                  !S.pos.car &&
                  !S.onRoute &&
                  !challenge &&
                  Math.hypot(S.pos.x + 1, S.pos.z + 4.74) < 8
                ? 'سوار شو'
                : 'تعامل';
    text($('interact').querySelector('span'), label);
    if (!run) {
      focus = null;
      return;
    }
    const tr = trails[run.id],
      goal = tr.pts[run.next];
    focus = goal;
    if (now() > run.until && !busy) {
      stop();
      toast('زمان تمام شد؛ از سفرها دوباره امتحان کن.');
      return;
    }
    hoop.visible = true;
    hoop.position.set(goal.x, 2.06, goal.z);
    const lastPoint = tr.pts[run.next - 1];
    hoop.rotation.y = Math.atan2(goal.x - lastPoint.x, goal.z - lastPoint.z);
    rim.scale.setScalar(1 + 0.05 * Math.sin(t * 3.5));
    const d = distance(goal, S.pos);
    const can = !tr.mode || S.pos.car === (tr.mode === 'car');
    $('routeHud').hidden = false;
    const direction = Math.atan2(S.pos.x - goal.x, S.pos.z - goal.z) - S.yaw;
    $('bearing').style.transform = `rotate(${-direction}rad)`;
    text($('distance'), can ? fa(Math.round(d)) + ' متر' : tr.mode === 'car' ? 'سوار شو' : 'پیاده شو');
    text(
      $('routeInfo'),
      tr.title +
        ' · ' +
        fa(run.next) +
        ' از ' +
        fa(tr.pts.length - 1) +
        ' · ' +
        pretty(Math.max(0, (run.until - now()) / 1000)),
    );
    if (can && d <= 3.36 && !busy && t - last > 0.38) {
      last = t;
      next();
    }
  }
  return { frame, interact, panel, stop, goal: () => focus };
}
