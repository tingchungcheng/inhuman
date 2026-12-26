/** Colours from the lit top of a cloud down into its shade. */
const SHADES = ["#ffffff", "#e4f5ff", "#b9e8fd", "#8fd3fb", "#6bb9f3"];

/**
 * A cloud of square blocks for navy backgrounds. `tops` gives the height of
 * every column in blocks; the blocks get darker towards the bottom.
 */
export function PixelCloud({ tops, className = "" }: { tops: number[]; className?: string }) {
  const high = Math.max(...tops);
  return (
    <svg className={`pxcloud ${className}`} viewBox={`0 0 ${tops.length} ${high}`} shapeRendering="crispEdges" aria-hidden>
      {tops.flatMap((h, x) =>
        Array.from({ length: h }, (_, i) => {
          // uneven steps from one shade to the next look like blocks, not stripes
          const shade = Math.min(SHADES.length - 1, Math.floor((i + (x % 3 === 1 ? 1 : 0)) / 1.6));
          return <rect key={`${x}-${i}`} x={x} y={high - h + i} width={1.02} height={1.02} fill={SHADES[shade]} />;
        }),
      )}
    </svg>
  );
}
