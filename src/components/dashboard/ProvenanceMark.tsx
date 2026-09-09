import type { ReactNode } from "react";
import { PROVENANCE_KEY } from "@/lib/provenance";
import type { Provenance } from "@/types/research";
import { cn } from "@/lib/utils";

export const ProvenanceKey = ({ className }: { className?: string }) => (
  <p className={cn("prov-key", className)}>{PROVENANCE_KEY}</p>
);

export const ProvenanceMark = ({
  provenance,
  children,
  showAssumption = false,
}: {
  provenance?: Provenance;
  children: ReactNode;
  showAssumption?: boolean;
}) => {
  const kind = provenance?.kind ?? "estimated";
  const assumption = provenance?.assumption;

  if (kind === "sourced") {
    return (
      <span>
        {children}
        {provenance?.url ? (
          <a
            href={provenance.url}
            className="prov-mark"
            title="Sourced from retrieved literature"
            target="_blank"
            rel="noreferrer"
          >
            †
          </a>
        ) : (
          <sup className="prov-mark" title="Sourced from retrieved literature">
            †
          </sup>
        )}
      </span>
    );
  }

  return (
    <span>
      <span className="prov-est" title={assumption}>
        {children}
      </span>
      <sup className="prov-mark" title={assumption}>
        *
      </sup>
      {showAssumption && assumption && <span className="prov-assump"> {assumption}</span>}
    </span>
  );
};

export const FieldFlag = ({ provenance }: { provenance?: Provenance }) => {
  const kind = provenance?.kind ?? "estimated";
  return (
    <span
      className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground"
      title={kind === "sourced" ? provenance?.url : provenance?.assumption}
    >
      {kind === "sourced" ? "SOURCED" : "ESTIMATED"}
    </span>
  );
};
