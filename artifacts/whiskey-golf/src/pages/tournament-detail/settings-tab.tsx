import { useState, useEffect } from "react";
import {
  useUpdateTournament,
  useUpdateTournamentConfig,
  useSetPositionPoints,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertTriangle, Trash2 } from "lucide-react";
import { getApiErrorMessage } from "@/lib/api-error";

export function SettingsTab({
  tournamentId,
  tournament,
  config,
  positionPoints,
  updateConfigMutation,
  setPositionPointsMutation,
  updateTournamentMutation,
  userId,
  onSaved,
  onDeleteTournament,
}: {
  tournamentId: number;
  tournament: { id: number; name: string; courseName?: string | null; startDate: string; endDate: string; status?: string; notes?: string | null; commissionerUserId?: number | null; visibility?: string; joinMode?: string } | undefined;
  config: {
    draftType: "alternate" | "snake";
    salaryCap: number; rosterSize: number; captainMultiplier: number;
    birdiePoints: number; eaglePoints: number; bogeyPenalty: number;
    missedCutPenalty: number; replacementTopRankLockout: number;
    requireAmerican: boolean; requireEuropean: boolean; requireRow: boolean;
    requireOutsideTop30: boolean; salaryMin: number; salaryMax: number;
    scoringPlaces: number; firstPlacePoints: number;
  } | undefined;
  positionPoints: { position: number; points: number }[];
  updateConfigMutation: ReturnType<typeof useUpdateTournamentConfig>;
  setPositionPointsMutation: ReturnType<typeof useSetPositionPoints>;
  updateTournamentMutation: ReturnType<typeof useUpdateTournament>;
  userId: number | null;
  onSaved: () => void;
  onDeleteTournament: () => Promise<void>;
}) {
  const { toast } = useToast();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const isCommissioner = tournament?.commissionerUserId != null && userId === tournament.commissionerUserId;
  const isDraftStatus = tournament?.status === "draft" || tournament?.status === undefined;

  type ConfigFields = {
    draftType: "alternate" | "snake";
    salaryCap: string; rosterSize: string; captainMultiplier: string;
    birdiePoints: string; eaglePoints: string; bogeyPenalty: string;
    missedCutPenalty: string; replacementTopRankLockout: string;
    requireAmerican: boolean; requireEuropean: boolean; requireRow: boolean;
    requireOutsideTop30: boolean; salaryMin: string; salaryMax: string;
    scoringPlaces: string; firstPlacePoints: string;
  };
  const [form, setForm] = useState<ConfigFields | null>(null);
  const [tournamentForm, setTournamentForm] = useState<{ name: string; courseName: string; startDate: string; endDate: string; notes: string } | null>(null);
  const [accessForm, setAccessForm] = useState<{ visibility: string; joinMode: string } | null>(null);
  const [accessSaving, setAccessSaving] = useState(false);
  const [posPoints, setPosPoints] = useState<{ position: number; points: string }[]>([]);
  const [posPointsDirty, setPosPointsDirty] = useState(false);

  useEffect(() => {
    if (config && !form) {
      setForm({
        draftType: config.draftType ?? "alternate",
        salaryCap: String(config.salaryCap),
        rosterSize: String(config.rosterSize),
        captainMultiplier: String(config.captainMultiplier),
        birdiePoints: String(config.birdiePoints),
        eaglePoints: String(config.eaglePoints),
        bogeyPenalty: String(config.bogeyPenalty),
        missedCutPenalty: String(config.missedCutPenalty),
        replacementTopRankLockout: String(config.replacementTopRankLockout),
        requireAmerican: config.requireAmerican,
        requireEuropean: config.requireEuropean,
        requireRow: config.requireRow,
        requireOutsideTop30: config.requireOutsideTop30,
        salaryMin: String(config.salaryMin),
        salaryMax: String(config.salaryMax),
        scoringPlaces: String(config.scoringPlaces),
        firstPlacePoints: String(config.firstPlacePoints),
      });
    }
  }, [config, form]);

  useEffect(() => {
    if (tournament && !tournamentForm) {
      setTournamentForm({
        name: tournament.name,
        courseName: tournament.courseName ?? "",
        startDate: tournament.startDate,
        endDate: tournament.endDate,
        notes: tournament.notes ?? "",
      });
    }
  }, [tournament, tournamentForm]);

  useEffect(() => {
    if (tournament && !accessForm) {
      setAccessForm({
        visibility: tournament.visibility ?? "private",
        joinMode: tournament.joinMode ?? "invite_only",
      });
    }
  }, [tournament, accessForm]);

  useEffect(() => {
    if (positionPoints.length > 0 && posPoints.length === 0) {
      setPosPoints(positionPoints.map(p => ({ position: p.position, points: String(p.points) })));
    }
  }, [positionPoints, posPoints.length]);

  if (!form || !tournamentForm) return <div className="text-center py-12 text-muted-foreground text-sm">Loading config...</div>;

  const numField = (label: string, key: keyof ConfigFields, step = "1") => (
    <div className="flex flex-col gap-1">
      <label className="text-xs text-muted-foreground font-medium">{label}</label>
      <Input
        type="number"
        step={step}
        value={form[key] as string}
        onChange={e => setForm(f => f ? { ...f, [key]: e.target.value } : f)}
        className="w-28 h-9 text-sm"
        data-testid={`config-${key}`}
      />
    </div>
  );

  const boolField = (label: string, key: keyof ConfigFields) => (
    <label className="flex items-center gap-2 cursor-pointer">
      <input
        type="checkbox"
        checked={form[key] as boolean}
        onChange={e => setForm(f => f ? { ...f, [key]: e.target.checked } : f)}
        className="w-4 h-4 rounded border-border bg-background text-primary"
        data-testid={`config-${key}`}
      />
      <span className="text-sm text-foreground">{label}</span>
    </label>
  );

  const handleSaveConfig = () => {
    updateConfigMutation.mutate(
      {
        id: tournamentId,
        data: {
          draftType: form.draftType,
          salaryCap: Number(form.salaryCap),
          rosterSize: Number(form.rosterSize),
          captainMultiplier: Number(form.captainMultiplier),
          birdiePoints: Number(form.birdiePoints),
          eaglePoints: Number(form.eaglePoints),
          bogeyPenalty: Number(form.bogeyPenalty),
          missedCutPenalty: Number(form.missedCutPenalty),
          replacementTopRankLockout: Number(form.replacementTopRankLockout),
          requireAmerican: form.requireAmerican,
          requireEuropean: form.requireEuropean,
          requireRow: form.requireRow,
          requireOutsideTop30: form.requireOutsideTop30,
          salaryMin: Number(form.salaryMin),
          salaryMax: Number(form.salaryMax),
          scoringPlaces: Number(form.scoringPlaces),
          firstPlacePoints: Number(form.firstPlacePoints),
        },
      },
      {
        onSuccess: () => { onSaved(); toast({ title: "Settings saved!" }); },
        onError: (err) => toast({ title: "Save failed", description: getApiErrorMessage(err), variant: "destructive" }),
      }
    );
  };

  const handleSaveTournament = () => {
    updateTournamentMutation.mutate(
      { id: tournamentId, data: { name: tournamentForm.name, courseName: tournamentForm.courseName || undefined, startDate: tournamentForm.startDate, endDate: tournamentForm.endDate, notes: tournamentForm.notes || undefined } },
      {
        onSuccess: () => { onSaved(); toast({ title: "Tournament details saved!" }); },
        onError: (err) => toast({ title: "Save failed", description: getApiErrorMessage(err), variant: "destructive" }),
      }
    );
  };

  const handleSaveAccess = () => {
    if (!accessForm) return;
    setAccessSaving(true);
    updateTournamentMutation.mutate(
      {
        id: tournamentId,
        data: {
          visibility: accessForm.visibility as "public" | "private",
          joinMode: accessForm.joinMode as "open_join" | "approval_required" | "invite_only" | "link_only",
        },
      },
      {
        onSuccess: () => { onSaved(); toast({ title: "Access settings saved!" }); setAccessSaving(false); },
        onError: (err) => { toast({ title: "Save failed", description: getApiErrorMessage(err), variant: "destructive" }); setAccessSaving(false); },
      }
    );
  };

  const handleSavePositionPoints = () => {
    setPositionPointsMutation.mutate(
      { id: tournamentId, data: { points: posPoints.map(p => ({ position: p.position, points: Number(p.points) })) } },
      {
        onSuccess: () => { onSaved(); setPosPointsDirty(false); toast({ title: "Position points saved!" }); },
        onError: (err) => toast({ title: "Save failed", description: getApiErrorMessage(err), variant: "destructive" }),
      }
    );
  };

  return (
    <div className="space-y-6">
      {/* Tournament Details */}
      <div className="bg-card border border-card-border rounded-xl p-6 space-y-4">
        <h2 className="font-semibold text-foreground text-sm uppercase tracking-wide text-muted-foreground">Tournament Details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label className="text-xs text-muted-foreground font-medium">Tournament Name</label>
            <Input value={tournamentForm.name} onChange={e => setTournamentForm(f => f ? { ...f, name: e.target.value } : f)} className="h-9 text-sm" data-testid="config-name" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground font-medium">Start Date</label>
            <Input type="date" value={tournamentForm.startDate} onChange={e => setTournamentForm(f => f ? { ...f, startDate: e.target.value } : f)} className="h-9 text-sm" data-testid="config-startDate" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground font-medium">End Date</label>
            <Input type="date" value={tournamentForm.endDate} onChange={e => setTournamentForm(f => f ? { ...f, endDate: e.target.value } : f)} className="h-9 text-sm" data-testid="config-endDate" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground font-medium">Course Name (optional)</label>
            <Input value={tournamentForm.courseName} onChange={e => setTournamentForm(f => f ? { ...f, courseName: e.target.value } : f)} placeholder="e.g. Augusta National" className="h-9 text-sm" data-testid="config-courseName" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground font-medium">Notes (optional)</label>
            <Input value={tournamentForm.notes} onChange={e => setTournamentForm(f => f ? { ...f, notes: e.target.value } : f)} placeholder="Any notes..." className="h-9 text-sm" data-testid="config-notes" />
          </div>
        </div>
        <div className="flex justify-end pt-1">
          <Button size="sm" onClick={handleSaveTournament} disabled={updateTournamentMutation.isPending} data-testid="button-save-tournament">
            {updateTournamentMutation.isPending ? "Saving..." : "Save Details"}
          </Button>
        </div>
      </div>

      {/* Access Settings — commissioner only, only in draft status */}
      {isCommissioner && isDraftStatus && accessForm && (
        <div className="bg-card border border-card-border rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-foreground text-sm uppercase tracking-wide text-muted-foreground">Access Settings</h2>
            <span className="text-xs text-muted-foreground border border-border rounded px-2 py-0.5">Commissioner only</span>
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs text-muted-foreground font-medium">Visibility</label>
              <div className="flex gap-3">
                {([
                  { value: "private", label: "Private", desc: "Only invited members can see it" },
                  { value: "public", label: "Public", desc: "Anyone can discover it" },
                ] as const).map(({ value, label, desc }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setAccessForm(f => f ? { ...f, visibility: value } : f)}
                    data-testid={`visibility-${value}`}
                    className={`flex-1 py-2.5 px-4 rounded-lg border text-sm text-left transition-all ${accessForm.visibility === value ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/40"}`}
                  >
                    <div className="font-medium">{label}</div>
                    <div className="text-xs opacity-75 mt-0.5">{desc}</div>
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs text-muted-foreground font-medium">Join Mode</label>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { value: "invite_only", label: "Invite Only", desc: "Commissioner invites each player" },
                  { value: "approval_required", label: "Approval Required", desc: "Players request; commissioner approves" },
                  { value: "open_join", label: "Open Join", desc: "Anyone can join immediately" },
                  { value: "link_only", label: "Link Only", desc: "Join via secret invite link" },
                ] as const).map(({ value, label, desc }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setAccessForm(f => f ? { ...f, joinMode: value } : f)}
                    data-testid={`join-mode-${value}`}
                    className={`py-2.5 px-4 rounded-lg border text-sm text-left transition-all ${accessForm.joinMode === value ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/40"}`}
                  >
                    <div className="font-medium">{label}</div>
                    <div className="text-xs opacity-75 mt-0.5">{desc}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-end pt-1">
            <Button size="sm" onClick={handleSaveAccess} disabled={accessSaving} data-testid="button-save-access">
              {accessSaving ? "Saving..." : "Save Access Settings"}
            </Button>
          </div>
        </div>
      )}

      {/* Salary & Roster */}
      <div className="bg-card border border-card-border rounded-xl p-6 space-y-5">
        <h2 className="font-semibold text-foreground text-sm uppercase tracking-wide text-muted-foreground">Salary & Roster</h2>
        <div className="flex flex-wrap gap-4">
          {numField("Salary Cap ($M)", "salaryCap", "0.5")}
          {numField("Roster Size", "rosterSize")}
          {numField("Salary Min ($M)", "salaryMin", "0.5")}
          {numField("Salary Max ($M)", "salaryMax", "0.5")}
        </div>
      </div>

      {/* Scoring */}
      <div className="bg-card border border-card-border rounded-xl p-6 space-y-5">
        <h2 className="font-semibold text-foreground text-sm uppercase tracking-wide text-muted-foreground">Scoring</h2>
        <div className="flex flex-wrap gap-4">
          {numField("Captain Multiplier (×)", "captainMultiplier", "0.5")}
          {numField("Birdie Points", "birdiePoints", "0.5")}
          {numField("Eagle Points", "eaglePoints", "0.5")}
          {numField("Bogey Penalty (pts deducted)", "bogeyPenalty", "0.5")}
          {numField("Missed Cut Penalty", "missedCutPenalty", "0.5")}
          {numField("Scoring Places", "scoringPlaces")}
          {numField("1st Place Points", "firstPlacePoints", "0.5")}
        </div>
      </div>

      {/* Draft Settings */}
      <div className="bg-card border border-card-border rounded-xl p-6 space-y-5">
        <h2 className="font-semibold text-foreground text-sm uppercase tracking-wide text-muted-foreground">Draft Settings</h2>
        <div className="space-y-3">
          <label className="text-xs text-muted-foreground font-medium">Draft Type</label>
          <div className="flex gap-3">
            {(["alternate", "snake"] as const).map(dt => (
              <button
                key={dt}
                onClick={() => setForm(f => f ? { ...f, draftType: dt } : f)}
                data-testid={`config-draftType-${dt}`}
                className={`flex-1 py-2.5 px-4 rounded-lg border text-sm font-medium transition-all ${form.draftType === dt ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/40"}`}
              >
                {dt === "alternate" ? "🔄 Alternate (1-2-1-2)" : "🐍 Snake (1-2-2-1)"}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {form.draftType === "snake" ? "Snake draft: pick order reverses each round (1→2→2→1→1→2...)" : "Alternate: same pick order every round (1→2→1→2...)"}
          </p>
        </div>
        <div className="flex flex-wrap gap-6 pt-1">
          {boolField("Require 1 American", "requireAmerican")}
          {boolField("Require 1 European", "requireEuropean")}
          {boolField("Require 1 Rest of World", "requireRow")}
          {boolField("Require 1 Outside Top 30", "requireOutsideTop30")}
        </div>
        <div className="flex flex-wrap gap-4 pt-2">
          {numField("Replacement Rank Lockout (top N)", "replacementTopRankLockout")}
        </div>
      </div>

      {isCommissioner ? (
        <div className="flex justify-end">
          <Button onClick={handleSaveConfig} disabled={updateConfigMutation.isPending} data-testid="button-save-config">
            {updateConfigMutation.isPending ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Only the commissioner can change scoring and draft settings.</p>
      )}

      {/* Position Points Table */}
      <div className="bg-card border border-card-border rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-foreground text-sm uppercase tracking-wide text-muted-foreground">Position → Points Table</h2>
          <p className="text-xs text-muted-foreground">How many points each finishing position earns</p>
        </div>
        {posPoints.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">No position points configured. Save scoring settings first to auto-generate.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 max-h-72 overflow-y-auto">
              {posPoints.map((p, idx) => (
                <div key={p.position} className="flex items-center gap-2 bg-muted/20 rounded-lg px-3 py-1.5">
                  <span className="text-xs text-muted-foreground w-6 font-mono">#{p.position}</span>
                  <Input
                    type="number"
                    step="0.5"
                    value={p.points}
                    onChange={e => {
                      setPosPoints(prev => {
                        const next = [...prev];
                        next[idx] = { ...next[idx], points: e.target.value };
                        return next;
                      });
                      setPosPointsDirty(true);
                    }}
                    className="h-7 text-xs text-right px-1 flex-1 min-w-0"
                    data-testid={`pos-points-${p.position}`}
                    disabled={!isCommissioner}
                  />
                </div>
              ))}
            </div>
            {isCommissioner && (
            <div className="flex justify-end">
              <Button
                size="sm"
                onClick={handleSavePositionPoints}
                disabled={setPositionPointsMutation.isPending || !posPointsDirty}
                variant={posPointsDirty ? "default" : "outline"}
                data-testid="button-save-position-points"
              >
                {setPositionPointsMutation.isPending ? "Saving..." : "Save Position Points"}
              </Button>
            </div>
            )}
          </>
        )}
      </div>

      {/* Danger Zone */}
      {isCommissioner && (
      <div className="bg-card border border-red-800/40 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <AlertTriangle className="w-4 h-4 text-red-400" />
          <h2 className="font-semibold text-red-400 text-sm uppercase tracking-wide">Danger Zone</h2>
        </div>
        {!showDeleteConfirm ? (
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">Delete this tournament</p>
              <p className="text-xs text-muted-foreground mt-0.5">Permanently removes all golfers, picks, results, and scores. Cannot be undone.</p>
            </div>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setShowDeleteConfirm(true)}
              data-testid="button-delete-tournament"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete tournament
            </Button>
          </div>
        ) : (
          <div className="bg-red-950/30 border border-red-800/40 rounded-lg p-4 space-y-3">
            <p className="text-sm font-medium text-red-300">
              Are you sure? This will permanently delete <span className="font-bold">"{tournament?.name}"</span> and all its data.
            </p>
            <div className="flex gap-3">
              <Button
                variant="destructive"
                size="sm"
                onClick={async () => {
                  setIsDeleting(true);
                  try {
                    await onDeleteTournament();
                  } catch (err) {
                    toast({ title: "Delete failed", description: getApiErrorMessage(err), variant: "destructive" });
                    setIsDeleting(false);
                    setShowDeleteConfirm(false);
                  }
                }}
                disabled={isDeleting}
                data-testid="button-confirm-delete-tournament"
              >
                {isDeleting ? "Deleting..." : "Yes, delete permanently"}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setShowDeleteConfirm(false)} disabled={isDeleting}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
