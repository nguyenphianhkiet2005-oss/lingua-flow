import type { CSSProperties } from "react";

type CatMascotProps = {
  size?: "small" | "medium" | "large";
  mood?: "learn" | "celebrate" | "sleep";
  className?: string;
};

export default function CatMascot({ size = "medium", mood = "learn", className = "" }: CatMascotProps) {
  const style = { "--mascot-size": size === "small" ? "84px" : size === "large" ? "248px" : "148px" } as CSSProperties;
  return (
    <div className={`cat-mascot cat-mascot-${size} cat-mascot-${mood} ${className}`.trim()} style={style} aria-label="LinguaFlow cat mascot" role="img">
      <svg viewBox="0 0 260 245" aria-hidden="true">
        <path className="cat-shadow" d="M35 220c35-21 157-24 191 0 8 6-2 13-17 14H51c-18-1-24-7-16-14Z" />
        <path className="cat-body" d="M72 116c0-42 26-78 64-78s65 36 65 78v51c0 28-27 48-65 48s-64-20-64-48Z" />
        <path className="cat-ear" d="M77 75 66 15c-2-11 8-17 17-10l42 37Z" />
        <path className="cat-ear" d="m183 75 11-60c2-11-8-17-17-10l-42 37Z" />
        <path className="cat-ear-inner" d="m81 54-6-31 24 25Z" />
        <path className="cat-ear-inner" d="m179 54 6-31-24 25Z" />
        <path className="headphone-band" d="M69 105c-5-57 24-91 67-91s72 34 67 91" />
        <path className="headphone-cup" d="M54 94c0-14 10-24 23-24h8v55h-8c-13 0-23-10-23-24Z" />
        <path className="headphone-cup" d="M206 94c0-14-10-24-23-24h-8v55h8c13 0 23-10 23-24Z" />
        <path className="cat-face" d="M98 113c6-7 15-7 21 0M141 113c6-7 15-7 21 0" />
        <circle className="cat-eye" cx="111" cy="126" r="4" /><circle className="cat-eye" cx="149" cy="126" r="4" />
        <path className="cat-nose" d="m126 133 5 4-5 4-5-4Z" />
        <path className="cat-mouth" d="M126 141c-6 8-13 7-17 2m17-2c6 8 13 7 17 2" />
        <path className="cat-paw" d="M81 178c-14 8-21 19-18 29 3 9 16 8 26-3l18-20Z" />
        <path className="cat-paw" d="m171 184 18 20c10 11 23 12 26 3 3-10-4-21-18-29Z" />
        <path className="laptop-screen" d="M66 158h128v56H66Z" />
        <path className="laptop-glow" d="M77 168h106v34H77Z" />
        <path className="laptop-base" d="M50 214h160l16 13H34Z" />
        <path className="laptop-key" d="M99 219h62" />
        {mood === "celebrate" && <path className="sparkle" d="m35 45 5 12 12 5-12 5-5 12-5-12-12-5 12-5Zm192 57 4 9 9 4-9 4-4 9-4-9-9-4 9-4Z" />}
      </svg>
    </div>
  );
}
