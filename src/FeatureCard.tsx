import { useEffect, useRef, type PointerEvent } from 'react';
import type { LucideIcon } from 'lucide-react';

type Motion = { rx: number; ry: number; x: number; y: number; scale: number };
const rest = (): Motion => ({ rx: 0, ry: 0, x: 0, y: 0, scale: 1 });

export function FeatureCard({ icon: Icon, title, text, step }: {
  icon: LucideIcon; title: string; text: string; step: number;
}) {
  const card = useRef<HTMLElement>(null);
  const motion = useRef({ value: rest(), target: rest(), velocity: { rx: 0, ry: 0, x: 0, y: 0, scale: 0 },
    pointer: -1, hovered: false, frame: 0, last: 0 });

  function tick(time: number) {
    const state = motion.current;
    const element = card.current;
    if (!element) return;
    const dt = Math.min(.032, Math.max(.001, (time - (state.last || time - 16)) / 1000));
    state.last = time;
    let moving = false;
    for (const key of Object.keys(state.value) as (keyof Motion)[]) {
      const stiffness = state.hovered && state.pointer === -1 ? 105 : 190;
      const damping = state.hovered && state.pointer === -1 ? 14 : 17;
      const force = (state.target[key] - state.value[key]) * stiffness - state.velocity[key] * damping;
      state.velocity[key] += force * dt;
      state.value[key] += state.velocity[key] * dt;
      if (Math.abs(state.target[key] - state.value[key]) > .001 || Math.abs(state.velocity[key]) > .01) moving = true;
    }
    const v = state.value;
    element.style.transform = `perspective(700px) translate3d(${v.x}px, ${v.y}px, 0) rotateX(${v.rx}deg) rotateY(${v.ry}deg) scale(${v.scale})`;
    if (moving || state.pointer !== -1) state.frame = requestAnimationFrame(tick);
    else {
      state.frame = 0; state.last = 0;
      if (state.hovered) return;
      element.style.removeProperty('transform');
      element.classList.remove('card-springing');
      state.value = rest(); state.velocity = { rx: 0, ry: 0, x: 0, y: 0, scale: 0 };
    }
  }

  function aim(event: PointerEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (event.clientX - rect.left) / rect.width * 2 - 1));
    const y = Math.max(-1, Math.min(1, (event.clientY - rect.top) / rect.height * 2 - 1));
    const pressed = motion.current.pointer !== -1;
    motion.current.target = pressed
      ? { rx: -y * 13, ry: x * 16, x: x * 4, y: y * 3, scale: .97 }
      : { rx: -y * 9, ry: x * 11, x: x * 7, y: y * 5, scale: 1 };
  }

  function hover(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const state = motion.current;
    state.hovered = true;
    event.currentTarget.classList.add('card-springing', 'card-hovered');
    aim(event);
    if (!state.frame) state.frame = requestAnimationFrame(tick);
  }

  function leave(event: PointerEvent<HTMLElement>) {
    const state = motion.current;
    state.hovered = false;
    event.currentTarget.classList.remove('card-hovered');
    if (state.pointer !== -1) return;
    state.target = rest();
    if (!state.frame && event.currentTarget.classList.contains('card-springing')) {
      state.frame = requestAnimationFrame(tick);
    }
  }

  function press(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const state = motion.current;
    state.pointer = event.pointerId;
    event.currentTarget.classList.add('card-springing');
    event.currentTarget.setPointerCapture(event.pointerId);
    aim(event);
    state.velocity.rx += state.target.rx * 5;
    state.velocity.ry += state.target.ry * 5;
    if (!state.frame) state.frame = requestAnimationFrame(tick);
  }

  function release(event: PointerEvent<HTMLElement>) {
    const state = motion.current;
    if (state.pointer !== event.pointerId) return;
    state.pointer = -1;
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    state.hovered = event.pointerType !== 'touch' && !!hit && event.currentTarget.contains(hit);
    event.currentTarget.classList.toggle('card-hovered', state.hovered);
    if (state.hovered) aim(event);
    else state.target = rest();
    if (!state.frame) state.frame = requestAnimationFrame(tick);
  }

  useEffect(() => {
    const reset = () => {
      const state = motion.current;
      state.hovered = false;
      state.pointer = -1;
      state.target = rest();
      card.current?.classList.remove('card-hovered');
      if (!state.frame) state.frame = requestAnimationFrame(tick);
    };
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('blur', reset);
      cancelAnimationFrame(motion.current.frame);
    };
  }, []);

  return <article ref={card} className="landing-feature"
    onPointerEnter={hover} onPointerLeave={leave}
    onPointerDown={press}
    onPointerMove={event => {
      if (motion.current.pointer === event.pointerId || motion.current.hovered) {
        aim(event);
        if (!motion.current.frame) motion.current.frame = requestAnimationFrame(tick);
      }
    }}
    onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
    <div className="landing-feature-icon"><Icon size={23}/></div>
    <span className="landing-step">0{step}</span><h3>{title}</h3><p>{text}</p>
  </article>;
}
