import { Share2, Sparkles } from "lucide-react";
import { Button } from "@factory/ui";

const color = {
  name: "Calm Mint",
  hex: "#8bd7c1",
  description: "A clear, balanced color shell prepared for the Today's Color reference site.",
};

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#f7f8f5]">
      <section className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-12">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_340px]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
              Today's Color
            </p>
            <h1 className="mt-4 max-w-2xl text-5xl font-semibold leading-tight text-zinc-950">
              {color.name}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-zinc-650">
              {color.description} The full daily result engine, share events, and analytics
              ingestion are Phase 1 work.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button type="button">
                <Sparkles size={17} aria-hidden />
                View color
              </Button>
              <Button type="button" variant="secondary">
                <Share2 size={17} aria-hidden />
                Share
              </Button>
            </div>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <div
              className="aspect-square rounded-md"
              style={{ backgroundColor: color.hex }}
              aria-label={`${color.name} swatch`}
            />
            <div className="mt-5 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-zinc-950">{color.name}</p>
                <p className="text-sm text-zinc-600">{color.hex}</p>
              </div>
              <span className="rounded-md bg-zinc-100 px-2 py-1 text-xs font-medium text-zinc-600">
                Reference
              </span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
