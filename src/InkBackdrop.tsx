import { useEffect, useRef } from 'react';

/** A mirrored, slowly changing ink shape drawn directly in the browser. */
export function InkBackdrop({ landing = false }: { landing?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    // Draw at a modest resolution for the soft edges and scale to the panel.
    const width = landing ? 720 : 480;
    const height = landing ? 520 : 320;
    canvas.width = width;
    canvas.height = height;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let previous = 0;
    let phase = 0;

    function draw(time: number) {
      if (!ctx) return;
      if (previous && time - previous < 33 && !reduced.matches) {
        frame = requestAnimationFrame(draw);
        return;
      }
      if (previous) phase += Math.min(80, time - previous) * (landing ? 0.0008 : 0.00045);
      previous = time;
      const paper = ctx.createLinearGradient(0, 0, width, height);
      paper.addColorStop(0, '#f5edda');
      paper.addColorStop(.55, '#f1e7cf');
      paper.addColorStop(1, '#e9dcc1');
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, width, height);

      const center = width * (landing ? .5 : .51);
      const inkWidth = (y: number, layer: number) => {
        const t = y / height;
        const slow = phase;
        const lobes = .5 + .24 * Math.sin(t * 13 - slow * 1.2)
          + .17 * Math.sin(t * 24 + slow * .85)
          + .09 * Math.cos(t * 37 - slow * .6);
        const taper = .78 + .22 * Math.cos(t * 7 - slow * .5);
        return Math.max(3, (22 + lobes * 105) * taper * (1 - layer * .17) * (landing ? 2.8 : 1));
      };
      const shape = (layer: number) => {
        ctx.beginPath();
        ctx.moveTo(center - inkWidth(-20, layer), -20);
        for (let y = -16; y <= height + 20; y += 4) {
          ctx.lineTo(center - inkWidth(y, layer), y);
        }
        for (let y = height + 20; y >= -20; y -= 4) {
          ctx.lineTo(center + inkWidth(y, layer), y);
        }
        ctx.closePath();
      };
      const layers = [
        { blur: landing ? 22 : 11, color: '#749c73', alpha: .78 },
        { blur: landing ? 16 : 7, color: '#37694e', alpha: .9 },
        { blur: landing ? 12 : 6, color: '#174638', alpha: .94 },
        { blur: landing ? 10 : 5, color: '#102e26', alpha: .9 }
      ];
      layers.forEach((layer, i) => {
        ctx.save();
        ctx.filter = `blur(${layer.blur}px)`;
        ctx.globalAlpha = layer.alpha;
        ctx.fillStyle = layer.color;
        shape(i);
        ctx.fill();
        ctx.restore();
      });

      // Paired pools of light give the ink its mirrored, liquid appearance.
      for (let i = 0; i < 6; i++) {
        const y = (i * (height / 5) + 20 + Math.sin(phase * .7 + i) * 14);
        const offset = 22 + 9 * Math.sin(phase + i * 1.7);
        const radius = 13 + 5 * Math.cos(phase * .8 + i);
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.filter = 'blur(6px)';
          ctx.globalAlpha = .62;
          ctx.fillStyle = i % 2 ? '#85ae8e' : '#c1d2a4';
          ctx.beginPath();
          ctx.ellipse(center + side * offset, y, radius, 9 + radius * .4, side * .25, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      if (!reduced.matches) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    const preferenceChanged = () => {
      cancelAnimationFrame(frame);
      previous = 0;
      frame = requestAnimationFrame(draw);
    };
    reduced.addEventListener('change', preferenceChanged);
    return () => {
      cancelAnimationFrame(frame);
      reduced.removeEventListener('change', preferenceChanged);
    };
  }, [landing]);
  if (landing) return <LandingInkVideo/>;
  return <div className="ink-backdrop" aria-hidden="true"><canvas ref={canvasRef}/></div>;
}

/** The supplied reference recording, cropped and prepared as a silent seamless loop. */
function LandingInkVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      if (motion.matches || document.hidden) {
        video.pause();
        if (motion.matches) video.currentTime = 0;
      } else {
        void video.play().catch(() => { /* The poster remains available if playback is blocked. */ });
      }
    };
    sync();
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      video.pause();
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  const base = import.meta.env.BASE_URL;
  return <div className="ink-backdrop landing-ink" aria-hidden="true">
    <video ref={videoRef} muted playsInline loop preload="auto"
      poster={`${base}sage-ink-poster.png`} src={`${base}sage-ink.mp4`} />
  </div>;
}
