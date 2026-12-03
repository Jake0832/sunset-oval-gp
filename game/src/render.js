// Sunset Oval GP — rendering. One job: draw the world on the canvas. It
// reads a plain snapshot (track, cars, screen, timers) and never changes
// game state, so the same draw runs for live play and for screenshots.

import { FIELD, FONT, PALETTE, RACE_LAPS, TRACK } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

// Click targets, in logical field coordinates. main.js hit-tests clicks
// against these; keep the drawing and the hit test on the same rectangles.
export const TITLE_BUTTON = { x: 490, y: 470, w: 300, h: 76 };
export const FINISH_BUTTON = { x: 490, y: 500, w: 300, h: 76 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}

function drawGrass(ctx) {
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Mowing stripes: wide vertical bands, barely darker, so the grass reads
  // as a field rather than a flat fill.
  ctx.fillStyle = PALETTE.grassDark;
  for (let x = 0; x < FIELD.width; x += 160) {
    ctx.fillRect(x, 0, 80, FIELD.height);
  }
  // A sandy runoff ring just outside the road's outer edge.
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath();
  ctx.ellipse(
    FIELD.width / 2, FIELD.height / 2,
    TRACK.straightHalf + TRACK.endRadius + TRACK.roadHalfWidth + 26,
    TRACK.endRadius + TRACK.roadHalfWidth + 26,
    0, 0, Math.PI * 2,
  );
  ctx.fill();
  ctx.fillStyle = PALETTE.grass;
  ctx.beginPath();
  ctx.ellipse(
    FIELD.width / 2, FIELD.height / 2,
    TRACK.straightHalf + TRACK.endRadius + TRACK.roadHalfWidth + 6,
    TRACK.endRadius + TRACK.roadHalfWidth + 6,
    0, 0, Math.PI * 2,
  );
  ctx.fill();
  // The infield: lighter grass with a painted sun.
  ctx.fillStyle = PALETTE.grassLight;
  ctx.beginPath();
  ctx.ellipse(FIELD.width / 2, FIELD.height / 2, 300, 92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f7c948';
  ctx.beginPath();
  ctx.arc(FIELD.width / 2, FIELD.height / 2 - 8, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2a541';
  ctx.beginPath();
  ctx.arc(FIELD.width / 2, FIELD.height / 2 - 8, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 26px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('SUNSET OVAL', FIELD.width / 2, FIELD.height / 2 + 52);
}

function traceCentreline(ctx, track) {
  ctx.beginPath();
  ctx.moveTo(track.xs[0], track.ys[0]);
  for (let i = 1; i < track.samples; i += 1) ctx.lineTo(track.xs[i], track.ys[i]);
  ctx.closePath();
}

function drawTrack(ctx, track) {
  // White edge, then asphalt, then the dashed yellow centre line.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  traceCentreline(ctx, track);
  ctx.strokeStyle = PALETTE.roadEdge;
  ctx.lineWidth = (TRACK.roadHalfWidth + 5) * 2;
  ctx.stroke();
  traceCentreline(ctx, track);
  ctx.strokeStyle = PALETTE.road;
  ctx.lineWidth = TRACK.roadHalfWidth * 2;
  ctx.stroke();
  traceCentreline(ctx, track);
  ctx.strokeStyle = PALETTE.roadCentre;
  ctx.lineWidth = 4;
  ctx.setLineDash([28, 34]);
  ctx.stroke();
  ctx.setLineDash([]);
  drawStartLine(ctx, track);
  drawKerb(ctx, track);
}

function drawStartLine(ctx, track) {
  // Checkered band across the road at sample 0, square by square.
  const x = track.xs[0];
  const y = track.ys[0];
  const tx = track.tx[0];
  const ty = track.ty[0];
  const nx = -ty;
  const ny = tx;
  const square = 12;
  const across = Math.floor((TRACK.roadHalfWidth * 2) / square);
  const along = 2;
  for (let a = 0; a < across; a += 1) {
    for (let b = 0; b < along; b += 1) {
      const cx = x + nx * ((a - across / 2 + 0.5) * square) + tx * ((b - along / 2 + 0.5) * square);
      const cy = y + ny * ((a - across / 2 + 0.5) * square) + ty * ((b - along / 2 + 0.5) * square);
      ctx.fillStyle = (a + b) % 2 === 0 ? '#f4f4f4' : '#111111';
      ctx.fillRect(cx - square / 2, cy - square / 2, square, square);
    }
  }
}

function drawKerb(ctx, track) {
  // Red and white kerb blocks on the outside of each corner, where a car
  // that brakes late runs wide. Only the curved samples get them.
  const step = 9;
  for (let i = 0; i < track.samples; i += step) {
    if (track.bend[i] < 0.03) continue;
    const nx = -track.ty[i];
    const ny = track.tx[i];
    const ox = track.xs[i] + nx * (TRACK.roadHalfWidth + 8);
    const oy = track.ys[i] + ny * (TRACK.roadHalfWidth + 8);
    ctx.fillStyle = (Math.floor(i / step) % 2 === 0) ? PALETTE.kerbRed : PALETTE.kerbWhite;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(Math.atan2(track.ty[i], track.tx[i]));
    ctx.fillRect(-7, -5, 14, 10);
    ctx.restore();
  }
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Soft shadow, offset down-right so the car lifts off the road.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
  roundRect(ctx, -24 + 4, -15 + 5, 52, 34, 10);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#141414';
  ctx.fillRect(-20, -20, 12, 7);
  ctx.fillRect(10, -20, 12, 7);
  ctx.fillRect(-20, 13, 12, 7);
  ctx.fillRect(10, 13, 12, 7);
  // Body.
  ctx.fillStyle = car.colour;
  roundRect(ctx, -26, -16, 52, 32, 10);
  ctx.fill();
  ctx.strokeStyle = car.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Nose stripe and windshield.
  ctx.fillStyle = car.dark;
  ctx.fillRect(14, -16, 5, 32);
  ctx.fillStyle = '#1c2733';
  roundRect(ctx, -4, -12, 16, 24, 4);
  ctx.fill();
  // Driver's number dot on the roof.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(-14, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Drift smoke: a fading puff behind a sliding car.
  if (car.drifting) {
    ctx.fillStyle = 'rgba(240, 240, 230, 0.35)';
    ctx.beginPath();
    ctx.arc(car.x - Math.cos(car.angle) * 26, car.y - Math.sin(car.angle) * 26, 9, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, view) {
  const { lap, speedKmh, raceTime, position, best } = view;
  ctx.font = `700 30px ${FONT}`;
  ctx.textAlign = 'left';
  // Top-left: lap, in a dark panel.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 18, 16, 250, 64, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`LAP ${Math.min(lap, RACE_LAPS)}/${RACE_LAPS}`, 36, 58);
  // Top-right: race time and best.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, FIELD.width - 268, 16, 250, 64, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'right';
  ctx.fillText(formatTime(raceTime), FIELD.width - 36, 48);
  ctx.font = `400 17px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`BEST ${formatTime(best)}`, FIELD.width - 36, 70);
  ctx.font = `700 30px ${FONT}`;
  // Bottom-left: speed, big enough to read at a glance.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 18, FIELD.height - 96, 250, 78, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.round(speedKmh)}`, 36, FIELD.height - 42);
  ctx.font = `400 18px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('km/h', 118, FIELD.height - 42);
  // Bottom-right: position.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, FIELD.width - 268, FIELD.height - 96, 250, 78, 12);
  ctx.fill();
  ctx.fillStyle = position === 1 ? PALETTE.gold : PALETTE.text;
  ctx.font = `700 44px ${FONT}`;
  ctx.textAlign = 'right';
  const suffix = position === 1 ? 'st' : position === 2 ? 'nd' : 'rd';
  ctx.fillText(`${position}${suffix}`, FIELD.width - 36, FIELD.height - 34);
  ctx.font = `400 18px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.fillText('POSITION', FIELD.width - 248, FIELD.height - 42);
  // Lap progress bar across the top centre, with a dot per car.
  const barX = 300;
  const barW = FIELD.width - 600;
  const barY = 34;
  ctx.fillStyle = 'rgba(12, 16, 24, 0.55)';
  roundRect(ctx, barX, barY, barW, 10, 5);
  ctx.fill();
  for (const dot of view.dots) {
    ctx.fillStyle = dot.colour;
    ctx.beginPath();
    ctx.arc(barX + barW * dot.progress, barY + 5, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawButton(ctx, button, label, sublabel) {
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, button.x, button.y, button.w, button.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#8a6d1d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#231a05';
  ctx.font = `800 34px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(label, button.x + button.w / 2, button.y + 46);
  if (sublabel) {
    ctx.font = `400 17px ${FONT}`;
    ctx.fillText(sublabel, button.x + button.w / 2, button.y + 68);
  }
}

function drawTitle(ctx, view) {
  ctx.fillStyle = 'rgba(10, 14, 22, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 84px ${FONT}`;
  ctx.fillText('SUNSET OVAL GP', FIELD.width / 2, 190);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `400 28px ${FONT}`;
  ctx.fillText('3 laps. 2 rivals. 1 checkered flag.', FIELD.width / 2, 240);
  ctx.font = `400 21px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Arrows / WASD to drive  •  brake early for the hairpins  •  grass is slow', FIELD.width / 2, 300);
  ctx.fillText('R restarts  •  P pauses  •  click START or press Enter', FIELD.width / 2, 332);
  if (view.best !== null && view.best !== undefined) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(`BEST TIME  ${formatTime(view.best)}`, FIELD.width / 2, 392);
  }
  drawButton(ctx, TITLE_BUTTON, 'START RACE', 'or press Enter');
}

function drawCountdown(ctx, view) {
  ctx.textAlign = 'center';
  const label = view.countdownValue > 0 ? String(view.countdownValue) : 'GO!';
  ctx.fillStyle = view.countdownValue > 0 ? PALETTE.gold : '#7ee787';
  ctx.font = `800 150px ${FONT}`;
  ctx.fillText(label, FIELD.width / 2, FIELD.height / 2 + 40);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `400 26px ${FONT}`;
  ctx.fillText('Hold UP to launch — the lights are about to go green', FIELD.width / 2, FIELD.height / 2 + 110);
}

function drawFinish(ctx, view) {
  ctx.fillStyle = 'rgba(10, 14, 22, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 76px ${FONT}`;
  ctx.fillText(view.position === 1 ? 'YOU WIN!' : 'FINISH!', FIELD.width / 2, 180);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 40px ${FONT}`;
  const suffix = view.position === 1 ? 'st' : view.position === 2 ? 'nd' : 'rd';
  ctx.fillText(`You finished ${view.position}${suffix} in ${formatTime(view.raceTime)}`, FIELD.width / 2, 260);
  ctx.font = `400 24px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`Best time ${formatTime(view.best)}  •  ${view.position === 1 ? 'Champion of the Sunset Oval.' : 'The rivals are already warming up for a rematch.'}`, FIELD.width / 2, 310);
  drawButton(ctx, FINISH_BUTTON, 'RACE AGAIN', 'or press R');
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10, 14, 22, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
  ctx.font = `400 24px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press P to keep racing', FIELD.width / 2, FIELD.height / 2 + 48);
}

/** Draw one frame. `view` carries the track, the cars, the screen and the
 * numbers the HUD shows. */
export function drawWorld(ctx, view) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  drawGrass(ctx);
  drawTrack(ctx, view.track);
  for (const car of view.cars) drawCar(ctx, car);
  if (view.screen === SCREEN_TITLE) {
    drawTitle(ctx, view);
    return;
  }
  drawHud(ctx, view);
  if (view.screen === SCREEN_COUNTDOWN) drawCountdown(ctx, view);
  if (view.screen === SCREEN_OVER) drawFinish(ctx, view);
  if (view.screen === SCREEN_PAUSE) drawPaused(ctx);
  if (view.flash) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText(view.flash, FIELD.width / 2, 150);
  }
}
