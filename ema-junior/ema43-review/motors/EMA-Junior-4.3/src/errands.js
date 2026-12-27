// Transient in-world job props. Only the server awards items.
import { T, Form, group, bright, clear, PI } from './core.js';
import { fa } from '../shared/city.js';
const leaf = 0x77c439,
  sun = 0xffcd38,
  paper = 0xfff9e7,
  sea = 0x31bedf,
  ink = 0x28365f,
  berry = 0xfc605a;
function tool(job, step) {
  const b = new Form(),
    c = job.color;
  switch (job.key) {
    case 'garden':
    case 'hall':
      b.tube(0, -0.27, 0, 0.47, 0.33, 0.55, 10, 0xd36945).tube(0, 0.17, 0, 0.056, 0.07, 0.55, 7, leaf);
      for (const i of [-1, 1]) b.ball(0.25 * i, 0.24 + 0.14 * i, 0, 0.35, 0.19, 0.13, leaf, 0, 0, i * 0.5);
      if (step > 0)
        for (let i = 0; i < 5; i++)
          b.ball(
            0.22 * Math.cos(i * 1.26),
            0.63 + 0.23 * Math.sin(i * 1.26),
            0.09,
            0.17,
            0.19,
            0.13,
            step === 1 ? sun : berry,
          );
      break;
    case 'clinic':
    case 'fire':
      b.soft(0, 0, 0, 1.29, 1.08, 0.51, paper)
        .box(0, 0, 0.29, 0.2, 0.72, 0.1, berry)
        .box(0, 0, 0.29, 0.72, 0.2, 0.1, berry)
        .box(0, 0.65, 0, 0.62, 0.23, 0.2, ink);
      break;
    case 'sports':
      for (let j = 0; j < 3; j++) b.tube(0, 0, 0, 0.6, 0.6, 0.05, 14, ink, 0, 0.3, j * 1.048);
      b.ball(0, 0, 0, 0.58, 0.58, 0.58, 0xff8931);
      break;
    case 'lab':
    case 'garage':
      b.soft(0, 0, 0, 0.99, 0.96, 0.31, ink).box(0, 0, 0.17, 0.61, 0.61, 0.17, sea);
      for (let i of [-1, 1])
        for (let j = -1; j <= 1; j++)
          b.box(i * 0.58, 0.27 * j, 0, 0.23, 0.13, 0.13, sun).box(
            0.27 * j,
            i * 0.58,
            0,
            0.13,
            0.23,
            0.13,
            sun,
          );
      break;
    case 'shop':
    case 'cafe':
      b.ball(0, 0, 0, 0.58, 0.52, 0.58, berry)
        .bar([0, 0.25, 0], [0.08, 0.74, 0], 0.05, ink)
        .ball(-0.19, 0.63, 0, 0.34, 0.16, 0.17, leaf, 0, 0, -0.45);
      break;
    case 'library':
    case 'school':
    case 'art':
    case 'build':
      for (let j = 0; j <= step; j++)
        b.box(0, j * 0.31 - 0.26, 0, 1.19, 0.29, 0.84, [sea, berry, sun][j]).box(
          0.04,
          j * 0.31 - 0.26,
          0.06,
          1.15,
          0.17,
          0.79,
          paper,
        );
      break;
    default:
      b.soft(0, 0, 0, 1.22, 1.04, 0.85, 0xf1a34c)
        .box(0, 0, 0, 0.22, 1.08, 0.89, paper)
        .box(0, 0, 0, 1.25, 0.19, 0.91, c);
  }
  return b;
}
export function wayfinder(S, hud, strict) {
  const root = group(S.world);
  let visual = '',
    object;
  const lead = document.createElement('b'),
    text = document.createElement('span');
  lead.textContent = '↑';
  hud.replaceChildren(lead, text);
  const pointers = new Form();
  for (const i of [-1, 1]) pointers.bar([0, 0, -0.44], [i * 0.32, 0, 0], 0.065, 0x0ead97);
  const dots = Array.from({ length: 5 }, () => pointers.make(root, 0, 0, 0, bright));
  return function (job, work, point, t, distance) {
    root.visible = !!job;
    if (!job) return;
    const angle = point ? Math.atan2(S.pos.x - point.x, S.pos.z - point.z) : 0;
    const turn = angle - S.yaw;
    lead.style.transform = `rotate(${-turn}rad)`;
    lead.hidden = !point;
    const content = point
      ? fa(work.step + 1) + ' از ۳ · ' + job.steps[work.step] + ' · ' + fa(Math.round(distance)) + ' متر'
      : strict
        ? 'پرسش آخر · دریافت وسیله'
        : 'پرسش آخر · دریافت دستمزد';
    if (text.textContent !== content) text.textContent = content;
    const next = point ? job.key + work.step : '';
    if (next !== visual) {
      if (object) clear(object);
      object = point ? tool(job, work.step).make(root) : null;
      visual = next;
    }
    if (object) {
      object.position.set(point.x, 1.44 + 0.14 * Math.sin(t * 2), point.z);
      object.rotation.y = 0.49 * Math.sin(t * 2);
    }
    for (let i = 0; i < dots.length; i++) {
      const q = dots[i],
        d = 1.45 + i * 1.09 + ((t * 1.48) % 1);
      q.visible = point && d < distance - 1.22 && distance < 28;
      if (q.visible) {
        q.rotation.y = angle;
        q.position.set(S.pos.x - d * Math.sin(angle), 0.17, S.pos.z - d * Math.cos(angle));
      }
    }
  };
}
