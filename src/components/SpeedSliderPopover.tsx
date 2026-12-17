import React, { useState, useRef, useEffect } from "react";
import { Minus, Plus } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

const MIN_SPEED = 0.5;
const MAX_SPEED = 2.5;
const STEP = 0.05;
const PRESETS = [0.75, 1, 1.25, 1.5, 2] as const;
const TICKS = [0.5, 1, 1.5, 2, 2.5] as const;

interface Props {
  value: number;
  onChange: (nextSpeed: number) => void;
  onCommit?: (finalSpeed: number) => void;
}

function clampSpeed(v: number): number {
  const snapped = Math.round(v / STEP) * STEP;
  return Math.max(MIN_SPEED, Math.min(MAX_SPEED, Number(snapped.toFixed(2))));
}

function formatSpeed(v: number): string {
  if (Number.isInteger(v)) return `${v}×`;
  if (Math.round(v * 10) === v * 10) return `${v.toFixed(1)}×`;
  return `${v.toFixed(2)}×`;
}

/**
 * Playback speed popover implementing the Google Material Design 3 Slider specification:
 * - 16dp split active/inactive tracks with 8dp outer & 2dp inner corner radii
 * - 6dp gap on either side of the vertical pill handle
 * - 4dp × 44dp rounded handle (compresses to 2dp on active drag with subtle focus/hover state layer)
 * - 4dp stop indicator dot at the inactive track end
 * - Dynamic floating value indicator pill above the handle during interaction
 * - 48dp minimum touch target & discrete quick-preset assist chips
 */
