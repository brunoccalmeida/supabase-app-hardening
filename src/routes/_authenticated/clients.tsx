import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Mail, Phone, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { clientsQuery, useStudioCtx, type Client } from "@/lib/studio";

export const Route = createFileRoute("/_authenticated/clients")({
  head: () => ({ meta: [{ title: "Clients — Studio Session Manager" }] }),
  component: Clients,
});

type ClientValues = { name: string; email: string; phone: string; notes: string };

function Clients() {
  const { studio, isOwner } = useStudioCtx();
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery(clientsQuery(studio.id));
  const [editing, setEditing] = useState<Partial<Client> | null>(null);
  const [q, setQ] = useState("");

  const save = useMutation({
    mutationFn: async (v: ClientValues & { id?: string }) => {
      const row = {
        name: v.name,
        email: v.email || null,
        phone: v.phone || null,
        notes: v.notes || null,
      };
      const { error } = v.id
        ? await supabase.from("clients").update(row).eq("id", v.id)
        : await supabase.from("clients").insert({ ...row, studio_id: studio.id });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clients", studio.id] });
      setEditing(null);
    },
    onError: (e) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("clients").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clients", studio.id] });
      qc.invalidateQueries({ queryKey: ["appointments"] });
      setEditing(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const list = data.filter((c) =>
    `${c.name} ${c.email ?? ""} ${c.phone ?? ""}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="max-w-3xl">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Clients</h1>
        {isOwner && (
          <Button onClick={() => setEditing({})}>
            <Plus className="size-4" /> Add client
          </Button>
        )}
      </div>
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label="Search clients"
          placeholder="Search clients"
          className="pl-9"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.length === 0 ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          {data.length
            ? "No clients match."
            : isOwner
              ? "No clients yet."
              : "You have no clients yet. They appear here once the owner books you a session with them."}
        </p>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {list.map((c) => (
            <li key={c.id}>
              <button
                className="w-full p-3 text-left hover:bg-muted/50 disabled:hover:bg-transparent"
                disabled={!isOwner}
                onClick={() => setEditing(c)}
              >
                <div className="flex flex-wrap items-center gap-2 font-medium">
                  {c.name}
                  {c.source === "online" && (
                    <Badge
                      variant="outline"
                      title="Created by the public booking form. Nobody confirmed this e-mail address."
                    >
                      Booked online, e-mail not confirmed
                    </Badge>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  {c.email && (
                    <span className="inline-flex min-w-0 items-center gap-1">
                      <Mail className="size-3.5 shrink-0" />
                      <span className="truncate">{c.email}</span>
                    </span>
                  )}
                  {c.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="size-3.5" />
                      {c.phone}
                    </span>
                  )}
                </div>
                {c.notes && (
                  <p className="mt-2 rounded-md bg-warning/15 px-2 py-1 text-sm text-warning-foreground">
                    {c.notes}
                  </p>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          {editing && (
            <ClientForm
              initial={editing}
              pending={save.isPending}
              onDelete={
                editing.id
                  ? () => {
                      if (
                        confirm(`Delete ${editing.name}? Their appointments will be deleted too.`)
                      )
                        del.mutate(editing.id!);
                    }
                  : undefined
              }
              onSubmit={(v) => save.mutate({ ...v, ...(editing.id ? { id: editing.id } : {}) })}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ClientForm({
  initial,
  pending,
  onSubmit,
  onDelete,
}: {
  initial: Partial<Client>;
  pending: boolean;
  onSubmit: (v: ClientValues) => void;
  onDelete: (() => void) | undefined;
}) {
  const [v, setV] = useState<ClientValues>({
    name: initial.name ?? "",
    email: initial.email ?? "",
    phone: initial.phone ?? "",
    notes: initial.notes ?? "",
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          name: v.name.trim(),
          email: v.email.trim(),
          phone: v.phone.trim(),
          notes: v.notes.trim(),
        });
      }}
    >
      <DialogHeader>
        <DialogTitle>{initial.id ? "Edit client" : "New client"}</DialogTitle>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor="c-name">Name</Label>
        <Input
          id="c-name"
          required
          value={v.name}
          onChange={(e) => setV({ ...v, name: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="c-email">Email</Label>
        <Input
          id="c-email"
          type="email"
          value={v.email}
          onChange={(e) => setV({ ...v, email: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="c-phone">Phone</Label>
        <Input
          id="c-phone"
          type="tel"
          value={v.phone}
          onChange={(e) => setV({ ...v, phone: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="c-notes">Notes (injuries, health conditions)</Label>
        <Textarea
          id="c-notes"
          rows={3}
          value={v.notes}
          onChange={(e) => setV({ ...v, notes: e.target.value })}
        />
      </div>
      <DialogFooter className="gap-2">
        {onDelete && (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive sm:mr-auto"
            onClick={onDelete}
          >
            Delete client
          </Button>
        )}
        <Button type="submit" disabled={pending}>
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}
