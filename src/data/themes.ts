import { ThemeMode } from "../types";

export type ThemePresetId =
  | "serafina"
  | "plum-mono"
  | "honey"
  | "cobalt-citrus"
  | "iris-lime"
  | "clay";

export interface ThemeTokens {
  bg: string;
  surface: string;
  surfaceHigh: string;
  card: string;
  primary: string;
  primaryBright: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  heroAction: string;
  heroActionHover: string;
  onHeroAction: string;
  heroContainer: string;
  onHeroContainer: string;
  secondaryAccent: string;
  wordPill: string;
  wordPillBorder: string;
  ink: string;
  inkMuted: string;
  dockBg: string;
}

export interface ThemePreset {
  id: ThemePresetId;
  name: string;
  category: "dual-tone" | "monochrome";
  tagline: string;
  mood: string;
  whyItWorks: string;
  tradeoff: string;
  seedColor: string;
  companionColor: string;
  light: ThemeTokens;
  dark: ThemeTokens;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "serafina",
    name: "Plum & Coral",
    category: "dual-tone",
    tagline: "Alabaster & deep aubergine lit by warm coral-terracotta",
    mood: "Personal · Intimate · Expressive",
    whyItWorks:
      "Restores the signature warm coral-on-plum tension that feels human and unmistakable. Switching light mode from yellow-beige to neutral alabaster stops the coral from feeling harsh and keeps lavender from turning chalky pink.",
    tradeoff: "Leaves warm yellow-beige behind in light mode so plum + coral can shine together.",
    seedColor: "#5E3872",
    companionColor: "#E8845C",
    light: {
      bg: "#f6f2f7",
      surface: "#ece5f0",
      surfaceHigh: "#e1d7e7",
      card: "#fcfafd",
      primary: "#5b3570",
      primaryBright: "#6d4285",
      onPrimary: "#fdfaff",
      primaryContainer: "#e7d7f2",
      onPrimaryContainer: "#291038",
      secondaryContainer: "#e4d8e8",
      onSecondaryContainer: "#311e38",
      heroAction: "#e8845c",
      heroActionHover: "#dd744b",
      onHeroAction: "#2c1108",
      heroContainer: "#fbe0d4",
      onHeroContainer: "#3a1609",
      secondaryAccent: "#7c5696",
      wordPill: "rgba(232, 132, 92, 0.28)",
      wordPillBorder: "#d96f46",
      ink: "#231629",
      inkMuted: "#5e4a67",
      dockBg: "rgba(252, 250, 253, 0.94)",
    },
    dark: {
      bg: "#151019",
      surface: "#201927",
      surfaceHigh: "#2c2335",
      card: "#261e2e",
      primary: "#dab9ff",
      primaryBright: "#e6cdff",
      onPrimary: "#30114a",
      primaryContainer: "#432b59",
      onPrimaryContainer: "#f4e4ff",
      secondaryContainer: "#3b2d45",
      onSecondaryContainer: "#f0dcf7",
      heroAction: "#f0936e",
      heroActionHover: "#f6a382",
      onHeroAction: "#2e1006",
      heroContainer: "#522a1d",
      onHeroContainer: "#ffe0d4",
      secondaryAccent: "#c9a4f5",
      wordPill: "rgba(240, 147, 110, 0.28)",
      wordPillBorder: "#f0936e",
      ink: "#f4ecf8",
      inkMuted: "#c6b3cf",
      dockBg: "rgba(32, 25, 39, 0.94)",
    },
  },
  {
    id: "cobalt-citrus",
    name: "Cobalt & Citrus",
    category: "dual-tone",
    tagline: "Crisp periwinkle-white, electric cobalt & bright tangerine",
    mood: "Vibrant · Sunny · Crisp",
    whyItWorks:
      "Pairs Material 3 Expressive electric cobalt with a sunlit tangerine-mango Play pill on an airy ice-periwinkle canvas — high energy and razor-sharp contrast without feeling sterile or dated.",
    tradeoff: "Cooler, more daytime-energetic canvas than warm cream paper.",
    seedColor: "#3152C7",
    companionColor: "#FF9F43",
    light: {
      bg: "#f3f5fc",
      surface: "#e6ebf8",
      surfaceHigh: "#d8e0f3",
      card: "#fcfdff",
      primary: "#3152c7",
      primaryBright: "#3f63e0",
      onPrimary: "#fbfcff",
      primaryContainer: "#dce5ff",
      onPrimaryContainer: "#0d1f5c",
      secondaryContainer: "#e1e7f6",
      onSecondaryContainer: "#1c2647",
      heroAction: "#ff9f43",
      heroActionHover: "#f48e2c",
      onHeroAction: "#261302",
      heroContainer: "#ffe5ca",
      onHeroContainer: "#3d1e02",
      secondaryAccent: "#4d6de3",
      wordPill: "rgba(255, 159, 67, 0.34)",
      wordPillBorder: "#e07b1d",
      ink: "#141b30",
      inkMuted: "#475375",
      dockBg: "rgba(252, 253, 255, 0.94)",
    },
    dark: {
      bg: "#0e1324",
      surface: "#161d34",
      surfaceHigh: "#202948",
      card: "#1b233e",
      primary: "#b6caff",
      primaryBright: "#cedbff",
      onPrimary: "#0d1f5c",
      primaryContainer: "#253a7d",
      onPrimaryContainer: "#e4ecff",
      secondaryContainer: "#242e4d",
      onSecondaryContainer: "#dfe7ff",
      heroAction: "#ffb366",
      heroActionHover: "#ffc385",
      onHeroAction: "#261302",
      heroContainer: "#54300c",
      onHeroContainer: "#ffe6cc",
      secondaryAccent: "#99b6ff",
      wordPill: "rgba(255, 179, 102, 0.28)",
      wordPillBorder: "#ffb366",
      ink: "#eef2ff",
      inkMuted: "#b0bddb",
      dockBg: "rgba(22, 29, 52, 0.94)",
    },
  },
  {
    id: "honey",
    name: "Paper & Honey",
    category: "monochrome",
    tagline: "Warm alabaster paper, deep espresso ink & sunlit gold",
    mood: "Editorial · Cozy · Calm",
    whyItWorks:
      "Maximum coherence on warm beige paper — every control lives in one golden-espresso family like a classic printed book with a yellow highlighter.",
    tradeoff: "Very safe and calm, but lacks the playful color tension of a dual-tone pair.",
    seedColor: "#4A3820",
    companionColor: "#E8BB52",
    light: {
      bg: "#f6f0e6",
      surface: "#ede4d6",
      surfaceHigh: "#e3d7c5",
      card: "#fdfaf4",
      primary: "#4a3820",
      primaryBright: "#5c4629",
      onPrimary: "#fffcf6",
      primaryContainer: "#f4e1b2",
      onPrimaryContainer: "#2b1e06",
      secondaryContainer: "#e7dccb",
      onSecondaryContainer: "#2f2416",
      heroAction: "#e8bb52",
      heroActionHover: "#ddae40",
      onHeroAction: "#291c05",
      heroContainer: "#f6e7be",
      onHeroContainer: "#302207",
      secondaryAccent: "#8c6b32",
      wordPill: "rgba(232, 187, 82, 0.36)",
      wordPillBorder: "#be8f24",
      ink: "#261e14",
      inkMuted: "#61513e",
      dockBg: "rgba(253, 250, 244, 0.94)",
    },
    dark: {
      bg: "#16130f",
      surface: "#211c16",
      surfaceHigh: "#2d261e",
      card: "#27211a",
      primary: "#ecc66d",
      primaryBright: "#f4d488",
      onPrimary: "#2b1e05",
      primaryContainer: "#463619",
      onPrimaryContainer: "#faecc4",
      secondaryContainer: "#362e24",
      onSecondaryContainer: "#efe5d5",
      heroAction: "#ecc66d",
      heroActionHover: "#f4d488",
      onHeroAction: "#2b1e05",
      heroContainer: "#463619",
      onHeroContainer: "#faecc4",
      secondaryAccent: "#d4b46a",
      wordPill: "rgba(236, 198, 109, 0.28)",
      wordPillBorder: "#ecc66d",
      ink: "#f4eee4",
      inkMuted: "#c8bca8",
      dockBg: "rgba(33, 28, 22, 0.94)",
    },
  },
  {
    id: "plum-mono",
    name: "Alabaster & Plum",
    category: "monochrome",
    tagline: "Single-hue violet & lavender without warm coral contrast",
    mood: "Minimal · Studio · Restrained",
    whyItWorks:
      "Useful benchmark right next to Plum & Coral: shows how serene pure violet feels when you strip out the contrasting warm accent.",
    tradeoff: "Feels noticeably flatter and less personal than Plum & Coral.",
    seedColor: "#5E3872",
    companionColor: "#DAB9FF",
    light: {
      bg: "#f7f4f9",
      surface: "#ede7f2",
      surfaceHigh: "#e2d9ea",
      card: "#fcfafe",
      primary: "#5e3872",
      primaryBright: "#704587",
      onPrimary: "#fdfaff",
      primaryContainer: "#e6d6f2",
      onPrimaryContainer: "#291038",
      secondaryContainer: "#e4dceb",
      onSecondaryContainer: "#2f2238",
      heroAction: "#673f7d",
      heroActionHover: "#563269",
      onHeroAction: "#fdfaff",
      heroContainer: "#e8daf4",
      onHeroContainer: "#2a113b",
      secondaryAccent: "#7c5896",
      wordPill: "rgba(124, 88, 150, 0.22)",
      wordPillBorder: "#673f7d",
      ink: "#221728",
      inkMuted: "#5c4a66",
      dockBg: "rgba(252, 250, 254, 0.94)",
    },
    dark: {
      bg: "#151019",
      surface: "#201927",
      surfaceHigh: "#2c2335",
      card: "#261e2e",
      primary: "#dab9ff",
      primaryBright: "#e6cdff",
      onPrimary: "#30114a",
      primaryContainer: "#442c5c",
      onPrimaryContainer: "#f4e5ff",
      secondaryContainer: "#382b44",
      onSecondaryContainer: "#eee0f7",
      heroAction: "#d4afff",
      heroActionHover: "#e1c4ff",
      onHeroAction: "#2c0f45",
      heroContainer: "#442c5c",
      onHeroContainer: "#f4e5ff",
      secondaryAccent: "#c5a0f0",
      wordPill: "rgba(212, 175, 255, 0.25)",
      wordPillBorder: "#d4afff",
      ink: "#f4ecf8",
      inkMuted: "#c6b3cf",
      dockBg: "rgba(32, 25, 39, 0.94)",
    },
  },
  {
    id: "iris-lime",
    name: "Iris & Electric Lime",
    category: "dual-tone",
    tagline: "Lilac-white canvas, electric iris violet & chartreuse-lime spark",
    mood: "Playful · Electric · Fresh",
    whyItWorks:
      "Classic Material 3 Expressive contrast: rich iris-violet anchors navigation and active cards while a crisp chartreuse-lime Play pill and highlighter inject unmistakable modern energy.",
    tradeoff: "Bold and playful — feels more contemporary studio app than vintage paperback.",
    seedColor: "#6034B8",
    companionColor: "#D7F553",
    light: {
      bg: "#f7f5fb",
      surface: "#ece7f6",
      surfaceHigh: "#dfd7ef",
      card: "#fdfcff",
      primary: "#6034b8",
      primaryBright: "#7242d1",
      onPrimary: "#fdfcff",
      primaryContainer: "#e9dfff",
      onPrimaryContainer: "#240a59",
      secondaryContainer: "#e5dff2",
      onSecondaryContainer: "#291e42",
      heroAction: "#d7f553",
      heroActionHover: "#c8ea36",
      onHeroAction: "#1a2303",
      heroContainer: "#eefac0",
      onHeroContainer: "#212e04",
      secondaryAccent: "#7c52d4",
      wordPill: "rgba(215, 245, 83, 0.52)",
      wordPillBorder: "#8ca814",
      ink: "#1c132e",
      inkMuted: "#554770",
      dockBg: "rgba(253, 252, 255, 0.94)",
    },
    dark: {
      bg: "#120e1c",
      surface: "#1c162b",
      surfaceHigh: "#271f3b",
      card: "#211a33",
      primary: "#d5bfff",
      primaryBright: "#e4d4ff",
      onPrimary: "#240a59",
      primaryContainer: "#3e2278",
      onPrimaryContainer: "#f0e7ff",
      secondaryContainer: "#302647",
      onSecondaryContainer: "#eae2fc",
      heroAction: "#ddf865",
      heroActionHover: "#e7fb86",
      onHeroAction: "#1a2303",
      heroContainer: "#36440a",
      onHeroContainer: "#eefbc0",
      secondaryAccent: "#c1a1ff",
      wordPill: "rgba(221, 248, 101, 0.30)",
      wordPillBorder: "#ddf865",
      ink: "#f3efff",
      inkMuted: "#bfb2d9",
      dockBg: "rgba(28, 22, 43, 0.94)",
    },
  },
  {
    id: "clay",
    name: "Stone & Caramel",
    category: "monochrome",
    tagline: "Warm bone stone, toasted caramel & soft biscuit tiles",
    mood: "Tactile · Bookish · Understated",
    whyItWorks:
      "Evokes leather-bound books and kraft paper without crossing into reddish alarm hues.",
    tradeoff: "Single-temperature brown family can feel monochrome over time.",
    seedColor: "#6E462D",
    companionColor: "#E8BFA2",
    light: {
      bg: "#f5efe9",
      surface: "#ece3da",
      surfaceHigh: "#e1d5c9",
      card: "#fdfaf7",
      primary: "#6e462d",
      primaryBright: "#825438",
      onPrimary: "#fffbf8",
      primaryContainer: "#f0dfd0",
      onPrimaryContainer: "#2e1a0d",
      secondaryContainer: "#e7dcd2",
      onSecondaryContainer: "#32241a",
      heroAction: "#8a5a3c",
      heroActionHover: "#754b31",
      onHeroAction: "#fffbf8",
      heroContainer: "#f0dfd0",
      onHeroContainer: "#2e1a0d",
      secondaryAccent: "#9c6d50",
      wordPill: "rgba(156, 109, 80, 0.23)",
      wordPillBorder: "#8a5a3c",
      ink: "#261c15",
      inkMuted: "#614f43",
      dockBg: "rgba(253, 250, 247, 0.94)",
    },
    dark: {
      bg: "#171210",
      surface: "#231b17",
      surfaceHigh: "#302520",
      card: "#29201c",
      primary: "#e8bfa2",
      primaryBright: "#f2d1b9",
      onPrimary: "#30190a",
      primaryContainer: "#4d3221",
      onPrimaryContainer: "#fae6d7",
      secondaryContainer: "#382c26",
      onSecondaryContainer: "#f0e3da",
      heroAction: "#e8bfa2",
      heroActionHover: "#f2d1b9",
      onHeroAction: "#30190a",
      heroContainer: "#4d3221",
      onHeroContainer: "#fae6d7",
      secondaryAccent: "#cfa182",
      wordPill: "rgba(232, 191, 162, 0.25)",
      wordPillBorder: "#e8bfa2",
      ink: "#f5eee8",
      inkMuted: "#c9bab0",
      dockBg: "rgba(35, 27, 23, 0.94)",
    },
  },
];

