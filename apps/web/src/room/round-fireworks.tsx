import { useEffect, useRef, type RefObject } from 'react';
import type { FireworkCue } from './round-audio.js';

const palettes = [
  ['#ffd163', '#fff5cb'], ['#ff436c', '#ffc580'], ['#56ccff', '#bd98ff'],
  ['#ad72ff', '#ff96db'], ['#4fffc3', '#f8eb92'],
] as const;

function shell(side: number, born: number, audible = false) {
  const style = Math.random();
  const ring = style < .21;
  const willow = style > .71;
  const colors = palettes[Math.floor(Math.random() * palettes.length)]!;
  const radius = .11 + Math.random() * .19;
  const stars = Array.from({ length: willow ? 78 : 124 }, (_, i) => {
    const angle = i * 2.4 + Math.random() * .1;
    // Project a spherical shell (or a narrow ring) and a second, smaller heart.
    const depth = Math.random();
    const speed = radius * (i < 28 ? .45 : ring ? 1 : Math.sqrt(1 - depth * depth)) * (.88 + Math.random() * .24);
    return { dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed,
      life: (willow ? 1.65 : .86) + Math.random() * .89, color: willow ? '#ffd284' : colors[i < 28 ? 1 : 0], phase: angle };
  });
  return { born, stars, audible, willow, x: .5 + side * (.15 + Math.random() * .28), y: .1 + Math.random() * .44,
    drift: side * (.06 + Math.random() * .1), color: willow ? '#ffb33a' : colors[0] };
}

function drawShell(ctx: CanvasRenderingContext2D, burst: ReturnType<typeof shell>, time: number, aspect: number) {
  const age = time - burst.born;
  const x = burst.x * aspect;
  const y = burst.y;
  function glow(cx: number, cy: number, size: number, color: string, alpha: number) {
    const light = ctx.createRadialGradient(cx, cy, 0, cx, cy, size);
    light.addColorStop(0, color); light.addColorStop(1, 'transparent');
    ctx.fillStyle = light; ctx.globalAlpha = alpha;
    ctx.fillRect(cx - size, cy - size, size * 2, size * 2);
  }
  if (age < 0) {
    for (let i = 0; i < 32; i++) {
      const t = -age + i * .009;
      const cx = x - burst.drift * t;
      const cy = y + (1.05 - y) * t * (.45 + .55 * t);
      if (!i) glow(cx, cy, .025, '#ffb440', .95);
      ctx.globalAlpha = (1 - i / 32) ** 2;
      ctx.fillStyle = i < 5 ? '#ffffdc' : '#ffc056';
      ctx.fillRect(cx + Math.sin(i * 42) * i * .00025, cy, .003, .009);
    }
    return;
  }
  glow(x, y, .3, burst.color, .3 * Math.exp(-age * 2));
  glow(x, y, .105, '#fffbdc', Math.exp(-age * 12));
  for (const star of burst.stars) {
    if (age >= star.life) continue;
    const fade = 1 - age / star.life;
    const sparkle = age < .5 ? 1 : .65 + .35 * Math.sin(star.phase + age * 26);
    // Air drag slows the radial motion while gravity bends the spent trails down.
    const tail = burst.willow ? 18 : 10;
    for (let i = 0; i < tail; i++) {
      const t = age - i * .021;
      if (t < 0) break;
      const distance = 1 - Math.exp(-(burst.willow ? 2.15 : 3.2) * t);
      const cx = x + star.dx * distance;
      const cy = y + star.dy * distance + (burst.willow ? .093 : .076) * t * t;
      ctx.globalAlpha = Math.sqrt(fade) * sparkle * (1 - i / tail);
      ctx.fillStyle = star.color;
      if (!i) {
        ctx.globalAlpha *= .23;
        ctx.fillRect(cx - .005, cy - .005, .012, .012);
        ctx.globalAlpha = Math.sqrt(fade) * sparkle;
        ctx.fillRect(cx - .002, cy - .002, .006, .006);
        ctx.fillStyle = '#fffde6';
      }
      ctx.fillRect(cx, cy, .0036, .0038);
    }
  }
}

