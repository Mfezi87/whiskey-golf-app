import { useState, useEffect } from "react";
import {
  useUpsertGolferResult,
  useBulkUpsertGolferResults,
  useUpsertReplacementResult,
  type TournamentScores,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Save, AlertTriangle } from "lucide-react";
import { getApiErrorMessage } from "@/lib/api-error";
import type { ResultEditEntry, ResultRepEntry, ResultRow } from "./types";

export type { ResultEditEntry, ResultRepEntry } from "./types";

export function ResultsTab({
  tournamentId,
  draftedGolferList,
  golferList,
  resultList,
  onSaved,
  resultMutation,
  bulkResultMutation,
  replacementMutation,
  config,
  positionPoints,
  editState,
  setEditState,
  repState,
  setRepState,
  canEdit,
}: {
  tournamentId: number;
  draftedGolferList: { id: number; golferName: string }[];
  golferList: { id: number; golferName: string }[];
  resultList: ResultRow[];
  onSaved: (scores?: TournamentScores) => void;
  resultMutation: ReturnType<typeof useUpsertGolferResult>;
  bulkResultMutation: ReturnType<typeof useBulkUpsertGolferResults>;
  replacementMutation: ReturnType<typeof useUpsertReplacementResult>;
  config: { birdiePoints: number; eaglePoints: number; bogeyPenalty: number; missedCutPenalty: number } | undefined;
  positionPoints: { position: number; points: number }[];
  editState: Record<number, ResultEditEntry>;
  setEditState: React.Dispatch<React.SetStateAction<Record<number, ResultEditEntry>>>;
  repState: Record<number, ResultRepEntry>;
  setRepState: React.Dispatch<React.SetStateAction<Record<number, ResultRepEntry>>>;
  canEdit: boolean;
}) {
  const { toast } = useToast();
  const [savingAll, setSavingAll] = useState(false);

  const posPointsMap = Object.fromEntries(positionPoints.map(p => [p.position, Number(p.points)]));

  const getSaved = (golferPoolId: number) => resultList.find(r => r.golferPoolId === golferPoolId);
  const getEdit = (golferPoolId: number, field: keyof ResultEditEntry, fallback: string | boolean | number | null | undefined) => {
    const e = editState[golferPoolId];
    if (e && e[field] !== undefined) return e[field];
    const s = getSaved(golferPoolId);
    if (!s) return fallback;
    if (field === "missedCut") return s.missedCut;
    if (field === "dirty") return fallback;
    const saved = s[field as "finishPosition" | "birdies" | "eagles" | "bogeys"];
    return saved !== undefined && saved !== null ? saved : fallback;
  };
  const setEdit = (golferPoolId: number, field: keyof ResultEditEntry, value: string | boolean) => {
    setEditState(prev => ({ ...prev, [golferPoolId]: { ...prev[golferPoolId], [field]: value, dirty: true } }));
  };

  const buildResultPayload = (golferPoolId: number) => {
    const s = getSaved(golferPoolId);
    const e = editState[golferPoolId] ?? {};
    const isMC = Boolean(e.missedCut !== undefined ? e.missedCut : s?.missedCut ?? false);
    return {
      golferPoolId,
      finishPosition: isMC ? null : (Number(e.finishPosition ?? s?.finishPosition ?? 0) || null),
      birdies: isMC ? null : (Number(e.birdies ?? s?.birdies ?? 0) || null),
      eagles: isMC ? null : (Number(e.eagles ?? s?.eagles ?? 0) || null),
      bogeys: isMC ? null : (Number(e.bogeys ?? s?.bogeys ?? 0) || null),
      missedCut: isMC,
    };
  };

  const dirtyResultIds = Object.entries(editState)
    .filter(([, entry]) => entry.dirty)
    .map(([id]) => Number(id));
  const dirtyRepIds = Object.entries(repState)
    .filter(([, entry]) => entry.dirty)
    .map(([id]) => Number(id));
  const dirtyCount = dirtyResultIds.length + dirtyRepIds.length;
  const isSaving = savingAll || resultMutation.isPending || bulkResultMutation.isPending || replacementMutation.isPending;

  const estimatePoints = (golferPoolId: number, isMC: boolean): number | null => {
    if (isMC) return -(config?.missedCutPenalty ?? 5);
    const pos = Number(getEdit(golferPoolId, "finishPosition", "")) || null;
    const bi = Number(getEdit(golferPoolId, "birdies", "")) || 0;
    const ea = Number(getEdit(golferPoolId, "eagles", "")) || 0;
    const bo = Number(getEdit(golferPoolId, "bogeys", "")) || 0;
    if (!pos && !bi && !ea && !bo) return null;
    const pp = pos ? (posPointsMap[pos] ?? 0) : 0;
    return pp + bi * (config?.birdiePoints ?? 1) + ea * (config?.eaglePoints ?? 3) - bo * (config?.bogeyPenalty ?? 0.5);
  };

  const clearResultDirty = (ids: number[]) => {
    setEditState(prev => {
      const next = { ...prev };
      for (const id of ids) {
        if (next[id]) next[id] = { ...next[id], dirty: false };
      }
      return next;
    });
  };

  const clearRepDirty = (ids: number[]) => {
    setRepState(prev => {
      const next = { ...prev };
      for (const id of ids) {
        if (next[id]) next[id] = { ...next[id], dirty: false };
      }
      return next;
    });
  };

  const discardDirty = () => {
    setEditState(prev => {
      const next = { ...prev };
      for (const id of dirtyResultIds) delete next[id];
      return next;
    });
    setRepState(prev => {
      const next = { ...prev };
      for (const id of dirtyRepIds) delete next[id];
      return next;
    });
    toast({ title: "Unsaved changes discarded" });
  };

  const saveResult = (golferPoolId: number) => {
    if (!canEdit) {
      toast({ title: "Save failed", description: "Only the commissioner can enter results.", variant: "destructive" });
      return;
    }
    const { golferPoolId: _id, ...data } = buildResultPayload(golferPoolId);
    resultMutation.mutate(
      {
        id: tournamentId,
        golferPoolId,
        data,
      },
      {
        onSuccess: () => {
          clearResultDirty([golferPoolId]);
          onSaved();
          toast({ title: "Result saved — scores refreshed" });
        },
        onError: (err) => toast({ title: "Save failed", description: getApiErrorMessage(err), variant: "destructive" }),
      }
    );
  };

  const saveReplacement = (originalGolferPoolId: number): Promise<void> => {
    if (!canEdit) {
      toast({ title: "Save failed", description: "Only the commissioner can enter results.", variant: "destructive" });
      return Promise.resolve();
    }
    const rep = repState[originalGolferPoolId] ?? {};
    const replacementGolferPoolId = Number(rep.replacementGolferPoolId);
    if (!replacementGolferPoolId) {
      toast({ title: "Select a replacement golfer first", variant: "destructive" });
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      replacementMutation.mutate(
        {
          id: tournamentId,
          golferPoolId: originalGolferPoolId,
          data: {
            replacementGolferPoolId,
            finishPosition: Number(rep.finishPosition) || null,
            birdies: Number(rep.birdies) || null,
            eagles: Number(rep.eagles) || null,
            bogeys: Number(rep.bogeys) || null,
          },
        },
        {
          onSuccess: () => {
            clearRepDirty([originalGolferPoolId]);
            resolve();
          },
          onError: (err) => {
            toast({ title: "Save failed", description: getApiErrorMessage(err), variant: "destructive" });
            reject(err);
          },
        }
      );
    });
  };

  const saveAllDirty = async () => {
    if (!canEdit || dirtyCount === 0 || isSaving) return;
    const resultIds = [...dirtyResultIds];
    const repIds = [...dirtyRepIds];
    const total = resultIds.length + repIds.length;
    setSavingAll(true);
    try {
      let latestScores: TournamentScores | undefined;
      if (resultIds.length > 0) {
        const response = await bulkResultMutation.mutateAsync({
          id: tournamentId,
          data: { results: resultIds.map(buildResultPayload) },
        });
        clearResultDirty(resultIds);
        latestScores = response.scores;
      }
      for (const originalId of repIds) {
        await saveReplacement(originalId);
      }
      // Replacements also recompute scores server-side; prefer a fresh fetch when any ran.
      onSaved(repIds.length > 0 ? undefined : latestScores);
      toast({
        title: total === 1 ? "Saved 1 change" : `Saved ${total} changes`,
        description: "Live scores recalculated",
      });
    } catch (err) {
      toast({ title: "Save all failed", description: getApiErrorMessage(err), variant: "destructive" });
      onSaved();
    } finally {
      setSavingAll(false);
    }
  };

  useEffect(() => {
    if (!canEdit) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        if (dirtyCount === 0 || isSaving) return;
        event.preventDefault();
        void saveAllDirty();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canEdit, dirtyCount, isSaving, editState, repState, resultList]);

  const mcDraftedGolfers = draftedGolferList.filter(g => {
    const e = editState[g.id];
    const s = getSaved(g.id);
    return Boolean(e?.missedCut !== undefined ? e.missedCut : s?.missedCut ?? false);
  });
  // Golfers in the full pool who made the cut (for replacement selection)
  const madeTheCutPool = golferList.filter(gl => !resultList.find(r => r.golferPoolId === gl.id && r.missedCut));

  return (
    <div className="space-y-4 pb-20">
      {!canEdit && draftedGolferList.length > 0 && (
        <p className="text-xs text-muted-foreground border border-border rounded-lg px-3 py-2">
          Results are view-only. Only the commissioner can enter or update scores.
        </p>
      )}
      {draftedGolferList.length === 0 && (
        <div className="text-center py-12 bg-card border border-card-border rounded-xl">
          <p className="text-sm text-muted-foreground">No golfers drafted yet. Complete the draft first.</p>
        </div>
      )}
      {draftedGolferList.length > 0 && (
        <div className="bg-card border border-card-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-foreground">Tournament Results</span>
              {canEdit && (
                dirtyCount > 0 ? (
                  <span className="text-xs font-medium text-amber-400 bg-amber-950/40 border border-amber-700/40 px-2 py-0.5 rounded" data-testid="text-unsaved-count">
                    {dirtyCount} unsaved
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">All changes saved</span>
                )
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                {draftedGolferList.length} drafted golfer{draftedGolferList.length !== 1 ? "s" : ""}
              </span>
              {canEdit && (
                <Button
                  size="sm"
                  onClick={() => void saveAllDirty()}
                  disabled={dirtyCount === 0 || isSaving}
                  data-testid="button-save-all-results"
                >
                  <Save className="w-3.5 h-3.5 mr-1.5" />
                  {savingAll ? "Saving…" : "Save all"}
                </Button>
              )}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border">
                <tr className="text-left">
                  <th className="px-4 py-3 text-muted-foreground font-medium">Golfer</th>
                  <th className="px-4 py-3 text-muted-foreground font-medium text-center">Position</th>
                  <th className="px-4 py-3 text-muted-foreground font-medium text-center">Birdies</th>
                  <th className="px-4 py-3 text-muted-foreground font-medium text-center">Eagles</th>
                  <th className="px-4 py-3 text-muted-foreground font-medium text-center">Bogeys</th>
                  <th className="px-4 py-3 text-muted-foreground font-medium text-center">MC</th>
                  <th className="px-4 py-3 text-muted-foreground font-medium text-right">Est. Pts</th>
                  <th className="px-4 py-3 w-28" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {draftedGolferList.map(g => {
                  const dirty = editState[g.id]?.dirty ?? false;
                  const isMC = Boolean(getEdit(g.id, "missedCut", getSaved(g.id)?.missedCut ?? false));
                  const est = estimatePoints(g.id, isMC);
                  return (
                    <tr key={g.id} className={`${dirty ? "bg-amber-950/20 ring-1 ring-inset ring-amber-700/30" : isMC ? "bg-red-950/20" : "hover:bg-muted/20"} transition-colors`}>
                      <td className="px-4 py-2.5 font-medium">
                        <div className="flex items-center gap-2">
                          <span className={isMC ? "line-through text-muted-foreground" : "text-foreground"}>{g.golferName}</span>
                          {isMC && <span className="text-xs text-red-400 font-medium">MC</span>}
                          {dirty && <span className="text-[10px] uppercase tracking-wide text-amber-400 font-semibold">Unsaved</span>}
                        </div>
                      </td>
                      {(["finishPosition", "birdies", "eagles", "bogeys"] as const).map(field => (
                        <td key={field} className="px-2 py-2 text-center">
                          <Input
                            type="number"
                            min="0"
                            value={String(getEdit(g.id, field, getSaved(g.id)?.[field] ?? "") ?? "")}
                            onChange={e => setEdit(g.id, field, e.target.value)}
                            data-testid={`input-${field}-${g.id}`}
                            className={`w-16 h-8 text-center text-xs mx-auto ${dirty ? "border-amber-700/50" : ""}`}
                            disabled={!canEdit || isMC}
                            placeholder="—"
                          />
                        </td>
                      ))}
                      <td className="px-4 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={isMC}
                          onChange={e => setEdit(g.id, "missedCut", e.target.checked)}
                          data-testid={`checkbox-mc-${g.id}`}
                          disabled={!canEdit}
                          className="w-4 h-4 rounded border-border bg-background text-primary cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {est !== null ? (
                          <span className={`text-sm font-semibold ${est < 0 ? "text-red-400" : est > 0 ? "text-green-400" : "text-muted-foreground"}`}>
                            {est > 0 ? "+" : ""}{est.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-2 py-2">
                        {canEdit && (
                        <Button
                          size="sm"
                          variant={dirty ? "default" : "ghost"}
                          onClick={() => saveResult(g.id)}
                          disabled={!dirty || isSaving}
                          data-testid={`button-save-result-${g.id}`}
                        >
                          Save
                        </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Missed Cut Replacements */}
      {mcDraftedGolfers.length > 0 && (
        <div className="bg-card border border-card-border rounded-xl overflow-hidden">
          <div className="flex items-center gap-3 px-5 py-3 border-b border-border bg-red-950/20">
            <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
            <div>
              <span className="text-sm font-semibold text-red-400">Missed Cut Replacements</span>
              <span className="text-xs text-muted-foreground ml-2">— MC players only receive the missed cut penalty. Assign a replacement golfer to earn additional points.</span>
            </div>
          </div>
          <div className="divide-y divide-border">
            {mcDraftedGolfers.map(g => {
              const rep = repState[g.id] ?? {};
              const repDirty = rep.dirty ?? false;
              return (
                <div key={g.id} className={`px-5 py-4 space-y-3 ${repDirty ? "bg-amber-950/10" : ""}`}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-red-400 line-through">{g.golferName}</span>
                    <span className="text-xs text-green-400 bg-green-900/30 border border-green-700/40 rounded-full px-2 py-0.5">
                      MC penalty: -{config?.missedCutPenalty ?? 5} pts
                    </span>
                    <span className="text-xs text-muted-foreground">→ replacement scores added to team total</span>
                    {repDirty && <span className="text-[10px] uppercase tracking-wide text-amber-400 font-semibold">Unsaved</span>}
                  </div>
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-xs text-muted-foreground font-medium">Replacement Golfer</label>
                      <select
                        value={rep.replacementGolferPoolId ?? ""}
                        onChange={e => setRepState(prev => ({ ...prev, [g.id]: { ...prev[g.id], replacementGolferPoolId: e.target.value, dirty: true } }))}
                        className="h-9 px-2 rounded-md border border-input bg-background text-sm text-foreground min-w-[200px]"
                        data-testid={`select-replacement-${g.id}`}
                        disabled={!canEdit}
                      >
                        <option value="">— Select golfer —</option>
                        {madeTheCutPool.filter(gl => gl.id !== g.id).map(gl => (
                          <option key={gl.id} value={gl.id}>{gl.golferName}</option>
                        ))}
                      </select>
                    </div>
                    {(["finishPosition", "birdies", "eagles", "bogeys"] as const).map(field => (
                      <div key={field} className="flex flex-col gap-1">
                        <label className="text-xs text-muted-foreground">{field === "finishPosition" ? "Position" : field.charAt(0).toUpperCase() + field.slice(1)}</label>
                        <Input
                          type="number"
                          min="0"
                          value={rep[field] ?? ""}
                          onChange={e => setRepState(prev => ({ ...prev, [g.id]: { ...prev[g.id], [field]: e.target.value, dirty: true } }))}
                          className="w-16 h-9 text-center text-xs"
                          placeholder="—"
                          data-testid={`input-rep-${field}-${g.id}`}
                          disabled={!canEdit}
                        />
                      </div>
                    ))}
                    {canEdit && (
                    <Button
                      size="sm"
                      variant={repDirty ? "default" : "outline"}
                      onClick={() => {
                        void saveReplacement(g.id).then(() => {
                          onSaved();
                          toast({ title: "Replacement saved — scores refreshed" });
                        }).catch(() => undefined);
                      }}
                      disabled={!repDirty || isSaving}
                      data-testid={`button-save-replacement-${g.id}`}
                    >
                      {replacementMutation.isPending ? "Saving..." : "Save Replacement"}
                    </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {canEdit && dirtyCount > 0 && (
        <div className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 w-[min(640px,calc(100%-2rem))] rounded-xl border border-amber-700/40 bg-card/95 shadow-lg backdrop-blur px-4 py-3 flex flex-wrap items-center justify-between gap-3" data-testid="bar-unsaved-results">
          <div>
            <p className="text-sm font-medium text-foreground">
              {dirtyCount} unsaved change{dirtyCount === 1 ? "" : "s"}
            </p>
            <p className="text-xs text-muted-foreground">⌘/Ctrl+S saves everything and refreshes live scores</p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={discardDirty} disabled={isSaving} data-testid="button-discard-results">
              Discard
            </Button>
            <Button size="sm" onClick={() => void saveAllDirty()} disabled={isSaving} data-testid="button-save-all-results-bar">
              <Save className="w-3.5 h-3.5 mr-1.5" />
              {savingAll ? "Saving…" : "Save all"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

