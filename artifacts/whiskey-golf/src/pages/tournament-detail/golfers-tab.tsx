import type { ChangeEvent, RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Upload, RefreshCw, User } from "lucide-react";
import type { GolferRow } from "./types";

export function GolfersTab({
  isCommissioner,
  golferList,
  gLoading,
  fileRef,
  onCsvUpload,
  onAutoSalary,
  uploadPending,
  autoSalaryPending,
}: {
  isCommissioner: boolean;
  golferList: GolferRow[];
  gLoading: boolean;
  fileRef: RefObject<HTMLInputElement | null>;
  onCsvUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  onAutoSalary: () => void;
  uploadPending: boolean;
  autoSalaryPending: boolean;
}) {
  return (
<div className="space-y-4">
            {isCommissioner && (
            <div className="flex items-center gap-3 flex-wrap">
              <input
                type="file"
                ref={fileRef}
                accept=".csv"
                className="hidden"
                onChange={onCsvUpload}
                data-testid="input-csv"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileRef.current?.click()}
                disabled={uploadPending}
                data-testid="button-upload-csv"
              >
                <Upload className="w-4 h-4 mr-2" />
                {uploadPending ? "Uploading..." : "Upload CSV"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={onAutoSalary}
                disabled={autoSalaryPending}
                data-testid="button-auto-salary"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                {autoSalaryPending ? "Generating..." : "Auto-generate Salaries"}
              </Button>
              <span className="text-xs text-muted-foreground">
                CSV: golferName, nationality, region (EU/US/ROW), avgOdds, worldRanking, salary (opt), marketRank (opt)
              </span>
            </div>
            )}

            {gLoading ? (
              <div className="space-y-2">
                {[...Array(5)].map((_, i) => <div key={i} className="h-12 bg-muted rounded-lg animate-pulse" />)}
              </div>
            ) : golferList.length === 0 ? (
              <div className="text-center py-12 bg-card border border-card-border rounded-xl">
                <User className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No golfers yet. Upload a CSV to add them.</p>
              </div>
            ) : (
              <div className="bg-card border border-card-border rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="border-b border-border">
                    <tr className="text-left">
                      <th className="px-4 py-3 text-muted-foreground font-medium">Golfer</th>
                      <th className="px-4 py-3 text-muted-foreground font-medium">Region</th>
                      <th className="px-4 py-3 text-muted-foreground font-medium">Ranking</th>
                      <th className="px-4 py-3 text-muted-foreground font-medium text-right">Salary</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {golferList.map(g => (
                      <tr key={g.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3 font-medium text-foreground">{g.golferName}</td>
                        <td className="px-4 py-3 text-muted-foreground">{g.region ?? "—"}</td>
                        <td className="px-4 py-3 text-muted-foreground">#{g.worldRanking ?? "—"}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-primary">${g.salary}M</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
  );
}