export function NewYearSky({ cue }: { cue: RefObject<FireworkCue | null> | undefined }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let last = 0;
    let time = 0;
    let next = .15;
    const skyline = Array.from({ length: 84 }, (_, i) => ({
      x: i / 84, height: .016 + Math.random() ** 2 * .082, lights: Math.floor(Math.random() * 65536),
    }));
    const sky = Array.from({ length: 175 }, () => ({
      x: Math.random(), y: Math.random() * .86, size: .0008 + Math.random() * .002,
      phase: Math.random() * 6.28, speed: .5 + Math.random() * 2,
    }));
    const bursts = [shell(1, -.56), shell(-1, -.25)];
    function paint(now: number) {
      if (!canvas || !ctx) return;
      if (!motion.matches) frame = requestAnimationFrame(paint);
      if (now && now - last < 1000 / 40) return;
      const previous = time;
      time += Math.min(.05, (now - last) / 1000);
      last = now;
      if (time >= next) {
        // Only score the opening salvo. Later bursts stay ambient during the host's introduction.
        const rocket = shell(Math.random() < .5 ? 1 : -1, time + .9, time < 3.2);
        if (rocket.audible) cue?.current?.('launch', rocket.x);
        bursts.push(rocket);
        // Short volleys interspersed with quieter gaps, with no repeating sequence.
        next = time + (bursts.length < 6 && Math.random() < .32 ? .14 : .45 + Math.random() * .74);
      }
      while (bursts.length && time - bursts[0]!.born >= 2.55) bursts.shift();
      const { width, height } = canvas;
      ctx.setTransform(height, 0, 0, height, 0, 0);
      ctx.clearRect(0, 0, width / height, 1);
      const aspect = width / height;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = '#ffeece';
      for (const star of sky) {
        ctx.globalAlpha = .38 + .29 * Math.sin(star.phase + time * star.speed);
        ctx.fillRect(star.x * aspect, star.y, star.size, star.size);
      }
      for (const burst of bursts) {
        if (burst.audible && previous < burst.born && time >= burst.born) cue?.current?.('burst', burst.x);
        drawShell(ctx, burst, time, aspect);
        const age = time - burst.born;
        if (age < 0) continue;
        ctx.fillStyle = burst.color;
        for (let j = 0; j < 42; j++) {
          ctx.globalAlpha = .46 * Math.exp(-age * 1.65) * (1 - j / 42);
          const ripple = Math.sin(j * 74 + time * 3) * .026;
          ctx.fillRect(burst.x * aspect + ripple - .026, .895 + j * .0025, .012 + .06 * Math.sin(j * 47) ** 2, .002);
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      for (const block of skyline) {
        const left = block.x * aspect;
        ctx.fillStyle = '#03071a';
        ctx.fillRect(left, .891 - block.height, aspect / 84 + .001, block.height);
        ctx.fillStyle = '#f9c372a0';
        for (let j = 0; j < 16 && j * .004 < block.height - .004; j++) {
          if (block.lights & (1 << j)) ctx.fillRect(left + (.003 + (j % 2) * .005) * aspect, .886 - j * .004, .0025, .002);
        }
      }
    }
    function refresh() {
      if (!canvas) return;
      cancelAnimationFrame(frame);
      // At most 2560 drawn pixels across: sharp enough on a 4K TV (owner, 17 Dec 2026), bounded for slower screens.
      const scale = Math.min(devicePixelRatio, 2560 / Math.max(1, canvas.clientWidth));
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
      last = 0;
      paint(0);
    }
    const observer = new ResizeObserver(refresh);
    observer.observe(canvas);
    motion.addEventListener('change', refresh);
    return () => { observer.disconnect(); motion.removeEventListener('change', refresh); cancelAnimationFrame(frame); };
  }, [cue]);
  return <canvas className="round-scene" ref={ref} />;
}
