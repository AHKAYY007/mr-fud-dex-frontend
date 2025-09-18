module.exports = {
  theme: {
    extend: {
      animation: {
        ripple: "ripple 600ms ease-out",
      },
      keyframes: {
        ripple: {
          "0%": { transform: "scale(0)", opacity: 0.5 },
          "100%": { transform: "scale(4)", opacity: 0 },
        },
        blinkBackground: {
          "0%, 100%": {
            background: "linear-gradient(to right, #F7E436, #05E02B)",
          },
          "50%": {
            background: "transparent",
          },
        },
      },
    },
  },
  plugins: [require("@tailwindcss/line-clamp")],
};
