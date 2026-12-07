export type VoiceEngine = "gemini" | "kokoro" | "device";

export interface VoiceItem {
  id: string;
  name: string;
  group: string;
  subtitle?: string;
  badge?: "Top" | "Premium" | "Enhanced" | "Natural";
  isLocal?: boolean;
}

export interface VoiceGroup {
  label: string;
  voices: VoiceItem[];
}

export const GEMINI_VOICES: VoiceItem[] = [
  { id: "Kore", name: "Kore", group: "Gemini Cloud Voices", subtitle: "Warm, clear", badge: "Top" },
  { id: "Puck", name: "Puck", group: "Gemini Cloud Voices", subtitle: "Upbeat, expressive" },
  { id: "Charon", name: "Charon", group: "Gemini Cloud Voices", subtitle: "Deep, calm" },
  { id: "Fenrir", name: "Fenrir", group: "Gemini Cloud Voices", subtitle: "Rich, bold" },
  { id: "Zephyr", name: "Zephyr", group: "Gemini Cloud Voices", subtitle: "Bright, crisp" },
];

export const KOKORO_VOICES: VoiceItem[] = [
  // American English
  { id: "af_heart", name: "Heart", group: "English (US) · Female", subtitle: "af_heart", badge: "Top" },
  { id: "af_bella", name: "Bella", group: "English (US) · Female", subtitle: "af_bella", badge: "Top" },
  { id: "af_sarah", name: "Sarah", group: "English (US) · Female", subtitle: "af_sarah" },
  { id: "af_nicole", name: "Nicole", group: "English (US) · Female", subtitle: "af_nicole" },
  { id: "af_nova", name: "Nova", group: "English (US) · Female", subtitle: "af_nova" },
  { id: "af_sky", name: "Sky", group: "English (US) · Female", subtitle: "af_sky" },
  { id: "af_alloy", name: "Alloy", group: "English (US) · Female", subtitle: "af_alloy" },
  { id: "af_aoede", name: "Aoede", group: "English (US) · Female", subtitle: "af_aoede" },
  { id: "af_jessica", name: "Jessica", group: "English (US) · Female", subtitle: "af_jessica" },
  { id: "af_kore", name: "Kore", group: "English (US) · Female", subtitle: "af_kore" },
  { id: "af_river", name: "River", group: "English (US) · Female", subtitle: "af_river" },
  { id: "am_adam", name: "Adam", group: "English (US) · Male", subtitle: "am_adam", badge: "Top" },
  { id: "am_michael", name: "Michael", group: "English (US) · Male", subtitle: "am_michael" },
  { id: "am_fenrir", name: "Fenrir", group: "English (US) · Male", subtitle: "am_fenrir" },
  { id: "am_liam", name: "Liam", group: "English (US) · Male", subtitle: "am_liam" },
  { id: "am_echo", name: "Echo", group: "English (US) · Male", subtitle: "am_echo" },
  { id: "am_eric", name: "Eric", group: "English (US) · Male", subtitle: "am_eric" },
  { id: "am_onyx", name: "Onyx", group: "English (US) · Male", subtitle: "am_onyx" },
  { id: "am_puck", name: "Puck", group: "English (US) · Male", subtitle: "am_puck" },
  { id: "am_santa", name: "Santa", group: "English (US) · Male", subtitle: "am_santa" },

  // British English
  { id: "bf_emma", name: "Emma", group: "English (UK) · Female", subtitle: "bf_emma", badge: "Top" },
  { id: "bf_alice", name: "Alice", group: "English (UK) · Female", subtitle: "bf_alice" },
  { id: "bf_isabella", name: "Isabella", group: "English (UK) · Female", subtitle: "bf_isabella" },
  { id: "bf_lily", name: "Lily", group: "English (UK) · Female", subtitle: "bf_lily" },
  { id: "bm_george", name: "George", group: "English (UK) · Male", subtitle: "bm_george", badge: "Top" },
  { id: "bm_daniel", name: "Daniel", group: "English (UK) · Male", subtitle: "bm_daniel" },
  { id: "bm_fable", name: "Fable", group: "English (UK) · Male", subtitle: "bm_fable" },
  { id: "bm_lewis", name: "Lewis", group: "English (UK) · Male", subtitle: "bm_lewis" },

  // Other Languages
  { id: "ef_dora", name: "Dora", group: "Spanish", subtitle: "ef_dora" },
  { id: "em_alex", name: "Alex", group: "Spanish", subtitle: "em_alex" },
  { id: "ff_siwis", name: "Siwis", group: "French", subtitle: "ff_siwis" },
  { id: "if_sara", name: "Sara", group: "Italian", subtitle: "if_sara" },
  { id: "im_nicola", name: "Nicola", group: "Italian", subtitle: "im_nicola" },
  { id: "pf_dora", name: "Dora", group: "Portuguese (BR)", subtitle: "pf_dora" },
  { id: "pm_alex", name: "Alex", group: "Portuguese (BR)", subtitle: "pm_alex" },
  { id: "jf_alpha", name: "Alpha", group: "Japanese", subtitle: "jf_alpha" },
  { id: "jf_gongitsune", name: "Gongitsune", group: "Japanese", subtitle: "jf_gongitsune" },
  { id: "jm_kurosu", name: "Kurosu", group: "Japanese", subtitle: "jm_kurosu" },
  { id: "zf_xiaobei", name: "Xiaobei", group: "Chinese (Mandarin)", subtitle: "zf_xiaobei" },
  { id: "zm_yunxi", name: "Yunxi", group: "Chinese (Mandarin)", subtitle: "zm_yunxi" },
  { id: "hf_alpha", name: "Alpha", group: "Hindi", subtitle: "hf_alpha" },
  { id: "hm_omega", name: "Omega", group: "Hindi", subtitle: "hm_omega" },
];

