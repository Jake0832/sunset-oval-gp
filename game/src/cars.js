// Sunset Oval GP — cars. One job: how a car moves. A car has a position, a
// heading, a velocity and a place on the track; the physics step below is
// shared by the player and the AI, so rivals obey the same grip, drift and
// grass rules the player does. Nothing here draws anything or reads input.

import { PLAYER, RACE_LAPS, RIVALS, TRACK } from './config.js';
import {
  advanceProgress,
  isOnTrack,
  nearestIndex,
  pointAhead,
} from './track.js';

const TWO_PI = Math.PI * 2;

/** Wrap an angle to (-PI, PI]. */
export function wrapAngle(a) {
  while (a > Math.PI) a -= TWO_PI;
  while (a <= -Math.PI) a += TWO_PI;
  return a;
}

/** Where a car sits on the starting grid. Slot 0 is at the front, slot 2 at
 * the back; the player starts at the back, so the race begins in 3rd place. */
const GRID = [
  { behind: 8, lateral: -28 },
  { behind: 20, lateral: 28 },
  { behind: 32, lateral: 0 },
];

export function gridSpot(track, slot) {
  const g = GRID[slot] || GRID[2];
  const index = (track.samples - g.behind + track.samples) % track.samples;
  const x = track.xs[index] + -track.ty[index] * g.lateral;
  const y = track.ys[index] + track.tx[index] * g.lateral;
  return {
    x,
    y,
    angle: Math.atan2(track.ty[index], track.tx[index]),
    totalProgress: -g.behind,
    index,
  };
}

export function createPlayerCar(track) {
  const spot = gridSpot(track, 2);
  return {
    kind: 'player',
    name: 'YOU',
    colour: '#ff5470',
    dark: '#b02a44',
    x: spot.x,
    y: spot.y,
    angle: spot.angle,
    vx: 0,
    vy: 0,
    speed: 0,
    index: spot.index,
    totalProgress: spot.totalProgress,
    lapsDone: 0,
    finished: false,
    finishTime: null,
    offTrack: false,
    drifting: false,
    topSpeed: PLAYER.topSpeed,
    accel: PLAYER.accel,
    turnRate: PLAYER.turnRate,
    lateral: 0,
  };
}

export function createRivalCar(track, slot, def) {
  const spot = gridSpot(track, slot);
  return {
    kind: 'rival',
    name: def.name,
    colour: def.colour,
    dark: def.dark,
    x: spot.x,
    y: spot.y,
    angle: spot.angle,
    vx: 0,
    vy: 0,
    speed: 0,
    index: spot.index,
    totalProgress: spot.totalProgress,
    lapsDone: 0,
    finished: false,
    finishTime: null,
    offTrack: false,
    drifting: false,
    topSpeed: def.topSpeed,
    accel: def.accel,
    turnRate: def.turnRate,
    lateral: def.lateral,
    wobble: def.wobble,
  };
}

export function createField(track) {
  const player = createPlayerCar(track);
  const rivals = RIVALS.map((def, i) => createRivalCar(track, i, def));
  return { player, rivals, cars: [player, ...rivals] };
}

/** Put every car back on the grid, fresh, for a new race. */
export function resetField(field, track) {
  const fresh = createField(track);
  field.player = fresh.player;
  field.rivals = fresh.rivals;
  field.cars = fresh.cars;
}

/**
 * One physics step for any car. `drive` is { steer: -1..1, throttle: bool,
 * brake: bool }. Speed is carried as a velocity vector: the heading turns
 * toward the steering, the sideways slide decays with grip, and hard steering
 * at speed lowers the grip so the car drifts wide — the slide you feel in a
 * corner taken too fast.
 */
