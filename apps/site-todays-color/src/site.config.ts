import { defineSite } from "@factory/site-core";

export default defineSite({
  slug: "todays-color",
  name: "Today's Color",
  defaultLocale: "en-US",
  timezone: "Asia/Seoul",
  category: "fun",
  seo: {
    title: "Today's Color",
    description: "Discover a color and a small prompt for your day.",
  },
  analytics: { enabled: true },
  sharing: { enabled: true },
});
