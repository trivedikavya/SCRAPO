import { useEffect, useId, useState } from "react";
import { motion } from "framer-motion";
import { cn } from "../lib/utils";

// opentype.js types only — actual load uses fetch + parse for browser ESM safety
type OpentypeFont = {
  unitsPerEm: number;
  charToGlyph: (char: string) => OpentypeGlyph;
};
type OpentypeGlyph = {
  advanceWidth?: number;
  getPath: (x: number, y: number, fontSize: number) => { toPathData: (decimals: number) => string };
};
// opentype.js ships no type declarations; describe just the shape we use so
// we can avoid `any` when unwrapping its ESM default export.
type OpentypeModuleShape = {
  default?: { parse?: (buffer: ArrayBuffer) => OpentypeFont };
  parse?: (buffer: ArrayBuffer) => OpentypeFont;
};

interface SignatureProps {
  /** Text to generate signature for */
  text?: string;
  /** Color of the signature path */
  color?: string;
  /** Font size of the signature */
  fontSize?: number;
  /** Animation duration in seconds */
  duration?: number;
  /** Delay before animation starts in seconds */
  delay?: number;
  /** Additional CSS classes */
  className?: string;
  /** Only animate when in view */
  inView?: boolean;
  /** Only animate once */
  once?: boolean;
  /** Custom font URL to load */
  fontUrl?: string;
}

export function Signature({
  text = "Signature",
  color = "currentColor",
  fontSize = 32,
  duration = 1.5,
  delay = 0,
  className,
  inView = false,
  once = true,
  fontUrl,
}: SignatureProps) {
  const [paths, setPaths] = useState<string[]>([]);
  const [width, setWidth] = useState<number>(300);

  const height = fontSize * 3;
  const horizontalPadding = fontSize * 0.1;
  const baseline = fontSize * 1.5; // shift down so ascenders aren't clipped

  const rawId = useId().replace(/:/g, "");
  const maskId = `sig-mask-${rawId}`;

  useEffect(() => {
    async function load() {
      try {
        // Dynamic import — avoids ESM default-export ambiguity at module parse time
        const opentype = (await import("opentype.js")) as unknown as OpentypeModuleShape;
        // opentype.js v2 ESM: actual API lives on .default
        const parse = opentype.default?.parse ?? opentype.parse;

        if (typeof parse !== "function") {
          throw new Error("opentype.parse is not available");
        }

        // Font paths to try in order
        const fontPaths = fontUrl
          ? [fontUrl]
          : [
            "/LastoriaBoldRegular.otf",
            "https://www.componentry.fun/LastoriaBoldRegular.otf",
          ];

        let font: OpentypeFont | null = null;

        for (const path of fontPaths) {
          try {
            const res = await fetch(path);
            if (!res.ok) continue;
            const buffer = await res.arrayBuffer();
            font = parse(buffer);
            break;
          } catch {
            // try next
          }
        }

        if (!font) throw new Error("Font could not be loaded");

        let x = horizontalPadding;
        const newPaths: string[] = [];

        for (const char of text) {
          const glyph = font.charToGlyph(char);
          const glyphPath = glyph.getPath(x, baseline, fontSize);
          newPaths.push(glyphPath.toPathData(3));
          const adv = glyph.advanceWidth ?? font.unitsPerEm;
          x += adv * (fontSize / font.unitsPerEm);
        }

        setPaths(newPaths);
        setWidth(x + horizontalPadding);
      } catch (err) {
        console.error("Signature font load error:", err);
        setPaths([]);
        setWidth(text.length * fontSize * 0.6);
      }
    }

    load();
  }, [text, fontSize, baseline, horizontalPadding, fontUrl]);

  const variants = {
    hidden: { pathLength: 0, opacity: 0 },
    visible: { pathLength: 1, opacity: 1 },
  };

  return (
    <motion.svg
      key={paths.length}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      className={cn("overflow-visible max-w-full h-auto", className)}
      initial="hidden"
      whileInView={inView ? "visible" : undefined}
      animate={inView ? undefined : "visible"}
      viewport={{ once }}
    >
      <defs>
        {/* Mask: thick animated stroke reveals the fill underneath */}
        <mask id={maskId} maskUnits="userSpaceOnUse">
          {paths.map((d, i) => (
            <motion.path
              key={i}
              d={d}
              stroke="white"
              strokeWidth={fontSize * 0.22}
              fill="none"
              variants={variants}
              transition={{
                pathLength: {
                  delay: delay + i * 0.2,
                  duration,
                  ease: "easeInOut",
                },
                opacity: { delay: delay + i * 0.2 + 0.01, duration: 0.01 },
              }}
              vectorEffect="non-scaling-stroke"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </mask>
      </defs>

      {/* Outline strokes — animate path draw */}
      {paths.map((d, i) => (
        <motion.path
          key={i}
          d={d}
          stroke={color}
          strokeWidth={2}
          fill="none"
          variants={variants}
          transition={{
            pathLength: {
              delay: delay + i * 0.2,
              duration,
              ease: "easeInOut",
            },
            opacity: { delay: delay + i * 0.2 + 0.01, duration: 0.01 },
          }}
          vectorEffect="non-scaling-stroke"
          strokeLinecap="butt"
          strokeLinejoin="round"
        />
      ))}

      {/* Filled glyphs revealed by mask */}
      <g mask={`url(#${maskId})`}>
        {paths.map((d, i) => (
          <path key={i} d={d} fill={color} />
        ))}
      </g>
    </motion.svg>
  );
}
