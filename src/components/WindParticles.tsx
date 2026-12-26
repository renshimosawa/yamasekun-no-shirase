"use client";

import { useEffect, useRef } from "react";

type WindParticlesProps = {
  /** 気象の風向（風が吹いてくる向き）。0〜360度。null なら描かない */
  degrees: number | null;
  /** 風速（m/s）。null または 0 なら描かない */
  speed: number | null;
};

type Particle = {
  /** 始点 */
  x0: number;
  y0: number;
  /** 経過フレーム数 */
  age: number;
  /** 寿命（フレーム数）。この間に始点から終点まで進む */
  maxAge: number;
};

// 画面の面積あたりの粒子数と上限
const AREA_PER_PARTICLE = 15000;
const MAX_PARTICLES = 150;
// 空気の密度（kg/m³）。風圧 = ½ × 密度 × 風速²（Pa）
const AIR_DENSITY = 1.225;
// 始点から終点までの距離（CSS px）。風圧 1Pa あたりの長さと、下限・上限
const PX_PER_PASCAL = 0.5;
const MIN_TRAVEL = 10;
const MAX_TRAVEL = 60;
// 1本の線の寿命（フレーム数）。60fps で約1〜1.7秒
const MIN_LIFETIME = 60;
const MAX_LIFETIME = 100;
// 尾の長さ（進んだ距離に対する割合）
const TAIL_RATIO = 0.6;
// 線の色と太さ
const STROKE_RGB = "23, 37, 84";
const MAX_ALPHA = 0.9;
// 尾の端の濃さ（先頭の濃さに対する割合）
const TAIL_ALPHA_RATIO = 0.3;
const LINE_WIDTH = 3;
// 出てくる時・消える時に薄くするフレーム数
const FADE_IN_FRAMES = 10;
const FADE_OUT_FRAMES = 15;

/** 風速（m/s）から風圧（Pa）を求める */
export function windPressure(speed: number): number {
  return 0.5 * AIR_DENSITY * speed * speed;
}

/** 風圧に応じた、始点から終点までの距離（CSS px） */
function travelDistance(speed: number): number {
  const distance = MIN_TRAVEL + windPressure(speed) * PX_PER_PASCAL;
  return Math.min(MAX_TRAVEL, distance);
}

/**
 * 画面全体に、風向に合わせて動く短い線を描く（Windy の粒子表示をモデルにしている）。
 * 線は画面を横切らず、ランダムな始点から終点まで進んで消え、別の場所に出直す。
 * 始点から終点までの距離は風圧（風速の2乗に比例）で決まり、寿命はほぼ一定なので、
 * 風が強いほど速く、長く動く。
 * 観測点が1つなので、画面全体で同じ向きの風になる。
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

    // 風向は「吹いてくる向き」なので、線は +180° の「吹いていく向き」へ進む
    const toward = (((degrees + 180) % 360) * Math.PI) / 180;
    const ux = Math.sin(toward);
    const uy = -Math.cos(toward);
    const travel = travelDistance(speed);

    let width = 0;
    let height = 0;
    let particles: Particle[] = [];

    // initial が true の時（表示を付けた直後）は、途中まで進んだ状態で出して、
    // 全部の線が同時に出て同時に消えないようにする
    const spawn = (initial: boolean): Particle => {
      const maxAge =
        MIN_LIFETIME + Math.random() * (MAX_LIFETIME - MIN_LIFETIME);
      return {
        x0: Math.random() * width,
        y0: Math.random() * height,
        age: initial ? Math.random() * maxAge : 0,
        maxAge,
      };
    };

    // 経過フレーム t の時の位置。風向きにまっすぐ進む
    const positionAt = (p: Particle, t: number) => {
      const along = (travel * t) / p.maxAge;
      return { x: p.x0 + ux * along, y: p.y0 + uy * along };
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
      ctx.lineWidth = LINE_WIDTH;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const count = Math.min(
        MAX_PARTICLES,
        Math.round((width * height) / AREA_PER_PARTICLE),
      );
      particles = Array.from({ length: count }, () => spawn(true));
    };

    resize();
    window.addEventListener("resize", resize);

    let frameId = 0;

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.age += 1;
        if (p.age > p.maxAge) {
          particles[i] = spawn(false);
          continue;
        }

        // 尾は、今の位置から TAIL_RATIO 分の寿命だけさかのぼった所まで
        const tailAge = Math.max(0, p.age - p.maxAge * TAIL_RATIO);
        const head = positionAt(p, p.age);
        const tail = positionAt(p, tailAge);

        // 出てくる時と消える時に、線全体をふわっと薄くする
        const alpha =
          Math.min(
            1,
            p.age / FADE_IN_FRAMES,
            (p.maxAge - p.age) / FADE_OUT_FRAMES,
          ) * MAX_ALPHA;
        if (alpha <= 0.01) {
          continue;
        }

        // 尾の端ほど薄く、先頭ほど濃くする
        const gradient = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
        gradient.addColorStop(0, `rgba(${STROKE_RGB}, ${alpha * TAIL_ALPHA_RATIO})`);
        gradient.addColorStop(1, `rgba(${STROKE_RGB}, ${alpha})`);
        ctx.strokeStyle = gradient;

        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(head.x, head.y);
        ctx.stroke();
      }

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
