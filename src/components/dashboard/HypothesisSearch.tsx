import { ArrowRight, Command, Sparkles, Wand2, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

const PLACEHOLDER = "What if defective Cu-Zn interfaces lower the activation barrier for CO₂ → methanol below 0.4 eV?";

const SUGGESTIONS = [
  "Re-examine null result",
  "Replicate with N=240",
  "Counterfactual prior",
  "Adversarial review",
];

// 1. Define the Interface to fix the Index.tsx error
interface HypothesisSearchProps {
  onSearch: (hypothesis: string) => void;
  isLoading: boolean;
}

export const HypothesisSearch = ({ onSearch, isLoading }: HypothesisSearchProps) => {
  const [value, setValue] = useState("");
  const [typed, setTyped] = useState("");

  useEffect(() => {
    if (value) return;
    let i = 0;
    const id = setInterval(() => {
      i++;
      setTyped(PLACEHOLDER.slice(0, i));
      if (i >= PLACEHOLDER.length) clearInterval(id);
    }, 22);
    return () => clearInterval(id);
  }, [value]);

  // 2. Handle the Submission
  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (value.trim() && !isLoading) {
      onSearch(value);
    }
  };

  return (
    <section className="relative">
      <div className="flex items-baseline justify-between mb-3">
        <div className="flex items-center gap-3">
          <span className="lab-label">§ 01 · Inquiry</span>
          <span className="h-px w-12 bg-border" />
          <span className="font-mono text-[10px] text-muted-foreground">RX-2207 / iteration 14</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className={`signal-dot ${isLoading ? 'bg-amber-500 animate-pulse' : 'bg-signal-green animate-pulse-signal'}`} />
          <span className="font-mono text-[10px] text-muted-foreground">
            {isLoading ? "agent researching..." : "agent online"}
          </span>
        </div>
      </div>

      <div className="relative paper-card overflow-hidden">
        <span className="absolute top-2 left-2 h-3 w-3 border-t border-l border-ink/40" />
        <span className="absolute top-2 right-2 h-3 w-3 border-t border-r border-ink/40" />
        <span className="absolute bottom-2 left-2 h-3 w-3 border-b border-l border-ink/40" />
        <span className="absolute bottom-2 right-2 h-3 w-3 border-b border-r border-ink/40" />

        <div className="absolute inset-0 scanline pointer-events-none opacity-60" />

        <div className="relative px-8 pt-7 pb-6">
          <label className="flex items-center gap-2 mb-3">
            <Wand2 className="h-3.5 w-3.5 text-primary" />
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
              Research Hypothesis
            </span>
          </label>

          <div className="relative">
            <textarea
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSubmit()}
              rows={2}
              disabled={isLoading}
              className="w-full resize-none bg-transparent font-display text-3xl md:text-[2.4rem] leading-[1.15] text-ink placeholder:text-muted-foreground/60 focus:outline-none disabled:opacity-50"
            />
            {!value && (
              <div className="pointer-events-none absolute inset-0 font-display text-3xl md:text-[2.4rem] leading-[1.15] text-ink-soft/70">
                {typed}
                <span className="inline-block w-[3px] h-[1em] -mb-1 bg-primary align-middle ml-1 animate-type-blink" />
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-dashed border-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <Sparkles className="h-3 w-3 text-muted-foreground" />
              {SUGGESTIONS.map((s) => (
  <button
    key={s}
    onClick={() => {
      // 1. Set the value so the user sees the text change
      setValue(s); 
      // 2. Immediately trigger the search with the specialized instruction
      onSearch(`${value || PLACEHOLDER} (Requirement: ${s})`);
    }}
    disabled={isLoading}
    className="px-2.5 py-1 rounded-sm bg-secondary border border-border hover:border-primary/50 hover:bg-primary/5 font-mono text-[10px] uppercase tracking-wider text-ink-soft transition-colors disabled:opacity-50"
  >
    {s}
  </button>
))}
            </div>

            <button 
              onClick={() => handleSubmit()}
              disabled={isLoading || !value.trim()}
              className="group flex items-center gap-2 px-4 py-2 bg-ink text-paper rounded-sm hover:bg-primary transition-colors disabled:bg-muted-foreground disabled:cursor-not-allowed"
            >
              <span className="font-mono text-[11px] uppercase tracking-[0.18em]">
                {isLoading ? "Searching..." : "Run inquiry"}
              </span>
              {isLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              )}
              <span className="ml-1 flex items-center gap-0.5 font-mono text-[10px] opacity-60 border-l border-paper/30 pl-2">
                <Command className="h-2.5 w-2.5" /> ↵
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};