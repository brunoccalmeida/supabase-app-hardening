import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { StudioForm, type StudioValues } from "@/components/studio/StudioForm";
import { defaultHours, requireUserId } from "@/lib/studio";

export const Route = createFileRoute("/_authenticated/setup")({
  head: () => ({ meta: [{ title: "Create your studio — Studiobook" }] }),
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
      <p className="font-display text-2xl font-semibold text-primary">Studiobook</p>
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
