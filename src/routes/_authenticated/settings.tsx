import { createFileRoute, redirect } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { StudioForm, type StudioValues } from "@/components/studio/StudioForm";
import { parseHours, studioQuery } from "@/lib/studio";

export const Route = createFileRoute("/_authenticated/settings")({
  beforeLoad: async ({ context }) => {
    const ctx = await context.queryClient.ensureQueryData(studioQuery);
    if (ctx?.role !== "owner") throw redirect({ to: "/calendar" });
  },
  head: () => ({ meta: [{ title: "Studio — Studiobook" }] }),
  component: Settings,
});

function Settings() {
  const { data: ctx } = useSuspenseQuery(studioQuery);
  const studio = ctx?.studio;
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: async (v: StudioValues) => {
      const { error } = await supabase.from("studios").update({ name: v.name, address: v.address, opening_hours: v.hours }).eq("id", studio!.id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["studio"] }); toast.success("Studio saved"); },
    onError: (e) => toast.error(e.message),
  });
  if (!studio) return null;
  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Studio details</h1>
      <StudioForm initial={{ name: studio.name, address: studio.address, hours: parseHours(studio.opening_hours) }} submitLabel="Save changes" pending={m.isPending} onSubmit={(v) => m.mutate(v)} />
    </div>
  );
}
