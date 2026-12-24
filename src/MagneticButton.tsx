import { useEffect, useRef, type ReactNode } from 'react';

export function MagneticButton({ children, onClick, className }: {
  children: ReactNode; onClick: () => void; className: string;
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const host = anchor.current;
    const element = button.current;
    if (!host || !element) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const state = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, frame: 0, last: 0 };

    function tick(time: number) {
      if (!element) return;
      const dt = Math.min(.032, Math.max(.001, (time - (state.last || time - 16)) / 1000));
      state.last = time;
      state.vx += ((state.tx - state.x) * 145 - state.vx * 14) * dt;
      state.vy += ((state.ty - state.y) * 145 - state.vy * 14) * dt;
      state.x += state.vx * dt;
      state.y += state.vy * dt;
      const stretch = Math.min(.055, Math.abs(state.vx) / 650);
      const angle = Math.max(-3, Math.min(3, state.vx / 30));
      element.style.transform = `translate3d(${state.x}px, ${state.y}px, 0) rotate(${angle}deg) scale(${1 + stretch}, ${1 - stretch * .5})`;
      if (Math.abs(state.tx - state.x) + Math.abs(state.ty - state.y) > .02 ||
          Math.abs(state.vx) + Math.abs(state.vy) > .05) {
        state.frame = requestAnimationFrame(tick);
      } else {
        state.frame = 0; state.last = 0;
        if (!state.tx && !state.ty) element.style.removeProperty('transform');
      }
    }
    const start = () => { if (!state.frame) state.frame = requestAnimationFrame(tick); };
    const reset = () => {
      state.tx = 0; state.ty = 0;
      element.classList.remove('liquid-active');
      if (state.x || state.y || state.frame) start();
    };
    const move = (event: PointerEvent) => {
      if (motion.matches || event.pointerType === 'touch' || host.closest('[inert]')) { reset(); return; }
      const rect = host.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      const distance = Math.hypot(Math.max(0, Math.abs(dx) - rect.width / 2), Math.max(0, Math.abs(dy) - rect.height / 2));
      if (distance > 42) { reset(); return; }
      const strength = 1 - distance / 42;
      state.tx = Math.max(-13, Math.min(13, dx * .25)) * strength;
      state.ty = Math.max(-9, Math.min(9, dy * .4)) * strength;
      element.style.setProperty('--liquid-x', `${50 + dx / rect.width * 100}%`);
      element.style.setProperty('--liquid-y', `${50 + dy / rect.height * 100}%`);
      element.classList.add('liquid-active');
      start();
    };
    const preferenceChanged = () => { if (motion.matches) reset(); };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('blur', reset);
    document.documentElement.addEventListener('pointerleave', reset);
    motion.addEventListener('change', preferenceChanged);
    return () => {
      cancelAnimationFrame(state.frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('blur', reset);
      document.documentElement.removeEventListener('pointerleave', reset);
      motion.removeEventListener('change', preferenceChanged);
    };
  }, []);

  return <span className="magnetic-button-wrap header-magnet" ref={anchor}>
    <button className={`${className} liquid-button`} ref={button} onClick={onClick}>{children}</button>
  </span>;
}