export function stepCar(car, drive, track, dt) {
  if (car.finished) {
    // A finished car coasts gently to the line's far side, then stops.
    drive = { steer: 0, throttle: false, brake: true };
  }
  const onTrack = isOnTrack(track, car.x, car.y, car.index);
  car.offTrack = !onTrack;
  const grip = onTrack ? PLAYER.grip : PLAYER.offTrackGrip;
  const maxSpeed = onTrack ? car.topSpeed : PLAYER.offTrackTopSpeed;

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  let forwardSpeed = car.vx * fx + car.vy * fy;

  // Drifting: full steering at high speed loosens the rear end.
  const hardTurn = Math.abs(drive.steer) >= 1 && Math.abs(forwardSpeed) > maxSpeed * 0.55;
  car.drifting = hardTurn && onTrack;
  const effectiveGrip = car.drifting ? PLAYER.driftGrip : grip;

  if (drive.throttle) forwardSpeed += car.accel * dt;
  if (drive.brake) {
    forwardSpeed -= (forwardSpeed > 30 ? PLAYER.brake : PLAYER.reverseAccel) * dt;
  }
  // Rolling drag, and stronger drag on grass.
  forwardSpeed -= forwardSpeed * (onTrack ? 0.35 : 0.9) * dt;
  if (forwardSpeed > maxSpeed) forwardSpeed = maxSpeed;
  if (forwardSpeed < -PLAYER.reverseTopSpeed) forwardSpeed = -PLAYER.reverseTopSpeed;
  if (!drive.throttle && !drive.brake && Math.abs(forwardSpeed) < 6) forwardSpeed = 0;

  // Steering bites harder at low speed and fades near top speed.
  const speedFactor = Math.max(0.25, 1 - Math.abs(forwardSpeed) / (maxSpeed * 1.6));
  const direction = forwardSpeed >= 0 ? 1 : -1;
  car.angle += drive.steer * car.turnRate * speedFactor * direction * dt * (car.drifting ? 1.25 : 1);
  car.angle = wrapAngle(car.angle);

  // Rebuild the velocity: forward part from the new heading, sideways part
  // shrunk by grip — that shrink is what makes the car follow its nose.
  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  const latX = car.vx - fx * (car.vx * fx + car.vy * fy);
  const latY = car.vy - fy * (car.vx * fx + car.vy * fy);
  const decay = Math.exp(-effectiveGrip * dt);
  car.vx = nfx * forwardSpeed + latX * decay;
  car.vy = nfy * forwardSpeed + latY * decay;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // Where the car is on the loop, and how many laps it has banked.
  const index = nearestIndex(track, car.x, car.y, car.index);
  car.index = index;
  car.totalProgress = advanceProgress(car.totalProgress, index, track.samples);
  const crossed = Math.floor(car.totalProgress / track.samples);
  car.lapsDone = Math.max(0, crossed);
  if (!car.finished && car.totalProgress >= RACE_LAPS * track.samples) {
    car.finished = true;
  }
}

/**
 * The steering and pedals an autopilot would use to chase a point ahead on
 * the centreline, offset sideways by `lateral`. Used by the AI rivals and by
 * the screenshot scenes, which play the real rules forward.
 */
export function autopilotDrive(car, track, lateral, aggression) {
  const lookAhead = 26 + Math.round(car.speed * 0.06);
  const target = pointAhead(track, car.index, lookAhead);
  const aimX = target.x + -target.ty * lateral;
  const aimY = target.y + target.tx * lateral;
  const wanted = Math.atan2(aimY - car.y, aimX - car.x);
  const diff = wrapAngle(wanted - car.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Brake for the corner ahead: the sharper the bend, the slower the target.
  const bendIndex = (car.index + 42) % track.samples;
  const bend = track.bend[bendIndex];
  const cornerSpeed = car.topSpeed * Math.max(0.42, 1 - bend * 1.9);
  const wantSpeed = Math.min(car.topSpeed, cornerSpeed * aggression);
  const brake = car.speed > wantSpeed + 12;
  return { steer, throttle: !brake, brake };
}

/** One AI step: chase the centreline with this rival's own line and pace. */
export function stepRival(car, track, dt, time) {
  const wobble = Math.sin(time * 0.7 + car.lateral) * car.wobble * 20;
  const drive = autopilotDrive(car, track, car.lateral + wobble, 1);
  stepCar(car, drive, track, dt);
}

/** Where a car stands in the field: 1 is first. Ties go to the car further
 * along the loop. */
export function positionOf(car, cars) {
  let place = 1;
  for (const other of cars) {
    if (other === car) continue;
    if (other.totalProgress > car.totalProgress + 1) place += 1;
  }
  return place;
}
