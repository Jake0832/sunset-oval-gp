// Sunset Oval GP — input. One job: turn keys, clicks and taps into a small
// plain object the game loop reads every step. Nothing here knows about the
// track, the cars or the screen being shown.

/** The keys we listen to, so the page never scrolls while you race. */
const HANDLED = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ',
  'w', 'a', 's', 'd', 'W', 'A', 'S', 'D',
  'Enter', 'r', 'R', 'p', 'P',
]);

export function createInput(canvas) {
  const keys = new Set();
  // The most recent click/tap in logical field coordinates, or null.
  // The loop consumes it (reads it, then clears it) so one click is one press.
  let click = null;
  let clickCount = 0;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function onKeyDown(event) {
    if (HANDLED.has(event.key)) event.preventDefault();
    keys.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  }

  function onKeyUp(event) {
    keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  }

  function onPointerDown(event) {
    click = toLogical(event);
    clickCount += 1;
  }

  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    // Steering: -1 is left, +1 is right, 0 is straight.
    steer() {
      const left = keys.has('ArrowLeft') || keys.has('a');
      const right = keys.has('ArrowRight') || keys.has('d');
      if (left && !right) return -1;
      if (right && !left) return 1;
      return 0;
    },
    // Throttle: true while Up or W is held.
    throttle() {
      return keys.has('ArrowUp') || keys.has('w');
    },
    // Brake: true while Down or S is held.
    brake() {
      return keys.has('ArrowDown') || keys.has('s');
    },
    // True once for the step after Enter or Space is pressed.
    confirmPressed() {
      if (keys.has('Enter') || keys.has(' ')) {
        keys.delete('Enter');
        keys.delete(' ');
        return true;
      }
      return false;
    },
    // True once for the step after R is pressed.
    restartPressed() {
      if (keys.has('r')) {
        keys.delete('r');
        return true;
      }
      return false;
    },
    // True once for the step after P is pressed.
    pausePressed() {
      if (keys.has('p')) {
        keys.delete('p');
        return true;
      }
      return false;
    },
    // The latest click, consumed on read.
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    clicks() {
      return clickCount;
    },
  };
}
