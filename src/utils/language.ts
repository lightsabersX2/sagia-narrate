const TAGS: Record<string, string> = {
  english: "en", swedish: "sv", spanish: "es", french: "fr", german: "de", italian: "it", portuguese: "pt",
  dutch: "nl", danish: "da", norwegian: "nb", finnish: "fi", polish: "pl", russian: "ru", japanese: "ja",
  chinese: "zh", mandarin: "zh", korean: "ko", hindi: "hi", arabic: "ar", turkish: "tr", greek: "el", czech: "cs",
};

/** The two-letter language tag for a story language such as "Swedish", or null when it is unknown. */
export function languageTag(language?: string): string | null {
  if (!language) return null;
  return TAGS[language.trim().toLowerCase().split(/[\s(]/)[0]] ?? null;
}

export function voiceMatchesLanguage(voice: SpeechSynthesisVoice, language?: string): boolean {
  const tag = languageTag(language);
  if (!tag) return false;
  const voiceTag = voice.lang.toLowerCase().replace("_", "-").split("-")[0];
  return voiceTag === tag || (tag === "nb" && voiceTag === "no");
}

/** Picks a device voice that speaks the story's language, keeping the person's own choice when it already does. */
export function deviceVoiceFor(
  voices: SpeechSynthesisVoice[],
  selectedName: string,
  language?: string,
): SpeechSynthesisVoice | undefined {
  const selected = voices.find((v) => v.name === selectedName);
  const tag = languageTag(language);
  if (!tag) return selected ?? voices[0];
  const speaks = (v: SpeechSynthesisVoice) => voiceMatchesLanguage(v, language);
  if (selected && speaks(selected)) return selected;
  return voices.find((v) => speaks(v) && v.default) ?? voices.find(speaks);
}

/** Whether browser Kokoro can synthesize a story, independently of recorded samples. */
export function browserKokoroLanguageIssue(language?: string): "unknown" | "unsupported" | null {
  const tag = languageTag(language);
  return !tag ? "unknown" : tag === "en" ? null : "unsupported";
}
