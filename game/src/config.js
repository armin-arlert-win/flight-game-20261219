// Pos Senja — Kepulauan Mail Run: every tunable number in one place.
// A bush-plane mail run over an Indonesian archipelago at dusk: three island
// deliveries, then a landing on the sunset airfield. Distances in metres,
// speeds in metres per second, angles in radians, fuel in percent.
export const STEP = 1 / 60;
export const BEST_KEY = 'pos-senja-best-parcels';

// ---- flight model ----
export const MAX_SPEED = 72; // full throttle, about 260 km/h
export const STALL_SPEED = 20; // below this the plane sinks fast
export const TAKEOFF_SPEED = 26; // wheels leave the runway here
export const MAX_PITCH = 0.38; // steepest climb / dive the stick commands
export const MAX_BANK = 0.62; // steepest bank the stick commands
export const TURN_RATE = 0.38; // heading rate per radian of bank, per second
export const THROTTLE_RATE = 0.6; // throttle travel per second
export const BRAKE_RATE = 14; // speed lost per second while flaring
export const CLIMB_LIFT = 0.9; // how much of the pitch turns into climb
export const SINK_RATE = 0.55; // sink per m/s under stall speed

// ---- fuel and damage: the decisions, not just the flying ----
export const FUEL_MAX = 100;
export const FUEL_IDLE_DRAIN = 0.1; // per second at idle
export const FUEL_THROTTLE_DRAIN = 0.42; // extra per second at full throttle
export const RING_REFUEL = 12; // fuel cached at each delivery airstrip
export const RING_RADIUS = 55; // metres from a ring's centre to count a pass
export const DAMAGE_MAX = 100;
export const HARD_LANDING_VSPEED = 7; // vertical speed that starts hurting
export const HARD_LANDING_DAMAGE = 9; // damage per m/s over that line

// ---- the route: home island, three delivery islands, sunset airfield ----
export const ROUTE = {
  home: { name: 'Pulau Merpati', x: 0, z: 0, radius: 430, height: 26, runway: true },
  deliveries: [
    { name: 'Pulau Kelapa', x: -260, z: 3200, radius: 380, height: 30, ringY: 140, palms: true },
    { name: 'Pulau Lentera', x: 300, z: 5800, radius: 420, height: 34, ringY: 165, lighthouse: true },
    { name: 'Pulau Karang', x: -180, z: 8400, radius: 360, height: 28, ringY: 150, village: true },
  ],
  airfield: { name: 'Bandara Senja', x: 120, z: 10800, radius: 520, height: 30, runway: true },
};
export const RUNWAY_HALF_WIDTH = 15;
export const RUNWAY_LENGTH = 420;
export const CRUISE_ALTITUDE = 150;
export const VIEW_DISTANCE = 5200; // how far ahead the renderer draws
export const FOCAL = 720; // perspective scale for the chase view

// ---- dusk palette: one sunset style for sky, sea and land ----
export const SKY_TOP = '#241a4a';
export const SKY_MID = '#7a3b6e';
export const SKY_LOW = '#e2603f';
export const SKY_HORIZON = '#ffb347';
export const SEA_DEEP = '#1d2b52';
export const SEA_NEAR = '#4a3a6e';
export const SAND = '#e8c98a';
export const GRASS = '#3f7d4a';
export const GRASS_DARK = '#2c5c36';
export const PLANE_CREAM = '#f7ead0';
export const PLANE_TEAL = '#1f7a6d';
export const PLANE_RED = '#c0392b';
export const RING_GOLD = '#ffd34d';
