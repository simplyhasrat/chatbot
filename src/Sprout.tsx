import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Mic, X, Footprints } from 'lucide-react';
import { LeafPet } from './Artwork';

type Point = { x: number; y: number };
const clamp = (p: Point, size: number): Point => ({
  x: Math.max(0, Math.min(window.innerWidth - size, p.x)),
  y: Math.max(0, Math.min(window.innerHeight - size - 24, p.y))
});

export function Sprout({ onMic, listening }: { onMic: () => void; listening: boolean }) {
  const [point, setPoint] = useState<Point | null>(null);
  const [menu, setMenu] = useState(false);
  const [roam, setRoam] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [happy, setHappy] = useState(false);
  const [moving, setMoving] = useState(false);
  const [sitting, setSitting] = useState(true);
  const [facingLeft, setFacingLeft] = useState(false);
  useEffect(() => {
    if (moving || listening) { setSitting(false); return; }
    const timer = setTimeout(() => setSitting(true), 450);
    return () => clearTimeout(timer);
  }, [moving, listening]);
  const pointRef = useRef<Point | null>(null);
  useEffect(() => { pointRef.current = point; }, [point]);
  const drag = useRef<{ start: Point; origin: Point; moved: boolean } | null>(null);
  const size = 120;
  useLayoutEffect(() => {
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
    const timer = setTimeout(() => setMoving(false), 1650);
    return () => clearTimeout(timer);
  }, [moving]);
  useEffect(() => {
    if (!roam || menu || listening) return;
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
  }, [roam, menu, listening]);
  useEffect(() => {
    if (!happy) return;
    const timer = setTimeout(() => setHappy(false), 900);
    return () => clearTimeout(timer);
  }, [happy]);
  if (!point) return null;
  return <div className={`sprout-float ${moving ? 'walking' : ''} ${sitting ? 'sitting' : ''} ${facingLeft ? 'facing-left' : ''}`} style={{ left: point.x, top: point.y }}
    onTransitionEnd={() => setMoving(false)}>
    <button className={`sprout-grip ${happy ? 'happy' : ''} ${listening ? 'listening' : ''}`}
      aria-label="Zest companion. Drag to move or activate for controls."
      onPointerDown={e => {
        if (e.button !== 0) return;
        setMoving(false); setSitting(false);
        drag.current = { start: { x: e.clientX, y: e.clientY }, origin: point, moved: false };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e => {
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.start.x, dy = e.clientY - d.start.y;
        if (Math.hypot(dx, dy) > 5) { d.moved = true; setMenu(false); }
        if (d.moved) setPoint(clamp({ x: d.origin.x + dx, y: d.origin.y + dy }, size));
      }}
      onPointerUp={() => {
        if (drag.current && !drag.current.moved) { setMenu(v => !v); setHappy(true); }
        drag.current = null;
      }}
      onPointerCancel={() => { drag.current = null; }}
      onClick={e => { if (e.detail === 0) { setMenu(v => !v); setHappy(true); } }}
      onKeyDown={e => {
        const delta: Record<string, Point> = { ArrowLeft: { x: -20, y: 0 }, ArrowRight: { x: 20, y: 0 }, ArrowUp: { x: 0, y: -20 }, ArrowDown: { x: 0, y: 20 } };
        if (delta[e.key]) { e.preventDefault(); setMoving(false); setPoint(clamp({ x: point.x + delta[e.key].x, y: point.y + delta[e.key].y }, size)); }
      }}><LeafPet/></button>
    {menu && <div className="sprout-menu" style={{
      left: point.x > window.innerWidth - 175 ? 'auto' : 0,
      right: point.x > window.innerWidth - 175 ? 0 : 'auto',
      top: point.y > window.innerHeight - 180 ? 'auto' : '100%',
      bottom: point.y > window.innerHeight - 180 ? '100%' : 'auto'
    }}>
      <div><strong>Zest</strong><button onClick={() => setMenu(false)} aria-label="Close Zest controls"><X size={15}/></button></div>
      <button onClick={() => { onMic(); setMenu(false); }}><Mic size={16}/> {listening ? 'Stop listening' : 'Ask by voice'}</button>
      <button onClick={() => setRoam(v => !v)}><Footprints size={16}/> Roaming {roam ? 'on' : 'off'}</button>
      <small>Drag Zest anywhere in Sage.</small>
    </div>}
  </div>;
}
