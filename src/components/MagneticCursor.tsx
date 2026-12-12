import React, { useEffect, useRef, useState } from 'react';

export const MagneticCursor: React.FC = () => {
  const dotRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const haloRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [label, setLabel] = useState<string | null>(null);
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine)');
    if (!mq.matches) return;

    setEnabled(true);
    document.body.classList.add('has-custom-cursor');

    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let ringX = mouseX;
    let ringY = mouseY;
    let haloX = mouseX;
    let haloY = mouseY;
    let visible = false;
    let raf = 0;

    const onMove = (e: PointerEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!visible) {
        visible = true;
        ringX = mouseX;
        ringY = mouseY;
        haloX = mouseX;
        haloY = mouseY;
        if (dotRef.current) dotRef.current.style.opacity = '1';
        if (ringRef.current) ringRef.current.style.opacity = '1';
        if (haloRef.current) haloRef.current.style.opacity = '1';
      }

      const target = e.target as HTMLElement | null;
      const interactive = target?.closest('a, button, [role="button"], [data-magnetic]');
      const labelEl = target?.closest('[data-cursor-label]') as HTMLElement | null;
      setHovered(Boolean(interactive));
      setLabel(labelEl?.dataset.cursorLabel ?? null);

      // Gentle magnetic pull toward [data-magnetic] centers
      if (interactive && interactive.hasAttribute('data-magnetic')) {
        const rect = interactive.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        mouseX = mouseX + (cx - mouseX) * 0.22;
        mouseY = mouseY + (cy - mouseY) * 0.22;
      }
    };

    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);
    const onLeave = () => {
      visible = false;
      if (dotRef.current) dotRef.current.style.opacity = '0';
      if (ringRef.current) ringRef.current.style.opacity = '0';
      if (haloRef.current) haloRef.current.style.opacity = '0';
    };

    const tick = () => {
      ringX += (mouseX - ringX) * 0.18;
      ringY += (mouseY - ringY) * 0.18;
      haloX += (mouseX - haloX) * 0.08;
      haloY += (mouseY - haloY) * 0.08;

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      }
      if (haloRef.current) {
        haloRef.current.style.transform = `translate3d(${haloX}px, ${haloY}px, 0) translate(-50%, -50%)`;
      }
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
      document.body.classList.remove('has-custom-cursor');
    };
  }, []);

  if (!enabled) return null;

  return (
    <>
      {/* Ambient glowing halo */}
      <div
        ref={haloRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[120] opacity-0 transition-opacity duration-300"
        style={{
          width: hovered ? 190 : 140,
          height: hovered ? 190 : 140,
          borderRadius: '9999px',
          background:
            'radial-gradient(circle, rgba(229,184,135,0.13) 0%, rgba(201,147,122,0.05) 42%, transparent 72%)',
          transition: 'width 0.35s ease, height 0.35s ease, opacity 0.3s ease',
        }}
      />

      {/* Outer silky ring */}
      <div
        ref={ringRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[121] flex items-center justify-center rounded-full border opacity-0"
        style={{
          width: label ? 76 : hovered ? 46 : 30,
          height: label ? 76 : hovered ? 46 : 30,
          borderColor: hovered ? 'rgba(246,223,193,0.85)' : 'rgba(229,184,135,0.5)',
          backgroundColor: label
            ? 'rgba(20,14,15,0.82)'
            : hovered
              ? 'rgba(229,184,135,0.08)'
              : 'transparent',
          transform: 'translate3d(-100px,-100px,0)',
          transition:
            'width 0.28s cubic-bezier(0.22,1,0.36,1), height 0.28s cubic-bezier(0.22,1,0.36,1), border-color 0.25s ease, background-color 0.25s ease, opacity 0.3s ease',
          scale: pressed ? '0.86' : '1',
        }}
      >
        {label && (
          <span className="text-[10px] font-medium text-[#F6DFC1] whitespace-nowrap">
            {label}
          </span>
        )}
      </div>

      {/* Crisp champagne core dot */}
      <div
        ref={dotRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[122] rounded-full bg-[#F6DFC1] opacity-0"
        style={{
          width: hovered ? 5 : 6,
          height: hovered ? 5 : 6,
          boxShadow: '0 0 12px rgba(229,184,135,0.9)',
          transition: 'width 0.2s ease, height 0.2s ease, opacity 0.3s ease',
        }}
      />
    </>
  );
};
