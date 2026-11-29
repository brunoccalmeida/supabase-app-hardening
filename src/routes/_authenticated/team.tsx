import { createFileRoute, redirect } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { inviteTrainer } from "@/lib/team.functions";
import { memberLabel, membersQuery, studioQuery, useStudio } from "@/lib/studio";

export const Route = createFileRoute("/_authenticated/team")({
  beforeLoad: async ({ context }) => {
    const ctx = await context.queryClient.ensureQueryData(studioQuery);
    if (ctx?.role !== "owner") throw redirect({ to: "/calendar" });
  },
  head: () => ({ meta: [{ title: "Team — Studio Session Manager" }] }),
  component: Team,
});

function Team() {
  const studio = useStudio();
  const qc = useQueryClient();
  const { data = [] } = useQuery(membersQuery(studio.id));
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const invite = useServerFn(inviteTrainer);

  const send = useMutation({
    mutationFn: () => invite({ data: { email, name, redirectTo: window.location.origin } }),
    onSuccess: (r) => {
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(`Invitation sent to ${email}`);
      qc.invalidateQueries({ queryKey: ["invitations", studio.id] });
      setOpen(false);
      setEmail("");
      setName("");
    },
    onError: () => toast.error("The invitation couldn't be sent. Please try again."),
  });
  const { data: invitations = [] } = useQuery({
    queryKey: ["invitations", studio.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("studio_invitations")
        .select("id, email, display_name")
        .eq("studio_id", studio.id)
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("studio_invitations").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["invitations", studio.id] }),
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("studio_members").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["members", studio.id] }),
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="max-w-2xl">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Team</h1>
        <Button onClick={() => setOpen(true)}>
          <UserPlus className="size-4" /> Invite trainer
        </Button>
      </div>
      <ul className="divide-y rounded-lg border bg-card">
        {data.map((m) => (
          <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3">
            <div className="min-w-0">
              <p className="truncate font-medium">{memberLabel(m)}</p>
              <p className="truncate text-sm text-muted-foreground">{m.email}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Badge variant={m.role === "owner" ? "default" : "secondary"}>
                {m.role === "owner" ? "Owner" : "Trainer"}
              </Badge>
              {m.role === "trainer" && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${memberLabel(m)}`}
                  onClick={() => {
                    if (
                      confirm(
                        `Remove ${memberLabel(m)} from the team? They'll lose access to the studio.`,
                      )
                    )
                      remove.mutate(m.id);
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {invitations.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-lg font-semibold">Pending invitations</h2>
          <ul className="divide-y rounded-lg border bg-card">
            {invitations.map((i) => (
              <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{memberLabel(i)}</p>
                  <p className="truncate text-sm text-muted-foreground">{i.email}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Cancel the invitation to ${i.email}`}
                  onClick={() => cancel.mutate(i.id)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              send.mutate();
            }}
          >
            <DialogHeader>
              <DialogTitle>Invite a trainer</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              They'll get an email to create their password. They join your studio once they accept
              the invitation.
            </p>
            <div className="space-y-2">
              <Label htmlFor="t-name">Name</Label>
              <Input id="t-name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-email">Email</Label>
              <Input
                id="t-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={send.isPending}>
                Send invitation
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
