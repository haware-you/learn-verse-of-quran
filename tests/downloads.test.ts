import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { countDownloads } from "../src/lib/downloads.ts";

const release = (tag_name: string, site: number | null, app: number) => ({
  tag_name,
  assets: [...(site === null ? [] : [{ name: "MurajaahKu-Android.apk", download_count: site }]), { name: "MurajaahKu.apk", download_count: app }],
});

it("counts website downloads apart from updates inside the app", () => {
  const { website, versions } = countDownloads([release("v1.0.0", 5, 2), release("v0.23.0", 7, 30), release("v0.22.0", null, 21)]);
  expect(website).toBe(12);
  expect(versions[2]).toEqual({ version: "0.22.0", website: null, app: 21 });
});

it("uses the same two file names on the website, in the app and when publishing", () => {
  const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  expect(read("src/pages/orang-tua.astro")).toContain("latest/download/MurajaahKu-Android.apk");
  expect(read("android/app/src/site/java/com/haqstudio/murajaahku/AppUpdatePlugin.java")).toContain('"/MurajaahKu.apk"');
  expect(read(".github/workflows/signed.yml")).toContain('"v$VERSION" MurajaahKu-Android.apk MurajaahKu.apk');
});
