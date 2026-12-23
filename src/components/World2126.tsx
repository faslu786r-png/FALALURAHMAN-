import { CSSProperties, ReactNode, useEffect, useRef, useState } from "react";
import { Sunrise } from "lucide-react";
import { Language } from "../types";
import { UI_TRANSLATIONS } from "../data/courses";
import { startBeneathScene } from "./beneathScene";
import worldArt from "../assets/world2126/world-2126.svg";
import oneLifeArt from "../assets/world2126/one-life-2126.svg";

interface World2126Props {
  language: Language;
}

const FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Unbounded:wght@400;500;800&family=Instrument+Sans:wght@500;600&display=swap";
const DISPLAY = "'Unbounded', system-ui, sans-serif";
const BODY = "'Instrument Sans', system-ui, sans-serif";

/** Converts a length on an artboard of the given width to a share of the frame, so text scales with the art. */
const scaleTo = (artboardWidth: number) => (px: number) => `${(px / artboardWidth) * 100}cqw`;

/** Text that would be too small to read on a phone; it moves to the caption under the picture there. */
const FINE_PRINT = "max-sm:invisible";

interface ArtFrameProps {
  width: number;
  height: number;
  background: string;
  color: string;
  maxWidth: string;
  caption?: ReactNode;
  children: ReactNode;
}

function ArtFrame({ width, height, background, color, maxWidth, caption, children }: ArtFrameProps) {
  return (
    <figure className="mx-auto w-full" style={{ maxWidth }} dir="ltr" lang="en">
      <div
        className="relative w-full overflow-hidden rounded-2xl border border-slate-800"
        style={{ aspectRatio: `${width} / ${height}`, containerType: "inline-size", background, color }}
      >
        {children}
      </div>
      {caption && <figcaption className="mt-3 flex flex-col gap-1 text-sm text-slate-400 sm:hidden">{caption}</figcaption>}
    </figure>
  );
}

function BeneathTheSurface() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const aboveRef = useRef<HTMLParagraphElement>(null);
  const belowRef = useRef<HTMLParagraphElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canvasRef.current || !aboveRef.current || !belowRef.current) return;
    try {
      return startBeneathScene({ canvas: canvasRef.current, above: aboveRef.current, below: belowRef.current });
    } catch (err) {
      setError(`3D view could not start.\n${err instanceof Error ? err.message : String(err)}`);
    }
  }, []);

  const s = scaleTo(1080);
  const line: CSSProperties = { left: s(72), right: s(72), bottom: s(96), fontWeight: 400, fontSize: s(40), lineHeight: 1.4 };

  return (
    <ArtFrame width={1080} height={1920} background="#10253A" color="#FFF6E6" maxWidth="max(320px, calc(85vh * 9 / 16))">
      <canvas
        ref={canvasRef}
        width={720}
        height={1280}
        role="img"
        aria-label="A moving 3D scene. A perfect golden city floats on a calm sea in 2036. Beneath the water, red threads run from every person to a giant eye, sand pours from the crumbling island, old homes lie drowned, and a child guards one small glowing tree."
        className="absolute inset-0 block h-full w-full cursor-grab touch-pan-y active:cursor-grabbing"
      />
      <div className="pointer-events-none absolute inset-0" style={{ fontFamily: DISPLAY }}>
        <h3
          className="absolute"
          style={{ left: s(64), top: s(72), fontWeight: 800, fontSize: s(170), lineHeight: 1, letterSpacing: "-0.04em" }}
        >
          2036
        </h3>
        <p ref={aboveRef} className="absolute" style={line}>
          Everything looks perfect from up here.
        </p>
        <p ref={belowRef} className="absolute" style={{ ...line, opacity: 0 }}>
          The truth was always under the water.
        </p>
      </div>
      {error && (
        <div className="absolute inset-0 flex items-center justify-center whitespace-pre-line p-6 text-center text-sm font-medium leading-relaxed">
          {error}
        </div>
      )}
    </ArtFrame>
  );
}

const WORLD_LABELS: { text: string; left: number; top: number; width: number; align?: "right"; color?: string }[] = [
  { text: "A small town on the Moon", left: 218, top: 468, width: 170 },
  { text: "A lift that climbs to orbit", left: 900, top: 416, width: 160, align: "right" },
  { text: "Towers that grow food", left: 344, top: 706, width: 130, color: "#0B2730" },
  { text: "Trains that glide on magnets", left: 846, top: 1050, width: 330 },
  { text: "Streets that rise with the tide", left: 64, top: 1240, width: 330 },
];

