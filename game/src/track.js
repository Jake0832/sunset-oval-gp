// Sunset Oval GP — the track. The Sunset Oval is a rounded rectangle: two
// straights joined by two semicircular ends. Its centreline is sampled into
// 720 evenly spaced points, and every question the game asks about the track
// ("is this car on the road?", "how far along is it?", "where is the next
// corner?") is answered from those samples. Nothing here knows about cars.

import { TRACK } from './config.js';

const TWO_PI = Math.PI * 2;

/** Build the sampled centreline. Sample 0 is the start/finish line, in the
 * middle of the top straight, facing right (+x). */
export function buildTrack() {
  const { centreX, centreY, straightHalf, endRadius, samples } = TRACK;
  const topY = centreY - endRadius;
  const bottomY = centreY + endRadius;
  const rightX = centreX + straightHalf;
  const leftX = centreX - straightHalf;

  // The loop as five pieces, walked in driving order: top straight, right
  // semicircle, bottom straight, left semicircle, top straight home.
  const pieces = [
    { kind: 'line', fromX: centreX, fromY: topY, toX: rightX, toY: topY },
    { kind: 'arc', cx: rightX, cy: centreY, r: endRadius, a0: -Math.PI / 2, a1: Math.PI / 2 },
    { kind: 'line', fromX: rightX, fromY: bottomY, toX: leftX, toY: bottomY },
    { kind: 'arc', cx: leftX, cy: centreY, r: endRadius, a0: Math.PI / 2, a1: (3 * Math.PI) / 2 },
    { kind: 'line', fromX: leftX, fromY: topY, toX: centreX, toY: topY },
  ];
  const pieceLength = pieces.map((p) => {
    if (p.kind === 'line') return Math.hypot(p.toX - p.fromX, p.toY - p.fromY);
    return Math.abs(p.a1 - p.a0) * p.r;
  });
  const totalLength = pieceLength.reduce((a, b) => a + b, 0);

  function pointAtDistance(d) {
    let rest = ((d % totalLength) + totalLength) % totalLength;
    for (let i = 0; i < pieces.length; i += 1) {
      if (rest <= pieceLength[i] || i === pieces.length - 1) {
        const p = pieces[i];
        if (p.kind === 'line') {
          const t = pieceLength[i] === 0 ? 0 : rest / pieceLength[i];
          return { x: p.fromX + (p.toX - p.fromX) * t, y: p.fromY + (p.toY - p.fromY) * t };
        }
        const a = p.a0 + (rest / p.r) * Math.sign(p.a1 - p.a0);
        return { x: p.cx + p.r * Math.cos(a), y: p.cy + p.r * Math.sin(a) };
      }
      rest -= pieceLength[i];
    }
    return { x: centreX, y: topY };
  }

  const xs = new Float64Array(samples);
  const ys = new Float64Array(samples);
  for (let i = 0; i < samples; i += 1) {
    const p = pointAtDistance((i / samples) * totalLength);
    xs[i] = p.x;
    ys[i] = p.y;
  }
  // Unit tangents, from the next sample minus the previous one.
  const tx = new Float64Array(samples);
  const ty = new Float64Array(samples);
  for (let i = 0; i < samples; i += 1) {
    const a = xs[(i + 1) % samples] - xs[(i - 1 + samples) % samples];
    const b = ys[(i + 1) % samples] - ys[(i - 1 + samples) % samples];
    const len = Math.hypot(a, b) || 1;
    tx[i] = a / len;
    ty[i] = b / len;
  }
  // How sharply the track turns at each sample: the angle between the
  // tangents a short way ahead and behind. Corners read high, straights ~0.
  const bend = new Float64Array(samples);
  for (let i = 0; i < samples; i += 1) {
    const ahead = (i + 12) % samples;
    const behind = (i - 12 + samples) % samples;
    const cross = tx[behind] * ty[ahead] - ty[behind] * tx[ahead];
    const dot = tx[behind] * tx[ahead] + ty[behind] * ty[ahead];
    bend[i] = Math.abs(Math.atan2(cross, dot));
  }

  return { xs, ys, tx, ty, bend, samples, length: totalLength };
}

/** Squared distance from (x, y) to sample i. */
function dist2(track, i, x, y) {
  const dx = x - track.xs[i];
  const dy = y - track.ys[i];
  return dx * dx + dy * dy;
}

/**
 * Index of the centreline sample nearest (x, y). `hint` is the index found
 * last step: the car cannot have moved far, so search a window around it and
 * only scan the whole loop when the window finds nothing close.
 */
export function nearestIndex(track, x, y, hint) {
  const n = track.samples;
  if (hint === undefined || hint === null) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < n; i += 1) {
      const d = dist2(track, i, x, y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }
  const window = 48;
  let best = hint;
  let bestD = dist2(track, hint, x, y);
  for (let k = -window; k <= window; k += 1) {
    const i = (hint + k + n) % n;
    const d = dist2(track, i, x, y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  // If the window's best is still far away, the car teleported or the hint
  // went stale: fall back to a full scan.
  if (bestD > 120 * 120) return nearestIndex(track, x, y, null);
  return best;
}

/** Distance from (x, y) to the centreline, in world units. */
export function distanceToCentre(track, x, y, hint) {
  const i = nearestIndex(track, x, y, hint);
  return Math.sqrt(dist2(track, i, x, y));
}

/** True when (x, y) is on the road surface. */
export function isOnTrack(track, x, y, hint) {
  return distanceToCentre(track, x, y, hint) <= TRACK.roadHalfWidth;
}

/**
 * Signed sideways distance from the centreline at sample i: positive is to
 * the car's left of the driving direction, negative to the right.
 */
export function lateralOffset(track, i, x, y) {
  const dx = x - track.xs[i];
  const dy = y - track.ys[i];
  return dx * -track.ty[i] + dy * track.tx[i];
}

/** Interpolated centreline point `ahead` samples past index i. */
export function pointAhead(track, i, ahead) {
  const n = track.samples;
  const f = ((i + ahead) % n + n) % n;
  const lo = Math.floor(f);
  const hi = (lo + 1) % n;
  const t = f - lo;
  return {
    x: track.xs[lo] + (track.xs[hi] - track.xs[lo]) * t,
    y: track.ys[lo] + (track.ys[hi] - track.ys[lo]) * t,
    tx: track.tx[lo],
    ty: track.ty[lo],
  };
}

/** How far along the loop sample i is, in world units. */
export function distanceAlong(track, i) {
  return (i / track.samples) * track.length;
}

/**
 * Advance an unwrapped progress counter past a newly found sample index.
 * Returns the new total progress in samples, handling the wrap from the last
 * sample back to sample 0 as one more lap of progress, not a jump backwards.
 */
export function advanceProgress(previousTotal, newIndex, samples) {
  const previousIndex = ((previousTotal % samples) + samples) % samples;
  let delta = newIndex - previousIndex;
  if (delta > samples / 2) delta -= samples;
  if (delta < -samples / 2) delta += samples;
  return previousTotal + delta;
}
