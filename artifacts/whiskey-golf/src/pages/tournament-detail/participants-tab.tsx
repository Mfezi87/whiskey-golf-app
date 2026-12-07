import { useState } from "react";
import {
  useListTournamentParticipants,
  useInviteTournamentParticipant,
  useApproveTournamentParticipant,
  useRejectTournamentParticipant,
  useRemoveTournamentParticipant,
  useAcceptTournamentInvite,
  useDeclineTournamentInvite,
  useLeaveTournament,
  useRequestJoinTournament,
  useOpenJoinTournament,
  useJoinTournamentViaLink,
  useGenerateTournamentInviteLink,
  getListTournamentParticipantsQueryKey,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { User } from "lucide-react";
import { getApiErrorMessage } from "@/lib/api-error";

export function ParticipantsTab({ tournamentId, userId, commissionerUserId }: { tournamentId: number; userId: number | null; commissionerUserId: number | null }) {
  const { toast } = useToast();
  const inviteToken = new URLSearchParams(window.location.search).get("invite") ?? undefined;
  const listParams = inviteToken ? { invite: inviteToken } : undefined;

  const { data, isLoading, refetch } = useListTournamentParticipants(tournamentId, listParams, {
    query: {
      queryKey: getListTournamentParticipantsQueryKey(tournamentId, listParams),
      enabled: !isNaN(tournamentId),
      retry: 1,
    },
  });

  const [inviteUsername, setInviteUsername] = useState("");
  const [inviteError, setInviteError] = useState<string | null>(null);

  const invalidate = () => { refetch(); };

  const invite = useInviteTournamentParticipant();
  const approve = useApproveTournamentParticipant();
  const reject = useRejectTournamentParticipant();
  const remove = useRemoveTournamentParticipant();
  const accept = useAcceptTournamentInvite();
  const decline = useDeclineTournamentInvite();
  const leave = useLeaveTournament();
  const requestJoin = useRequestJoinTournament();
  const openJoin = useOpenJoinTournament();
  const joinViaLink = useJoinTournamentViaLink();
  const generateLink = useGenerateTournamentInviteLink();

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[...Array(3)].map((_, i) => <div key={i} className="h-14 bg-muted rounded-lg animate-pulse" />)}
      </div>
    );
  }

  if (!data) {
    return <div className="text-center py-12 text-muted-foreground text-sm">Could not load participants</div>;
  }

  const { participants, myParticipant, isCommissioner, tournamentJoinMode } = data;
  const isLegacyTournament = commissionerUserId === null;

  const joinedParticipants = participants.filter(p => p.status === "joined");
  const pendingParticipants = participants.filter(p => p.status === "invited" || p.status === "requested");
  const inactiveParticipants = participants.filter(p => ["rejected", "removed", "left"].includes(p.status));

  const statusLabel = (status: string): string => {
    const map: Record<string, string> = {
      invited: "Invited",
      requested: "Requested",
      joined: "Joined",
      rejected: "Declined",
      removed: "Removed",
      left: "Left",
    };
    return map[status] ?? status;
  };

  const statusColor = (status: string): string => {
    const map: Record<string, string> = {
      invited: "text-yellow-400 bg-yellow-900/30 border-yellow-700/40",
      requested: "text-blue-400 bg-blue-900/30 border-blue-700/40",
      joined: "text-green-400 bg-green-900/30 border-green-700/40",
      rejected: "text-muted-foreground bg-muted/30 border-muted/40",
      removed: "text-red-400 bg-red-900/30 border-red-700/40",
      left: "text-muted-foreground bg-muted/30 border-muted/40",
    };
    return map[status] ?? "text-muted-foreground";
  };

  const joinModeLabel: Record<string, string> = {
    invite_only: "Invite Only",
    approval_required: "Approval Required",
    open_join: "Open Join",
    link_only: "Link Only",
  };

  return (
    <div className="space-y-4">
      {/* Legacy tournament notice */}
      {isLegacyTournament && (
        <div className="bg-muted/30 border border-border rounded-xl px-5 py-4">
          <p className="text-sm text-muted-foreground font-medium">This is a legacy tournament created before participant management was added.</p>
          <p className="text-xs text-muted-foreground mt-1">No commissioner is set — management controls are unavailable.</p>
        </div>
      )}

      {/* My status banner */}
      {userId && !isCommissioner && !isLegacyTournament && myParticipant && myParticipant.status === "invited" && (
        <div className="bg-yellow-900/20 border border-yellow-700/40 rounded-xl px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-yellow-300">You have a pending invitation to this tournament</p>
            <p className="text-xs text-muted-foreground mt-0.5">Accept to join the draft</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button size="sm" onClick={() => accept.mutate({ id: tournamentId }, { onSuccess: () => { toast({ title: "You've joined the tournament!" }); invalidate(); }, onError: (err) => toast({ title: "Error", description: getApiErrorMessage(err), variant: "destructive" }) })} disabled={accept.isPending}>Accept</Button>
            <Button size="sm" variant="outline" onClick={() => decline.mutate({ id: tournamentId }, { onSuccess: () => { toast({ title: "Invitation declined" }); invalidate(); }, onError: (err) => toast({ title: "Error", description: getApiErrorMessage(err), variant: "destructive" }) })} disabled={decline.isPending}>Decline</Button>
          </div>
        </div>
      )}

      {userId && !isCommissioner && myParticipant && myParticipant.status === "joined" && (
        <div className="bg-card border border-card-border rounded-xl px-5 py-4 flex items-center justify-between gap-4">
          <p className="text-sm text-green-400 font-medium">You are a member of this tournament</p>
          {!isLegacyTournament && (
            <Button size="sm" variant="outline" onClick={() => leave.mutate({ id: tournamentId }, { onSuccess: () => { toast({ title: "You've left the tournament" }); invalidate(); }, onError: (err) => toast({ title: "Error", description: getApiErrorMessage(err), variant: "destructive" }) })} disabled={leave.isPending}>Leave</Button>
          )}
        </div>
      )}

      {userId && !isCommissioner && !myParticipant && !isLegacyTournament && tournamentJoinMode === "open_join" && (
        <div className="bg-card border border-card-border rounded-xl px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">This tournament is open to anyone</p>
            <p className="text-xs text-muted-foreground mt-0.5">Join now to participate in the draft</p>
          </div>
          <Button size="sm" onClick={() => openJoin.mutate({ id: tournamentId }, { onSuccess: () => { toast({ title: "You've joined the tournament!" }); invalidate(); }, onError: (err) => toast({ title: "Error", description: getApiErrorMessage(err), variant: "destructive" }) })} disabled={openJoin.isPending}>Join Tournament</Button>
        </div>
      )}

      {userId && !isCommissioner && !myParticipant && !isLegacyTournament && tournamentJoinMode === "approval_required" && (
        <div className="bg-card border border-card-border rounded-xl px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Request to join this tournament</p>
            <p className="text-xs text-muted-foreground mt-0.5">Commissioner will approve or reject</p>
          </div>
          <Button size="sm" onClick={() => requestJoin.mutate({ id: tournamentId }, { onSuccess: () => { toast({ title: "Join request sent!" }); invalidate(); }, onError: (err) => toast({ title: "Error", description: getApiErrorMessage(err), variant: "destructive" }) })} disabled={requestJoin.isPending}>Request to Join</Button>
        </div>
      )}

      {userId && !isCommissioner && !myParticipant && !isLegacyTournament && tournamentJoinMode === "link_only" && (
        <div className="bg-card border border-card-border rounded-xl px-5 py-4 space-y-3">
          {inviteToken ? (
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">You have an invite link for this tournament</p>
                <p className="text-xs text-muted-foreground mt-0.5">Click to join using your invite link</p>
              </div>
              <Button size="sm" onClick={() => joinViaLink.mutate({ id: tournamentId, data: { token: inviteToken } }, { onSuccess: () => { window.history.replaceState(null, "", window.location.pathname); toast({ title: "You've joined via invite link!" }); invalidate(); }, onError: (err) => toast({ title: "Invalid or expired link", description: getApiErrorMessage(err), variant: "destructive" }) })} disabled={joinViaLink.isPending}>
                {joinViaLink.isPending ? "Joining..." : "Join via Link"}
              </Button>
            </div>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">This tournament requires an invite link to join.</p>
              <p className="text-xs text-muted-foreground">Ask the commissioner for the invite link.</p>
            </>
          )}
        </div>
      )}

      {userId && !isCommissioner && !myParticipant && !isLegacyTournament && tournamentJoinMode === "invite_only" && (
        <div className="bg-card border border-card-border rounded-xl px-5 py-4">
          <p className="text-sm text-muted-foreground">This tournament is invite-only. Wait for the commissioner to invite you.</p>
        </div>
      )}

      {userId && !isCommissioner && myParticipant && myParticipant.status === "requested" && (
        <div className="bg-blue-900/20 border border-blue-700/40 rounded-xl px-5 py-3">
          <p className="text-sm text-blue-300 font-medium">Your join request is pending commissioner approval</p>
        </div>
      )}

      {/* Commissioner: Invite panel */}
      {isCommissioner && (
        <div className="bg-card border border-card-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-foreground text-sm">Manage Participants</h2>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground px-2 py-1 rounded border border-border">
                {joinModeLabel[tournamentJoinMode] ?? tournamentJoinMode}
              </span>
              {(tournamentJoinMode === "link_only" || tournamentJoinMode === "invite_only" || tournamentJoinMode === "approval_required") && (
                <Button size="sm" variant="outline" onClick={() => generateLink.mutate({ id: tournamentId }, { onSuccess: (d) => { const link = `${window.location.origin}/tournaments/${tournamentId}?invite=${encodeURIComponent(d.token)}`; navigator.clipboard.writeText(link).catch(() => {}); toast({ title: "Invite link copied!", description: link }); }, onError: (err) => toast({ title: "Error", description: getApiErrorMessage(err), variant: "destructive" }) })} disabled={generateLink.isPending}>
                  Generate Invite Link
                </Button>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <Input
              placeholder="Enter username to invite"
              value={inviteUsername}
              onChange={e => { setInviteUsername(e.target.value); setInviteError(null); }}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); invite.mutate({ id: tournamentId, data: { username: inviteUsername.trim() } }, { onSuccess: () => { toast({ title: "Invitation sent!" }); setInviteUsername(""); setInviteError(null); invalidate(); }, onError: (err) => setInviteError(getApiErrorMessage(err)) }); } }}
              className="h-9 text-sm flex-1"
              data-testid="input-invite-username"
            />
            <Button size="sm" onClick={() => invite.mutate({ id: tournamentId, data: { username: inviteUsername.trim() } }, { onSuccess: () => { toast({ title: "Invitation sent!" }); setInviteUsername(""); setInviteError(null); invalidate(); }, onError: (err) => setInviteError(getApiErrorMessage(err)) })} disabled={invite.isPending || !inviteUsername.trim()} data-testid="button-invite">
              Invite
            </Button>
          </div>
          {inviteError && <p className="text-xs text-destructive">{inviteError}</p>}
        </div>
      )}

      {/* Pending participants (commissioner view) */}
      {isCommissioner && pendingParticipants.length > 0 && (
        <div className="bg-card border border-card-border rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-border">
            <h3 className="text-sm font-semibold text-foreground">Pending ({pendingParticipants.length})</h3>
          </div>
          <div className="divide-y divide-border">
            {pendingParticipants.map(p => (
              <div key={p.id} className="px-5 py-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">{p.displayName || p.username}</p>
                  <p className="text-xs text-muted-foreground">@{p.username}</p>
                </div>
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs border ${statusColor(p.status)}`}>{statusLabel(p.status)}</span>
                {p.status === "requested" && (
                  <div className="flex gap-2 shrink-0">
                    <Button size="sm" onClick={() => approve.mutate({ id: tournamentId, participantId: p.id }, { onSuccess: () => { toast({ title: "Approved!" }); invalidate(); }, onError: (err) => toast({ title: "Error", description: getApiErrorMessage(err), variant: "destructive" }) })} disabled={approve.isPending}>Approve</Button>
                    <Button size="sm" variant="outline" onClick={() => reject.mutate({ id: tournamentId, participantId: p.id }, { onSuccess: () => { toast({ title: "Rejected" }); invalidate(); }, onError: (err) => toast({ title: "Error", description: getApiErrorMessage(err), variant: "destructive" }) })} disabled={reject.isPending}>Reject</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Joined members */}
      <div className="bg-card border border-card-border rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-border">
          <h3 className="text-sm font-semibold text-foreground">Members ({joinedParticipants.length})</h3>
        </div>
        {joinedParticipants.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <User className="w-7 h-7 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No members yet</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {joinedParticipants.map(p => (
              <div key={p.id} className="px-5 py-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary text-sm font-bold shrink-0">
                  {(p.displayName || p.username)[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">{p.displayName || p.username}</p>
                  <p className="text-xs text-muted-foreground">@{p.username}</p>
                </div>
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs border ${statusColor(p.status)}`}>{statusLabel(p.status)}</span>
                {isCommissioner && p.userId !== userId && (
                  <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive shrink-0" onClick={() => remove.mutate({ id: tournamentId, participantId: p.id }, { onSuccess: () => { toast({ title: "Removed from tournament" }); invalidate(); }, onError: (err) => toast({ title: "Error", description: getApiErrorMessage(err), variant: "destructive" }) })} disabled={remove.isPending}>
                    Remove
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Inactive (commissioner view) */}
      {isCommissioner && inactiveParticipants.length > 0 && (
        <div className="bg-card border border-card-border rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-border">
            <h3 className="text-sm font-medium text-muted-foreground">History ({inactiveParticipants.length})</h3>
          </div>
          <div className="divide-y divide-border">
            {inactiveParticipants.map(p => (
              <div key={p.id} className="px-5 py-3 flex items-center gap-3 opacity-60">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">{p.displayName || p.username}</p>
                  <p className="text-xs text-muted-foreground">@{p.username}</p>
                </div>
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs border ${statusColor(p.status)}`}>{statusLabel(p.status)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

