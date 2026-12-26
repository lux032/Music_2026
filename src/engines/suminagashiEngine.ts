import type { SuminagashiController, SuminagashiEngineOptions } from './contracts';

const TAU = Math.PI * 2;
const PAPER = '#F2F4F7';
const MAX_DROPS = 16;
const MAX_POINTS = 384;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));
type Contour = { points: number[]; color: string; path?: Path2D };
type Transform = (points: number[], i: number) => void;

// Keep the closing edge as well as the interior edges sampled. Use a second
// buffer only when a stretched polygon actually needs new vertices.
function refine(ring: Contour, spacing: number) {
  const p = ring.points;
  let spare = MAX_POINTS - p.length / 2;
  if (!spare) return;
  let result: number[] | undefined;
  for (let i = 0; i < p.length && spare; i += 2) {
    const j = (i + 2) % p.length;
    const dx = p[j] - p[i], dy = p[j + 1] - p[i + 1];
    const length2 = dx * dx + dy * dy;
    if (length2 > spacing * spacing) {
      result ??= p.slice(0, i);
      result.push(p[i], p[i + 1]);
      // Repeated bisection, at most three levels per pass.
      let pieces = 2;
      while (pieces < 8 && length2 > (spacing * pieces) ** 2) pieces *= 2;
      pieces = Math.min(pieces, spare + 1);
      for (let k = 1; k < pieces; k++) {
        result.push(p[i] + dx * k / pieces, p[i + 1] + dy * k / pieces);
      }
      spare -= pieces - 1;
      if (!spare) result.push(...p.slice(i + 2));
    } else result?.push(p[i], p[i + 1]);
  }
  if (result) ring.points = result;
}

