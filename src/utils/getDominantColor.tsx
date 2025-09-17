import { FastAverageColor } from "fast-average-color";

export async function getDominantColor(img: HTMLImageElement) {
  const fac = new FastAverageColor();
  try {
    const color = await fac.getColorAsync(img);
    return {
      hex: color.hex,
      isDark: color.isLight,
    };
  } catch (error) {
    console.error("Color extraction failed:", error);
    return {
      hex: "#000000",
      isDark: true,
    };
  }
}
