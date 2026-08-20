import { defineSite } from "@factory/site-core";

export default defineSite({
  slug: "site-template",
  name: "Micro Site Template",
  defaultLocale: "ko-KR",
  timezone: "Asia/Seoul",
  category: "utility",
  seo: {
    title: "Micro Site Template",
    description: "Production micro site template for Micro Web Factory.",
  },
  analytics: { enabled: true },
  sharing: { enabled: true },
});
