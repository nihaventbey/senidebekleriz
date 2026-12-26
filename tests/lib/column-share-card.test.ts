import { describe, expect, it } from "vitest";
import {
  formatShareCardFilename,
  getShareCardDimensions,
} from "@/lib/reading/column-share-card-canvas";

describe("column share card helpers", () => {
  it("returns exact dimensions for 9:16 story and 16:9 landscape", () => {
    expect(getShareCardDimensions("9:16")).toEqual({ width: 1080, height: 1920 });
    expect(getShareCardDimensions("16:9")).toEqual({ width: 1920, height: 1080 });
  });

  it("formats safe filenames per ratio", () => {
    expect(formatShareCardFilename("nalan-caliskan-26-12-2026-ayna", "9:16")).toBe(
      "senidebekleriz-nalan-caliskan-26-12-2026-ayna-9x16.png"
    );
    expect(formatShareCardFilename("nalan-caliskan-26-12-2026-ayna", "16:9")).toBe(
      "senidebekleriz-nalan-caliskan-26-12-2026-ayna-16x9.png"
    );
  });
});
