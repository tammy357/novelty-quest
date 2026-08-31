import { ClipboardCopy, FileDown, FileJson, Mail, Printer, Share2, Sheet } from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  downloadFile,
  hasReportContent,
  reportFilename,
  toBudgetCsv,
  toJson,
  toMarkdown,
  toPlainText,
  type ResearchReport,
} from "@/lib/report";

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Clipboard API is unavailable or blocked; fall through to the legacy path.
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

interface ShareMenuProps {
  report: ResearchReport;
  onPrint: () => void;
}

export const ShareMenu = ({ report, onPrint }: ShareMenuProps) => {
  const ready = hasReportContent(report);

  const guard = (action: () => void | Promise<void>) => async () => {
    if (!ready) {
      toast.error("Nothing to share yet", {
        description: "Run an inquiry first, then export or share the brief.",
      });
      return;
    }
    await action();
  };

  const handleCopyMarkdown = guard(async () => {
    const ok = await copyText(toMarkdown(report));
    if (ok) {
      toast.success("Research brief copied", { description: "Markdown is on your clipboard." });
    } else {
      toast.error("Could not access the clipboard");
    }
  });

  const handleCopyLink = async () => {
    const ok = await copyText(window.location.href);
    if (ok) {
      toast.success("Link copied", { description: window.location.href });
    } else {
      toast.error("Could not access the clipboard");
    }
  };

  const handleDownloadMarkdown = guard(() => {
    downloadFile(reportFilename(report, "md"), toMarkdown(report), "text/markdown");
    toast.success("Markdown brief downloaded");
  });

  const handleDownloadCsv = guard(() => {
    if (report.budget.length === 0) {
      toast.error("No budget lines to export");
      return;
    }
    downloadFile(reportFilename(report, "csv"), toBudgetCsv(report), "text/csv");
    toast.success("Budget CSV downloaded", {
      description: `Costs in ${report.currency}, ready for a spreadsheet.`,
    });
  });

  const handleDownloadJson = guard(() => {
    downloadFile(reportFilename(report, "json"), toJson(report), "application/json");
    toast.success("Structured JSON downloaded");
  });

  const handleEmail = guard(() => {
    const subject = `Research brief — ${report.hypothesis.slice(0, 90)}`;
    const body = toPlainText(report);
    const mailto = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    // Mail clients and browsers truncate very long mailto URLs, so fall back to
    // the clipboard rather than silently sending a half-written brief.
    if (mailto.length > 1800) {
      void copyText(body).then((ok) => {
        window.location.href = `mailto:?subject=${encodeURIComponent(subject)}`;
        if (ok) {
          toast.info("Brief copied to clipboard", {
            description: "It was too long to prefill; paste it into the draft.",
          });
        }
      });
      return;
    }

    window.location.href = mailto;
  });

  const handleNativeShare = guard(async () => {
    try {
      await navigator.share({
        title: `Research brief — ${report.reference}`,
        text: toPlainText(report).slice(0, 2000),
        url: window.location.href,
      });
    } catch (error) {
      if ((error as Error)?.name !== "AbortError") {
        toast.error("Sharing was not completed");
      }
    }
  });

  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-sm border border-border px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider text-ink-soft hover:border-primary/50 focus:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <Share2 className="h-3 w-3" /> Share
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          {ready ? "Export research brief" : "Run an inquiry first"}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        <DropdownMenuItem onSelect={() => onPrint()} className="gap-2">
          <Printer className="h-3.5 w-3.5" />
          <span className="flex-1">Print / Save as PDF</span>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void handleCopyMarkdown()} className="gap-2">
          <ClipboardCopy className="h-3.5 w-3.5" />
          <span className="flex-1">Copy brief as Markdown</span>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem onSelect={() => void handleDownloadMarkdown()} className="gap-2">
          <FileDown className="h-3.5 w-3.5" />
          <span className="flex-1">Download .md</span>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void handleDownloadCsv()} className="gap-2">
          <Sheet className="h-3.5 w-3.5" />
          <span className="flex-1">Download budget .csv</span>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void handleDownloadJson()} className="gap-2">
          <FileJson className="h-3.5 w-3.5" />
          <span className="flex-1">Download .json</span>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem onSelect={() => void handleEmail()} className="gap-2">
          <Mail className="h-3.5 w-3.5" />
          <span className="flex-1">Email the brief</span>
        </DropdownMenuItem>
        {canNativeShare && (
          <DropdownMenuItem onSelect={() => void handleNativeShare()} className="gap-2">
            <Share2 className="h-3.5 w-3.5" />
            <span className="flex-1">Share via device…</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => void handleCopyLink()} className="gap-2">
          <ClipboardCopy className="h-3.5 w-3.5" />
          <span className="flex-1">Copy workbench link</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
