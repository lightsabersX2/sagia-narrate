import { describe, expect, it } from "vitest";
import { browserKokoroLanguageIssue, deviceVoiceFor, languageTag, voiceMatchesLanguage } from "../src/utils/language";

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
  it("does not choose a voice in a different language", () => {
    expect(deviceVoiceFor(voices, "Samantha", "Japanese")).toBeUndefined();
    expect(deviceVoiceFor(voices, "Samantha", undefined)?.name).toBe("Samantha");
  });
});

describe("browser Kokoro language availability", () => {
  it("requires a known story language and supports English", () => {
    expect(browserKokoroLanguageIssue(undefined)).toBe("unknown");
    expect(browserKokoroLanguageIssue("Klingon")).toBe("unknown");
    expect(browserKokoroLanguageIssue("Swedish")).toBe("unsupported");
    expect(browserKokoroLanguageIssue("French")).toBe("unsupported");
    expect(browserKokoroLanguageIssue("English (UK)")).toBeNull();
  });
});

describe("voiceMatchesLanguage", () => {
  it("only matches a known story language and handles Norwegian voice tags", () => {
    expect(voiceMatchesLanguage(voice("Alva", "sv-SE"), "Swedish")).toBe(true);
    expect(voiceMatchesLanguage(voice("Alva", "sv-SE"), "English")).toBe(false);
    expect(voiceMatchesLanguage(voice("Norwegian", "no-NO"), "Norwegian")).toBe(true);
    expect(voiceMatchesLanguage(voice("Alva", "sv-SE"), undefined)).toBe(false);
  });
});
