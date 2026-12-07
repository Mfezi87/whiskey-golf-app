import { useState, useRef, useEffect } from "react";
import { useRoute, Link, useLocation } from "wouter";
import {
  useGetTournament,
  useGetTournamentConfig,
  useGetTournamentGolfers,
  useGetDraftState,
  useGetTournamentResults,
  useGetTournamentScores,
  useGetPositionPoints,
  useUploadGolfersCsv,
  useAutoGenerateSalaries,
  useMakeDraftPick,
  useRemoveDraftPick,
  useSetCaptain,
  useLockDraft,
  useUpdateTournament,
  useUpsertGolferResult,
  useBulkUpsertGolferResults,
  useCompleteTournament,
  useJoinDraft,
  useUpdateTournamentConfig,
  useSetPositionPoints,
  useUpsertReplacementResult,
  useDeleteTournament,
  getGetTournamentQueryKey,
  getGetDraftStateQueryKey,
  getGetTournamentGolfersQueryKey,
  getGetTournamentResultsQueryKey,
  getGetTournamentScoresQueryKey,
  getGetTournamentConfigQueryKey,
  getGetPositionPointsQueryKey,
  getListTournamentsQueryKey,
  type TournamentScores,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Layout } from "@/components/Layout";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Lock, CheckCircle2, Zap } from "lucide-react";
import { useInterval } from "@/hooks/useInterval";
import { getApiErrorMessage } from "@/lib/api-error";
import { StatusBadge } from "./status-badge";
import { GolfersTab } from "./golfers-tab";
import { DraftTab } from "./draft-tab";
import { ResultsTab } from "./results-tab";
import { ScoresTab } from "./scores-tab";
import { ParticipantsTab } from "./participants-tab";
import { SettingsTab } from "./settings-tab";
import type {
  Tab,
  ResultEditEntry,
  ResultRepEntry,
  DraftStateShape,
  GolferRow,
  TournamentConfigShape,
  TournamentShape,
} from "./types";

