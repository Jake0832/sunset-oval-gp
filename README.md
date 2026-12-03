# Sunset Oval GP

A complete, original top-down 2D racing game that plays offline in a desktop
browser from static files. No network, no libraries, just canvas and vanilla
JavaScript.

Race 3 laps around the Sunset Oval against two AI rivals. Corners reward
braking early: carry too much speed into a hairpin and you slide wide onto
the grass, where the car bogs down. Cross the checkered start/finish line
after lap 3 to see your total time and position, then race again.

## How to play

- **Arrow keys / WASD** — Up/W accelerates, Down/S brakes and reverses,
  Left/Right (A/D) steers. Steering is sharper at low speed and the car
  drifts when you turn hard at full speed.
- **Mouse** — Click the big START / RACE AGAIN button, or press Enter.
- **R** — Restart the race at any time.
- **P** — Pause.

## Screens

Title screen, a 3-2-1-GO countdown, the race itself with a HUD showing
LAP x/3, SPEED in km/h, TIME and POSITION, and a finish screen with your
total time and best time. Screenshot modes: `?shot=start` (title),
`?shot=play` (mid-race, lap 2), `?shot=end` (finish screen).

## Run it

Serve `game/` with any static server and open `game/index.html`, for
example:

```
cd game && python3 -m http.server 8080
```

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored `vendor/makefun-game.ts` library.

## License

MIT — see LICENSE.
