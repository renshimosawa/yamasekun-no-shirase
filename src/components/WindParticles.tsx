"use client";

import { useEffect, useRef } from "react";

type WindParticlesProps = {
  /** 気象の風向（風が吹いてくる向き）。0〜360度。null なら描かない */
  degrees: number | null;
  /** 風速（m/s）。null または 0 なら描かない */
  speed: number | null;
};

type Particle = {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  /** 揺らぎの位相。粒子ごとにずらして、線がそろいすぎないようにする */
  phase: number;
};

// 風速 1m/s あたり、1フレームで進む距離（CSS px）
const PX_PER_MPS = 0.35;
const MIN_STEP = 0.6;
const MAX_STEP = 9;
// 画面の面積あたりの粒子数と上限
const AREA_PER_PARTICLE = 7000;
const MAX_PARTICLES = 700;
const TRAIL_FADE = 0.08;
const STROKE_STYLE = "rgba(30, 58, 138, 0.55)";

/**
 * 画面全体に、風向・風速に合わせて流れる線を描く。
 * 観測点が1つなので、画面全体で同じ向き・同じ速さの風になる。
 * 操作の邪魔をしないよう、クリックは下の地図に通す。
 */
export default function WindParticles({ degrees, speed }: WindParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || degrees === null || !speed || speed <= 0) {
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    // 風向は「吹いてくる向き」なので、粒子は +180° の「吹いていく向き」へ進む
    const toward = (((degrees + 180) % 360) * Math.PI) / 180;
    const step = Math.min(MAX_STEP, Math.max(MIN_STEP, speed * PX_PER_MPS));
    const vx = Math.sin(toward) * step;
    const vy = -Math.cos(toward) * step;
    // 進む向きに直交する向き（揺らぎ用）
    const px = -vy / step;
    const py = vx / step;

    let width = 0;
    let height = 0;
    let particles: Particle[] = [];

    const spawn = (randomAge: boolean): Particle => {
      const maxAge = 60 + Math.random() * 80;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        age: randomAge ? Math.random() * maxAge : 0,
        maxAge,
        phase: Math.random() * Math.PI * 2,
      };
    };

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineWidth = 1.2;
      ctx.lineCap = "round";
      ctx.strokeStyle = STROKE_STYLE;

      const count = Math.min(
        MAX_PARTICLES,
        Math.round((width * height) / AREA_PER_PARTICLE),
      );
      particles = Array.from({ length: count }, () => spawn(true));
    };

    resize();
    window.addEventListener("resize", resize);

    let frameId = 0;
    let time = 0;

    const draw = () => {
      time += 1;

      // 前のフレームを少しずつ消して、線に尾を残す
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = `rgba(0, 0, 0, ${TRAIL_FADE})`;
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "source-over";

      ctx.beginPath();
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const wobble = Math.sin(time * 0.05 + p.phase) * step * 0.25;
        const nx = p.x + vx + px * wobble;
        const ny = p.y + vy + py * wobble;

        ctx.moveTo(p.x, p.y);
        ctx.lineTo(nx, ny);

        p.x = nx;
        p.y = ny;
        p.age += 1;

        const outside = nx < -10 || nx > width + 10 || ny < -10 || ny > height + 10;
        if (outside || p.age > p.maxAge) {
          particles[i] = spawn(false);
        }
      }
      ctx.stroke();

      frameId = window.requestAnimationFrame(draw);
    };

    frameId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
      ctx.clearRect(0, 0, width, height);
    };
  }, [degrees, speed]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[900]"
    />
  );
}
