// Everything the eye sees: a dusk sky, a glittering sea, the archipelago in
// pseudo-3D chase view, the plane drawn in code, the instruments, and the
// title / win / lose screens. The world is drawn tilted by the bank, the HUD
// always stays level, so the pilot reads the instruments at a glance.
import {
  FOCAL, FUEL_MAX, GRASS, GRASS_DARK, PLANE_CREAM,
  PLANE_RED, PLANE_TEAL, RING_GOLD, ROUTE, RUNWAY_HALF_WIDTH,
  RUNWAY_LENGTH, SAND, SEA_DEEP, SEA_NEAR, SKY_HORIZON, SKY_LOW, SKY_MID,
  SKY_TOP, VIEW_DISTANCE,
} from './config.js';
import { createRandom } from './random.js';
import { bearingToTarget, distanceToTarget, missionLine, nextTarget } from './missions.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';
export const SCREEN_LOSE = 'lose';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 1280;
  let height = 800;
  let scale = 1;

  // Clouds are seeded once, so the sky is the same every run of a seed.
  const cloudRandom = createRandom(20261219);
  const clouds = [];
  for (let i = 0; i < 26; i += 1) {
    clouds.push({
      x: cloudRandom.range(-1600, 1600),
      y: cloudRandom.range(260, 520),
      z: cloudRandom.range(0, 12000),
      r: cloudRandom.range(90, 260),
    });
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    width = Math.max(320, Math.floor(rect.width));
    height = Math.max(240, Math.floor(rect.height));
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scale = Math.min(width / 1280, height / 800);
  }

  function horizonY(state) {
    return height * 0.42 + Math.sin(state.pitch) * height * 0.35;
  }

  /** Project a world point into screen space from the chase camera. */
  function project(state, x, y, z) {
    const dx = x - state.x;
    const dz = z - state.z;
    const forward = dx * Math.sin(state.heading) + dz * Math.cos(state.heading);
    if (forward < 24) return null;
    const lateral = dx * Math.cos(state.heading) - dz * Math.sin(state.heading);
    const s = FOCAL / forward;
    return {
      x: width / 2 + lateral * s,
      y: horizonY(state) + (state.y - y) * s,
      s,
      forward,
    };
  }

  function drawSky(state, time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, horizonY(state) + 2);
    gradient.addColorStop(0, SKY_TOP);
    gradient.addColorStop(0.45, SKY_MID);
    gradient.addColorStop(0.8, SKY_LOW);
    gradient.addColorStop(1, SKY_HORIZON);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, horizonY(state) + 2);
    // A few early stars high up, fading in as the sun goes down.
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 40; i += 1) {
      const sx = ((i * 173) % 1280) / 1280 * width;
      const sy = ((i * 97) % 130) / 130 * height * 0.22;
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(time * 0.7 + i);
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    // The low sun, slightly left, drifting with the heading.
    const sunX = width / 2 - state.heading * 900 - width * 0.12;
    const sunY = horizonY(state) - height * 0.03;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, height * 0.22);
    glow.addColorStop(0, 'rgba(255,214,120,0.95)');
    glow.addColorStop(0.25, 'rgba(255,150,80,0.55)');
    glow.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - height * 0.24, sunY - height * 0.24, height * 0.48, height * 0.48);
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.arc(sunX, sunY, Math.max(18, height * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSea(state, time) {
    const top = horizonY(state);
    const gradient = ctx.createLinearGradient(0, top, 0, height);
    gradient.addColorStop(0, SEA_NEAR);
    gradient.addColorStop(1, SEA_DEEP);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, top, width, height - top);
    // Sun glitter: a shimmering path on the water under the sun.
    const sunX = width / 2 - state.heading * 900 - width * 0.12;
    ctx.fillStyle = 'rgba(255,190,110,0.5)';
    for (let i = 0; i < 26; i += 1) {
      const y = top + 8 + i * ((height - top) / 26);
      const w = 12 + i * 3 + Math.sin(time * 2 + i * 1.7) * 6;
      ctx.globalAlpha = 0.35 - i * 0.008;
      ctx.fillRect(sunX - w / 2, y, w, 2);
    }
    ctx.globalAlpha = 1;
    // Slow swell lines, scrolling toward the plane.
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i += 1) {
      const y = top + ((time * 14 + i * 90) % (height - top));
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(width * 0.3, y - 4, width * 0.7, y + 4, width, y);
      ctx.stroke();
    }
  }

  function drawClouds(state) {
    for (const cloud of clouds) {
      const p = project(state, cloud.x, cloud.y, cloud.z);
      if (!p || p.forward > VIEW_DISTANCE) continue;
      const r = cloud.r * p.s;
      if (r < 2) continue;
      ctx.fillStyle = 'rgba(255,205,180,0.55)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,235,220,0.5)';
      ctx.beginPath();
      ctx.ellipse(p.x - r * 0.4, p.y + r * 0.05, r * 0.6, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** The ground under the plane when it is over land: a grass band from the
   * island's far edge down to the bottom of the screen, so a low flight over
   * an island reads as land, not sea, and the island ellipses (drawn only
   * at a distance) never swallow the whole frame. */
  function drawLocalGround(state, world) {
    const ground = world.terrainHeight(state.x, state.z);
    if (ground <= 2) return;
    let under = null;
    let underDist = Infinity;
    for (const island of world.islands) {
      const dist = Math.hypot(state.x - island.x, state.z - island.z);
      if (dist < island.radius && dist < underDist) {
        under = island;
        underDist = dist;
      }
    }
    if (!under) return;
    const edgeDist = Math.max(80, under.radius - underDist + 120);
    const edgeY = horizonY(state) + (state.y * FOCAL) / edgeDist;
    if (edgeY >= height) return;
    const gradient = ctx.createLinearGradient(0, edgeY, 0, height);
    gradient.addColorStop(0, GRASS);
    gradient.addColorStop(1, GRASS_DARK);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, edgeY, width, height - edgeY);
  }

  function drawIsland(state, world, island) {
    const p = project(state, island.x, 0, island.z);
    // Too close to read as an island: the local ground band covers it.
    if (!p || p.forward > VIEW_DISTANCE || p.forward < 250) return;
    const rx = island.radius * p.s;
    if (rx < 3) return;
    const baseY = p.y;
    const topY = horizonY(state) + (state.y - island.height) * p.s;
    // Sand rim, then green top, then the island's own details.
    ctx.fillStyle = SAND;
    ctx.beginPath();
    ctx.ellipse(p.x, baseY, rx, rx * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = GRASS;
    ctx.beginPath();
    ctx.ellipse(p.x, baseY - (baseY - topY) * 0.45, rx * 0.86, rx * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = GRASS_DARK;
    ctx.beginPath();
    ctx.ellipse(p.x - rx * 0.2, baseY - (baseY - topY) * 0.6, rx * 0.4, rx * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const palm of island.palms) {
      const pp = project(state, palm.x, world.terrainHeight(palm.x, palm.z), palm.z);
      if (!pp) continue;
      const size = Math.max(2, 7 * pp.s);
      ctx.strokeStyle = '#2c5c36';
      ctx.lineWidth = Math.max(1, 1.5 * pp.s);
      ctx.beginPath();
      ctx.moveTo(pp.x, pp.y);
      ctx.lineTo(pp.x, pp.y - size);
      ctx.moveTo(pp.x, pp.y - size);
      ctx.lineTo(pp.x - size * 0.7, pp.y - size * 0.6);
      ctx.moveTo(pp.x, pp.y - size);
      ctx.lineTo(pp.x + size * 0.7, pp.y - size * 0.6);
      ctx.stroke();
    }
    if (island.village) {
      for (let i = 0; i < 5; i += 1) {
        const hx = island.x + (i - 2) * island.radius * 0.16;
        const hz = island.z + (i % 2) * 40 - 20;
        const hp = project(state, hx, world.terrainHeight(hx, hz), hz);
        if (!hp) continue;
        const size = Math.max(2, 9 * hp.s);
        ctx.fillStyle = i % 2 ? '#f2e3c0' : '#d98a4a';
        ctx.fillRect(hp.x - size / 2, hp.y - size, size, size);
        ctx.fillStyle = '#7a3b2e';
        ctx.beginPath();
        ctx.moveTo(hp.x - size * 0.6, hp.y - size);
        ctx.lineTo(hp.x, hp.y - size * 1.6);
        ctx.lineTo(hp.x + size * 0.6, hp.y - size);
        ctx.fill();
      }
    }
    if (island.lighthouse) {
      const lp = project(state, island.x, world.terrainHeight(island.x, island.z), island.z);
      if (lp) {
        const h = Math.max(6, island.height * 2.4 * lp.s);
        const w = Math.max(2, h * 0.18);
        ctx.fillStyle = '#f7f2e6';
        ctx.fillRect(lp.x - w / 2, lp.y - h, w, h);
        ctx.fillStyle = '#c0392b';
        ctx.fillRect(lp.x - w / 2, lp.y - h * 0.72, w, h * 0.16);
        ctx.fillRect(lp.x - w / 2, lp.y - h * 0.36, w, h * 0.16);
        ctx.fillStyle = '#ffd34d';
        ctx.beginPath();
        ctx.arc(lp.x, lp.y - h - 2, Math.max(2, w * 0.7), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawRunway(state, world, strip) {
    const steps = 6;
    for (let i = 0; i < steps; i += 1) {
      const z0 = strip.z - RUNWAY_LENGTH / 2 + (i * RUNWAY_LENGTH) / steps;
      const z1 = strip.z - RUNWAY_LENGTH / 2 + ((i + 1) * RUNWAY_LENGTH) / steps;
      const corners = [
        project(state, strip.x - RUNWAY_HALF_WIDTH, world.terrainHeight(strip.x - RUNWAY_HALF_WIDTH, z0) + 1, z0),
        project(state, strip.x + RUNWAY_HALF_WIDTH, world.terrainHeight(strip.x + RUNWAY_HALF_WIDTH, z0) + 1, z0),
        project(state, strip.x + RUNWAY_HALF_WIDTH, world.terrainHeight(strip.x + RUNWAY_HALF_WIDTH, z1) + 1, z1),
        project(state, strip.x - RUNWAY_HALF_WIDTH, world.terrainHeight(strip.x - RUNWAY_HALF_WIDTH, z1) + 1, z1),
      ];
      if (corners.some((c) => c === null)) continue;
      ctx.fillStyle = i % 2 ? '#5a5f6a' : '#6b707c';
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      for (let k = 1; k < 4; k += 1) ctx.lineTo(corners[k].x, corners[k].y);
      ctx.closePath();
      ctx.fill();
    }
    const mid = project(state, strip.x, world.terrainHeight(strip.x, strip.z) + 1, strip.z);
    if (mid && mid.forward < VIEW_DISTANCE) {
      ctx.fillStyle = '#ffd34d';
      ctx.font = `bold ${Math.max(10, Math.min(26, 13 * mid.s * 4))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('RUNWAY', mid.x, mid.y - 10);
    }
  }

  function drawRing(state, ring, isNext) {
    const p = project(state, ring.x, ring.y, ring.z);
    if (!p || p.forward > VIEW_DISTANCE) return;
    const r = ring.radius * p.s;
    if (r < 2) return;
    // A beacon column so the next ring can be found from far away.
    if (isNext) {
      const base = project(state, ring.x, 0, ring.z);
      if (base) {
        const beam = ctx.createLinearGradient(0, p.y, 0, base.y);
        beam.addColorStop(0, 'rgba(255,211,77,0.35)');
        beam.addColorStop(1, 'rgba(255,211,77,0)');
        ctx.fillStyle = beam;
        ctx.fillRect(p.x - r * 0.25, p.y, r * 0.5, base.y - p.y);
      }
    }
    ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.strokeStyle = ring.passed ? 'rgba(120,220,140,0.85)' : RING_GOLD;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    if (isNext && !ring.passed) {
      ctx.fillStyle = RING_GOLD;
      ctx.font = `bold ${Math.max(11, Math.min(24, r * 0.28))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('✦', p.x, p.y - r - 8);
    }
  }

  /** The mail plane itself, drawn in code, banked with the stick: seen from
   * behind and slightly above, nose pointing away up the screen, wings level
   * across the frame, tail near the camera, prop blurred at the nose. */
  function drawPlane(state, time) {
    const px = width / 2;
    const py = height * 0.60 + Math.sin(time * 1.3) * 2;
    const s = scale * 1.15;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(state.bank * 0.55);
    ctx.scale(s, s);
    // A soft glow behind the plane so it reads against bright sky.
    ctx.fillStyle = 'rgba(20,10,40,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 88, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wings: teal, level across the frame, tips slightly back.
    ctx.fillStyle = PLANE_TEAL;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(-98, 10);
    ctx.lineTo(-92, 24);
    ctx.lineTo(-10, 16);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(98, 10);
    ctx.lineTo(92, 24);
    ctx.lineTo(10, 16);
    ctx.closePath();
    ctx.fill();
    // Tailplane and fin, near the camera at the bottom.
    ctx.fillStyle = PLANE_RED;
    ctx.beginPath();
    ctx.moveTo(-6, 26);
    ctx.lineTo(-30, 44);
    ctx.lineTo(-24, 48);
    ctx.lineTo(-4, 34);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6, 26);
    ctx.lineTo(30, 44);
    ctx.lineTo(24, 48);
    ctx.lineTo(4, 34);
    ctx.closePath();
    ctx.fill();
    // Fuselage: cream, short and wide, nose away up the screen.
    ctx.fillStyle = PLANE_CREAM;
    ctx.beginPath();
    ctx.ellipse(0, -2, 17, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PLANE_RED;
    ctx.fillRect(-17, 4, 34, 6);
    // Cockpit glass and the mail sack strapped behind it.
    ctx.fillStyle = '#274b63';
    ctx.beginPath();
    ctx.ellipse(0, -18, 10, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6a3b';
    ctx.beginPath();
    ctx.ellipse(0, 12, 11, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Spinning prop: a blurred disc and two blades at the nose.
    const propAngle = time * 28;
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, -40, 24, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a2c1e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(Math.cos(propAngle) * 22, -40 + Math.sin(propAngle) * 6);
    ctx.moveTo(0, -40);
    ctx.lineTo(-Math.cos(propAngle) * 22, -40 - Math.sin(propAngle) * 6);
    ctx.stroke();
    ctx.restore();
  }

  function bar(x, y, w, h, fraction, colour, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, fraction)), h);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 4, y + h - 4);
  }

  function drawHud(state, world, screen) {
    const pad = 14 * scale;
    const panelH = 62 * scale;
    ctx.fillStyle = 'rgba(16,10,36,0.72)';
    ctx.fillRect(pad, pad, width - pad * 2, panelH);
    ctx.strokeStyle = 'rgba(255,211,77,0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(pad, pad, width - pad * 2, panelH);
    const headingDeg = ((state.heading * 180) / Math.PI % 360 + 360) % 360;
    const readings = [
      ['ALT', `${Math.max(0, Math.round(state.y))} m`],
      ['SPD', `${Math.round(state.speed * 3.6)} km/h`],
      ['HDG', `${String(Math.round(headingDeg)).padStart(3, '0')}°`],
    ];
    ctx.textAlign = 'left';
    readings.forEach(([label, value], i) => {
      const x = pad + 16 + i * 170 * scale;
      ctx.fillStyle = '#ffb347';
      ctx.font = `bold ${11 * scale + 3}px sans-serif`;
      ctx.fillText(label, x, pad + 18 * scale);
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${24 * scale + 4}px sans-serif`;
      ctx.fillText(value, x, pad + 46 * scale);
    });
    // Compass tape: N E S W with tick marks around the current heading.
    const cx = width / 2;
    const cy = pad + panelH / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - 150 * scale, pad + 6, 300 * scale, panelH - 12);
    ctx.clip();
    for (let deg = -60; deg <= 60; deg += 5) {
      const d = Math.round((headingDeg + deg) / 5) * 5;
      const offset = ((d - headingDeg) * 2.4) * scale;
      const x = cx + offset;
      const major = d % 45 === 0;
      ctx.strokeStyle = major ? '#ffd34d' : 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.moveTo(x, cy + 8);
      ctx.lineTo(x, cy + (major ? -8 : 0));
      ctx.stroke();
      if (major) {
        const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${11 * scale + 2}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(names[((d % 360) + 360) % 360] ?? String(((d % 360) + 360) % 360), x, cy - 12);
      }
    }
    ctx.restore();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.moveTo(cx, cy + 14);
    ctx.lineTo(cx - 5, cy + 22);
    ctx.lineTo(cx + 5, cy + 22);
    ctx.closePath();
    ctx.fill();
    // Parcels, top right: three envelopes that fill in as mail is delivered.
    for (let i = 0; i < ROUTE.deliveries.length; i += 1) {
      const x = width - pad - 34 * scale - i * 40 * scale;
      const y = pad + 12 * scale;
      ctx.fillStyle = i < state.parcels ? '#ffd34d' : 'rgba(255,255,255,0.25)';
      ctx.fillRect(x, y, 28 * scale, 20 * scale);
      ctx.strokeStyle = i < state.parcels ? '#7a5a00' : 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 14 * scale, y + 10 * scale);
      ctx.lineTo(x + 28 * scale, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${12 * scale + 2}px sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(`SURAT ${state.parcels}/3`, width - pad - 8, pad + panelH + 16);
    // Fuel, throttle and damage, bottom left.
    const by = height - pad - 66 * scale;
    const fuelColour = state.fuel > 40 ? '#7ddc8a' : state.fuel > 20 ? '#ffd34d' : '#e05252';
    bar(pad, by, 210 * scale, 16 * scale, state.fuel / FUEL_MAX, fuelColour, `BAHAN BAKAR ${Math.round(state.fuel)}%`);
    bar(pad, by + 24 * scale, 210 * scale, 16 * scale, state.throttle, '#7fb8ff', `GAS ${Math.round(state.throttle * 100)}%`);
    if (state.damage > 0) {
      bar(pad, by + 48 * scale, 210 * scale, 10 * scale, state.damage / 100, '#e05252', `KERUSAKAN ${Math.round(state.damage)}%`);
    }
    // Mission banner under the instrument bar.
    const target = nextTarget(state, world.rings);
    const dist = distanceToTarget(state, target);
    const relBearing = bearingToTarget(state, target) - headingDeg;
    const arrow = relBearing > 20 ? '▶' : relBearing < -20 ? '◀' : '▲';
    ctx.fillStyle = 'rgba(16,10,36,0.72)';
    const banner = `${arrow} ${missionLine(state, world.rings)}  •  ${Math.round(dist)} m`;
    ctx.font = `bold ${14 * scale + 2}px sans-serif`;
    const bw = ctx.measureText(banner).width + 24;
    ctx.fillRect((width - bw) / 2, pad + panelH + 10, bw, 30 * scale);
    ctx.fillStyle = '#ffe9b0';
    ctx.textAlign = 'center';
    ctx.fillText(banner, width / 2, pad + panelH + 10 + 20 * scale);
    if (screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = `${12 * scale + 1}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('↑↓ naik/turun   ←→ belok   W/S gas   Spasi rem & flare   P jeda   R ulang', width / 2, height - pad - 4);
    }
  }

  function panel(title, lines, accent) {
    const pw = Math.min(width * 0.62, 640);
    const ph = 150 + lines.length * 30;
    const x = (width - pw) / 2;
    const y = height * 0.10;
    ctx.fillStyle = 'rgba(16,10,36,0.88)';
    ctx.fillRect(x, y, pw, ph);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, pw, ph);
    ctx.fillStyle = accent;
    ctx.font = `bold ${34 * scale + 8}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(title, width / 2, y + 58 * scale);
    ctx.fillStyle = '#fff';
    ctx.font = `${16 * scale + 2}px sans-serif`;
    lines.forEach((line, i) => {
      ctx.fillText(line, width / 2, y + 100 * scale + i * 28 * scale);
    });
    return { x, y, w: pw, h: ph };
  }

  function drawTitle(state, best) {
    panel('POS SENJA', [
      'Kepulauan Mail Run — antar surat melintasi kepulauan saat senja.',
      'Tiga cincin emas, tiga pulau, satu pendaratan di Bandara Senja.',
      '',
      '↑↓ naik / turun    ←→ belok    W/S gas    Spasi rem & flare',
      'Terbang menembus cincin untuk mengantar surat dan mengisi bahan bakar.',
      best > 0 ? `Rekor terbaikmu: ${best}/3 surat terkirim.` : 'Klik atau tekan Enter untuk lepas landas.',
    ], '#ffd34d');
  }

  function drawEnd(state, won, best) {
    if (won) {
      panel('SURAT TERKIRIM!', [
        'Semua surat sampai — dan pendaratanmu mulus di Bandara Senja.',
        `Waktu: ${Math.round(state.time)} dtk   •   Bahan bakar tersisa: ${Math.round(state.fuel)}%`,
        `Kerusakan: ${Math.round(state.damage)}%   •   Surat: ${state.parcels}/3`,
        '',
        'Klik atau tekan Enter untuk terbang lagi.',
      ], '#7ddc8a');
    } else {
      panel('PESAWAT JATUH', [
        state.crashReason || 'Penerbangan berakhir.',
        `Surat terkirim: ${state.parcels}/3   •   Jarak tempuh: ${Math.round(state.z)} m`,
        '',
        'Coba lagi — jaga ketinggian, hemat bahan bakar, mendaratlah pelan.',
        'Klik atau tekan Enter untuk mencoba lagi.',
      ], '#e05252');
    }
  }

  function draw(state, world, screen, best, time) {
    resize();
    const top = horizonY(state);
    ctx.save();
    ctx.translate(width / 2, top);
    ctx.rotate(-state.bank * 0.12);
    ctx.translate(-width / 2, -top);
    drawSky(state, time);
    drawSea(state, time);
    drawLocalGround(state, world);
    drawClouds(state);
    const sorted = [...world.islands].sort((a, b) => (b.z - state.z) - (a.z - state.z));
    for (const island of sorted) drawIsland(state, world, island);
    for (const strip of [ROUTE.home, ROUTE.airfield]) {
      const island = world.islands.find((i) => i.x === strip.x && i.z === strip.z);
      if (island) drawRunway(state, world, strip);
    }
    for (const ring of world.rings) {
      drawRing(state, ring, ring === nextTargetRing(world));
    }
    ctx.restore();
    drawPlane(state, time);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, world, screen);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_WIN) drawEnd(state, true, best);
    if (screen === SCREEN_LOSE) drawEnd(state, false, best);
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(10,6,24,0.55)';
      ctx.fillRect(0, 0, width, height);
      panel('JEDA', ['Penerbangan dijeda.', 'Tekan P atau klik untuk lanjut terbang.'], '#7fb8ff');
    }
  }

  function nextTargetRing(world) {
    for (const ring of world.rings) if (!ring.passed) return ring;
    return null;
  }

  return { draw, resize };
}
