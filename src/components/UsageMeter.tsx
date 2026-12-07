import React from "react";
import { Coins } from "lucide-react";

const ESTIMATED_USD_PER_TOKEN = 0.000015;

export function UsageMeter({ tokens }: { tokens: number }) {
  if (tokens === 0) return null;

  const costUSD = (tokens * ESTIMATED_USD_PER_TOKEN).toFixed(4);

  return (
    <div
      className="hidden sm:flex items-center gap-2 bg-surface-gray px-3 py-1.5 rounded-full border border-text-burgundy/10 text-sm"
      title="Estimated session Gemini API usage"
      aria-label={`${tokens.toLocaleString()} tokens used, estimated ${costUSD} USD`}
    >
      <Coins size={16} className="text-accent-lavender" aria-hidden="true" />
      <span className="font-mono">{tokens.toLocaleString()} tokens</span>
      <span className="text-xs opacity-60 border-l border-text-burgundy/20 pl-2 ml-1">
        ~${costUSD} USD
      </span>
    </div>
  );
}
