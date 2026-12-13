// Keyboard and mouse input. Movement keys feed a continuous vector so
// the cartographer slides along walls; discrete actions (chalk, pause,
// restart, level choice) are queued as named events for main.js, and
// mouse clicks are reported in canvas pixels for hit-testing there.

export function createInput(canvas) {
  const held = new Set();
  const queue = [];
  const clicks = [];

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
    if (event.code === 'KeyF') queue.push('flare');
    if (event.code === 'KeyT') queue.push('thread');
    if (event.code === 'KeyN') queue.push('compass');
    if (event.code === 'KeyX') queue.push('freeze');
    if (event.code === 'KeyP' || event.code === 'Escape') queue.push('pause');
    if (event.code === 'KeyR') queue.push('restart');
    if (event.code === 'Enter' || event.code === 'Space') queue.push('confirm');
    if (event.code.startsWith('Digit')) {
      const n = Number(event.code.slice(5));
      if (n >= 1 && n <= 9) queue.push(`level:${n - 1}`);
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
  };
}
