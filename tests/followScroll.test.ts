import { describe, expect, it } from "vitest";
import { followScrollTarget } from "../src/utils/followScroll";

const base = { viewHeight: 400, scrollTop: 0, scrollHeight: 4000, targetHeight: 24 };

describe("followScrollTarget", () => {
  it("stays put while the word is inside the calm band", () => {
    expect(followScrollTarget({ ...base, targetTop: 100 })).toBeNull();
    expect(followScrollTarget({ ...base, targetTop: 250 })).toBeNull();
  });

  it("scrolls when the word passes the lower edge of the band", () => {
    // 300 + 24 > 400 * 0.7, so the word lands at 35 % of the view.
    expect(followScrollTarget({ ...base, targetTop: 300 })).toBe(300 - 140);
  });

  it("scrolls back when the word is above the view, for example after a jump", () => {
    expect(followScrollTarget({ ...base, scrollTop: 2000, targetTop: 500 })).toBe(500 - 140);
  });

  it("never scrolls past the start or the end of the text", () => {
    expect(followScrollTarget({ ...base, scrollTop: 300, targetTop: 20 })).toBe(0);
    expect(followScrollTarget({ ...base, scrollTop: 3000, targetTop: 3950 })).toBe(3600);
  });

  it("does nothing at the end when the content cannot scroll further", () => {
    expect(followScrollTarget({ ...base, scrollTop: 3600, targetTop: 3950 })).toBeNull();
  });

  it("ignores a reader with no height", () => {
    expect(followScrollTarget({ ...base, viewHeight: 0, targetTop: 900 })).toBeNull();
  });
});
