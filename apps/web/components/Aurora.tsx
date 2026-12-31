'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Draw only the backdrop. Pointer locations live for the duration of the fading light.
export function Aurora({ light, paused }: { light: boolean; paused: boolean }) {
  const [mounted, setMounted] = useState(false);
  const surface = useRef<HTMLCanvasElement>(null);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const canvas = surface.current,
      ctx = canvas?.getContext('2d', { alpha: true });
    if (!canvas || !ctx) return;
    let w = 1,
      h = 1,
      frame = 0,
      last = 0,
      time = 0,
      moved = 0;
    const mouse = { x: 0, y: 0 },
      trail = Array.from({ length: 9 }, () => ({ x: 0, y: 0 }));
    let strength = 0;
    let wave: Path2D[] = [];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const sparks = Array.from({ length: 138 }, (_, i) => ({
      x: ((i * 997 + 189) % 1451) / 1451,
      y: ((i * i * 73 + 33 * i + 77) % 1139) / 1139,
      r: i % 19 === 2 ? 1.45 : i % 4 === 0 ? 0.9 : 0.53,
    }));
    const color = light ? '4,166,75' : '39,247,123';
    function resize() {
      if (!canvas || !ctx) return;
      w = innerWidth;
      h = innerHeight;
      const scale = Math.min(devicePixelRatio || 1, 1.6, Math.sqrt(3400000 / (w * h)));
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      wave = [];
      // A bank of flowing lines on each edge, with a quiet region behind the title.
      for (let s = 0; s < 2; s++) {
        for (let j = 0; j < 44; j++) {
          const t = j / 43,
            path = new Path2D(),
            y = h * (s ? 0.33 : 0.44);
          const dx = w < 740 ? 0.68 : 0.49;
          path.moveTo(-w * 0.06, y + h * (0.2 * t - 0.085));
          path.bezierCurveTo(
            w * 0.105,
            y + h * (-0.33 + 0.44 * t),
            w * 0.16,
            y + h * (0.44 - 0.19 * t),
            w * dx,
            y + h * (0.27 + 0.07 * t)
          );
          wave.push(path);
        }
      }
      draw();
    }
    function glow(x: number, y: number, r: number, opacity: number) {
      if (!ctx || opacity < 0.002) return;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(' + color + ',' + opacity + ')');
      g.addColorStop(0.4, 'rgba(' + color + ',' + opacity * 0.44 + ')');
      g.addColorStop(1, 'rgba(' + color + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    function draw() {
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      const size = Math.min(Math.max(360, w * 0.32), 660);
      glow(w * 0.02, h * 0.49, size, light ? 0.075 : 0.112);
      glow(w * 0.97, h * 0.36, size, light ? 0.095 : 0.13);
      glow(w * 0.52, h * 0.88, size * 0.93, light ? 0.047 : 0.056);
      const power = light ? 0.65 : 1;
      for (let side = 0; side < 2; side++) {
        ctx.save();
        if (side) {
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
        }
        const fade = ctx.createLinearGradient(0, 0, w * 0.42, 0);
        fade.addColorStop(0, 'rgba(' + color + ',.95)');
        fade.addColorStop(0.32, 'rgba(' + color + ',.57)');
        fade.addColorStop(0.9, 'rgba(' + color + ',.02)');
        fade.addColorStop(1, 'rgba(' + color + ',0)');
        ctx.strokeStyle = fade;
        let diff = 0;
        for (let j = 0; j < 44; j++) {
          const t = j / 43;
          const pos =
            Math.sin(time * 0.68 + side * 3 + t * 3) * h * 0.034 +
            Math.cos(t * 6 + time * 0.45) * h * 0.009;
          ctx.translate(0, pos - diff);
          diff = pos;
          ctx.globalAlpha = (0.09 + 0.32 * Math.pow(Math.sin(t * Math.PI), 4)) * power;
          ctx.lineWidth = j % 9 === 4 ? 1.04 : 0.62;
          ctx.stroke(wave[side * 44 + j]);
        }
        ctx.restore();
      }
      ctx.fillStyle = 'rgb(' + color + ')';
      for (let i = 0; i < sparks.length; i++) {
        const p = sparks[i],
          x = p.x * w;
        const alpha = (0.36 + 0.19 * Math.sin(time * 0.8 + i)) * (0.19 + Math.abs(p.x - 0.5) * 1.55);
        ctx.globalAlpha = alpha * power;
        const y = p.y * h + Math.sin(time * 0.38 + i * 3) * 8;
        ctx.beginPath();
        ctx.arc(x, y, p.r, 0, Math.PI * 2);
        ctx.fill();
        if (p.r > 1) {
          ctx.fillRect(x - 4, y - 0.3, 8, 0.6);
          ctx.fillRect(x - 0.3, y - 4, 0.6, 8);
        }
      }
      ctx.globalAlpha = 1;
      if (strength > 0.005) {
        const radius = Math.min(224, Math.max(128, w * 0.153));
        glow(trail[0].x, trail[0].y, radius, strength * (light ? 0.45 : 0.29));
        for (let i = trail.length - 1; i >= 0; i -= 2) {
          const p = trail[i];
          glow(p.x, p.y, 77 - 4 * i, strength * (1 - i / 10) * (light ? 0.117 : 0.083));
        }
      }
    }
    function tick(now: number) {
      if (document.hidden || paused || reduced.matches) return;
      const dt = now - last;
      if (dt >= (strength > 0.05 ? 16 : 44)) {
        const elapsed = Math.min(dt, 60);
        time += elapsed * 0.001;
        last = now;
        strength +=
          (Number(now - moved < 680 && moved > 0) - strength) *
          (1 - Math.exp(-elapsed / (now - moved < 680 ? 65 : 390)));
        let prev = mouse;
        for (const p of trail) {
          const ease = 1 - Math.exp(-elapsed / 38);
          p.x += (prev.x - p.x) * ease;
          p.y += (prev.y - p.y) * ease;
          prev = p;
        }
        draw();
      }
      frame = requestAnimationFrame(tick);
    }
    function move(e: PointerEvent) {
      if (e.pointerType === 'touch' || paused || reduced.matches) return;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      moved = performance.now();
      if (strength < 0.01)
        for (const p of trail) {
          p.x = mouse.x;
          p.y = mouse.y;
        }
    }
    function leave() {
      moved = 0;
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (!document.hidden && !paused && !reduced.matches) frame = requestAnimationFrame(tick);
    }
    resize();
    sync();
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', sync);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [mounted, light, paused]);
  return mounted
    ? createPortal(<canvas aria-hidden className="aurora" ref={surface} />, document.body)
    : null;
}