export default function TournamentDetailPage() {
  const [, params] = useRoute("/tournaments/:id");
  const id = Number(params?.id);
  const [tab, setTab] = useState<Tab>("golfers");
  const [manageMode, setManageMode] = useState(false);
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const fileRef = useRef<HTMLInputElement>(null);

  const pageInviteToken = new URLSearchParams(window.location.search).get("invite");
  const tournamentDetailUrl = pageInviteToken
    ? `/api/tournaments/${id}?invite=${encodeURIComponent(pageInviteToken)}`
    : `/api/tournaments/${id}`;
  const { data: tournament, isLoading: tLoading, error: tError } = useGetTournament(id, {
    query: {
      queryKey: [...getGetTournamentQueryKey(id), pageInviteToken ?? ""],
      enabled: !isNaN(id),
      queryFn: async ({ signal }: { signal?: AbortSignal }) => {
        const res = await fetch(tournamentDetailUrl, { signal });
        if (!res.ok) {
          const d = await res.json().catch(() => ({})) as { error?: string };
          throw new Error(d.error ?? `HTTP ${res.status}`);
        }
        return res.json();
      },
    },
  });
  const t = tournament as TournamentShape | undefined;

  const { data: tournamentConfig } = useGetTournamentConfig(id, {
    query: { queryKey: getGetTournamentConfigQueryKey(id), enabled: !isNaN(id) },
  });
  const config = tournamentConfig as TournamentConfigShape | undefined;

  const { data: positionPointsData } = useGetPositionPoints(id, {
    query: { queryKey: getGetPositionPointsQueryKey(id), enabled: !isNaN(id) },
  });
  const positionPoints = (positionPointsData as { position: number; points: number }[] | undefined) ?? [];
  const setPositionPointsMutation = useSetPositionPoints();
  const invalidatePositionPoints = () => queryClient.invalidateQueries({ queryKey: getGetPositionPointsQueryKey(id) });

  const { data: golfers, isLoading: gLoading } = useGetTournamentGolfers(id, {
    query: { queryKey: getGetTournamentGolfersQueryKey(id), enabled: !isNaN(id) },
  });
  const golferList = (golfers as GolferRow[] | undefined) ?? [];

  const { data: draftState, isLoading: dLoading } = useGetDraftState(id, {
    query: { queryKey: getGetDraftStateQueryKey(id), enabled: !isNaN(id) },
  });
  const draft = draftState as DraftStateShape | undefined;

  const { data: results } = useGetTournamentResults(id, {
    query: { queryKey: getGetTournamentResultsQueryKey(id), enabled: !isNaN(id) },
  });
  const resultList = (results as { golferPoolId: number; golferName: string; finishPosition?: number | null; birdies?: number | null; eagles?: number | null; bogeys?: number | null; missedCut: boolean }[] | undefined) ?? [];

  const { data: scores } = useGetTournamentScores(id, {
    query: { queryKey: getGetTournamentScoresQueryKey(id), enabled: !isNaN(id) },
  });
  const scoreList = ((scores as {
    teams?: {
      userId: number;
      userDisplayName: string;
      totalScore: number;
      slots: { pickId: number; golferName: string; isCaptain: boolean; missedCut: boolean; finalScore: number; finishPoints: number; birdiePoints: number; eaglePoints: number; bogeyPenalty: number; missedCutPenalty: number; replacementScore: number; replacementGolferName?: string | null }[];
    }[]
  } | undefined)?.teams) ?? [];

  useInterval(() => {
    if (tab === "draft") queryClient.invalidateQueries({ queryKey: getGetDraftStateQueryKey(id) });
    if (tab === "scores") { queryClient.invalidateQueries({ queryKey: getGetTournamentScoresQueryKey(id) }); queryClient.invalidateQueries({ queryKey: getGetTournamentResultsQueryKey(id) }); }
  }, (tab === "draft" || tab === "scores") ? 15000 : null);

  const uploadCsvMutation = useUploadGolfersCsv();
  const autoSalaryMutation = useAutoGenerateSalaries();
  const pickMutation = useMakeDraftPick();
  const removeMutation = useRemoveDraftPick();
  const captainMutation = useSetCaptain();
  const lockMutation = useLockDraft();
  const resultMutation = useUpsertGolferResult();
  const bulkResultMutation = useBulkUpsertGolferResults();
  const completeMutation = useCompleteTournament();
  const updateMutation = useUpdateTournament();
  const joinMutation = useJoinDraft();
  const updateConfigMutation = useUpdateTournamentConfig();
  const replacementMutation = useUpsertReplacementResult();
  const deleteTournamentMutation = useDeleteTournament();

  const invalidateDraft = () => queryClient.invalidateQueries({ queryKey: getGetDraftStateQueryKey(id) });
  const invalidateGolfers = () => queryClient.invalidateQueries({ queryKey: getGetTournamentGolfersQueryKey(id) });
  const invalidateResults = () => { queryClient.removeQueries({ queryKey: getGetTournamentResultsQueryKey(id) }); queryClient.invalidateQueries({ queryKey: getGetTournamentResultsQueryKey(id) }); };
  const invalidateScores = () => { queryClient.removeQueries({ queryKey: getGetTournamentScoresQueryKey(id) }); queryClient.invalidateQueries({ queryKey: getGetTournamentScoresQueryKey(id) }); };
  const invalidateConfig = () => queryClient.invalidateQueries({ queryKey: getGetTournamentConfigQueryKey(id) });
  const applyResultsSaved = (scores?: TournamentScores) => {
    invalidateResults();
    if (scores) {
      queryClient.setQueryData(getGetTournamentScoresQueryKey(id), scores);
    } else {
      invalidateScores();
    }
  };

  const [resultsEditState, setResultsEditState] = useState<Record<number, ResultEditEntry>>({});
  const [resultsRepState, setResultsRepState] = useState<Record<number, ResultRepEntry>>({});

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const csvData = evt.target?.result as string;
      if (!csvData) return;
      uploadCsvMutation.mutate(
        { id, data: { csvData, replaceExisting: true } },
        {
          onSuccess: (data) => {
            invalidateGolfers();
            e.target.value = "";
            const d = data as { imported?: number; skipped?: number; errors?: string[] };
            toast({
              title: `Uploaded ${d.imported ?? 0} golfers`,
              description: d.errors && d.errors.length > 0 ? `${d.skipped ?? 0} skipped: ${d.errors.slice(0, 3).join("; ")}` : d.skipped ? `${d.skipped} row(s) skipped (header)` : undefined,
            });
          },
          onError: (err) => {
            e.target.value = "";
            toast({ title: "Upload failed", description: getApiErrorMessage(err), variant: "destructive" });
          },
        }
      );
    };
    reader.readAsText(file, "windows-1252");
  };

  const handleAutoSalary = () => {
    autoSalaryMutation.mutate(
      { id, data: { salaryMin: config?.salaryMin ?? 3, salaryMax: config?.salaryMax ?? 30 } },
      {
        onSuccess: invalidateGolfers,
        onError: (err) => toast({ title: "Auto-salary failed", description: getApiErrorMessage(err), variant: "destructive" }),
      }
    );
  };

  const handlePick = (golferPoolId: number, teamId: number) => {
    pickMutation.mutate(
      { id, data: { golferPoolId, teamId } },
      {
        onSuccess: invalidateDraft,
        onError: (err) => toast({ title: "Pick failed", description: getApiErrorMessage(err), variant: "destructive" }),
      }
    );
  };

  const handleRemovePick = (pickId: number) => {
    removeMutation.mutate(
      { id, data: { pickId } },
      {
        onSuccess: invalidateDraft,
        onError: (err) => toast({ title: "Could not remove pick", description: getApiErrorMessage(err), variant: "destructive" }),
      }
    );
  };

  const handleCaptain = (pickId: number, teamId: number) => {
    captainMutation.mutate(
      { id, data: { pickId, teamId } },
      {
        onSuccess: invalidateDraft,
        onError: (err) => toast({ title: "Could not set captain", description: getApiErrorMessage(err), variant: "destructive" }),
      }
    );
  };

  const handleJoin = () => {
    joinMutation.mutate({ id }, {
      onSuccess: () => { invalidateDraft(); toast({ title: "Joined tournament!", description: "You're now in the draft." }); },
      onError: (err) => toast({ title: "Could not join", description: (err as Error).message, variant: "destructive" }),
    });
  };

  const handleLockDraft = () => {
    lockMutation.mutate({ id }, {
      onSuccess: () => {
        invalidateDraft();
        updateMutation.mutate({ id, data: { status: "live" } }, {
          onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetTournamentQueryKey(id) }),
        });
      },
      onError: (err) => toast({ title: "Could not lock draft", description: getApiErrorMessage(err), variant: "destructive" }),
    });
  };

  const isCommissioner = t?.commissionerUserId != null && user?.id === t.commissionerUserId;
  const effectiveManageMode = manageMode && !!isCommissioner;

  useEffect(() => {
    if (manageMode && !isCommissioner) setManageMode(false);
  }, [manageMode, isCommissioner]);

  const handleComplete = () => {
    completeMutation.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetTournamentQueryKey(id) });
        invalidateScores();
      },
    });
  };

  const myTeam = draft?.teams?.find(team => team.userId === user?.id);
  const hasJoined = !!myTeam;
  const isMyTurn = draft?.currentTurnUserId === user?.id;
  const currentTurnTeam = draft?.teams?.find(team => team.userId === draft?.currentTurnUserId);
  const pickedGolferIds = new Set(draft?.teams?.flatMap(team => team.picks.map(p => p.golferPoolId)) ?? []);
  const activeTeamForPick = effectiveManageMode ? currentTurnTeam : myTeam;
  const canPick = !draft?.isLocked && (isMyTurn || effectiveManageMode) && !!activeTeamForPick;

  const draftedGolferList = pickedGolferIds.size > 0
    ? golferList.filter(g => pickedGolferIds.has(g.id))
    : golferList;

  const draftValidation = draft?.validation ?? [];
  const allDraftErrors = draftValidation.filter(v => !v.valid);
  const activeTeamErrors = draftValidation.filter(v => !v.valid && v.teamId === (activeTeamForPick as { id?: number } | undefined)?.id);
  const needsAmerican = activeTeamErrors.some(w => w.type === "missing_american");
  const needsEuropean = activeTeamErrors.some(w => w.type === "missing_european");
  const needsRow = activeTeamErrors.some(w => w.type === "missing_row");
  const needsOutsideTop30 = activeTeamErrors.some(w => w.type === "missing_outside_top30");
  const getNeededBadge = (g: { region?: string | null; worldRanking?: number | null }) => {
    if (needsAmerican && g.region === "US") return "🇺🇸 Needed";
    if (needsEuropean && g.region === "EU") return "🇪🇺 Needed";
    if (needsRow && g.region === "ROW") return "🌏 Needed";
    if (needsOutsideTop30 && (g.worldRanking == null || g.worldRanking > 30)) return "🎯 Needed";
    return null;
  };

  const tabs: { key: Tab; label: string }[] = [
    { key: "golfers", label: "Golfers" },
    { key: "draft", label: "Draft Room" },
    { key: "results", label: "Results" },
    { key: "scores", label: "Scores" },
    { key: "participants", label: "Participants" },
    { key: "settings", label: "Settings" },
  ];

  if (tLoading) {
    return (
      <Layout>
        <div className="p-8 space-y-4">
          <div className="h-8 bg-muted rounded w-64 animate-pulse" />
          <div className="h-40 bg-muted rounded-xl animate-pulse" />
        </div>
      </Layout>
    );
  }

  if (!t) {
    const errMsg = tError instanceof Error ? tError.message : null;
    const isAccessDenied = errMsg && (errMsg.toLowerCase().includes("access") || errMsg.toLowerCase().includes("unauthorized") || errMsg.includes("401") || errMsg.includes("403"));
    return (
      <Layout>
        <div className="p-8 space-y-2">
          <p className="text-muted-foreground">
            {isAccessDenied ? "You don't have access to this tournament." : errMsg ? `Error: ${errMsg}` : "Tournament not found."}
          </p>
          {isAccessDenied && (
            <p className="text-sm text-muted-foreground">If you have an invite link, use it to join first.</p>
          )}
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-4 sm:p-8 max-w-6xl mx-auto">
        <div className="mb-4 sm:mb-6">
          <Link href="/tournaments" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Tournaments
          </Link>
        </div>

        <div className="flex items-start justify-between mb-4 sm:mb-6 gap-4">
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-2 mb-1">
              <h1 className="text-xl sm:text-2xl font-bold text-foreground truncate">{t.name}</h1>
              <StatusBadge status={t.status} />
              {isMyTurn && t.status === "draft" && !draft?.isLocked && (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-primary-foreground"
                  data-testid="badge-your-turn"
                >
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary-foreground/80 opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary-foreground" />
                  </span>
                  Your turn
                </span>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {t.startDate} — {t.endDate}
              {t.courseName && ` · ${t.courseName}`}
            </p>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            {isCommissioner && t.status === "draft" && !draft?.isLocked && (
              <Button variant="outline" size="sm" onClick={handleLockDraft} disabled={lockMutation.isPending} data-testid="button-lock-draft">
                <Lock className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Lock Draft & Go Live</span>
              </Button>
            )}
            {isCommissioner && t.status === "live" && (
              <Button size="sm" onClick={handleComplete} disabled={completeMutation.isPending} data-testid="button-complete">
                <CheckCircle2 className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">{completeMutation.isPending ? "Completing..." : "Complete Tournament"}</span>
              </Button>
            )}
          </div>
        </div>

        {isMyTurn && t.status === "draft" && !draft?.isLocked && (
          <div
            className="mb-4 sm:mb-6 flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border-2 border-primary bg-primary/15 px-4 py-3"
            data-testid="banner-your-turn"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center flex-shrink-0">
                <Zap className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground">It's your turn to pick</p>
                <p className="text-xs text-muted-foreground">Open the draft room and lock in your next golfer.</p>
              </div>
            </div>
            {tab !== "draft" && (
              <Button
                size="sm"
                className="w-full sm:w-auto font-semibold"
                onClick={() => setTab("draft")}
                data-testid="button-open-draft-room"
              >
                Open draft room
              </Button>
            )}
          </div>
        )}

        <div className="flex gap-0 border-b border-border mb-4 sm:mb-6 overflow-x-auto">
          {tabs.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              data-testid={`tab-${key}`}
              className={`px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium transition-colors border-b-2 -mb-px whitespace-nowrap ${
                tab === key
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "golfers" && (
          <GolfersTab
            isCommissioner={!!isCommissioner}
            golferList={golferList}
            gLoading={gLoading}
            fileRef={fileRef}
            onCsvUpload={handleCsvUpload}
            onAutoSalary={handleAutoSalary}
            uploadPending={uploadCsvMutation.isPending}
            autoSalaryPending={autoSalaryMutation.isPending}
          />
        )}

        {tab === "draft" && (
          <DraftTab
            draft={draft}
            dLoading={dLoading}
            golferList={golferList}
            config={config}
            tournamentStatus={t.status}
            isCommissioner={!!isCommissioner}
            effectiveManageMode={effectiveManageMode}
            setManageMode={setManageMode}
            hasJoined={hasJoined}
            isMyTurn={isMyTurn}
            canPick={canPick}
            activeTeamForPick={activeTeamForPick}
            pickedGolferIds={pickedGolferIds}
            getNeededBadge={getNeededBadge}
            needsAmerican={needsAmerican}
            needsEuropean={needsEuropean}
            needsRow={needsRow}
            needsOutsideTop30={needsOutsideTop30}
            allDraftErrors={allDraftErrors}
            userId={user?.id}
            onJoin={handleJoin}
            onPick={handlePick}
            onRemovePick={handleRemovePick}
            onCaptain={handleCaptain}
            joinPending={joinMutation.isPending}
            pickPending={pickMutation.isPending}
            removePending={removeMutation.isPending}
            captainPending={captainMutation.isPending}
          />
        )}

        {tab === "results" && (
          <ResultsTab
            tournamentId={id}
            draftedGolferList={draftedGolferList}
            golferList={golferList}
            resultList={resultList}
            onSaved={applyResultsSaved}
            resultMutation={resultMutation}
            bulkResultMutation={bulkResultMutation}
            replacementMutation={replacementMutation}
            config={config}
            positionPoints={positionPoints}
            editState={resultsEditState}
            setEditState={setResultsEditState}
            repState={resultsRepState}
            setRepState={setResultsRepState}
            canEdit={!!isCommissioner}
          />
        )}

        {tab === "participants" && (
          <ParticipantsTab
            tournamentId={id}
            userId={user?.id ?? null}
            commissionerUserId={t?.commissionerUserId ?? null}
          />
        )}

        {tab === "settings" && (
          <SettingsTab
            tournamentId={id}
            tournament={t}
            config={config}
            positionPoints={positionPoints}
            updateConfigMutation={updateConfigMutation}
            setPositionPointsMutation={setPositionPointsMutation}
            updateTournamentMutation={updateMutation}
            userId={user?.id ?? null}
            onSaved={() => { invalidateConfig(); invalidatePositionPoints(); queryClient.invalidateQueries({ queryKey: getGetTournamentQueryKey(id) }); }}
            onDeleteTournament={async () => {
              await deleteTournamentMutation.mutateAsync({ id });
              queryClient.invalidateQueries({ queryKey: getListTournamentsQueryKey() });
              navigate("/tournaments");
            }}
          />
        )}

        {tab === "scores" && (
          <ScoresTab scoreList={scoreList} />
        )}
      </div>
    </Layout>
  );
}
