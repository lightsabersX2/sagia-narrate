import React, { useState, useRef, useEffect, useMemo } from "react";
import { ChevronDown, Search, Volume2, Square, Check, X, Loader2, Star, Cloud, Cpu, Smartphone } from "lucide-react";
import { VoiceGroup, VoiceItem } from "../data/voices";

interface Props {
  groups: VoiceGroup[];
  selectedId: string;
  onSelect: (voiceId: string) => void;
  favoriteIds?: string[];
  onToggleFavorite?: (voiceId: string) => void;
  onPreview?: (voiceId: string) => Promise<void> | void;
  previewingId?: string | null;
  previewLoadingId?: string | null;
  onStopPreview?: () => void;
  placeholder?: string;
  dropDirection?: "up" | "down";
  compact?: boolean;
  /** Which engine the voices belong to, shown as an icon so a voice's source is always visible. */
  engine?: "kokoro" | "gemini" | "device";
}

const ENGINE_NAME = { kokoro: "Kokoro", gemini: "Gemini", device: "Device" } as const;

export function VoicePicker({
  engine,
  groups,
  selectedId,
  onSelect,
  favoriteIds = [],
  onToggleFavorite,
  onPreview,
  previewingId,
  previewLoadingId,
  onStopPreview,
  placeholder = "Default Voice",
  dropDirection = "down",
  compact = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [gender, setGender] = useState<"all" | "female" | "male">("all");
  const [language, setLanguage] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const selectedVoice: VoiceItem | undefined = useMemo(() => {
    for (const group of groups) {
      const found = group.voices.find((v) => v.id === selectedId);
      if (found) return found;
    }
    return groups[0]?.voices[0];
  }, [groups, selectedId]);

  const totalCount = useMemo(
    () => groups.reduce((sum, g) => sum + g.voices.length, 0),
    [groups],
  );

  // Group labels read like "English (US) · Female"; the parts become filter chips.
  const languages = useMemo(
    () => [...new Set(groups.map((g) => g.label.split(" · ")[0]))],
    [groups],
  );
  const hasGender = useMemo(() => groups.some((g) => /· (Female|Male)$/.test(g.label)), [groups]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchesChips = (v: VoiceItem) =>
      (!language || v.group.split(" · ")[0] === language) &&
      (gender === "all" || v.group.toLowerCase().endsWith(`· ${gender}`));
    const matchesQuery = (v: VoiceItem) =>
      matchesChips(v) &&
      (!q ||
      v.name.toLowerCase().includes(q) ||
      v.group.toLowerCase().includes(q) ||
      (v.subtitle?.toLowerCase().includes(q) ?? false) ||
      (v.badge?.toLowerCase().includes(q) ?? false));

    const favVoices: VoiceItem[] = [];
    if (favoriteSet.size > 0) {
      const seenFav = new Set<string>();
      for (const group of groups) {
        for (const v of group.voices) {
          if (favoriteSet.has(v.id) && !seenFav.has(v.id) && matchesQuery(v)) {
            seenFav.add(v.id);
            favVoices.push(v);
          }
        }
      }
    }

    const base = groups
      .map((group) => ({
        label: group.label,
        voices: group.voices.filter(matchesQuery),
      }))
      .filter((g) => g.voices.length > 0);

    if (favVoices.length > 0) {
      return [{ label: "Favorites", voices: favVoices }, ...base];
    }
    return base;
  }, [groups, query, favoriteSet, gender, language]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => searchInputRef.current?.focus(), 20);

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        onStopPreview?.();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        onStopPreview?.();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onStopPreview]);

  const handleToggle = () => {
    setOpen((prev) => {
      if (prev) onStopPreview?.();
      return !prev;
    });
    setQuery("");
  };

  const showSearch = totalCount > 6;
  const isSelectedFav = selectedVoice ? favoriteSet.has(selectedVoice.id) : false;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Select narrator voice"
        title={`${engine ? `${ENGINE_NAME[engine]} voice` : "Narrator voice"}: ${selectedVoice?.name ?? placeholder}`}
        className={`flex items-center gap-1.5 bg-surface-gray hover:bg-surface-gray/80 rounded-full border border-transparent focus:border-accent-lavender/60 cursor-pointer transition-colors text-text-burgundy font-medium ${
          compact
            ? "px-2.5 py-1.5 text-xs max-w-[155px]"
            : "px-3.5 py-2 text-sm max-w-[230px]"
        }`}
      >
        {isSelectedFav && (
          <Star
            size={compact ? 11 : 12}
            className="text-amber-500 fill-amber-400 shrink-0"
            aria-hidden="true"
          />
        )}
        {engine && <EngineIcon engine={engine} size={compact ? 12 : 14} />}
        <span className="truncate">{selectedVoice?.name ?? placeholder}</span>
        {!compact && selectedVoice?.badge && (
          <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-accent-lavender/35 text-text-burgundy shrink-0">
            {selectedVoice.badge}
          </span>
        )}
        <ChevronDown
          size={compact ? 13 : 15}
          className={`text-text-burgundy/60 shrink-0 transition-transform ${
            open ? (dropDirection === "up" ? "" : "rotate-180") : dropDirection === "up" ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose narrator voice"
          className={`fixed inset-x-3 bottom-24 sm:inset-x-auto sm:bottom-auto sm:absolute sm:right-0 sm:w-80 bg-white rounded-2xl shadow-2xl border border-text-burgundy/12 z-50 overflow-hidden ${
            dropDirection === "up" ? "sm:bottom-full sm:mb-2.5 animate-slideUp" : "sm:mt-2 animate-fadeIn"
          }`}
        >
          {showSearch && (
            <div className="p-2.5 border-b border-text-burgundy/10 bg-bg-beige/50">
              <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-text-burgundy/10 focus-within:border-accent-lavender">
                <Search size={14} className="text-text-burgundy/40 shrink-0" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search voice or language..."
                  aria-label="Search voices"
                  className="w-full text-xs bg-transparent outline-none text-text-burgundy placeholder:text-text-burgundy/40"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="text-text-burgundy/40 hover:text-text-burgundy cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              {(hasGender || languages.length > 1) && (
                <div className="mt-2 flex gap-1.5 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="Filter voices">
                  {hasGender &&
                    (["all", "female", "male"] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        aria-pressed={gender === g}
                        onClick={() => setGender(g)}
                        className={`shrink-0 whitespace-nowrap px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
                          gender === g ? "bg-text-burgundy text-bg-beige" : "bg-white text-text-burgundy/75 border border-text-burgundy/10"
                        }`}
                      >
                        {g === "all" ? "All" : g === "female" ? "Female" : "Male"}
                      </button>
                    ))}
                  {languages.length > 1 &&
                    languages.map((l) => (
                      <button
                        key={l}
                        type="button"
                        aria-pressed={language === l}
                        onClick={() => setLanguage((cur) => (cur === l ? null : l))}
                        className={`shrink-0 whitespace-nowrap px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
                          language === l ? "bg-text-burgundy text-bg-beige" : "bg-white text-text-burgundy/75 border border-text-burgundy/10"
                        }`}
                      >
                        {l}
                      </button>
                    ))}
                </div>
              )}
            </div>
          )}

          <div
            role="listbox"
            aria-label="Available voices"
            className="max-h-72 overflow-y-auto pb-1.5"
          >
            {filteredGroups.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-text-burgundy/50">
                {query ? <>No voices match &ldquo;{query}&rdquo;</> : "No voices match these filters"}
              </div>
            ) : (
              filteredGroups.map((group) => {
                const isFavGroup = group.label === "Favorites";
                return (
                  <div key={group.label} className="mb-1 last:mb-0">
                    <div className="sticky top-0 z-10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-text-burgundy/65 bg-bg-beige border-b border-text-burgundy/8 flex items-center gap-1.5">
                      {isFavGroup && (
                        <Star size={10} className="text-amber-500 fill-amber-400" aria-hidden="true" />
                      )}
                      <span>{group.label}</span>
                    </div>
                    <div className="py-0.5">
                      {group.voices.map((voice) => {
                        const isSelected = voice.id === selectedId;
                        const isFav = favoriteSet.has(voice.id);
                        const isPreviewing = previewingId === voice.id;
                        const isPreviewLoading = previewLoadingId === voice.id;
                        return (
                          <div
                            key={`${group.label}-${voice.id}`}
                            role="option"
                            aria-selected={isSelected}
                            className={`flex items-center justify-between gap-1 px-3 py-2 text-xs transition-colors group/row ${
                              isSelected
                                ? "bg-accent-lime/25 text-text-burgundy font-medium"
                                : "hover:bg-surface-gray/70 text-text-burgundy"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onStopPreview?.();
                                onSelect(voice.id);
                                setOpen(false);
                              }}
                              className="flex-1 min-w-0 text-left flex items-center gap-2 cursor-pointer focus:outline-none"
                            >
                              <span className="w-3.5 shrink-0 flex items-center justify-center">
                                {isSelected && (
                                  <Check size={13} className="text-text-burgundy" aria-hidden="true" />
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate">{voice.name}</span>
                                  {voice.badge && (
                                    <span className="text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-accent-lavender/35 text-text-burgundy shrink-0">
                                      {voice.badge}
                                    </span>
                                  )}
                                  {voice.isLocal !== undefined && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-surface-gray text-text-burgundy/65 shrink-0">
                                      {voice.isLocal ? "Local" : "Net"}
                                    </span>
                                  )}
                                </div>
                                {voice.subtitle && (
                                  <div className="text-[10px] text-text-burgundy/50 truncate">
                                    {voice.subtitle}
                                  </div>
                                )}
                              </div>
                            </button>

                            {onToggleFavorite && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleFavorite(voice.id);
                                }}
                                aria-label={
                                  isFav
                                    ? `Remove ${voice.name} from favorites`
                                    : `Add ${voice.name} to favorites`
                                }
                                title={isFav ? "Remove from favorites" : "Favorite voice"}
                                className={`p-1.5 rounded-full shrink-0 transition-all cursor-pointer ${
                                  isFav
                                    ? "text-amber-500 hover:bg-white"
                                    : "text-text-burgundy/25 opacity-60 group-hover/row:opacity-100 hover:text-amber-500 hover:bg-white"
                                }`}
                              >
                                <Star size={12} className={isFav ? "fill-amber-400" : ""} />
                              </button>
                            )}

                            {onPreview && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isPreviewing || isPreviewLoading) {
                                    onStopPreview?.();
                                  } else {
                                    void onPreview(voice.id);
                                  }
                                }}
                                aria-label={
                                  isPreviewing ? `Stop previewing ${voice.name}` : `Preview ${voice.name}`
                                }
                                title={isPreviewing ? "Stop preview" : "Preview voice"}
                                className={`p-1.5 rounded-full shrink-0 transition-colors cursor-pointer ${
                                  isPreviewing
                                    ? "bg-accent-lavender text-text-burgundy"
                                    : "text-text-burgundy/50 hover:text-text-burgundy hover:bg-white"
                                }`}
                              >
                                {isPreviewLoading ? (
                                  <Loader2 size={13} className="animate-spin" />
                                ) : isPreviewing ? (
                                  <Square size={11} className="fill-current" />
                                ) : (
                                  <Volume2 size={13} />
                                )}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function EngineIcon({ engine, size }: { engine: "kokoro" | "gemini" | "device"; size: number }) {
  const Icon = engine === "gemini" ? Cloud : engine === "kokoro" ? Cpu : Smartphone;
  return <Icon size={size} className="shrink-0 text-text-burgundy/60" aria-label={ENGINE_NAME[engine]} />;
}
