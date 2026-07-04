import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  RefreshCw,
  Wrench,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useDriftReport, useRunDriftCheck } from "@/hooks/useDrift";
import type { DriftFinding } from "@/lib/api/drift";

export type DriftNavTarget = "mcp" | "skills";

interface DriftPanelProps {
  onNavigate?: (target: DriftNavTarget) => void;
}

function kindVariant(kind: string): "destructive" | "secondary" | "outline" {
  if (kind.includes("missing") || kind.includes("broken")) return "destructive";
  if (kind.startsWith("mcp/")) return "secondary";
  return "outline";
}

function navTargetFor(finding: DriftFinding): DriftNavTarget | null {
  if (finding.kind.startsWith("skill/")) return "skills";
  if (finding.kind.startsWith("mcp/")) return "mcp";
  return null;
}

export function DriftPanel({ onNavigate }: DriftPanelProps) {
  const { t } = useTranslation();
  const { data: report, isLoading } = useDriftReport();
  const runCheck = useRunDriftCheck();

  const findings = report?.findings ?? [];
  const fixableCount = findings.filter((f) => f.fixable).length;

  const handleRun = (fix: boolean) => {
    runCheck.mutate(fix, {
      onSuccess: (r) => {
        if (fix && r.fixed && r.fixed.length > 0) {
          toast.success(t("drift.fixedToast", { count: r.fixed.length }));
        } else if (r.findings.length === 0) {
          toast.success(t("drift.cleanToast"));
        } else {
          toast.info(t("drift.foundToast", { count: r.findings.length }));
        }
      },
      onError: (e) => toast.error(String(e)),
    });
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex items-center gap-2 px-6 py-3 border-b border-border/50">
        <Button
          variant="ghost"
          size="sm"
          disabled={runCheck.isPending}
          onClick={() => handleRun(false)}
        >
          <RefreshCw
            className={`w-4 h-4 mr-2 ${runCheck.isPending ? "animate-spin" : ""}`}
          />
          {t("drift.recheck")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={runCheck.isPending || fixableCount === 0}
          onClick={() => handleRun(true)}
        >
          <Wrench className="w-4 h-4 mr-2" />
          {t("drift.autofix", { count: fixableCount })}
        </Button>
        <div className="ml-auto text-xs text-muted-foreground">
          {t("drift.watcherNote")}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden px-6 py-4 pb-24">
        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">…</div>
        ) : findings.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-16 h-16 mx-auto mb-4 bg-muted rounded-full flex items-center justify-center">
              <ShieldCheck size={24} className="text-muted-foreground" />
            </div>
            <p className="text-muted-foreground">{t("drift.clean")}</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {findings.map((f, i) => {
              const target = navTargetFor(f);
              return (
                <li
                  key={`${f.kind}-${f.app}-${f.name}-${i}`}
                  className="rounded-xl border border-border/60 p-4"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="font-medium">{f.name}</span>
                    <Badge variant={kindVariant(f.kind)}>{f.kind}</Badge>
                    {f.app !== "-" && (
                      <Badge variant="secondary">{f.app}</Badge>
                    )}
                    {f.fixable && (
                      <Badge variant="outline">{t("drift.fixable")}</Badge>
                    )}
                    {target && onNavigate && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="ml-auto"
                        onClick={() => onNavigate(target)}
                      >
                        {t(
                          target === "mcp"
                            ? "drift.goMcp"
                            : "drift.goSkills",
                        )}
                        <ArrowRight className="w-3.5 h-3.5 ml-1" />
                      </Button>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {f.detail}
                  </p>
                  <p className="mt-1 text-sm">
                    <span className="text-muted-foreground">
                      {t("drift.actionLabel")}:{" "}
                    </span>
                    {f.action}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export default DriftPanel;
