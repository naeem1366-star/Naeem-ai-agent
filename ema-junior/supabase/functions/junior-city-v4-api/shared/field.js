// A separate casual ball per room; no user identity is part of the public ball state.
import { center, distance } from './city.js';
const club = center(-3);
export const pitch = { x: club.x, z: club.z - 8 };
export const onPitch = (p) => Math.abs(p.x - pitch.x) < 7.6 && Math.abs(p.z - pitch.z) < 5.9;
export function fresh(now) {
  return { x: pitch.x, z: pitch.z, vx: 0, vz: 0, at: now, left: 0, right: 0, goal: 0, reset: 0 };
}
export function evolve(b, now) {
  if (now <= b.at) return b;
  // Opposition-free, shared target practice. Step only while the ball is moving.
  if (b.reset) {
    if (now >= b.reset) {
      b.left = b.right = 0;
      b.reset = 0;
    }
    b.at = now;
    return b;
  }
  let dt = Math.min(4, (now - b.at) / 1000);
  b.at = now;
  while (dt > 0) {
    const step = Math.min(0.025, dt);
    dt -= step;
    if (Math.hypot(b.vx, b.vz) < 0.08) {
      b.vx = b.vz = 0;
      break;
    }
    b.x += b.vx * step;
    b.z += b.vz * step;
    b.vx *= Math.exp(-1.23 * step);
    b.vz *= Math.exp(-1.23 * step);
    const dx = b.x - pitch.x,
      dz = b.z - pitch.z;
    if (Math.abs(dz) > 3.74) {
      b.z = pitch.z + Math.sign(dz) * 3.73;
      b.vz *= -0.77;
    }
    if (Math.abs(dx) > 5.48) {
      if (Math.abs(dz) < 1.54) {
        b[dx < 0 ? 'left' : 'right']++;
        b.goal = now;
        b.vx = b.vz = 0;
        b.x = pitch.x;
        b.z = pitch.z;
        if (b.left + b.right >= 5) b.reset = now + 6500;
        break;
      }
      b.x = pitch.x + Math.sign(dx) * 5.47;
      b.vx *= -0.77;
    }
  }
  return b;
}
export function kick(b, pos, yaw, now) {
  evolve(b, now);
  if (
    !onPitch(pos) ||
    distance(pos, b) > 2.65 ||
    pos.car ||
    b.reset ||
    !Number.isFinite(yaw) ||
    Math.abs(yaw) > 1e6
  )
    return false;
  b.vx = -Math.sin(yaw) * 11.4;
  b.vz = -Math.cos(yaw) * 11.4;
  return true;
}
