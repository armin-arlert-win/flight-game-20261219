// The screenshot scenes behind ?shot=start|play|ring|win|lose. Play and ring
// are flown for real by a simple autopilot — steer toward the next ring,
// hold its height, keep the throttle at cruise — so the frame is what a
// short flight really looks like, and the same seed always gives the same
// frame. Win and lose stage the real end states: landed on the sunset
// airfield with all three letters delivered, or ditched in the sea.
import { CRUISE_ALTITUDE, STEP } from './config.js';
import { EVENT_CRASH, EVENT_WIN } from './world.js';
import { nextTarget } from './missions.js';
import { SCREEN_LOSE, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/** Steer the plane at the next target: bank toward it, pitch to its height. */
function autopilot(state, target, throttle) {
  const desiredHeading = Math.atan2(target.x - state.x, target.z - state.z);
  let headingError = desiredHeading - state.heading;
  while (headingError > Math.PI) headingError -= Math.PI * 2;
  while (headingError < -Math.PI) headingError += Math.PI * 2;
  const bank = Math.max(-1, Math.min(1, headingError * 2.5));
  const altitudeError = target.y - state.y;
  const pitch = Math.max(-1, Math.min(1, altitudeError / 45));
  return { pitch, bank, throttleUp: state.throttle < throttle, throttleDown: state.throttle > throttle, brake: false };
}

function flyTo(world, predicate, maxSeconds) {
  const state = world.state;
  for (let step = 0; step < (maxSeconds / STEP); step += 1) {
    const target = nextTarget(state, world.rings);
    const events = world.step(STEP, autopilot(state, target, 0.78));
    if (events & EVENT_CRASH) break;
    if (predicate(state, target)) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names stage the title, like the starter does.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  if (name === 'play') {
    // Take off, climb to cruise, fly until the first ring is just ahead.
    flyTo(world, (s) => s.z > 2300, 90);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'ring') {
    // Fly low and close to the first ring, the runway island behind it.
    flyTo(world, (s) => s.z > 2950, 120);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'win') {
    // Landed on the sunset airfield, all three letters delivered.
    state.x = 120;
    state.z = 10800;
    state.y = 32;
    state.heading = 0;
    state.speed = 0;
    state.throttle = 0;
    state.fuel = 41;
    state.parcels = 3;
    state.time = 214;
    state.landed = true;
    state.won = true;
    for (const ring of world.rings) ring.passed = true;
    return { screen: SCREEN_WIN };
  }
  if (name === 'lose') {
    // Ditched in the sea off Pulau Lentera, out of fuel on the second leg.
    state.x = 240;
    state.z = 5100;
    state.y = 0;
    state.heading = 0.1;
    state.speed = 0;
    state.throttle = 0;
    state.fuel = 0;
    state.damage = 100;
    state.parcels = 1;
    state.time = 148;
    state.crashed = true;
    state.crashReason = 'Bahan bakar habis — pesawat mendarat di laut.';
    world.rings[0].passed = true;
    return { screen: SCREEN_LOSE };
  }
  // start: parked on the home runway at dusk, engine idling.
  for (let i = 0; i < 4 / STEP; i += 1) {
    world.step(STEP, { pitch: 0, bank: 0, throttleUp: false, throttleDown: false, brake: false });
  }
  state.throttle = 0.25;
  return { screen: SCREEN_TITLE };
}