export function createSuminagashiEngine(options: SuminagashiEngineOptions): SuminagashiController {
  const { canvas, seeds, reducedMotion, onFlowMetric } = options;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable');
  const ctx = context;
  const drops: Contour[][] = [];
  let width = 0, height = 0, dpr = 1, span = 1;
  let disposed = false, frame = 0, lastFrame = 0, lastMetric = 0;
  let slowFrames = 0, throttled = false;
  let velocity = 0, split = 0, target = 0;
  let fan = 0, spin = 0, pivotX = 0.5, pivotY = 0.5;
  let pointer: { id: number; x: number; y: number; toX: number; toY: number } | undefined;

  function transform(move: Transform, subdivide = true) {
    for (const drop of drops) {
      for (const contour of drop) {
        contour.path = undefined;
        const p = contour.points;
        for (let i = 0; i < p.length; i += 2) move(p, i);
        if (subdivide) refine(contour, Math.max(3, span / 120));
      }
    }
  }

  function pour(color: string, radius: number, x: number, y: number) {
    if (drops.length >= MAX_DROPS) drops.shift();
    // r'² = r² + R² preserves the area between any two material circles.
    transform((p, i) => {
      const dx = p[i] - x, dy = p[i + 1] - y;
      const dist2 = dx * dx + dy * dy;
      if (dist2 < 1e-10) {
        p[i] = x + radius;
        p[i + 1] = y;
        return;
      }
      const scale = Math.sqrt(1 + radius * radius / dist2);
      p[i] = x + dx * scale;
      p[i + 1] = y + dy * scale;
    });
    const count = clamp(Math.ceil(TAU * radius / 5), 64, 220);
    const rings = [1, 0.968, 0.91, 0.72, 0.675, 0.62, 0.37, 0.34].map((r, band) => {
      const points: number[] = [];
      for (let k = 0; k < count; k++) {
        const a = TAU * k / count;
        const offset = (1 - r) * radius;
        points.push(x + radius * r * Math.cos(a) + offset * 0.23,
          y + radius * r * Math.sin(a) - offset * 0.14);
      }
      return { points, color: band % 2 ? PAPER : color };
    });
    drops.push(rings);
  }

  function twist(x: number, y: number, strength: number) {
    const size = (span * 0.34) ** 2;
    transform((p, i) => {
      const dx = p[i] - x, dy = p[i + 1] - y;
      const angle = strength * Math.exp(-(dx * dx + dy * dy) / size);
      const c = Math.cos(angle), s = Math.sin(angle);
      p[i] = x + c * dx - s * dy;
      p[i + 1] = y + s * dx + c * dy;
    });
  }

  function wave(strength: number) {
    transform((p, i) => {
      p[i] += strength * span * 0.063 * Math.sin(11 * p[i + 1] / span);
      p[i + 1] += strength * span * 0.036 * Math.cos(9 * p[i] / span);
    });
  }

  function drag() {
    if (!pointer) return;
    const { x, y, toX, toY } = pointer;
    const dx = toX - x, dy = toY - y;
    const distance = Math.hypot(dx, dy);
    if (distance < 0.1) return;
    const ux = dx / distance, uy = dy / distance;
    const reach = span * 0.14;
    // A comb of five tines. Fall off across the stroke and past both ends.
    transform((p, i) => {
      const a = p[i] - x, b = p[i + 1] - y;
      const across = Math.abs(a * uy - b * ux) / reach;
      if (across > 1.6) return;
      const along = a * ux + b * uy;
      const tail = Math.max(0, -along, along - distance) / reach;
      const tine = Math.abs(across - Math.min(2, Math.round(across * 3)) / 3);
      const pull = Math.exp(-2 * across * across - 2 * tail * tail) * (0.35 + 0.64 * Math.exp(-13 * tine));
      p[i] += dx * pull;
      p[i + 1] += dy * pull;
    });
    pointer.x = toX;
    pointer.y = toY;
    velocity = Math.max(velocity, Math.min(1, distance * 5 / span));
  }

  function draw(time: number) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    const drift = reducedMotion ? 0 : Math.sin(time * 0.00055) * 0.013;
    ctx.transform(1, drift, -drift, 1, drift * height / 2, -drift * width / 2);
    for (const drop of drops) {
      for (const contour of drop) {
        // Reuse the geometry during idle drift and score transitions.
        if (!contour.path) {
          const p = contour.points;
          const path = new Path2D();
          path.moveTo(p[0], p[1]);
          for (let i = 2; i < p.length; i += 2) path.lineTo(p[i], p[i + 1]);
          path.closePath();
          contour.path = path;
        }
        ctx.fillStyle = contour.color;
        ctx.fill(contour.path);
      }
    }
    // The two scores share a centre at the tie. Separate them reversibly,
    // without repeatedly deforming the underlying simulation on scrubbing.
    const anchorX = clamp(width * (seeds[0]?.xNorm ?? 0.5), span * 0.44, width - span * 0.44);
    const anchorY = clamp(height * (seeds[0]?.yNorm ?? 0.5), span * 0.28, height - span * 0.28);
    for (const side of [-1, 1]) {
      ctx.strokeStyle = side < 0 ? '#183D78' : '#D9574B';
      const cx = anchorX + side * span * (0.032 + split * 0.126);
      const cy = anchorY - side * span * 0.023;
      for (let j = 0; j < 3; j++) {
        ctx.lineWidth = span * (j === 0 ? 0.009 : 0.0025);
        ctx.beginPath();
        ctx.ellipse(cx, cy, span * (0.216 - 0.012 * j), span * (0.186 - 0.012 * j), side * 0.38, 0, TAU);
        ctx.stroke();
      }
      if (side < 0 && split > 0) {
        ctx.globalAlpha = split;
        ctx.beginPath();
        ctx.ellipse(cx, cy, span * (0.216 + split * 0.05), span * (0.186 + split * 0.05), -0.38, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  function animate(time: number) {
    if (disposed) return;
    frame = requestAnimationFrame(animate);
    const elapsed = lastFrame ? time - lastFrame : 16.67;
    if (elapsed < (throttled ? 32 : 15)) return;
    lastFrame = time;
    if (!throttled) {
      slowFrames = elapsed > 20 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames >= 6) throttled = true;
    }
    drag();
    // Integrate the remaining impulse independently of the display refresh rate.
    // Stop invalidating cached paths once the displacement becomes subpixel.
    const decay = Math.exp(-elapsed / 155);
    if (fan) {
      const remaining = Math.abs(fan) > 0.003 ? fan * decay : 0;
      wave(fan - remaining);
      fan = remaining;
    }
    if (spin) {
      const remaining = Math.abs(spin) > 0.003 ? spin * decay : 0;
      twist(width * pivotX, height * pivotY, spin - remaining);
      spin = remaining;
    }
    split += (target - split) * (1 - Math.exp(-elapsed / 190));
    if (Math.abs(target - split) < 0.001) split = target;
    draw(time);
    velocity *= Math.exp(-elapsed / 550);
    if (time - lastMetric >= 100) {
      lastMetric = time;
      onFlowMetric?.(velocity, drops.length);
    }
  }

  function changed(energy: number) {
    velocity = reducedMotion ? 0 : Math.max(velocity, Math.min(1, Math.abs(energy)));
    if (reducedMotion) split = target;
    draw(reducedMotion ? 0 : performance.now());
    onFlowMetric?.(velocity, drops.length);
  }

  function resetBasin() {
    if (disposed) return;
    drops.length = 0;
    velocity = fan = spin = 0;
    split = target = 0;
    const initial = seeds.slice(0, MAX_DROPS);
    const max = Math.max(1, ...initial.map(s => s.weight));
    initial.forEach(({ weight, color, xNorm, yNorm }) => {
      pour(color, span * (0.11 + 0.24 * Math.sqrt(clamp(weight / max, 0, 1))),
        width * xNorm, height * yNorm);
    });
    twist(width * 0.47, height * 0.52, 1.8);
    wave(0.85);
    changed(0);
  }

  function resize() {
    if (disposed) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width || canvas.clientWidth);
    const h = Math.max(1, rect.height || canvas.clientHeight);
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    if (width === w && height === h && ratio === dpr) return;
    const first = !width;
    if (!first) transform((p, i) => {
      p[i] *= w / width;
      p[i + 1] *= h / height;
    }, false);
    width = w;
    height = h;
    span = Math.min(w, h);
    dpr = ratio;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    // Without CSS sizing the new backing resolution becomes the next layout
    // size and ResizeObserver would otherwise multiply it by DPR on every pass.
    if (ratio > 1) {
      if (canvas.clientWidth === canvas.width) canvas.style.width = w + 'px';
      if (canvas.clientHeight === canvas.height) canvas.style.height = h + 'px';
    }
    if (first) resetBasin();
    else changed(0);
  }

  // Preserve the host's pan-y / drawing-mode switch on mobile.
  const previousWidth = canvas.style.width, previousHeight = canvas.style.height;
  const previousAction = canvas.style.touchAction;
  if (getComputedStyle(canvas).touchAction === 'auto') canvas.style.touchAction = 'none';
  function down(event: PointerEvent) {
    if (pointer || event.button !== 0) return;
    if (event.pointerType === 'touch' && getComputedStyle(canvas).touchAction === 'pan-y') return;
    const { left, top } = canvas.getBoundingClientRect();
    const x = event.clientX - left, y = event.clientY - top;
    pointer = { id: event.pointerId, x, y, toX: x, toY: y };
    if (event.isTrusted) canvas.setPointerCapture?.(event.pointerId);
  }
  function move(event: PointerEvent) {
    if (!pointer || event.pointerId !== pointer.id) return;
    const rect = canvas.getBoundingClientRect();
    pointer.toX = event.clientX - rect.left;
    pointer.toY = event.clientY - rect.top;
    if (reducedMotion) {
      drag();
      changed(0);
    }
  }
  function up(event: PointerEvent) {
    if (pointer?.id !== event.pointerId) return;
    drag();
    pointer = undefined;
  }
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('lostpointercapture', up);
  window.addEventListener('resize', resize);
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(resize);
  observer?.observe(canvas);
  resize();
  if (!reducedMotion) frame = requestAnimationFrame(animate);

  return {
    dropInk(color, radius = span * 0.13, xNorm = 0.5, yNorm = 0.5) {
      if (disposed) return;
      pour(color, clamp(radius, 1, span), width * clamp(xNorm, 0, 1), height * clamp(yNorm, 0, 1));
      changed(0.75);
    },
    fanWave(strength = 1) {
      if (disposed) return;
      const amount = clamp(strength, -3, 3);
      if (reducedMotion) wave(amount);
      else fan = clamp(fan + amount, -3, 3);
      changed(strength);
    },
    swirlVortex(xNorm = 0.5, yNorm = 0.5, strength = 2.4) {
      if (disposed) return;
      pivotX = clamp(xNorm, 0, 1);
      pivotY = clamp(yNorm, 0, 1);
      if (reducedMotion) twist(width * pivotX, height * pivotY, clamp(strength, -8, 8));
      else spin = clamp(spin + strength, -8, 8);
      changed(strength);
    },
    setOverturnSplit(overtaken) {
      if (disposed) return;
      target = Number(overtaken);
      changed(0.4);
    },
    resetBasin,
    resize,
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('lostpointercapture', up);
      if (pointer && canvas.hasPointerCapture?.(pointer.id)) canvas.releasePointerCapture(pointer.id);
      pointer = undefined;
      canvas.style.touchAction = previousAction;
      canvas.style.width = previousWidth;
      canvas.style.height = previousHeight;
      drops.length = 0;
    },
  };
}
