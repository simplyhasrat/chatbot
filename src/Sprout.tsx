import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Mic, X, Footprints, BookOpen, Hand } from 'lucide-react';
import { LeafPet } from './Artwork';

type Point = { x: number; y: number };
const clamp = (p: Point, size: number): Point => ({
  x: Math.max(0, Math.min(window.innerWidth - size, p.x)),
  y: Math.max(0, Math.min(window.innerHeight - size - 24, p.y))
});

export function Sprout({ onMic, listening, busy, processing = false, onGuide, guiding = false, guideTarget = null, onGuidePosition }: {
  onMic: () => void; listening: boolean; busy: boolean; processing?: boolean; onGuide: () => void;
  guiding?: boolean; guideTarget?: HTMLElement | null; onGuidePosition?: (point: Point) => void;
}) {
  const [point, setPoint] = useState<Point | null>(null);
  const [menu, setMenu] = useState(false);
  const [roam, setRoam] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [happy, setHappy] = useState(false);
  const [moving, setMoving] = useState(false);
  const [sitting, setSitting] = useState(true);
  const [held, setHeld] = useState(false);
  const [landed, setLanded] = useState(false);
  const [released, setReleased] = useState(false);
  const [speech, setSpeech] = useState('');
  const speechTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const greetingCount = useRef(0);
  function say(text: string) {
    if (speechTimer.current) clearTimeout(speechTimer.current);
    setSpeech(text);
    speechTimer.current = setTimeout(() => setSpeech(''), 3200);
  }
  useEffect(() => () => { if (speechTimer.current) clearTimeout(speechTimer.current); }, []);
  useEffect(() => {
    if (listening) say('I’m listening!');
    else if (busy) say('Let me look through your sources.');
    else if (processing) say('I’m getting your sources ready.');
  }, [listening, busy, processing]);

  useEffect(() => {
    if (!landed) return;
    const timer = setTimeout(() => setLanded(false), 1800);
    return () => clearTimeout(timer);
  }, [landed]);
  function land() {
    setHeld(false); setReleased(false); setLanded(true); setHappy(true);
    say('Ta-da! I stuck the landing.');
  }
  const [facingLeft, setFacingLeft] = useState(false);
  const lastActivity = useRef(performance.now());
  useEffect(() => {
    const activity = () => { lastActivity.current = performance.now(); };
    window.addEventListener('pointermove', activity, { passive: true });
    window.addEventListener('pointerdown', activity, { passive: true });
    window.addEventListener('keydown', activity);
    return () => {
      window.removeEventListener('pointermove', activity);
      window.removeEventListener('pointerdown', activity);
      window.removeEventListener('keydown', activity);
    };
  }, []);
  useEffect(() => {
    if (guiding || moving || listening || held || landed || happy) { setSitting(false); return; }
    lastActivity.current = performance.now();
    let timer: ReturnType<typeof setTimeout>;
    const checkIdle = () => {
      const remaining = 30000 - (performance.now() - lastActivity.current);
      if (remaining <= 0) setSitting(true);
      else timer = setTimeout(checkIdle, remaining);
    };
    timer = setTimeout(checkIdle, 30000);
    return () => clearTimeout(timer);
  }, [guiding, moving, listening, held, landed, happy]);
  const pointRef = useRef<Point | null>(null);
  useEffect(() => { pointRef.current = point; }, [point]);
  const drag = useRef<{ start: Point; origin: Point; target: Point; moved: boolean; last: Point; time: number; velocity: Point } | null>(null);
  const frame = useRef<number | null>(null);
  const gripRef = useRef<HTMLButtonElement>(null);
  const motion = useRef({ velocity: { x: 0, y: 0 }, angle: 0, lastTime: 0, released: 0 });
  const reducedMotion = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function stopPhysics() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }
  function place(next: Point) {
    pointRef.current = next;
    setPoint(next);
  }
  function animate(time: number) {
    const m = motion.current;
    const dt = m.lastTime ? Math.min(2, Math.max(.25, (time - m.lastTime) / 16.667)) : 1;
    m.lastTime = time;
    const current = pointRef.current;
    if (!current) { frame.current = null; return; }
    const d = drag.current;
    let vx = m.velocity.x, vy = m.velocity.y;
    if (d?.moved) {
      const damping = Math.pow(.67, dt);
      vx = (vx + (d.target.x - current.x) * .16 * dt) * damping;
      vy = (vy + (d.target.y - current.y) * .16 * dt) * damping;
    } else if (!d && m.released) {
      const elapsed = time - m.released;
      const damping = Math.pow(.88, dt);
      vx *= damping; vy *= damping;
      if (elapsed < 140) vy += .12 * dt;
    } else { frame.current = null; return; }
    let next = { x: current.x + vx * dt, y: current.y + vy * dt };
    const bounded = clamp(next, size);
    if (bounded.x !== next.x) vx *= -.35;
    if (bounded.y !== next.y) vy *= -.35;
    next = bounded;
    m.velocity = { x: vx, y: vy };
    const goalAngle = Math.max(-22, Math.min(22, vx * (d ? 2 : 1.2)));
    m.angle += (goalAngle - m.angle) * (1 - Math.pow(.78, dt));
    gripRef.current?.style.setProperty('--drag-angle', m.angle + 'deg');
    place(next);
    if (!d && Math.hypot(vx, vy) < .12 && Math.abs(m.angle) < .3 && time - m.released > 150) {
      m.released = 0; m.angle = 0;
      gripRef.current?.style.setProperty('--drag-angle', '0deg');
      frame.current = null; land(); return;
    }
    frame.current = requestAnimationFrame(animate);
  }
  function startPhysics() {
    if (frame.current !== null) return;
    motion.current.lastTime = 0;
    frame.current = requestAnimationFrame(animate);
  }
  useEffect(() => () => { if (frame.current !== null) cancelAnimationFrame(frame.current); }, []);
  const size = 120;
  useLayoutEffect(() => {
    const dock = Array.from(document.querySelectorAll<HTMLElement>('[data-zest-dock]'))
      .find(el => el.getBoundingClientRect().width > 0);
    const dockRect = dock?.getBoundingClientRect();
    if (dockRect) {
      const next = clamp({ x: dockRect.right - size - 8, y: dockRect.top + (dockRect.height - size) / 2 }, size);
      pointRef.current = next;
      setPoint(next);
      return;
    }
    const anchor = document.querySelector('.hero-art')?.getBoundingClientRect();
    setPoint(clamp(anchor ? { x: anchor.left + (anchor.width - size) / 2, y: anchor.top + (anchor.height - size) / 2 - 7 }
      : { x: window.innerWidth - size - 24, y: 90 }, size));
  }, []);
  useEffect(() => {
    const resize = () => setPoint(p => p && clamp(p, size));
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  useEffect(() => {
    if (!moving) return;
    const timer = setTimeout(() => { setMoving(false); setSitting(true); }, 1650);
    return () => clearTimeout(timer);
  }, [moving]);
  useEffect(() => {
    if (!roam || menu || listening || !sitting || guiding) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        const current = pointRef.current;
        if (current && !drag.current && !document.hidden) {
          const distance = 35 + Math.random() * 30;
          let direction = Math.random() < .5 ? -1 : 1;
          if (current.x + direction * distance < 0 || current.x + direction * distance > window.innerWidth - size) direction *= -1;
          const next = clamp({ x: current.x + direction * distance, y: current.y }, size);
          if (Math.abs(next.x - current.x) > 1) {
            setSitting(false);
            setFacingLeft(direction < 0);
            setMoving(true);
            setPoint(next);
          }
        }
        schedule();
      }, 25000 + Math.random() * 20000);
    };
    schedule();
    return () => clearTimeout(timer);
  }, [roam, menu, listening, sitting, guiding]);
  useEffect(() => {
    if (!happy) return;
    const timer = setTimeout(() => setHappy(false), 900);
    return () => clearTimeout(timer);
  }, [happy]);
  useEffect(() => {
    if (!guiding) return;
    setMenu(false);
    setSitting(false);
    setMoving(true);
    const placeGuide = () => {
      const rect = guideTarget?.getBoundingClientRect();
      const size = 120;
      let next: Point;
      if (rect && rect.width && rect.height) {
        const right = rect.right + 8;
        const left = rect.left - size - 8;
        const x = right + size <= window.innerWidth ? right : left >= 0 ? left : rect.left + (rect.width - size) / 2;
        const y = right + size <= window.innerWidth || left >= 0
          ? rect.top + (rect.height - size) / 2 : rect.top - size - 8;
        next = clamp({ x, y }, size);
      } else {
        const hero = document.querySelector('.hero-art')?.getBoundingClientRect();
        next = clamp(hero ? { x: hero.left + (hero.width - size) / 2, y: hero.top + (hero.height - size) / 2 }
          : { x: window.innerWidth - size - 20, y: 90 }, size);
      }
      pointRef.current = next;
      setPoint(next);
    };
    placeGuide();
    const timer = setTimeout(() => setMoving(false), 750);
    window.addEventListener('resize', placeGuide);
    window.addEventListener('scroll', placeGuide, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', placeGuide);
      window.removeEventListener('scroll', placeGuide, true);
    };
  }, [guiding, guideTarget]);
  useEffect(() => {
    if (guiding && point) onGuidePosition?.(point);
  }, [guiding, point, onGuidePosition]);
  if (!point) return null;
  return <div className={`sprout-float ${guiding ? 'guiding' : ''} ${moving ? 'walking' : ''} ${sitting && !guiding ? 'sitting' : ''} ${facingLeft ? 'facing-left' : ''}`} style={{ left: point.x, top: point.y }}
    onTransitionEnd={e => {
      if (e.target === e.currentTarget && moving) { setMoving(false); setSitting(!guiding); }
    }}>
    <button ref={gripRef} className={`sprout-grip ${held ? 'held' : ''} ${landed ? 'landed' : ''} ${released ? 'released' : ''} ${happy ? 'happy' : ''} ${listening ? 'listening' : ''}`}
      aria-label="Zest companion. Drag to move or activate for controls."
      onPointerDown={e => {
        if (guiding || e.button !== 0 || drag.current) return;
        stopPhysics();
        const rect = (e.currentTarget.parentElement || e.currentTarget).getBoundingClientRect();
        const origin = clamp({ x: rect.left, y: rect.top }, size);
        place(origin);
        motion.current = { velocity: { x: 0, y: 0 }, angle: 0, lastTime: 0, released: 0 };
        gripRef.current?.style.setProperty('--drag-angle', '0deg');
        setMoving(false); setMenu(false); setLanded(false); setReleased(false); setHappy(false); setHeld(true); setSitting(false);
        say('Whoa! Up we go!');
        drag.current = { start: { x: e.clientX, y: e.clientY }, origin, target: origin,
          last: { x: e.clientX, y: e.clientY }, time: performance.now(), velocity: { x: 0, y: 0 }, moved: false };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e => {
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.start.x, dy = e.clientY - d.start.y;
        const now = performance.now();
        const elapsed = Math.max(8, now - d.time);
        const velocity = { x: (e.clientX - d.last.x) * 16.667 / elapsed, y: (e.clientY - d.last.y) * 16.667 / elapsed };
        d.velocity = { x: d.velocity.x * .45 + velocity.x * .55, y: d.velocity.y * .45 + velocity.y * .55 };
        d.last = { x: e.clientX, y: e.clientY }; d.time = now;
        if (Math.hypot(dx, dy) > 5) d.moved = true;
        if (!d.moved) return;
        d.target = clamp({ x: d.origin.x + dx, y: d.origin.y + dy }, size);
        if (reducedMotion.current) place(d.target);
        else startPhysics();
      }}
      onPointerUp={e => {
        const d = drag.current;
        if (!d) return;
        drag.current = null;
        if (!d.moved) {
          stopPhysics(); setHeld(false); setMenu(true); setHappy(true);
          const greetings = ['Hi! What can I help you with?', 'Good to see you again!', 'Need a hand exploring Sage?'];
          say(greetings[greetingCount.current++ % greetings.length]); return;
        }
        setHeld(false); setReleased(true);
        if (reducedMotion.current) { stopPhysics(); land(); return; }
        const recent = performance.now() - d.time < 85;
        const v = recent ? d.velocity : { x: 0, y: 0 };
        motion.current.velocity = { x: Math.max(-18, Math.min(18, v.x)), y: Math.max(-18, Math.min(18, v.y)) };
        motion.current.released = performance.now();
        startPhysics();
      }}
      onPointerCancel={() => {
        drag.current = null; stopPhysics(); setHeld(false); setReleased(false);
        gripRef.current?.style.setProperty('--drag-angle', '0deg');
      }}
      onLostPointerCapture={() => {
        if (drag.current) { drag.current = null; stopPhysics(); setHeld(false); setReleased(false); }
      }}
      onClick={e => { if (!guiding && e.detail === 0) { setMenu(v => !v); setHappy(true); say('Hi! What can I help you with?'); } }}
      onKeyDown={e => {
        const delta: Record<string, Point> = { ArrowLeft: { x: -20, y: 0 }, ArrowRight: { x: 20, y: 0 }, ArrowUp: { x: 0, y: -20 }, ArrowDown: { x: 0, y: 20 } };
        if (delta[e.key]) { e.preventDefault(); setMoving(false); setPoint(clamp({ x: point.x + delta[e.key].x, y: point.y + delta[e.key].y }, size)); }
      }}><LeafPet/></button>
    {speech && !menu && !guiding && <div className={`zest-speech ${point.y < 85 ? 'below' : ''}`}
      style={{ left: Math.max(90 - point.x, Math.min(size / 2, window.innerWidth - point.x - 90)) }}
      role="status">{speech}</div>}
    {menu && <div className="sprout-menu" style={{
      left: point.x > window.innerWidth - 175 ? 'auto' : 0,
      right: point.x > window.innerWidth - 175 ? 0 : 'auto',
      top: point.y > window.innerHeight - 250 ? 'auto' : '100%',
      bottom: point.y > window.innerHeight - 250 ? '100%' : 'auto'
    }}>
      <div><strong>Zest</strong><button onClick={() => setMenu(false)} aria-label="Close Zest controls"><X size={15}/></button></div>
      <p className="zest-menu-greeting">{speech || 'Hi! I can help you explore Sage.'}</p>
      <button onClick={() => {
        setMenu(false); setHappy(false);
        requestAnimationFrame(() => { setHappy(true); say('High five!'); });
      }}><Hand size={16}/> High five</button>
      <button onClick={() => { onGuide(); setMenu(false); }}><BookOpen size={16}/> Workspace guide</button>
      <button onClick={() => { onMic(); setMenu(false); }}><Mic size={16}/> {listening ? 'Stop listening' : 'Ask by voice'}</button>
      <button onClick={() => setRoam(v => !v)}><Footprints size={16}/> Roaming {roam ? 'on' : 'off'}</button>
      <small>Drag Zest anywhere in Sage.</small>
    </div>}
  </div>;
}
