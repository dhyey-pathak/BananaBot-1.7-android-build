import React, { useEffect, useRef } from "react";
import type { MotionMode } from "../types";

export const CURSOR_TRAIL_ENABLED_KEY = "bananabot_cursor_trail_enabled_v1";
export const CURSOR_TRAIL_STYLE_KEY = "bananabot_cursor_trail_style_v1";

export type CursorTrailStyle = "vibgyor" | "black-yellow" | "cream-yellow";

const TRAIL_PALETTES: Record<CursorTrailStyle, string[]> = {
  vibgyor: ["#8F00FF", "#4B0082", "#0000FF", "#00FF00", "#FFFF00", "#FF7F00", "#FF0000"],
  "black-yellow": ["#242321", "#F5CE42"],
  "cream-yellow": ["#FFFBF2", "#F5CE42"],
};

const MAX_PARTICLES = 72;
const MIN_SPAWN_DIST_PX = 8;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  outline: boolean;
  bornAt: number;
  lifeMs: number;
}

export function loadCursorTrailEnabled(): boolean {
  try {
    const raw = localStorage.getItem(CURSOR_TRAIL_ENABLED_KEY);
    if (raw === null) return false;
    return raw === "1" || raw === "true";
  } catch {
    return false;
  }
}

export function loadCursorTrailStyle(): CursorTrailStyle {
  try {
    const raw = localStorage.getItem(CURSOR_TRAIL_STYLE_KEY);
    if (raw === "vibgyor" || raw === "black-yellow" || raw === "cream-yellow") {
      return raw;
    }
    return "black-yellow";
  } catch {
    return "black-yellow";
  }
}

interface CursorParticleTrailProps {
  enabled: boolean;
  style: CursorTrailStyle;
  motionMode: MotionMode;
}

export function CursorParticleTrail({ enabled, style, motionMode }: CursorParticleTrailProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const styleRef = useRef<CursorTrailStyle>(style);
  styleRef.current = style;

  useEffect(() => {
    if (!enabled || motionMode !== "full") return;

    const coarseQuery = window.matchMedia("(pointer: coarse)");
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (coarseQuery.matches || reducedQuery.matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const particles: Particle[] = [];
    let rafId: number | null = null;
    let colorIdx = 0;
    let lastX = -999;
    let lastY = -999;
    let pendingPointer: { x: number; y: number } | null = null;
    let isDisposed = false;

    const drawFrame = (now: number) => {
      if (isDisposed) return;

      // Flush pending pointermove spawn once per RAF frame
      if (pendingPointer && !reducedQuery.matches && !coarseQuery.matches) {
        const { x, y } = pendingPointer;
        pendingPointer = null;
        const dx = x - lastX;
        const dy = y - lastY;
        if (dx * dx + dy * dy >= MIN_SPAWN_DIST_PX * MIN_SPAWN_DIST_PX) {
          lastX = x;
          lastY = y;
          const palette = TRAIL_PALETTES[styleRef.current];
          const color = palette[colorIdx % palette.length];
          colorIdx = (colorIdx + 1) % palette.length;

          // Spawn 1–2 crisp zine specks per movement frame
          const count = dx * dx + dy * dy > 420 ? 2 : 1;
          for (let i = 0; i < count; i++) {
            const pColor = i === 0 ? color : palette[colorIdx % palette.length];
            if (i > 0) colorIdx = (colorIdx + 1) % palette.length;
            particles.push({
              x: x + (Math.random() - 0.5) * 7,
              y: y + (Math.random() - 0.5) * 7,
              vx: (Math.random() - 0.5) * 24,
              vy: (Math.random() - 0.5) * 18 - 10,
              size: 3 + Math.random() * 3.2,
              color: pColor,
              outline: styleRef.current === "cream-yellow" && pColor === "#FFFBF2",
              bornAt: now,
              lifeMs: 420 + Math.random() * 210,
            });
          }

          if (particles.length > MAX_PARTICLES) {
            particles.splice(0, particles.length - MAX_PARTICLES);
          }
        }
      }

      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        const age = now - p.bornAt;
        if (age >= p.lifeMs) {
          particles.splice(i, 1);
          continue;
        }
        const t = age / p.lifeMs;
        const alpha = 1 - t * t;
        const scale = 1 - t * 0.65;
        const dt = age / 1000;
        const px = p.x + p.vx * dt;
        const py = p.y + p.vy * dt;
        const radius = Math.max(0.8, p.size * scale);

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha * 0.92);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
        if (p.outline) {
          ctx.strokeStyle = "rgba(36, 35, 33, 0.72)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.restore();
      }

      if (particles.length > 0 || pendingPointer) {
        rafId = window.requestAnimationFrame(drawFrame);
      } else {
        rafId = null;
      }
    };

    const scheduleFrame = () => {
      if (rafId === null && !isDisposed) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      if (reducedQuery.matches || coarseQuery.matches) return;
      pendingPointer = { x: e.clientX, y: e.clientY };
      scheduleFrame();
    };

    const onMotionChange = () => {
      if (reducedQuery.matches || coarseQuery.matches) {
        particles.length = 0;
        pendingPointer = null;
        ctx.clearRect(0, 0, width, height);
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      }
    };

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    reducedQuery.addEventListener("change", onMotionChange);
    coarseQuery.addEventListener("change", onMotionChange);

    return () => {
      isDisposed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      reducedQuery.removeEventListener("change", onMotionChange);
      coarseQuery.removeEventListener("change", onMotionChange);
      ctx.clearRect(0, 0, width, height);
    };
  }, [enabled, motionMode]);

  if (!enabled || motionMode !== "full") return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none"
      style={{ zIndex: 9999 }}
    />
  );
}
