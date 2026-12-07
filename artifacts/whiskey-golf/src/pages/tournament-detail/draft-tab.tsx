import { Button } from "@/components/ui/button";
import { User, Star, Plus, Minus, AlertTriangle } from "lucide-react";
import type { DraftStateShape, DraftTeam, GolferRow, TournamentConfigShape } from "./types";

export function DraftTab({
  draft,
  dLoading,
  golferList,
  config,
  tournamentStatus,
  isCommissioner,
  effectiveManageMode,
  setManageMode,
  hasJoined,
  isMyTurn,
  canPick,
  activeTeamForPick,
  pickedGolferIds,
  getNeededBadge,
  needsAmerican,
  needsEuropean,
  needsRow,
  needsOutsideTop30,
  allDraftErrors,
  userId,
  onJoin,
  onPick,
  onRemovePick,
  onCaptain,
  joinPending,
  pickPending,
  removePending,
  captainPending,
}: {
  draft: DraftStateShape | undefined;
  dLoading: boolean;
  golferList: GolferRow[];
  config: TournamentConfigShape | undefined;
  tournamentStatus: string;
  isCommissioner: boolean;
  effectiveManageMode: boolean;
  setManageMode: (updater: (m: boolean) => boolean) => void;
  hasJoined: boolean;
  isMyTurn: boolean;
  canPick: boolean;
  activeTeamForPick: DraftTeam | undefined;
  pickedGolferIds: Set<number>;
  getNeededBadge: (g: { region?: string | null; worldRanking?: number | null }) => string | null;
  needsAmerican: boolean;
  needsEuropean: boolean;
  needsRow: boolean;
  needsOutsideTop30: boolean;
  allDraftErrors: { teamId: number | null; type: string; message: string; valid: boolean }[];
  userId: number | undefined;
  onJoin: () => void;
  onPick: (golferPoolId: number, teamId: number) => void;
  onRemovePick: (pickId: number) => void;
  onCaptain: (pickId: number, teamId: number) => void;
  joinPending: boolean;
  pickPending: boolean;
  removePending: boolean;
  captainPending: boolean;
}) {
  return (
<div className="space-y-4">
            {/* Join banner / Manage draft controls */}
            {!draft?.isLocked && (
              <div
                className={`flex items-center justify-between rounded-xl px-5 py-3 border ${
                  isMyTurn && !effectiveManageMode
                    ? "bg-primary/15 border-primary/50"
                    : "bg-card border-card-border"
                }`}
                data-testid={isMyTurn && !effectiveManageMode ? "draft-your-turn-banner" : undefined}
              >
                <div>
                  {!hasJoined && !effectiveManageMode ? (
                    <p className="text-sm text-muted-foreground">You haven't joined this tournament yet.</p>
                  ) : effectiveManageMode ? (
                    <p className="text-sm text-green-400 font-medium">
                      Manage mode: picking for <span className="font-bold">{activeTeamForPick?.userDisplayName ?? "..."}</span>
                    </p>
                  ) : isMyTurn ? (
                    <p className="text-sm text-primary font-bold flex items-center gap-1.5">
                      <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                      </span>
                      It's your turn to pick
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Waiting for <span className="text-foreground font-medium">{draft?.currentTurnUserName ?? "..."}</span> to pick
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  {!hasJoined && (
                    <Button size="sm" onClick={onJoin} disabled={joinPending}>
                      {joinPending ? "Joining..." : "Join Tournament"}
                    </Button>
                  )}
                  {isCommissioner && (
                    <Button
                      size="sm"
                      variant={effectiveManageMode ? "default" : "outline"}
                      onClick={() => setManageMode(m => !m)}
                      data-testid="button-manage-draft"
                    >
                      {effectiveManageMode ? "Exit Manage Mode" : "Manage Draft"}
                    </Button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
              {/* Pick panel */}
              <div className="space-y-4 lg:col-span-1">
                <div className="bg-card border border-card-border rounded-xl overflow-hidden">
                  <div className="p-3 sm:p-4 border-b border-border">
                    <h3 className="font-semibold text-foreground">
                      {draft?.isLocked
                        ? "Draft Locked"
                        : canPick
                        ? effectiveManageMode
                          ? `Picking for ${activeTeamForPick?.userDisplayName ?? "..."}`
                          : "Your Pick"
                        : !hasJoined
                        ? "Join to draft"
                        : `${draft?.currentTurnUserName ?? "..."}'s turn`}
                    </h3>
                    {canPick && (needsAmerican || needsEuropean || needsRow || needsOutsideTop30) && (
                      <p className="text-xs text-green-400 mt-1 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                        Golfers marked "Needed" satisfy your remaining requirements
                      </p>
                    )}
                  </div>
                  <div className="divide-y divide-border max-h-[22rem] sm:max-h-[28rem] overflow-y-auto">
                    {golferList.map(g => {
                      const isPicked = pickedGolferIds.has(g.id);
                      const needed = canPick ? getNeededBadge(g) : null;
                      return (
                        <div
                          key={g.id}
                          className={`flex items-center justify-between gap-3 px-3 py-2 sm:px-4 sm:py-2.5 ${isPicked ? "opacity-35" : ""} ${needed && !isPicked ? "bg-green-950/10" : ""}`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <p className="text-sm font-medium text-foreground truncate">{g.golferName}</p>
                              {needed && !isPicked && (
                                <span className="text-xs text-green-400 font-medium">{needed}</span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">{g.region} · #{g.worldRanking ?? "—"} · ${g.salary}M</p>
                          </div>
                          {!isPicked && canPick && (
                            <Button
                              size="sm"
                              variant={needed ? "default" : "ghost"}
                              onClick={() => onPick(g.id, activeTeamForPick!.id)}
                              disabled={pickPending}
                              data-testid={`button-pick-${g.id}`}
                              className="shrink-0"
                            >
                              <Plus className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Teams */}
              <div className="space-y-4 lg:col-span-2">
                {dLoading ? (
                  <div className="space-y-3">
                    {[...Array(2)].map((_, i) => <div key={i} className="h-40 bg-muted rounded-xl animate-pulse" />)}
                  </div>
                ) : !draft?.teams?.length ? (
                  <div className="text-center py-12 bg-card border border-card-border rounded-xl">
                    <User className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No players have joined yet.</p>
                  </div>
                ) : (
                  draft.teams.map(team => {
                    const isThisMyTeam = team.userId === userId;
                    const isThisTeamsTurn = draft.currentTurnUserId === team.userId && !draft.isLocked;
                    const canEditThisTeam = !draft.isLocked && (isThisMyTeam || effectiveManageMode);
                    return (
                      <div key={team.userId} className={`bg-card border rounded-xl overflow-hidden ${isThisTeamsTurn ? "border-primary/60" : "border-card-border"}`}>
                        <div className="flex items-start sm:items-center justify-between gap-2 px-4 py-3 border-b border-border">
                          <div className="flex items-center gap-2 min-w-0">
                            <User className="w-4 h-4 text-muted-foreground" />
                            <h3 className="font-semibold text-foreground truncate">{team.userDisplayName}</h3>
                            {isThisMyTeam && <span className="text-xs text-muted-foreground">(you)</span>}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground text-right leading-tight">
                              ${team.totalSalary?.toFixed(1) ?? 0}M
                              {config?.salaryCap ? (
                                <span className={`ml-1 font-medium ${(config.salaryCap - (team.totalSalary ?? 0)) < 5 ? "text-green-400" : "text-muted-foreground"} block sm:inline`}>
                                  / ${config.salaryCap}M cap ({((config.salaryCap ?? 0) - (team.totalSalary ?? 0)).toFixed(1)} left)
                                </span>
                              ) : null}
                            </span>
                            {isThisTeamsTurn && (
                              <span className="text-xs text-primary font-medium animate-pulse">picking...</span>
                            )}
                          </div>
                        </div>
                        <div className="divide-y divide-border">
                          {team.picks.length === 0 ? (
                            <p className="px-4 py-3 text-sm text-muted-foreground">No picks yet</p>
                          ) : (
                            team.picks.map((pick) => (
                              <div key={pick.id} className="flex items-start sm:items-center justify-between gap-2 px-4 py-2.5">
                                <div className="flex items-center gap-2 min-w-0">
                                  {pick.isCaptain && <Star className="w-3.5 h-3.5 text-primary fill-primary" />}
                                  <span className="text-sm font-medium text-foreground truncate">{pick.golferName}</span>
                                  <span className="text-xs text-muted-foreground whitespace-nowrap">${pick.salary}M · {pick.region}</span>
                                </div>
                                {canEditThisTeam && (
                                  <div className="flex gap-1">
                                    {!pick.isCaptain && (
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => onCaptain(pick.id, team.id)}
                                        disabled={captainPending}
                                        title="Set as captain"
                                        data-testid={`button-captain-${pick.id}`}
                                      >
                                        <Star className="w-3.5 h-3.5" />
                                      </Button>
                                    )}
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => onRemovePick(pick.id)}
                                      disabled={removePending}
                                      title="Remove pick"
                                      data-testid={`button-remove-${pick.id}`}
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </Button>
                                  </div>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                        {/* Per-team validation warnings */}
                        {(() => {
                          const teamWarnings = draft.validation.filter(v => !v.valid && v.teamId === team.id);
                          if (teamWarnings.length === 0) return null;
                          return (
                            <div className="px-4 py-2.5 border-t border-border bg-green-950/20 flex flex-wrap gap-2">
                              {teamWarnings.map(w => (
                                <span
                                  key={w.type}
                                  className="inline-flex items-center gap-1 text-xs text-green-300 bg-green-900/30 border border-green-700/40 rounded-full px-2.5 py-0.5"
                                >
                                  <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                                  {w.type === "missing_american" ? "Needs 1 American" :
                                   w.type === "missing_european" ? "Needs 1 European" :
                                   w.type === "missing_row" ? "Needs 1 Rest of World" :
                                   w.type === "missing_outside_top30" ? "Needs 1 outside top 30" :
                                   w.type === "no_captain" ? "No captain set" :
                                   w.type === "roster_incomplete" ? `${(config?.rosterSize ?? 0) - team.picks.length} more pick(s) needed` :
                                   w.type === "salary_exceeded" ? "Over salary cap" :
                                   w.message}
                                </span>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Global draft validation warnings */}
            {!draft?.isLocked && tournamentStatus === "draft" && allDraftErrors.length > 0 && (
              <div className="bg-green-950/20 border border-green-700/40 rounded-xl px-5 py-4">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-green-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-green-300 mb-1">Draft cannot be locked yet</p>
                    <ul className="text-xs text-green-400/80 space-y-0.5 list-disc list-inside">
                      {allDraftErrors.map(e => <li key={`${e.teamId}-${e.type}`}>{e.message}</li>)}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
  );
}
