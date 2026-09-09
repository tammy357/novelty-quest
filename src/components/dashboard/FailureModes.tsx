import type { FailureMode } from "@/types/research";

export const FailureModes = ({
  failures,
  isLoading,
}: {
  failures: FailureMode[];
  isLoading?: boolean;
}) => {
  if (isLoading) {
    return (
      <section className="paper-card px-6 py-8">
        <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.2em] animate-pulse">
          Identifying failure modes...
        </p>
      </section>
    );
  }

  if (failures.length === 0) {
    return null;
  }

  return (
    <section className="paper-card">
      <div className="px-6 pt-5 pb-6">
        <header className="flex items-center gap-2 mb-5">
          <span className="lab-label">After protocol</span>
          <h3 className="font-display text-xl text-ink">How this could fail</h3>
        </header>
        <ol className="space-y-4">
          {failures.map((failure, index) => (
            <li key={`${failure.mode}-${index}`} className="border-b border-dashed border-border pb-4 last:border-b-0 last:pb-0">
              <div className="font-display text-base text-ink">{failure.mode}</div>
              <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Threatens · {failure.step}
              </div>
              <p className="mt-1 text-sm text-ink-soft">{failure.mitigation}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};
