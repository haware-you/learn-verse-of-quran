import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { newer, VERSION } from "../src/lib/update.ts";

describe("updates", () => {
  it("offers only a higher version", () => {
    expect(newer("v0.22.0", "0.21.0")).toBe("0.22.0");
    expect(newer("v0.100.0", "0.22.9")).toBe("0.100.0");
    expect(newer("v1.0.0", "0.99.99")).toBe("1.0.0");
    expect(newer("v0.21.0", "0.21.0")).toBeNull();
    expect(newer("v0.20.9", "0.21.0")).toBeNull();
  });
  it("ignores an answer that is not a version", () => {
    for (const odd of [undefined, null, 3, "", "latest", "v1.2", "v1.2.3/../x", "v1.2.3-beta"]) expect(newer(odd, "0.21.0")).toBeNull();
  });
  it("knows its own version: the Android one is the same", () => {
    expect(readFileSync("android/app/build.gradle", "utf8")).toContain(`versionName "${VERSION}"`);
  });
});
