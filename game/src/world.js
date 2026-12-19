// The world: the archipelago, the plane's flight state, and the physics step.
// The route is one way — home runway, three delivery rings, sunset airfield —
// over sea dotted with seeded decorative islands. Terrain is a paraboloid
// bump per island; the sea is flat at y = 0.
import {
  BRAKE_RATE, CLIMB_LIFT, CRUISE_ALTITUDE, DAMAGE_MAX, FUEL_IDLE_DRAIN,
  FUEL_MAX, FUEL_THROTTLE_DRAIN, HARD_LANDING_DAMAGE, HARD_LANDING_VSPEED,
  MAX_BANK, MAX_PITCH, MAX_SPEED, RING_RADIUS, RING_REFUEL, ROUTE,
  RUNWAY_HALF_WIDTH, RUNWAY_LENGTH, SINK_RATE, STALL_SPEED, STEP,
  TAKEOFF_SPEED, THROTTLE_RATE, TURN_RATE,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_RING = 1;
export const EVENT_LANDED = 2;
export const EVENT_CRASH = 4;
export const EVENT_WIN = 8;
export const EVENT_FUEL_LOW = 16;
export const EVENT_DAMAGE = 32;

/** One island: a circle of sand and green with a terrain height and extras. */
function makeIsland(spec, random, decorative) {
  const island = {
    name: spec.name, x: spec.x, z: spec.z, radius: spec.radius,
    height: spec.height, runway: !!spec.runway, lighthouse: !!spec.lighthouse,
    village: !!spec.village, decorative: !!decorative,
    palms: [],
  };
  const palmCount = spec.palms || decorative ? Math.floor(random.range(5, 12)) : 0;
  for (let i = 0; i < palmCount; i += 1) {
    const angle = random.range(0, Math.PI * 2);
    const dist = random.range(0.25, 0.8) * island.radius;
    island.palms.push({ x: island.x + Math.cos(angle) * dist, z: island.z + Math.sin(angle) * dist });
  }
  return island;
}

/** Build the whole archipelago for a seed: route islands plus scenery. */
export function buildIslands(random) {
  const islands = [makeIsland(ROUTE.home, random, false)];
  for (const spec of ROUTE.deliveries) islands.push(makeIsland(spec, random, false));
  islands.push(makeIsland(ROUTE.airfield, random, false));
  const scenery = [
    { name: 'Karang Kecil', x: -900, z: 1400, radius: 190, height: 16 },
    { name: 'Pulau Dua', x: 950, z: 2400, radius: 240, height: 20 },
    { name: 'Batu Apung', x: -1100, z: 4200, radius: 160, height: 12 },
    { name: 'Pulau Ombak', x: 1050, z: 5000, radius: 260, height: 22 },
    { name: 'Karang Senja', x: -950, z: 6800, radius: 200, height: 14 },
    { name: 'Pulau Angin', x: 900, z: 7600, radius: 230, height: 18 },
    { name: 'Batu Karang', x: -800, z: 9600, radius: 170, height: 13 },
    { name: 'Pulau Jauh', x: 1150, z: 9900, radius: 280, height: 24 },
  ];
  for (const spec of scenery) islands.push(makeIsland(spec, random, true));
  return islands;
}

/** The rings the mail must fly through, one over each delivery island. */
export function buildRings() {
  return ROUTE.deliveries.map((spec, index) => ({
    index, name: spec.name, x: spec.x, y: spec.ringY, z: spec.z, radius: RING_RADIUS, passed: false,
  }));
}

/** Fresh flight state: parked on the home runway, engine off, tank full. */
export function freshState() {
  return {
    x: ROUTE.home.x, y: ROUTE.home.height + 2, z: ROUTE.home.z - 120,
    heading: 0, pitch: 0, bank: 0, speed: 0, throttle: 0, fuel: FUEL_MAX,
    damage: 0, vspeed: 0, airborne: false, landed: false, won: false,
    crashed: false, crashReason: '', parcels: 0, time: 0, fuelWarned: false,
  };
}

export function createWorld(random) {
  const islands = buildIslands(random);
  const rings = buildRings();
  const state = freshState();

  /** Terrain height at (x, z): the highest island bump covering the point. */
  function terrainHeight(x, z) {
    let height = 0;
    for (const island of islands) {
      const dx = x - island.x;
      const dz = z - island.z;
      const dist = Math.hypot(dx, dz);
      if (dist >= island.radius) continue;
      const bump = island.height * (1 - (dist / island.radius) ** 2);
      if (bump > height) height = bump;
    }
    return height;
  }

  /** The runway the plane is over, if any: home strip or the sunset airfield. */
  function runwayAt(x, z) {
    for (const strip of [ROUTE.home, ROUTE.airfield]) {
      if (Math.abs(x - strip.x) <= RUNWAY_HALF_WIDTH && z >= strip.z - RUNWAY_LENGTH / 2 && z <= strip.z + RUNWAY_LENGTH / 2) {
        return strip;
      }
    }
    return null;
  }

  function reset() {
    Object.assign(state, freshState());
    for (const ring of rings) ring.passed = false;
  }

  /**
   * Advance the flight by dt seconds. `controls` carries pitch (-1 climb to
   * 1 dive), bank (-1 left to 1 right), throttleUp / throttleDown, brake.
   * Returns a bitmask of EVENT_* for sounds and messages.
   */
  function step(dt, controls) {
    if (state.crashed || state.won) return EVENT_NONE;
    let events = EVENT_NONE;
    state.time += dt;

    // Throttle and speed: the engine pulls speed toward throttle * max.
    if (controls.throttleUp) state.throttle = Math.min(1, state.throttle + THROTTLE_RATE * dt);
    if (controls.throttleDown) state.throttle = Math.max(0, state.throttle - THROTTLE_RATE * dt);
    const targetSpeed = state.throttle * MAX_SPEED;
    const accel = targetSpeed > state.speed ? 7 : 5;
    state.speed += Math.max(-accel * dt, Math.min(accel * dt, targetSpeed - state.speed));
    if (controls.brake) state.speed = Math.max(0, state.speed - BRAKE_RATE * dt);

    // Pitch and bank ease toward the stick, then steer the plane.
    const wantPitch = controls.pitch * MAX_PITCH;
    const wantBank = controls.bank * MAX_BANK;
    state.pitch += (wantPitch - state.pitch) * Math.min(1, 6 * dt);
    state.bank += (wantBank - state.bank) * Math.min(1, 6 * dt);
    state.heading += state.bank * TURN_RATE * (state.speed / 50) * dt;

    // Climb from pitch, sink when slow; flare (brake) adds lift near the ground.
    const lift = Math.sin(state.pitch) * state.speed * CLIMB_LIFT;
    const sink = state.speed < STALL_SPEED ? (STALL_SPEED - state.speed) * SINK_RATE : 0;
    const flareLift = controls.brake && state.y < 60 ? 6 : 0;
    state.vspeed = lift - sink + flareLift;
    state.y += state.vspeed * dt;

    // Move forward along the heading.
    const prevZ = state.z;
    state.x += Math.sin(state.heading) * state.speed * dt;
    state.z += Math.cos(state.heading) * state.speed * dt;

    // Fuel: throttle is the cost of speed. A dry tank means a glide, then a ditch.
    state.fuel = Math.max(0, state.fuel - (FUEL_IDLE_DRAIN + FUEL_THROTTLE_DRAIN * state.throttle) * dt);
    if (state.fuel <= 0) state.throttle = 0;
    if (state.fuel <= 20 && !state.fuelWarned) {
      state.fuelWarned = true;
      events |= EVENT_FUEL_LOW;
    }

    // Takeoff: fast enough on the runway and the wheels leave the ground.
    if (!state.airborne && state.speed >= TAKEOFF_SPEED) state.airborne = true;

    // Rings: crossing a ring's plane inside its circle delivers the mail.
    for (const ring of rings) {
      if (ring.passed) continue;
      if (prevZ < ring.z && state.z >= ring.z) {
        const dx = state.x - ring.x;
        const dy = state.y - ring.y;
        if (Math.hypot(dx, dy) <= ring.radius) {
          ring.passed = true;
          state.parcels += 1;
          state.fuel = Math.min(FUEL_MAX, state.fuel + RING_REFUEL);
          events |= EVENT_RING;
        }
      }
    }

    // Ground contact: runway, terrain or sea. A plane still on its wheels
    // rolling on the runway just stays there — only a plane that was flying
    // can land hard, or crash. Rolling off the strip at taxi speed is a
    // grass taxi; fast, or into the sea, is a crash.
    const ground = terrainHeight(state.x, state.z);
    if (state.y <= ground + 2) {
      const strip = runwayAt(state.x, state.z);
      const onRunway = strip !== null;
      if (!state.airborne) {
        if (onRunway) {
          state.y = ground + 2;
          state.vspeed = 0;
          state.landed = true;
        } else if (ground > 0 && state.speed < 35) {
          state.y = ground + 2;
          state.vspeed = 0;
          state.landed = true;
        } else {
          state.crashed = true;
          state.y = Math.max(0, ground);
          state.crashReason = state.y <= 1
            ? 'Mendarat di laut — pesawat tenggelam.'
            : 'Menabrak daratan — pesawat hancur.';
          events |= EVENT_CRASH;
        }
      } else if (onRunway && Math.abs(state.vspeed) <= HARD_LANDING_VSPEED && state.speed <= 55) {
        state.y = ground + 2;
        state.vspeed = 0;
        state.landed = true;
        state.airborne = false;
        if (strip === ROUTE.airfield && state.parcels >= ROUTE.deliveries.length) {
          state.won = true;
          events |= EVENT_WIN;
        } else {
          events |= EVENT_LANDED;
        }
      } else if (onRunway && Math.abs(state.vspeed) > HARD_LANDING_VSPEED) {
        state.damage += (Math.abs(state.vspeed) - HARD_LANDING_VSPEED) * HARD_LANDING_DAMAGE;
        state.y = ground + 2;
        state.vspeed = 0;
        state.landed = true;
        state.airborne = false;
        events |= EVENT_DAMAGE;
        if (state.damage >= DAMAGE_MAX) {
          state.crashed = true;
          state.crashReason = 'Pendaratan terlalu keras — pesawat rusak.';
          events |= EVENT_CRASH;
        }
      } else {
        state.crashed = true;
        state.y = Math.max(0, ground);
        state.crashReason = state.y <= 1
          ? 'Mendarat di laut — pesawat tenggelam.'
          : 'Menabrak daratan — pesawat hancur.';
        events |= EVENT_CRASH;
      }
    }
    if (state.damage >= DAMAGE_MAX && !state.crashed) {
      state.crashed = true;
      state.crashReason = 'Pesawat terlalu rusak untuk terbang.';
      events |= EVENT_CRASH;
    }
    return events;
  }

  return { state, islands, rings, terrainHeight, runwayAt, reset, step };
}

// Re-exported so other modules read the step size from one place.
export { STEP };
