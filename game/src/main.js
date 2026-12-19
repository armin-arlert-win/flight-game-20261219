// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between five screens: title, play, paused, win and lose.
//
// ?seed=N fixes the archipelago. ?shot=start|play|ring|win|lose (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CRASH, EVENT_DAMAGE, EVENT_FUEL_LOW, EVENT_LANDED, EVENT_RING, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { missionLine } from './missions.js';
import { createRenderer, SCREEN_LOSE, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, world, scene.screen, readBest(), performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let toast = '';
  let toastUntil = 0;
  let wasLanded = false;

  function announce(message) {
    status.textContent = message;
  }

  function showToast(message) {
    toast = message;
    toastUntil = performance.now() + 3500;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    wasLanded = false;
    announce('Terbang! Antar surat ke tiga pulau, lalu mendarat di Bandara Senja.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_LOSE;
    if (world.state.parcels > best) {
      best = world.state.parcels;
      saveBest(best);
    }
    announce(won
      ? `Menang! Semua surat terkirim dalam ${Math.round(world.state.time)} detik.`
      : `Jatuh. ${world.state.crashReason} Surat terkirim ${world.state.parcels}/3.`);
  }

  function handleEvents(events, wasLandedBefore) {
    if (events & EVENT_RING) {
      audio.ringChime();
      showToast(`Surat terkirim! Bahan bakar +12 — ${missionLine(world.state, world.rings)}`);
      announce(`Surat ${world.state.parcels} dari 3 terkirim.`);
    }
    if (events & EVENT_FUEL_LOW) {
      showToast('Bahan bakar menipis! Hemat gas atau cari cincin berikutnya.');
    }
    if (events & EVENT_DAMAGE) {
      showToast('Pendaratan keras — pesawat rusak!');
    }
    if (events & EVENT_LANDED && !wasLandedBefore) {
      audio.landChord();
      showToast(world.state.parcels >= 3
        ? 'Mendarat! Tapi ini bukan Bandara Senja — gas lagi untuk lepas landas.'
        : 'Mendarat dengan selamat — gas lagi untuk lepas landas.');
    }
    if (events & EVENT_WIN) {
      audio.landChord();
      endGame(true);
    }
    if (events & EVENT_CRASH) {
      audio.crashThud();
      endGame(false);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startGame();
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_LOSE)) {
      audio.unlock();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Lanjut terbang.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // Idle on the runway: the engine hums, the sea moves, nothing flies.
      world.step(STEP, { pitch: 0, bank: 0, throttleUp: false, throttleDown: false, brake: false });
      world.state.throttle = 0.12;
      return;
    }
    const wasLandedBefore = world.state.landed;
    const events = world.step(STEP, input.controls());
    wasLanded = world.state.landed;
    handleEvents(events, wasLandedBefore);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    audio.setEngine(world.state.throttle, world.state.speed);
    renderer.draw(world.state, world, screen, best, now / 1000);
    if (toast && now > toastUntil) toast = '';
    if (toast) {
      const ctx = canvas.getContext('2d');
      const rect = canvas.getBoundingClientRect();
      ctx.save();
      ctx.fillStyle = 'rgba(16,10,36,0.8)';
      ctx.font = 'bold 15px sans-serif';
      const w = ctx.measureText(toast).width + 28;
      ctx.fillRect((rect.width - w) / 2, 108, w, 30);
      ctx.fillStyle = '#ffe9b0';
      ctx.textAlign = 'center';
      ctx.fillText(toast, rect.width / 2, 128);
      ctx.restore();
    }
  }

  // Leaving the tab pauses a running game rather than letting it fly unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('Pos Senja. Tekan Enter atau klik untuk lepas landas.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
