export type DailyColor = {
  id: string;
  name: string;
  hex: string;
  headline: string;
  description: string;
};

const palette: [DailyColor, ...DailyColor[]] = [
  {
    id: "calm-mint",
    name: "Calm Mint",
    hex: "#8bd7c1",
    headline: "A clear reset for a noisy day",
    description: "Good for decisions that need patience, order, and a little room to breathe.",
  },
  {
    id: "signal-coral",
    name: "Signal Coral",
    hex: "#ff7a6b",
    headline: "Warm momentum without the rush",
    description: "Good for starting the thing you keep circling back to.",
  },
  {
    id: "steady-ink",
    name: "Steady Ink",
    hex: "#263238",
    headline: "Focus with a clean edge",
    description: "Good for trimming noise and finishing one useful piece of work.",
  },
  {
    id: "morning-lime",
    name: "Morning Lime",
    hex: "#c5e86c",
    headline: "Fresh energy, lightly held",
    description: "Good for playful experiments that still need a real result.",
  },
];

export function getColorForDate(date: Date): DailyColor {
  const seed = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const index = Math.abs(Math.floor(seed / 86_400_000)) % palette.length;
  return palette[index] ?? palette[0];
}

export function getNextColor(currentId: string): DailyColor {
  const currentIndex = palette.findIndex((color) => color.id === currentId);
  return palette[(currentIndex + 1) % palette.length] ?? palette[0];
}
