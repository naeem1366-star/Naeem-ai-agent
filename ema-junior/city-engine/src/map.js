import { fa, grid, center, landmarks, name, STEP } from '../shared/city.js';
import { bots } from '../shared/bots.js';
export const placeName = (link, id) =>
  id < 0
    ? landmarks[-id - 1].label
    : id === link.me.id
      ? 'زمین من'
      : id
        ? 'زمین ' + (link.atlas.lots.find((v) => v.id === id)?.profile.alias || 'شهروند') + ' ' + fa(id)
        : 'خیابان ایما';
export function mapDraw(cv, link, S, goal, mini = false) {
  const ctx = cv.getContext('2d'),
    w = cv.width,
    range = S.limit / STEP - 0.51,
    mx = mini ? Math.round(S.pos.x / STEP) : 0,
    mz = mini ? Math.round(S.pos.z / STEP) : 0,
    rad = mini ? 2 : Math.round(range),
    span = mini ? 134 : 2 * S.limit + 10,
    zoom = w / span,
    mid = mini ? S.pos : { x: 0, z: 0 };
  const coord = (p, k) => (p[k] - mid[k]) * zoom + w / 2;
  ctx.fillStyle = '#b0e0ef';
  ctx.fillRect(0, 0, w, w);
  ctx.save();
  ctx.translate(w / 2 - mid.x * zoom, w / 2 - mid.z * zoom);
  ctx.scale(zoom, zoom);
  ctx.fillStyle = '#535e84';
  ctx.fillRect(-S.limit, -S.limit, S.limit * 2, S.limit * 2);
  const labels = [],
    places = new Map(link.atlas.lots.map((v) => [grid[v.id].x + ':' + grid[v.id].z, v.id]));
  landmarks.forEach((p, i) => places.set(p.x + ':' + p.z, -i - 1));
  for (let j = mz - rad; j <= mz + rad; j++)
    for (let i = mx - rad; i <= mx + rad; i++) {
      const x = i * STEP,
        z = j * STEP,
        id = places.get(i + ':' + j);
      ctx.fillStyle = id === link.me.id ? '#d3bcff' : id < 0 ? '#ffe49a' : id ? '#b3f2cd' : '#9bafac';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x - 19, z - 19, 38, 38, 2.6);
      else ctx.rect(x - 19, z - 19, 38, 38);
      ctx.fill();
      if (id) {
        labels.push(id);
        ctx.strokeStyle = '#fcfaff';
        ctx.lineWidth = 0.68;
        ctx.stroke();
        if (id < 0) continue;
        const items = link.designs.get(id)?.bp.items || [];
        for (let o of items) {
          ctx.fillStyle = ['tree', 'pine', 'bush'].includes(o.kind) ? '#4aae69' : '#7c8fc6';
          const a = ['house', 'tower', 'villa', 'school', 'cafe'].includes(o.kind) ? 8 : 1.4;
          ctx.fillRect(x + o.x - a / 2, z + o.z - a / 2, a, a);
        }
      }
    }
  const dot = (p, d, c) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(p.x, p.z, d, 0, 6.29);
    ctx.fill();
  };
  for (let b of bots) {
    let rival = S.rival?.bot === b;
    let p = rival ? S.rival.pos : b.pose((link.now() / 1000) % 86400);
    dot(p, rival ? 2.5 : mini ? 1.39 : 1.03, rival ? '#ef4fa2' : '#3c457b');
  }
  for (let v of link.players) {
    dot(v, mini ? 2.151 : 1.677, '#ffffff');
    dot(v, mini ? 1.616 : 1.221, '#ff5769');
  }
  if (goal) dot(goal, 2.8, '#ff9829');
  ctx.save();
  ctx.translate(S.pos.x, S.pos.z);
  ctx.rotate(-S.yaw);
  ctx.fillStyle = '#5841e5';
  ctx.lineWidth = 0.912;
  ctx.strokeStyle = 'white';
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(3.781, 3.828);
  ctx.lineTo(0, 2.15);
  ctx.lineTo(-3.781, 3.828);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  if (!mini) {
    ctx.fillStyle = '#222047';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.max(12, Math.min(23, zoom * 5))}px Vazirmatn`;
    for (const id of labels) {
      const p = center(id),
        s =
          zoom < 2.31
            ? id > 0
              ? fa(id)
              : landmarks[-id - 1].symbol
            : id === link.me.id
              ? 'من'
              : id < 0
                ? placeName(link, id)
                : fa(id);
      ctx.fillText(s, coord(p, 'x'), coord(p, 'z') - zoom * 10, zoom * 34);
    }
  }
  return (e) => {
    const r = cv.getBoundingClientRect();
    let j = Math.round((((e.clientY - r.y) / r.height - 0.5) * span) / STEP),
      i = Math.round((((e.clientX - r.x) / r.width - 0.5) * span) / STEP);
    return places.get(i + ':' + j);
  };
}
