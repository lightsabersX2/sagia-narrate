import { describe, expect, it } from "vitest";
import { deviceVoiceFor, languageTag } from "../src/utils/language";

const voice = (name: string, lang: string, isDefault = false) => ({ name, lang, default: isDefault }) as SpeechSynthesisVoice;
const voices = [voice("Samantha", "en-US", true), voice("Alva", "sv-SE"), voice("Thomas", "fr-FR")];

describe("languageTag", () => {
  it("maps story languages to tags", () => {
    expect(languageTag("Swedish")).toBe("sv");
    expect(languageTag("English (UK)")).toBe("en");
    expect(languageTag("Klingon")).toBeNull();
    expect(languageTag(undefined)).toBeNull();
  });
});

describe("deviceVoiceFor", () => {
  it("keeps the chosen voice when it speaks the story's language", () => {
    expect(deviceVoiceFor(voices, "Samantha", "English")?.name).toBe("Samantha");
  });
  it("switches to a voice in the story's language", () => {
    expect(deviceVoiceFor(voices, "Samantha", "Swedish")?.name).toBe("Alva");
    expect(deviceVoiceFor(voices, "Samantha", "French")?.name).toBe("Thomas");
  });
  it("falls back to the chosen voice when no voice speaks the language", () => {
    expect(deviceVoiceFor(voices, "Samantha", "Japanese")?.name).toBe("Samantha");
    expect(deviceVoiceFor(voices, "Samantha", undefined)?.name).toBe("Samantha");
  });
});