export function SpeedSliderPopover({ value, onChange, onCommit }: Props) {
  const [open, setOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pct = ((value - MIN_SPEED) / (MAX_SPEED - MIN_SPEED)) * 100;
  const showIndicator = isDragging || isHovered || isFocused;

  const updateFromClientX = (clientX: number, commit: boolean) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const next = clampSpeed(MIN_SPEED + ratio * (MAX_SPEED - MIN_SPEED));
    onChange(next);
    if (commit) onCommit?.(next);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateFromClientX(e.clientX, false);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateFromClientX(e.clientX, false);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    updateFromClientX(e.clientX, true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") next = clampSpeed(value + STEP);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = clampSpeed(value - STEP);
    else if (e.key === "PageUp") next = clampSpeed(value + 0.25);
    else if (e.key === "PageDown") next = clampSpeed(value - 0.25);
    else if (e.key === "Home") next = MIN_SPEED;
    else if (e.key === "End") next = MAX_SPEED;
    if (next !== null) {
      e.preventDefault();
      onChange(next);
      onCommit?.(next);
    }
  };

  const applyImmediate = (next: number) => {
    const clamped = clampSpeed(next);
    onChange(clamped);
    onCommit?.(clamped);
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Playback speed ${formatSpeed(value)}. Open speed slider`}
        title="Adjust narration speed ([ / ])"
        className={`h-12 sm:h-8 min-w-12 sm:min-w-[46px] px-2.5 rounded-full text-sm sm:text-[11px] font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
          open
            ? "bg-accent-lime shadow-xs"
            : "bg-surface-gray hover:bg-surface-gray/80 text-text-burgundy"
        }`}
      >
        {formatSpeed(value)}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-label="Narration speed slider"
            className="fixed left-3 right-3 bottom-28 sm:absolute sm:left-auto sm:right-0 sm:bottom-full sm:mb-3 sm:w-80 max-w-[calc(100vw-1.5rem)] bg-white rounded-[28px] shadow-2xl border border-text-burgundy/12 p-4 sm:p-5 z-50"
          >
            {/* Header row */}
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium tracking-wide text-text-burgundy/70">
                Narration speed
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyImmediate(value - STEP)}
                  disabled={value <= MIN_SPEED}
                  aria-label="Decrease speed by 0.05x"
                  className="w-7 h-7 rounded-full bg-surface-gray hover:bg-accent-lime/15 text-text-burgundy flex items-center justify-center disabled:opacity-35 transition-colors cursor-pointer"
                >
                  <Minus size={13} />
                </button>
                <span className="font-mono tabular-nums text-sm font-semibold text-text-burgundy w-12 text-center">
                  {formatSpeed(value)}
                </span>
                <button
                  type="button"
                  onClick={() => applyImmediate(value + STEP)}
                  disabled={value >= MAX_SPEED}
                  aria-label="Increase speed by 0.05x"
                  className="w-7 h-7 rounded-full bg-surface-gray hover:bg-accent-lime/15 text-text-burgundy flex items-center justify-center disabled:opacity-35 transition-colors cursor-pointer"
                >
                  <Plus size={13} />
                </button>
              </div>
            </div>

            {/* M3 Expressive Split-Track Slider (48px touch target) */}
            <div className="relative pt-7 pb-1">
              {/* Floating M3 Value Indicator */}
              <div
                aria-hidden="true"
                className="absolute top-0 -translate-x-1/2 pointer-events-none transition-all duration-150"
                style={{
                  left: `${pct}%`,
                  opacity: showIndicator ? 1 : 0,
                  transform: `translateX(-50%) scale(${showIndicator ? 1 : 0.78}) translateY(${showIndicator ? 0 : 4}px)`,
                }}
              >
                <div className="px-2.5 py-0.5 rounded-full bg-text-burgundy text-bg-beige text-[11px] font-mono tabular-nums font-semibold shadow-md whitespace-nowrap">
                  {formatSpeed(value)}
                </div>
              </div>

              <div
                ref={trackRef}
                role="slider"
                tabIndex={0}
                aria-label="Playback speed"
                aria-valuemin={MIN_SPEED}
                aria-valuemax={MAX_SPEED}
                aria-valuenow={value}
                aria-valuetext={`${formatSpeed(value)} speed`}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerEnter={() => setIsHovered(true)}
                onPointerLeave={() => setIsHovered(false)}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                onKeyDown={handleKeyDown}
                className="relative h-12 flex items-center cursor-pointer select-none touch-none focus:outline-none"
              >
                {/* Active Track (left of handle, 16px tall, 8px outer radius, 2px inner radius, 6px gap to handle) */}
                <div
                  className="h-4 bg-accent-lime rounded-l-[8px] rounded-r-[2px] transition-[width] duration-75"
                  style={{
                    width: `calc(${pct}% - 6px)`,
                    minWidth: pct > 3 ? "4px" : "0px",
                  }}
                />

                {/* Vertical Pill Handle (M3 spec: 4px resting, 2px dragging, 40px tall) */}
                <div
                  className="relative shrink-0 flex items-center justify-center"
                  style={{ width: "12px" }}
                >
                  {(isHovered || isFocused || isDragging) && (
                    <span
                      aria-hidden="true"
                      className="absolute w-7 h-11 rounded-full bg-accent-lime/15 pointer-events-none"
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className={`rounded-full bg-accent-lime transition-all duration-100 ${
                      isDragging ? "w-[2.5px] h-11" : "w-1 h-10"
                    }`}
                  />
                </div>

                {/* Inactive Track (right of handle, 16px tall, 2px inner radius, 8px outer radius) */}
                <div
                  className="relative h-4 flex-1 bg-surface-gray rounded-l-[2px] rounded-r-[8px] overflow-hidden"
                  style={{ minWidth: pct < 97 ? "4px" : "0px" }}
                >
                  {/* M3 end stop indicator dot */}
                  {pct < 96 && (
                    <span
                      aria-hidden="true"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-accent-lime/70"
                    />
                  )}
                </div>
              </div>

              {/* Tick labels */}
              <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-text-burgundy/45 px-0.5 -mt-1">
                {TICKS.map((t) => (
                  <span key={t}>{formatSpeed(t)}</span>
                ))}
              </div>
            </div>

            {/* M3 Quick-Preset Assist Chips */}
            <div className="mt-3.5 pt-3 border-t border-text-burgundy/8 flex items-center justify-between gap-1">
              {PRESETS.map((preset) => {
                const isSelected = Math.abs(value - preset) < 0.001;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => applyImmediate(preset)}
                    aria-pressed={isSelected}
                    className={`flex-1 py-1.5 rounded-xl text-[11px] font-mono tabular-nums font-medium border transition-all cursor-pointer ${
                      isSelected
                        ? "bg-accent-lime border-accent-lime font-semibold shadow-xs"
                        : "bg-transparent border-text-burgundy/12 text-text-burgundy/75 hover:bg-surface-gray hover:text-text-burgundy"
                    }`}
                  >
                    {formatSpeed(preset)}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
