// Sunset Oval GP — the world and the game loop. The world owns the track,
// the cars, the clock and the screen; the loop feeds it fixed steps and asks
// the renderer to draw the result. Screenshot mode (?shot=start|play|end)
// stages a scene once and then holds the frame still.

import { BEST_KEY, COUNTDOWN_SECONDS, FIELD, RACE_LAPS, SPEED_TO_KMH, STEP } from './config.js';
import { buildTrack } from './track.js';
import {
  autopilotDrive,
  createField,
  positionOf,
  resetField,
  stepCar,
  stepRival,
} from './cars.js';
import { createInput } from './input.js';
import {
  FINISH_BUTTON,
  SCREEN_COUNTDOWN,
  SCREEN_OVER,
  SCREEN_PAUSE,
  SCREEN_PLAY,
  SCREEN_TITLE,
  TITLE_BUTTON,
  drawWorld,
} from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = createInput(canvas);

function loadBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    const value = raw === null ? null : Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private browsing or a sandboxed page: best time just does not persist.
  }
}

function inside(point, rect) {
  return point !== null
    && point.x >= rect.x && point.x <= rect.x + rect.w
    && point.y >= rect.y && point.y <= rect.y + rect.h;
}

function createWorld() {
  const track = buildTrack();
  const field = createField(track);
  const world = {
    track,
    field,
    get player() {
      return field.player;
    },
    screen: SCREEN_TITLE,
    raceTime: 0,
    countdownLeft: COUNTDOWN_SECONDS,
    best: loadBest(),
    flash: null,
    flashLeft: 0,
    autoDrive: false,
    frozen: false,
    lastLapShown: 1,

    resetRace() {
      resetField(field, track);
      world.screen = SCREEN_TITLE;
      world.raceTime = 0;
      world.countdownLeft = COUNTDOWN_SECONDS;
      world.flash = null;
      world.flashLeft = 0;
      world.autoDrive = false;
      world.lastLapShown = 1;
    },

    startRace() {
      resetField(field, track);
      world.screen = SCREEN_COUNTDOWN;
      world.raceTime = 0;
      world.countdownLeft = COUNTDOWN_SECONDS;
      world.flash = null;
      world.flashLeft = 0;
      world.lastLapShown = 1;
    },

    finishRace() {
      world.screen = SCREEN_OVER;
      const time = world.raceTime;
      if (world.best === null || time < world.best) {
        world.best = time;
        saveBest(time);
      }
      if (world.player.finishTime === null) world.player.finishTime = time;
    },

    step(dt) {
      if (world.screen === SCREEN_COUNTDOWN) {
        world.countdownLeft -= dt;
        if (world.countdownLeft <= 0) {
          world.screen = SCREEN_PLAY;
          world.flash = 'GO!';
          world.flashLeft = 1.0;
        }
        return;
      }
      if (world.screen !== SCREEN_PLAY) return;
      world.raceTime += dt;

      // The player's pedals: live input, or the autopilot in shot mode.
      const drive = world.autoDrive
        ? autopilotDrive(world.player, track, 0, 1.02)
        : {
          steer: input.steer(),
          throttle: input.throttle(),
          brake: input.brake(),
        };
      stepCar(world.player, drive, track, dt);
      for (const rival of field.rivals) stepRival(rival, track, dt, world.raceTime);

      // Lap banners: "LAP 2", then "FINAL LAP" as the race turns.
      const lapNow = Math.min(world.player.lapsDone + 1, RACE_LAPS);
      if (lapNow !== world.lastLapShown && !world.player.finished) {
        world.lastLapShown = lapNow;
        world.flash = lapNow >= RACE_LAPS ? 'FINAL LAP' : `LAP ${lapNow}`;
        world.flashLeft = 1.6;
      }
      if (world.flashLeft > 0) {
        world.flashLeft -= dt;
        if (world.flashLeft <= 0) world.flash = null;
      }
      if (world.player.finished) world.finishRace();
    },

    view() {
      const player = world.player;
      const lap = Math.min(player.lapsDone + 1, RACE_LAPS);
      const dots = field.cars.map((car) => ({
        colour: car.colour,
        progress: Math.max(0, Math.min(1, car.totalProgress / (RACE_LAPS * track.samples))),
      }));
      return {
        track,
        cars: field.cars,
        screen: world.screen,
        lap,
        speedKmh: player.speed * SPEED_TO_KMH,
        raceTime: world.raceTime,
        position: positionOf(player, field.cars),
        best: world.best,
        dots,
        countdownValue: Math.ceil(world.countdownLeft),
        flash: world.flash,
      };
    },
  };
  return world;
}

const world = createWorld();

// Screenshot mode: stage the scene once and hold the frame. The query also
// accepts &seed=, ignored — the scenes are deterministic as written.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, world);
  world.screen = staged.screen;
  world.frozen = true;
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = Math.round(FIELD.width * scale);
  canvas.height = Math.round(FIELD.height * scale);
  canvas.style.width = `${canvas.width}px`;
  canvas.style.height = `${canvas.height}px`;
}

function handleButtons() {
  const click = input.takeClick();
  if (world.screen === SCREEN_TITLE && (input.confirmPressed() || inside(click, TITLE_BUTTON))) {
    world.startRace();
  } else if (world.screen === SCREEN_OVER && (input.restartPressed() || inside(click, FINISH_BUTTON))) {
    world.startRace();
  } else if (world.screen === SCREEN_PLAY && input.restartPressed()) {
    world.startRace();
  } else if (world.screen === SCREEN_PLAY && input.pausePressed()) {
    world.screen = SCREEN_PAUSE;
  } else if (world.screen === SCREEN_PAUSE && input.pausePressed()) {
    world.screen = SCREEN_PLAY;
  }
}

function announce() {
  const view = world.view();
  const lines = {
    [SCREEN_TITLE]: 'Sunset Oval GP. Title screen. Press Enter or click START RACE.',
    [SCREEN_COUNTDOWN]: `Get ready. ${view.countdownValue}.`,
    [SCREEN_PLAY]: `Lap ${view.lap} of ${RACE_LAPS}. Speed ${Math.round(view.speedKmh)} kilometres per hour. Position ${view.position}.`,
    [SCREEN_PAUSE]: 'Paused.',
    [SCREEN_OVER]: `Race over. You finished ${view.position}. Time ${view.raceTime.toFixed(2)} seconds.`,
  };
  const text = lines[world.screen] || '';
  if (statusEl.textContent !== text) statusEl.textContent = text;
}

fitCanvas();
window.addEventListener('resize', fitCanvas);

let last = performance.now();
let accumulator = 0;
function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!world.frozen) {
    handleButtons();
    accumulator += elapsed;
    while (accumulator >= STEP) {
      world.step(STEP);
      accumulator -= STEP;
    }
  }
  const scaleX = canvas.width / FIELD.width;
  const scaleY = canvas.height / FIELD.height;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  drawWorld(ctx, world.view());
  announce();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
