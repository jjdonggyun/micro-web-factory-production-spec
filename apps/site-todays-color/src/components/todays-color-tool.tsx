"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Share2, Sparkles } from "lucide-react";
import { createAnalyticsClient } from "@factory/analytics-client";
import { Button } from "@factory/ui";
import { getNextColor, type DailyColor } from "@/lib/colors";

export function TodaysColorTool({ initialColor }: { initialColor: DailyColor }) {
  const [color, setColor] = useState(initialColor);
  const analytics = useMemo(() => {
    const siteKey = process.env.NEXT_PUBLIC_SITE_KEY;
    const controlApiUrl = process.env.NEXT_PUBLIC_CONTROL_API_URL;
    if (!siteKey || !controlApiUrl) {
      return null;
    }
    return createAnalyticsClient({
      siteKey,
      endpoint: new URL("/api/v1/events", controlApiUrl).toString(),
    });
  }, []);

  useEffect(() => {
    const pageViewInput = {
      eventName: "page_view" as const,
      pageUrl: window.location.href,
      ...(document.referrer ? { referrer: document.referrer } : {}),
    };
    analytics?.track({
      ...pageViewInput,
    });
  }, [analytics]);

  useEffect(() => {
    analytics?.track({
      eventName: "result_view",
      pageUrl: window.location.href,
      properties: { colorId: color.id },
    });
  }, [analytics, color.id]);

  useEffect(() => {
    if (!analytics) {
      return;
    }
    const flushOnPageHide = () => analytics.flushWithBeacon();
    window.addEventListener("pagehide", flushOnPageHide);
    return () => {
      window.removeEventListener("pagehide", flushOnPageHide);
      analytics.dispose();
    };
  }, [analytics]);

  function viewNextColor() {
    analytics?.track({
      eventName: "tool_start",
      pageUrl: window.location.href,
    });
    const nextColor = getNextColor(color.id);
    setColor(nextColor);
    analytics?.track({
      eventName: "tool_complete",
      pageUrl: window.location.href,
      properties: { colorId: nextColor.id },
    });
    void analytics?.flush().catch(() => undefined);
  }

  async function shareColor() {
    analytics?.track({
      eventName: "share_click",
      pageUrl: window.location.href,
      properties: { provider: "web_share", colorId: color.id },
    });
    void analytics?.flush().catch(() => undefined);
    const shareData = {
      title: `Today's Color: ${color.name}`,
      text: `${color.name} ${color.hex} - ${color.headline}`,
      url: window.location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          throw error;
        }
      }
    } else {
      await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`);
    }
  }

  return (
    <main className="min-h-screen bg-[#f8faf9]">
      <section className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-6 py-10">
        <div className="grid items-center gap-8 lg:grid-cols-[1fr_380px]">
          <div>
            <p className="text-sm font-semibold uppercase text-emerald-700">Today's Color</p>
            <h1 className="mt-4 max-w-2xl text-5xl font-semibold leading-tight text-zinc-950">
              {color.name}
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-zinc-700">{color.headline}</p>
            <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-600">{color.description}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button type="button" onClick={viewNextColor}>
                <RefreshCw size={17} aria-hidden />
                Try another
              </Button>
              <Button type="button" variant="secondary" onClick={() => void shareColor()}>
                <Share2 size={17} aria-hidden />
                Share
              </Button>
            </div>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <div
              className="flex aspect-square items-end rounded-md p-5"
              style={{ backgroundColor: color.hex }}
              aria-label={`${color.name} swatch`}
            >
              <div className="rounded-md bg-white/85 px-3 py-2 text-sm font-semibold text-zinc-950">
                {color.hex}
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-zinc-950">{color.name}</p>
                <p className="mt-1 text-sm text-zinc-600">{color.id}</p>
              </div>
              <Sparkles size={20} className="text-emerald-700" aria-hidden />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
