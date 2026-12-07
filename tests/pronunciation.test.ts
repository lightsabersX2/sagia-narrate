import { describe, expect, it } from "vitest";
import { applyPronunciationLexicon, mergeLexicons } from "../src/utils/pronunciation";

describe("applyPronunciationLexicon", () => {
  it("replaces whole words only, ignoring case", () => {
    expect(applyPronunciationLexicon("Sagia and sagias", { sagia: "SAH-gee-ah" })).toBe(
      "SAH-gee-ah and sagias",
    );
  });

  it("matches longer phrases before shorter words", () => {
    const lexicon = { New: "Noo", "New York": "Noo Yawk" };
    expect(applyPronunciationLexicon("New York is new", lexicon)).toBe("Noo Yawk is Noo");
  });

  it("handles letters outside English", () => {
    expect(applyPronunciationLexicon("Göteborg är fint", { göteborg: "Yeteborj" })).toBe(
      "Yeteborj är fint",
    );
  });
});

describe("mergeLexicons", () => {
  it("lets the story lexicon override the global one", () => {
    expect(mergeLexicons({ Ove: "Oo-veh", Ann: "An" }, { ove: "Ooveh" })).toEqual({
      ove: "Ooveh",
      Ann: "An",
    });
  });
});
