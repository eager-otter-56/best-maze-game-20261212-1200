// Keyboard and mouse input. Movement keys feed a continuous vector so
// the chip slides along traces; discrete actions (probe, mark, pause,
// restart, board choice) are queued as named events for main.js, and
// mouse clicks/hover are reported in canvas pixels for hit-testing.

export function createInput(canvas) {
  const held = new Set();
  const queue = [];
  const clicks = [];
  const mouse = { x: -1, y: -1, inside: false };

  const MOVE_KEYS = {
    KeyW: [0, -1], ArrowUp: [0, -1],
    KeyS: [0, 1], ArrowDown: [0, 1],
    KeyA: [-1, 0], ArrowLeft: [-1, 0],
    KeyD: [1, 0], ArrowRight: [1, 0],
  };

  window.addEventListener('keydown', (event) => {
    if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'KeyC') queue.push('chalk');
    if (event.code === 'KeyP' || event.code === 'Escape') queue.push('pause');
    if (event.code === 'KeyR') queue.push('restart');
    if (event.code === 'Enter') queue.push('confirm');
    if (event.code === 'Space') queue.push('probe');
    if (event.code.startsWith('Digit')) {
      const n = Number(event.code.slice(5));
      if (n >= 1 && n <= 5) queue.push(`level:${n - 1}`);
    }
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  canvas.addEventListener('mousedown', (event) => {
    const point = toCanvas(event);
    clicks.push({ ...point, button: event.button });
  });
  canvas.addEventListener('mousemove', (event) => {
    const point = toCanvas(event);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.inside = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    // Current movement intent: vector plus dash modifier.
    movement() {
      let moveX = 0;
      let moveY = 0;
      for (const code of held) {
        const dir = MOVE_KEYS[code];
        if (dir) {
          moveX += dir[0];
          moveY += dir[1];
        }
      }
      return {
        moveX,
        moveY,
        dash: held.has('ShiftLeft') || held.has('ShiftRight'),
      };
    },
    drainEvents() {
      return queue.splice(0, queue.length);
    },
    drainClicks() {
      return clicks.splice(0, clicks.length);
    },
    mouse,
  };
}