export const VALID_THEME_PRESET_IDS = new Set<string>(THEME_PRESETS.map((p) => p.id));

/** Curated small list shown in the public end-user appearance popover */
export const PUBLIC_THEME_IDS: ThemePresetId[] = ["serafina", "iris-lime", "cobalt-citrus", "plum-mono"];

export function getThemePreset(id: ThemePresetId): ThemePreset {
  return THEME_PRESETS.find((p) => p.id === id) ?? THEME_PRESETS[0];
}

export function tokensToCssVars(tokens: ThemeTokens): Record<string, string> {
  return {
    "--sagia-bg": tokens.bg,
    "--sagia-surface": tokens.surface,
    "--sagia-surface-high": tokens.surfaceHigh,
    "--sagia-card": tokens.card,
    "--sagia-emerald": tokens.primary,
    "--sagia-emerald-bright": tokens.primaryBright,
    "--sagia-on-emerald": tokens.onPrimary,
    "--sagia-primary-container": tokens.primaryContainer,
    "--sagia-on-primary-container": tokens.onPrimaryContainer,
    "--sagia-secondary-container": tokens.secondaryContainer,
    "--sagia-on-secondary-container": tokens.onSecondaryContainer,
    "--sagia-coral": tokens.heroAction,
    "--sagia-coral-hover": tokens.heroActionHover,
    "--sagia-on-coral": tokens.onHeroAction,
    "--sagia-coral-container": tokens.heroContainer,
    "--sagia-on-coral-container": tokens.onHeroContainer,
    "--sagia-lavender": tokens.secondaryAccent,
    "--sagia-word-pill": tokens.wordPill,
    "--sagia-word-pill-border": tokens.wordPillBorder,
    "--sagia-ink": tokens.ink,
    "--sagia-ink-muted": tokens.inkMuted,
  };
}

const MANAGED_VAR_KEYS = Object.keys(tokensToCssVars(THEME_PRESETS[0].light));

export function applyThemePresetToRoot(
  presetId: ThemePresetId | undefined,
  mode: ThemeMode,
): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (!presetId) {
    for (const key of MANAGED_VAR_KEYS) {
      root.style.removeProperty(key);
    }
    return;
  }
  const preset = getThemePreset(presetId);
  const vars = tokensToCssVars(mode === "dark" ? preset.dark : preset.light);
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
}
