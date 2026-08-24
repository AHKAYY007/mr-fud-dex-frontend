import { FastAverageColor } from "fast-average-color";

export async function getDominantColor(img: HTMLImageElement) {
  const fac = new FastAverageColor();
  try {
    const color = await fac.getColorAsync(img);

    // Determine contrast color for text
    const textColor = getContrastColor(color.rgb);

    return {
      hex: color.hex, // background color
      isDark: color.isDark,
      isLight: color.isLight,
      textColor, // recommended text color
    };
  } catch (error) {
    console.error("Color extraction failed:", error);
    return {
      hex: "#000000",
      isDark: true,
      isLight: false,
      textColor: "#FFFFFF",
    };
  }
}

// Helper: returns black or white based on luminance
function getContrastColor(rgb: string): string {
  const [r, g, b] = rgb
    .replace(/[^\d,]/g, "")
    .split(",")
    .map(Number);

  // Calculate luminance
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  return luminance > 0.5 ? "#000000" : "#FFFFFF";
}
