// Sunset Oval GP — screenshot scenes behind ?shot=start|play|end. Each scene
// plays the real rules forward from a fresh race, steered by the same
// autopilot the AI rivals use, so the frame is what a short game really
// looks like and the same seed always gives the same frame. Nothing here is
// staged by hand: the title shot is the grid, the play shot is lap 2 at
// speed, and the end shot is the finish screen after a full 3-lap race.

import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// Simulated seconds for the play scene: long enough to be on lap 2 with the
// field spread out, short enough that the race is still alive. (The first 3
// seconds are the countdown, so 14 seconds of staging is ~11 seconds of
// racing — mid lap 2.)
const PLAY_SECONDS = 14;
// The end scene's autopilot may take a while to finish 3 laps; stop there.
const END_MAX_SECONDS = 420;

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.resetRace();
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE };
  }
  world.autoDrive = true;
  world.startRace();
  if (name === 'play') {
    for (let t = 0; t < PLAY_SECONDS; t += STEP) world.step(STEP);
    world.autoDrive = false;
    return { screen: SCREEN_PLAY };
  }
  for (let t = 0; t < END_MAX_SECONDS; t += STEP) {
    world.step(STEP);
    if (world.player.finished) break;
  }
  world.autoDrive = false;
  world.finishRace();
  return { screen: SCREEN_OVER };
}
