import { useEffect, useRef } from 'react';

// Emoji that walk along the chart's area curves, following the pointer horizontally.
// Order matches the order of <Area> elements in the chart.
const WALKERS = [
  { emoji: '🐓', label: 'masuk', flips: true },
  { emoji: '🍗', label: 'keluar', flips: false },
];

const EASE = 0.16; // fraction of the remaining distance covered per frame
const MOVE_EPSILON = 0.4; // px/frame below which the walker counts as standing still

// Finds the point on an x-monotone SVG path whose x is closest to targetX.
function pointAtX(path, targetX) {
  const total = path.getTotalLength();
  if (!total) return null;
  let lo = 0;
  let hi = total;
  let point = path.getPointAtLength(0);
  for (let i = 0; i < 22; i += 1) {
    const mid = (lo + hi) / 2;
    point = path.getPointAtLength(mid);
    if (point.x < targetX) lo = mid;
    else hi = mid;
  }
  return point;
}

export default function ChartWalker({ containerRef }) {
  const walkerRefs = useRef([]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let targetX = null;
    let currentX = null;
    let facing = 1; // 1 = emoji's natural direction (left), -1 = mirrored (right)
    let frame = 0;

    const nodes = () => walkerRefs.current.filter(Boolean);

    function hide() {
      nodes().forEach((node) => node.classList.remove('is-visible', 'is-walking'));
    }

    function render() {
      frame = 0;
      if (targetX == null) return;
      const svg = container.querySelector('svg.recharts-surface');
      const paths = container.querySelectorAll('.recharts-area-curve');
      if (!svg || !paths.length) return;

      const svgBox = svg.getBoundingClientRect();
      const wrapBox = container.getBoundingClientRect();
      const offsetX = svgBox.left - wrapBox.left;
      const offsetY = svgBox.top - wrapBox.top;

      const delta = targetX - currentX;
      const step = reduceMotion ? delta : delta * EASE;
      currentX += step;
      const moving = Math.abs(step) > MOVE_EPSILON;
      if (moving) facing = step > 0 ? -1 : 1;

      nodes().forEach((node, i) => {
        const path = paths[i];
        if (!path) return;
        const box = path.getBBox();
        const x = Math.min(Math.max(currentX, box.x), box.x + box.width);
        const point = pointAtX(path, x);
        if (!point) return;
        const flip = WALKERS[i].flips ? facing : 1;
        node.style.transform = `translate(${offsetX + point.x}px, ${offsetY + point.y}px) translate(-50%, -78%) scaleX(${flip})`;
        node.classList.add('is-visible');
        node.classList.toggle('is-walking', moving);
      });

      if (Math.abs(targetX - currentX) > 0.2) frame = requestAnimationFrame(render);
      else nodes().forEach((node) => node.classList.remove('is-walking'));
    }

    function onMove(e) {
      const svg = container.querySelector('svg.recharts-surface');
      if (!svg) return;
      const x = e.clientX - svg.getBoundingClientRect().left;
      if (currentX == null) currentX = x;
      targetX = x;
      if (!frame) frame = requestAnimationFrame(render);
    }

    function onLeave() {
      targetX = null;
      currentX = null;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      hide();
    }

    container.addEventListener('pointermove', onMove);
    container.addEventListener('pointerdown', onMove);
    container.addEventListener('pointerleave', onLeave);
    return () => {
      container.removeEventListener('pointermove', onMove);
      container.removeEventListener('pointerdown', onMove);
      container.removeEventListener('pointerleave', onLeave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [containerRef]);

  return (
    <div className="chart-walkers" aria-hidden="true">
      {WALKERS.map((walker, i) => (
        <span
          key={walker.label}
          ref={(node) => {
            walkerRefs.current[i] = node;
          }}
          className={`chart-walker chart-walker-${walker.label}`}
        >
          <span className="chart-walker-body">{walker.emoji}</span>
        </span>
      ))}
    </div>
  );
}
