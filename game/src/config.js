// Sunset Oval GP — every tuning number, colour and track dimension in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

// The simulation's fixed step, in seconds: 60 updates a second whatever the
// display's rate.
export const STEP = 1 / 60;

// How many laps make a race, and the countdown length before the green light.
export const RACE_LAPS = 3;
export const COUNTDOWN_SECONDS = 3;

// The Sunset Oval: a rounded-rectangle loop. The straights run left-right
// along the top and bottom; the two ends are semicircles, so the corners are
// real corners that reward braking early instead of gentle bends.
export const TRACK = {
  centreX: 640,
  centreY: 360,
  straightHalf: 340,
  endRadius: 190,
  roadHalfWidth: 72,
  // How many points sample the centreline. More points, smoother steering.
  samples: 720,
};

// Player car tuning. Top speed is in world units per second; the HUD shows it
// as km/h by multiplying by SPEED_TO_KMH.
export const PLAYER = {
  accel: 420,
  brake: 620,
  reverseAccel: 220,
  topSpeed: 470,
  reverseTopSpeed: 140,
  grip: 5.2,
  driftGrip: 2.1,
  turnRate: 3.1,
  offTrackTopSpeed: 170,
  offTrackGrip: 3.4,
  width: 34,
  length: 52,
};

// The two AI rivals. Amber is quick on the straights but brakes late and
// slides wide; Teal is slower but tidy, so the field stays close all race.
export const RIVALS = [
  {
    name: 'AMBER',
    colour: '#f5a623',
    dark: '#b97a12',
    topSpeed: 448,
    accel: 400,
    turnRate: 2.9,
    lateral: -26,
    wobble: 0.10,
  },
  {
    name: 'TEAL',
    colour: '#2dd4bf',
    dark: '#149080',
    topSpeed: 432,
    accel: 385,
    turnRate: 2.8,
    lateral: 28,
    wobble: 0.06,
  },
];

export const PLAYER_COLOUR = '#ff5470';
export const PLAYER_DARK = '#b02a44';

// World units per second to the km/h number on the HUD.
export const SPEED_TO_KMH = 0.62;

export const PALETTE = {
  grass: '#3f7a34',
  grassDark: '#356b2c',
  grassLight: '#4a8a3e',
  sand: '#c9a86a',
  road: '#3c3f46',
  roadEdge: '#e8e8e8',
  roadCentre: '#f7c948',
  kerbRed: '#d93a3a',
  kerbWhite: '#f4f4f4',
  startLine: '#111111',
  panel: 'rgba(12, 16, 24, 0.78)',
  text: '#f2f5f0',
  muted: '#b9c4b2',
  gold: '#f7c948',
  sky: '#1d2b45',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

// Where the best total time is kept between visits (this browser only).
export const BEST_KEY = 'sunset-oval-gp.best';
