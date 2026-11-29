import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { StudioForm, type StudioValues } from "@/components/studio/StudioForm";
import { defaultHours, requireUserId } from "@/lib/studio";
import { acceptInvitation, declineInvitation, listMyInvitations } from "@/lib/team.functions";

export const Route = createFileRoute("/_authenticated/setup")({
  head: () => ({ meta: [{ title: "Create your studio — Studio Session Manager" }] }),
  component: Setup,
});

function Setup() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const m = useMutation({
    mutationFn: async (v: StudioValues) => {
      const owner_id = await requireUserId();
      const { error } = await supabase.from("studios").insert({
        owner_id,
        name: v.name,
        address: v.address,
        opening_hours: v.hours,
        timezone: v.timezone,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["studio"] });
      navigate({ to: "/calendar" });
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <p className="font-display text-2xl font-semibold text-primary">Studio Session Manager</p>
      <Invitations />
      <h1 className="mt-6 text-2xl font-semibold tracking-tight">Create your studio</h1>
      <p className="mb-6 mt-1 text-sm text-muted-foreground">
        You'll be its owner. You can change these details later.
      </p>
      <StudioForm
        initial={{
          name: "",
          address: "",
          hours: defaultHours(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }}
        submitLabel="Create studio"
        pending={m.isPending}
        onSubmit={(v) => m.mutate(v)}
      />
    </main>
  );
}

// F-5: a trainer joins a studio only by accepting its invitation here.
function Invitations() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const list = useServerFn(listMyInvitations);
  const accept = useServerFn(acceptInvitation);
  const decline = useServerFn(declineInvitation);
  const { data = [] } = useQuery({ queryKey: ["my-invitations"], queryFn: () => list() });
  const respond = useMutation({
    mutationFn: async ({ id, yes }: { id: string; yes: boolean }) => {
      const r = await (yes ? accept : decline)({ data: { invitationId: id } });
      if (!r.ok) throw new Error(r.error);
      return yes;
    },
    onSuccess: async (joined) => {
      if (joined) {
        await qc.invalidateQueries({ queryKey: ["studio"] });
        navigate({ to: "/calendar" });
        return;
      }
      await qc.invalidateQueries({ queryKey: ["my-invitations"] });
    },
    onError: (e) => toast.error(e.message),
  });
  if (data.length === 0) return null;
  return (
    <section className="mt-6">
      <h2 className="text-xl font-semibold tracking-tight">Your invitations</h2>
      <ul className="mt-4 divide-y rounded-lg border bg-card">
        {data.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-3 p-3">
            <p className="min-w-0 truncate">
              Join <span className="font-medium">{i.studioName}</span> as a trainer
            </p>
            <div className="flex shrink-0 gap-2">
              <Button
                variant="ghost"
                disabled={respond.isPending}
                onClick={() => respond.mutate({ id: i.id, yes: false })}
              >
                Decline
              </Button>
              <Button
                disabled={respond.isPending}
                onClick={() => respond.mutate({ id: i.id, yes: true })}
              >
                Accept
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-muted-foreground">Or create a studio of your own:</p>
    </section>
  );
}
