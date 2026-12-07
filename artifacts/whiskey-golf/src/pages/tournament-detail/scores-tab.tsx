import { useState } from "react";
import { Trophy, User, RefreshCw, Star } from "lucide-react";

export function ScoresTab({ scoreList }: {
  scoreList: {
    userId: number; userDisplayName: string; totalScore: number;
    slots: { pickId: number; golferName: string; isCaptain: boolean; missedCut: boolean; finalScore: number; finishPoints: number; birdiePoints: number; eaglePoints: number; bogeyPenalty: number; missedCutPenalty: number; replacementScore: number; replacementGolferName?: string | null }[];
  }[]
}) {
  const [expandedSlot, setExpandedSlot] = useState<number | null>(null);

  if (scoreList.length === 0) {
    return (
      <div className="text-center py-12 bg-card border border-card-border rounded-xl">
        <Trophy className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
        <p className="text-sm text-muted-foreground">No scores yet. Enter results first.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-green-950/20 border border-green-700/30 rounded-lg px-4 py-2.5 flex items-center gap-2">
        <RefreshCw className="w-3.5 h-3.5 text-green-400 flex-shrink-0" />
        <p className="text-xs text-green-400">Live scores — updates automatically as results are entered</p>
      </div>
      {scoreList.map((entry, idx) => (
        <div key={entry.userId} className="bg-card border border-card-border rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <div className="flex items-center gap-3">
              <span className="text-xl font-bold text-muted-foreground w-6">#{idx + 1}</span>
              <h3 className="font-semibold text-foreground">{entry.userDisplayName}</h3>
            </div>
            <span className="text-2xl font-bold text-primary">{(entry.totalScore ?? 0).toFixed(1)} pts</span>
          </div>
          <div className="divide-y divide-border">
            {entry.slots.length === 0 ? (
              <p className="px-5 py-3 text-sm text-muted-foreground">No picks made</p>
            ) : entry.slots.map(slot => {
              const isExpanded = expandedSlot === slot.pickId;
              return (
                <div key={slot.pickId}>
                  <button
                    className="w-full flex items-center justify-between px-5 py-2.5 hover:bg-muted/20 transition-colors text-left"
                    onClick={() => setExpandedSlot(isExpanded ? null : slot.pickId)}
                  >
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      {slot.isCaptain && <Star className="w-3.5 h-3.5 text-primary fill-primary flex-shrink-0" />}
                      <span className={`text-sm ${slot.missedCut ? "line-through text-muted-foreground" : "text-foreground"}`}>{slot.golferName}</span>
                      {slot.isCaptain && <span className="text-xs text-primary font-medium">(C)</span>}
                      {slot.missedCut && <span className="text-xs text-red-400 font-medium bg-red-950/30 rounded px-1.5 py-0.5">MC</span>}
                      {slot.missedCut && slot.replacementGolferName && (
                        <span className="text-xs text-green-400 font-medium">→ {slot.replacementGolferName}</span>
                      )}
                      <span className="text-xs text-muted-foreground ml-1">{isExpanded ? "▲" : "▼"}</span>
                    </div>
                    <span className={`text-sm font-semibold flex-shrink-0 ml-2 ${slot.finalScore < 0 ? "text-red-400" : "text-foreground"}`}>{(slot.finalScore ?? 0).toFixed(1)}</span>
                  </button>
                  {isExpanded && (
                    <div className="px-5 pb-3 bg-muted/10 border-t border-border space-y-3 pt-3">
                      {/* MC player breakdown */}
                      {slot.missedCut ? (
                        <div className="space-y-2">
                          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{slot.golferName} (MC)</p>
                          <div className="flex gap-6">
                            <div className="text-center">
                              <p className="text-xs text-muted-foreground mb-1">MC Penalty</p>
                              <p className="text-sm font-semibold text-red-400">-{slot.missedCutPenalty.toFixed(1)}</p>
                            </div>
                          </div>
                          {slot.replacementGolferName && (
                            <>
                              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide border-t border-border pt-2">{slot.replacementGolferName} (replacement)</p>
                              <div className="text-center">
                                <p className="text-xs text-muted-foreground mb-1">Replacement Score</p>
                                <p className={`text-sm font-semibold ${slot.replacementScore > 0 ? "text-green-400" : "text-muted-foreground"}`}>
                                  {slot.replacementScore > 0 ? "+" : ""}{slot.replacementScore.toFixed(1)}
                                </p>
                              </div>
                            </>
                          )}
                        </div>
                      ) : (
                        /* Regular player breakdown */
                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                          {[
                            { label: "Finish Pts", value: slot.finishPoints, color: slot.finishPoints > 0 ? "text-green-400" : "text-muted-foreground" },
                            { label: "Birdies", value: slot.birdiePoints, color: slot.birdiePoints > 0 ? "text-green-400" : "text-muted-foreground" },
                            { label: "Eagles", value: slot.eaglePoints, color: slot.eaglePoints > 0 ? "text-green-400" : "text-muted-foreground" },
                            { label: "Bogeys", value: -slot.bogeyPenalty, color: slot.bogeyPenalty > 0 ? "text-red-400" : "text-muted-foreground" },
                          ].map(({ label, value, color }) => (
                            <div key={label} className="text-center">
                              <p className="text-xs text-muted-foreground mb-1">{label}</p>
                              <p className={`text-sm font-semibold ${color}`}>{value > 0 ? "+" : ""}{value.toFixed(1)}</p>
                            </div>
                          ))}
                        </div>
                      )}
                      {slot.isCaptain && (
                        <p className="text-xs text-primary/80 text-center border-t border-border pt-2">★ Captain — score doubled</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

