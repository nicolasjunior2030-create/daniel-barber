import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: `${publicEnv.siteUrl}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${publicEnv.siteUrl}/agendar`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
  ];
}
