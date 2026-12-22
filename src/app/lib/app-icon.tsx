import { ImageResponse } from "next/og";

// Original LinguaFlow mark: two centered subtitle lines in a learning card.
// The entire glyph fits within the center 80% safe circle for maskable icons.
export function renderAppIcon(size: { width: number; height: number }) {
  const w = size.width;
  return new ImageResponse(
    <div style={{ width: w, height: w, background: "#4f46e5", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: w * .065, width: w * .56, height: w * .46, borderRadius: w * .09, background: "#ffffff" }}>
        <div style={{ width: w * .35, height: w * .065, borderRadius: w * .033, background: "#4f46e5" }} />
        <div style={{ width: w * .26, height: w * .065, borderRadius: w * .033, background: "#1599a7" }} />
      </div>
    </div>,
    size,
  );
}
