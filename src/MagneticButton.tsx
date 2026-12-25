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
    const s = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, frame: 0, last: 0 };

    function tick(time: number) {
      const dt = Math.min(.032, Math.max(.001, (time - (s.last || time - 16)) / 1000));
      s.last = time;
      s.vx += ((s.tx - s.x) * 145 - s.vx * 15) * dt;
      s.vy += ((s.ty - s.y) * 145 - s.vy * 15) * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      element!.style.transform = `translate3d(${s.x}px, ${s.y}px, 0)`;
      if (Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) + Math.abs(s.vx) + Math.abs(s.vy) > .06) {
        s.frame = requestAnimationFrame(tick);
      } else {
        s.frame = 0; s.last = 0;
        if (!s.tx && !s.ty) element!.style.removeProperty('transform');
      }
    }
    const start = () => { if (!s.frame) s.frame = requestAnimationFrame(tick); };
    const reset = () => {
      s.tx = 0; s.ty = 0;
      element.classList.remove('liquid-active');
      if (motion.matches) {
        cancelAnimationFrame(s.frame);
        s.frame = 0; s.last = 0; s.x = 0; s.y = 0; s.vx = 0; s.vy = 0;
        element.style.removeProperty('transform');
      } else if (s.x || s.y || s.frame) start();
    };
    const move = (event: PointerEvent) => {
      if (motion.matches || event.pointerType === 'touch' || host.closest('[inert]')) { reset(); return; }
      const rect = host.getBoundingClientRect();
      const dx = event.clientX - rect.left - rect.width / 2;
      const dy = event.clientY - rect.top - rect.height / 2;
      const distance = Math.hypot(Math.max(0, Math.abs(dx) - rect.width / 2), Math.max(0, Math.abs(dy) - rect.height / 2));
      if (distance > 45) { reset(); return; }
      const pull = 1 - distance / 45;
      s.tx = Math.max(-16, Math.min(16, dx * .3)) * pull;
      s.ty = Math.max(-11, Math.min(11, dy * .45)) * pull;
      element.style.setProperty('--sheen-x', `${50 + dx / rect.width * 100}%`);
      element.style.setProperty('--sheen-y', `${50 + dy / rect.height * 100}%`);
      element.classList.add('liquid-active');
      start();
    };
    const enter = (event: PointerEvent) => move(event);
    const preference = () => { if (motion.matches) reset(); };
    host.addEventListener('pointerenter', enter);
    window.addEventListener('pointermove', move, { passive: true, capture: true });
    window.addEventListener('blur', reset);
    document.documentElement.addEventListener('pointerleave', reset);
    motion.addEventListener('change', preference);
    return () => {
      cancelAnimationFrame(s.frame);
      host.removeEventListener('pointerenter', enter);
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('blur', reset);
      document.documentElement.removeEventListener('pointerleave', reset);
      motion.removeEventListener('change', preference);
    };
  }, []);

  return <span className="magnetic-button-wrap header-magnet" ref={anchor}>
    <button className={`${className} liquid-button`} ref={button} onClick={onClick}>
      <span className="liquid-label">{children}</span>
    </button>
  </span>;
}
