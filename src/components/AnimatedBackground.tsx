import type { CSSProperties } from "react";

/**
 * Decorative animated backdrop: soft drifting colour blobs, a gently panning
 * dot grid and a few floating shapes. Pure CSS (no JS), fixed behind all
 * content, ignores pointer events and is hidden from assistive tech.
 */

type Shape = {
  kind: "ring" | "dot" | "square" | "plus";
  left: string;
  top: string;
  size: number;
  color: string;
  duration: number;
  delay: number;
  rotate?: number;
  dx?: number;
  dy?: number;
};

const SHAPES: Shape[] = [
  { kind: "ring", left: "7%", top: "20%", size: 64, color: "#818cf8", duration: 19, delay: 0, dx: 18, dy: -30 },
  { kind: "plus", left: "22%", top: "72%", size: 30, color: "#fbbf24", duration: 22, delay: -4, rotate: 10, dx: -12, dy: -24 },
  { kind: "dot", left: "38%", top: "12%", size: 16, color: "#f472b6", duration: 16, delay: -2, dx: 20, dy: 22 },
  { kind: "square", left: "64%", top: "16%", size: 40, color: "#38bdf8", duration: 24, delay: -7, rotate: 18, dx: -18, dy: 26 },
  { kind: "ring", left: "88%", top: "46%", size: 44, color: "#34d399", duration: 21, delay: -9, dx: -14, dy: -28 },
  { kind: "dot", left: "78%", top: "82%", size: 20, color: "#818cf8", duration: 17, delay: -3, dx: 12, dy: -20 },
  { kind: "plus", left: "52%", top: "58%", size: 26, color: "#f472b6", duration: 26, delay: -11, rotate: -8, dx: 16, dy: 24 },
  { kind: "square", left: "4%", top: "56%", size: 34, color: "#fbbf24", duration: 23, delay: -6, rotate: -14, dx: 20, dy: -22 },
  { kind: "dot", left: "93%", top: "14%", size: 14, color: "#34d399", duration: 15, delay: -1, dx: -10, dy: 26 },
];

export default function AnimatedBackground() {
  return (
    <div className="bg-stage" aria-hidden="true">
      <div className="bg-blob bg-blob-1" />
      <div className="bg-blob bg-blob-2" />
      <div className="bg-blob bg-blob-3" />
      <div className="bg-blob bg-blob-4" />
      <div className="bg-blob bg-blob-5" />
      <div className="bg-grid">
        <div className="bg-grid-dots" />
      </div>
      {SHAPES.map((s, i) => {
        const style = {
          left: s.left,
          top: s.top,
          "--s": `${s.size}px`,
          "--col": s.color,
          "--dur": `${s.duration}s`,
          "--delay": `${s.delay}s`,
          "--rot": `${s.rotate ?? 0}deg`,
          "--dx": `${s.dx ?? 14}px`,
          "--dy": `${s.dy ?? -26}px`,
        } as CSSProperties;
        return <span key={i} className={`bg-shape bg-shape-${s.kind}`} style={style} />;
      })}
    </div>
  );
}
