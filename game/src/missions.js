// The mail run itself: three deliveries in order, then the landing home.
// This module knows what the next goal is and what to tell the pilot, so the
// renderer and the main loop never hard-code the mission script.
import { ROUTE } from './config.js';

/** What the pilot is flying toward right now: a ring, or the final runway. */
export function nextTarget(state, rings) {
  for (const ring of rings) {
    if (!ring.passed) return { kind: 'ring', name: ring.name, x: ring.x, y: ring.y, z: ring.z };
  }
  return { kind: 'runway', name: ROUTE.airfield.name, x: ROUTE.airfield.x, y: ROUTE.airfield.height + 2, z: ROUTE.airfield.z };
}

/** Straight-line distance from the plane to the next target, in metres. */
export function distanceToTarget(state, target) {
  return Math.hypot(target.x - state.x, target.y - state.y, target.z - state.z);
}

/** The heading, in degrees, the pilot should fly to reach the target. */
export function bearingToTarget(state, target) {
  return (Math.atan2(target.x - state.x, target.z - state.z) * 180) / Math.PI;
}

/** One line for the mission banner, by how the run is going. */
export function missionLine(state, rings) {
  const target = nextTarget(state, rings);
  if (state.won) return 'Semua surat terkirim — selamat mendarat di Bandara Senja!';
  if (state.crashed) return state.crashReason;
  if (target.kind === 'ring') {
    return `Antar surat ke ${target.name} — terbang menembus cincin emas (${state.parcels}/3 terkirim)`;
  }
  return `Semua surat terkirim! Kembali dan mendarat di ${target.name} — pelan dan lurus.`;
}

/** Short briefing lines for the title screen, in the order they are read. */
export function briefingLines() {
  return [
    'Tiga pulau menunggu suratnya. Terbang menembus cincin emas di atas',
    'setiap pulau, lalu mendarat di Bandara Senja sebelum matahari tenggelam.',
    'Bahan bakar menipis kalau gas terus ditekan — setiap cincin mengisi',
    'ulang tangki. Mendaratlah pelan, lurus, dan jangan sentuh laut.',
  ];
}
