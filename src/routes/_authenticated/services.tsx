import { createFileRoute, redirect } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { servicesQuery, studioQuery, useStudio, type Service } from "@/lib/studio";

export const Route = createFileRoute("/_authenticated/services")({
  beforeLoad: async ({ context }) => {
    const ctx = await context.queryClient.ensureQueryData(studioQuery);
    if (ctx?.role !== "owner") throw redirect({ to: "/calendar" });
  },
  head: () => ({ meta: [{ title: "Services — Studio Session Manager" }] }),
  component: Services,
});

function Services() {
  const studio = useStudio();
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery(servicesQuery(studio.id));
  const [editing, setEditing] = useState<Partial<Service> | null>(null);

  const save = useMutation({
    mutationFn: async (s: { id?: string; name: string; duration_minutes: number }) => {
      const { error } = s.id
        ? await supabase
            .from("services")
            .update({ name: s.name, duration_minutes: s.duration_minutes })
            .eq("id", s.id)
        : await supabase
            .from("services")
            .insert({ studio_id: studio.id, name: s.name, duration_minutes: s.duration_minutes });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["services", studio.id] });
      setEditing(null);
    },
    onError: (e) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("services").delete().eq("id", id);
      if (error)
        throw new Error(
          error.code === "23503"
            ? "This service has appointments, so it can't be deleted."
            : error.message,
        );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["services", studio.id] }),
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="max-w-2xl">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Services</h1>
        <Button onClick={() => setEditing({ name: "", duration_minutes: 60 })}>
          <Plus className="size-4" /> Add service
        </Button>
      </div>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : data.length === 0 ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No services yet. Add one like "1:1 session, 60 min".
        </p>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {data.map((s) => (
            <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{s.name}</p>
                <p className="text-sm text-muted-foreground">{s.duration_minutes} min</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${s.name}`}
                  onClick={() => setEditing(s)}
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${s.name}`}
                  onClick={() => {
                    if (confirm(`Delete ${s.name}?`)) del.mutate(s.id);
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          {editing && (
            <ServiceForm
              initial={editing}
              pending={save.isPending}
              onSubmit={(v) => save.mutate({ ...v, ...(editing.id ? { id: editing.id } : {}) })}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ServiceForm({
  initial,
  pending,
  onSubmit,
}: {
  initial: Partial<Service>;
  pending: boolean;
  onSubmit: (v: { name: string; duration_minutes: number }) => void;
}) {
  const [name, setName] = useState(initial.name ?? "");
  const [duration, setDuration] = useState(String(initial.duration_minutes ?? 60));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ name: name.trim(), duration_minutes: Math.max(5, Number(duration) || 60) });
      }}
    >
      <DialogHeader>
        <DialogTitle>{initial.id ? "Edit service" : "New service"}</DialogTitle>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor="svc-name">Name</Label>
        <Input id="svc-name" required value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="svc-dur">Duration (minutes)</Label>
        <Input
          id="svc-dur"
          type="number"
          min={5}
          step={5}
          required
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
        />
      </div>
      <DialogFooter>
        <Button type="submit" disabled={pending}>
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}