function WorldPoster() {
  const s = scaleTo(1200);
  const label: CSSProperties = { fontSize: s(24), fontWeight: 600, lineHeight: 1.2 };

  return (
    <ArtFrame
      width={1200}
      height={1600}
      background="#0F4453"
      color="#FFF6DF"
      maxWidth="56rem"
      caption={
        <>
          <p className="font-semibold text-white">The world, 100 years from now</p>
          <p>The same sunrise, seen by our great-grandchildren.</p>
          <ul className="list-disc pl-5">
            {WORLD_LABELS.map(({ text }) => (
              <li key={text}>{text}</li>
            ))}
            <li>Mangrove forests that guard the coast</li>
          </ul>
        </>
      }
    >
      <img
        src={worldArt}
        alt="Sunrise over a coastal city in 2126: garden towers, a magnetic train, floating neighbourhoods, a lift to orbit and a family watching from the shore"
        className="absolute inset-0 block h-full w-full"
      />
      <div className="absolute inset-0" style={{ fontFamily: BODY }}>
        <div className="absolute" style={{ left: s(60), top: s(56), width: s(900), fontFamily: DISPLAY }}>
          <p className={FINE_PRINT} style={{ fontWeight: 500, fontSize: s(30), lineHeight: 1.3 }}>
            The world, 100 years from now
          </p>
          <h3 style={{ margin: `${s(4)} 0 0 ${s(-12)}`, fontWeight: 800, fontSize: s(300), lineHeight: 1, letterSpacing: "-0.04em" }}>
            2126
          </h3>
        </div>

        {WORLD_LABELS.map(({ text, left, top, width, align, color }) => (
          <p
            key={text}
            className={`absolute ${FINE_PRINT}`}
            style={{ ...label, left: s(left), top: s(top), width: s(width), textAlign: align, color }}
          >
            {text}
          </p>
        ))}

        <div
          className={`absolute flex items-end justify-between ${FINE_PRINT}`}
          style={{ left: s(60), right: s(60), top: s(1486), gap: s(40) }}
        >
          <p style={{ width: s(660), fontFamily: DISPLAY, fontWeight: 500, fontSize: s(28), lineHeight: 1.35 }}>
            The same sunrise, seen by our great-grandchildren.
          </p>
          <p style={{ ...label, width: s(300), textAlign: "right" }}>Mangrove forests that guard the coast</p>
        </div>
      </div>
    </ArtFrame>
  );
}

function OneLifePoster() {
  const s = scaleTo(1600);

  return (
    <ArtFrame
      width={1600}
      height={2400}
      background="#070A1C"
      color="#FFF1C9"
      maxWidth="56rem"
      caption={
        <>
          <p className="font-semibold text-white">A whole world, grown around one life.</p>
          <p>The world, 100 years from now</p>
        </>
      }
    >
      <img
        src={oneLifeArt}
        alt="A tree as tall as the sky, with cities in its branches, grows from the sea in front of a giant sun. At its heart a parent lifts a newborn child, and a crowd on the shore looks up."
        className="absolute inset-0 block h-full w-full"
      />
      <div
        className="absolute flex items-center justify-between"
        style={{ left: s(80), right: s(80), top: s(2172), gap: s(60), fontFamily: DISPLAY }}
      >
        <h3 style={{ fontWeight: 800, fontSize: s(200), lineHeight: 1, letterSpacing: "-0.04em", color: "#FFDF94" }}>2126</h3>
        <div className={`flex flex-col ${FINE_PRINT}`} style={{ width: s(760), gap: s(14) }}>
          <p style={{ fontWeight: 500, fontSize: s(42), lineHeight: 1.3 }}>A whole world, grown around one life.</p>
          <p style={{ fontWeight: 400, fontSize: s(26), lineHeight: 1.4, color: "#F7E3B4" }}>The world, 100 years from now</p>
        </div>
      </div>
    </ArtFrame>
  );
}

export default function World2126({ language }: World2126Props) {
  const t = UI_TRANSLATIONS[language];

  return (
    <div className="flex flex-col gap-6">
      <link rel="stylesheet" href={FONTS_URL} />
      <div className="flex items-center gap-3">
        <div className="p-2.5 bg-cyan-950 border border-cyan-500/30 rounded-xl text-cyan-400">
          <Sunrise className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-white">{t.world2126}</h2>
          <p className="text-sm text-slate-400">A moving 3D scene and two posters. Drag the scene to turn it.</p>
        </div>
      </div>

      <div className="flex flex-col gap-10">
        <BeneathTheSurface />
        <WorldPoster />
        <OneLifePoster />
      </div>
    </div>
  );
}
