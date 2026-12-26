"use client";

import * as React from "react";

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  driftPhase: number;
  driftSpeed: number;
  driftAmp: number;
  alpha: number;
  layer: 0 | 1 | 2;
}

/**
 * Restrained warm-ivory atmospheric snowfall rendered on a single DPR-aware canvas.
 * Styled after quiet winter night scenes in seinen manga — subtle depth, gentle wind
 * sway, zero distraction from the unfolding manuscript, and paused under reduced motion.
 */
export function AmbientSnowfall({
  className = "",
  fixed = false,
  tone,
}: {
  className?: string;
  fixed?: boolean;
  tone?: "dark" | "light";
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let paused = false;
    let flakes: Flake[] = [];

    const createFlake = (randomY: boolean): Flake => {
      const roll = Math.random();
      const layer: 0 | 1 | 2 = roll < 0.58 ? 0 : roll < 0.9 ? 1 : 2;
      const r =
        layer === 0
          ? 0.65 + Math.random() * 0.55
          : layer === 1
            ? 1.2 + Math.random() * 0.9
            : 2.2 + Math.random() * 1.4;
      const vy =
        layer === 0
          ? 0.18 + Math.random() * 0.16
          : layer === 1
            ? 0.34 + Math.random() * 0.24
            : 0.58 + Math.random() * 0.32;
      const alpha =
        layer === 0
          ? 0.16 + Math.random() * 0.18
          : layer === 1
            ? 0.28 + Math.random() * 0.24
            : 0.18 + Math.random() * 0.16;

      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -8 - Math.random() * 24,
        r,
        vy,
        vx: -0.06 + Math.random() * 0.14,
        driftPhase: Math.random() * Math.PI * 2,
        driftSpeed: 0.005 + Math.random() * 0.008,
        driftAmp: layer === 0 ? 0.18 : layer === 1 ? 0.36 : 0.55,
        alpha,
        layer,
      };
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = width < 768 ? 46 : Math.min(105, Math.round(width / 14));
      if (flakes.length === 0) {
        flakes = Array.from({ length: targetCount }, () => createFlake(true));
      } else if (flakes.length < targetCount) {
        while (flakes.length < targetCount) flakes.push(createFlake(true));
      } else if (flakes.length > targetCount) {
        flakes.length = targetCount;
      }
    };

    const tick = () => {
      if (!paused) {
        ctx.clearRect(0, 0, width, height);
        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          f.driftPhase += f.driftSpeed;
          f.x += f.vx + Math.sin(f.driftPhase) * f.driftAmp;
          f.y += f.vy;

          if (f.y > height + 10 || f.x < -14 || f.x > width + 14) {
            flakes[i] = createFlake(false);
            continue;
          }

          const isDark =
            document.documentElement.classList.contains("dark") ||
            canvas.dataset.tone === "dark";
          const rgb = isDark ? "242, 236, 225" : "22, 20, 18";
          const alphaBoost = isDark ? 1 : 0.45;

          if (f.layer === 2) {
            const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 2.1);
            grad.addColorStop(0, `rgba(${rgb}, ${f.alpha * alphaBoost})`);
            grad.addColorStop(1, `rgba(${rgb}, 0)`);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r * 2.1, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = `rgba(${rgb}, ${f.alpha * alphaBoost})`;
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      paused = document.hidden;
    };

    resize();
    tick();
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-tone={tone}
      aria-hidden="true"
      className={`pointer-events-none ${fixed ? "fixed" : "absolute"} inset-0 h-full w-full ${className}`}
    />
  );
}