export function groupItems(items: VoiceItem[]): VoiceGroup[] {
  const map = new Map<string, VoiceItem[]>();
  for (const item of items) {
    const existing = map.get(item.group);
    if (existing) existing.push(item);
    else map.set(item.group, [item]);
  }
  return Array.from(map.entries()).map(([label, voices]) => ({ label, voices }));
}

function getQualityBadge(name: string): VoiceItem["badge"] {
  const lower = name.toLowerCase();
  if (lower.includes("premium")) return "Premium";
  if (lower.includes("enhanced")) return "Enhanced";
  if (lower.includes("natural") || lower.includes("neural") || lower.includes("google")) {
    return "Natural";
  }
  return undefined;
}

function qualityScore(badge?: VoiceItem["badge"]): number {
  if (badge === "Premium") return 4;
  if (badge === "Enhanced") return 3;
  if (badge === "Natural") return 2;
  if (badge === "Top") return 1;
  return 0;
}

function formatLanguageLabel(langTag: string): string {
  const normalized = langTag.replace("_", "-");
  try {
    const langDisplay = new Intl.DisplayNames(["en"], { type: "language" });
    const regionDisplay = new Intl.DisplayNames(["en"], { type: "region" });
    const [lang, region] = normalized.split("-");
    const langName = langDisplay.of(lang) ?? normalized;
    if (region && region.length === 2) {
      const regionName = regionDisplay.of(region.toUpperCase());
      return regionName ? `${langName} (${regionName})` : langName;
    }
    return langName;
  } catch {
    return normalized;
  }
}

/**
 * Groups and sorts OS/browser SpeechSynthesis voices by language,
 * pinning the user's locale, English, and Swedish at the top, and
 * prioritizing Premium/Enhanced/Natural voices within each group.
 */
export function groupDeviceVoices(voices: SpeechSynthesisVoice[]): VoiceGroup[] {
  const browserLang =
    typeof navigator !== "undefined" ? navigator.language.split("-")[0].toLowerCase() : "en";

  const bucketMap = new Map<string, { sortPriority: number; label: string; items: VoiceItem[] }>();

  for (const voice of voices) {
    const baseLang = voice.lang.replace("_", "-").split("-")[0].toLowerCase();
    const label = formatLanguageLabel(voice.lang);
    const badge = getQualityBadge(voice.name);

    let priority = 10;
    if (baseLang === browserLang) priority = 0;
    else if (baseLang === "en") priority = 1;
    else if (baseLang === "sv") priority = 2;

    const item: VoiceItem = {
      id: voice.name,
      name: voice.name.replace(/\s*\((Enhanced|Premium)\)\s*/i, "").trim(),
      group: label,
      subtitle: voice.lang,
      badge,
      isLocal: voice.localService,
    };

    const existing = bucketMap.get(label);
    if (existing) {
      existing.items.push(item);
    } else {
      bucketMap.set(label, { sortPriority: priority, label, items: [item] });
    }
  }

  return Array.from(bucketMap.values())
    .sort((a, b) => {
      if (a.sortPriority !== b.sortPriority) return a.sortPriority - b.sortPriority;
      return a.label.localeCompare(b.label);
    })
    .map((bucket) => ({
      label: bucket.label,
      voices: bucket.items.sort((a, b) => {
        const qDiff = qualityScore(b.badge) - qualityScore(a.badge);
        if (qDiff !== 0) return qDiff;
        if (a.isLocal !== b.isLocal) return a.isLocal ? -1 : 1;
        return a.name.localeCompare(b.name);
      }),
    }));
}
