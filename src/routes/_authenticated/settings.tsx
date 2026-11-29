import { createFileRoute, redirect } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { StudioForm, type StudioValues } from "@/components/studio/StudioForm";
import { parseHours, studioQuery } from "@/lib/studio";

export const Route = createFileRoute("/_authenticated/settings")({
  beforeLoad: async ({ context }) => {
    const ctx = await context.queryClient.ensureQueryData(studioQuery);
    if (ctx?.role !== "owner") throw redirect({ to: "/calendar" });
  },
  head: () => ({ meta: [{ title: "Studio — Studio Session Manager" }] }),
  component: Settings,
});

function Settings() {
  const { data: ctx } = useSuspenseQuery(studioQuery);
  const studio = ctx?.studio;
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: async (v: StudioValues) => {
      const { error } = await supabase
        .from("studios")
        .update({ name: v.name, address: v.address, opening_hours: v.hours, timezone: v.timezone })
        .eq("id", studio!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["studio"] });
      toast.success("Studio saved");
    },
    onError: (e) => toast.error(e.message),
  });
  if (!studio) return null;
  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Studio details</h1>
      <BookingLink slug={studio.slug} />
      <StudioForm
        initial={{
          name: studio.name,
          address: studio.address,
          hours: parseHours(studio.opening_hours),
          timezone: studio.timezone,
        }}
        submitLabel="Save changes"
        pending={m.isPending}
        onSubmit={(v) => m.mutate(v)}
      />
    </div>
  );
}

function BookingLink({ slug }: { slug: string }) {
  const url = `${window.location.origin}/book/${slug}`;
  return (
    <div className="mb-8 rounded-lg border bg-secondary/50 p-4">
      <p className="text-sm font-medium">Your public booking page</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Share this link so clients can book sessions without an account.
      </p>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <Input readOnly aria-label="Booking link" value={url} onFocus={(e) => e.target.select()} />
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            navigator.clipboard.writeText(url);
            toast.success("Link copied");
          }}
        >
          Copy
        </Button>
      </div>
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="mt-2 inline-block text-sm text-primary underline"
      >
        Open booking page
      </a>
    </div>
  );
}
