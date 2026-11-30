import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DAYS,
  addDays,
  appointmentsQuery,
  clientsQuery,
  dayKeyOf,
  memberLabel,
  membersQuery,
  parseHours,
  sameDay,
  servicesQuery,
  startOfWeek,
  toDateInput,
  toTimeInput,
  useStudioCtx,
  type Appointment,
  type AppointmentStatus,
} from "@/lib/studio";
import { cn } from "@/lib/utils";

// PostgreSQL SQLSTATE exclusion_violation: appointments_no_trainer_overlap refused a save that
// overlaps the trainer's other appointment (F-7), from a new time or a cancelled one rebooked.
const EXCLUSION_VIOLATION = "23P01";

export const Route = createFileRoute("/_authenticated/calendar")({
  validateSearch: (s: Record<string, unknown>): { week?: string; trainer?: string } => ({
    ...(typeof s["week"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s["week"])
      ? { week: s["week"] }
      : {}),
    ...(typeof s["trainer"] === "string" && s["trainer"] ? { trainer: s["trainer"] } : {}),
  }),
  head: () => ({ meta: [{ title: "Calendar — Studio Session Manager" }] }),
  component: Calendar,
});

const STATUS_STYLE: Record<AppointmentStatus, string> = {
  booked: "border-l-primary bg-primary/5",
  completed: "border-l-success bg-success/10",
  cancelled: "border-l-muted-foreground/40 bg-muted text-muted-foreground line-through",
};
const STATUS_LABEL: Record<AppointmentStatus, string> = {
  booked: "Booked",
  completed: "Completed",
  cancelled: "Cancelled",
};

type Draft = Partial<Appointment> & { date: string; time: string };

function Calendar() {
  const { studio, isOwner, userId } = useStudioCtx();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const today = new Date();
  const weekStart = startOfWeek(search.week ? new Date(`${search.week}T00:00:00`) : today);
  const weekKey = toDateInput(weekStart);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const hours = parseHours(studio.opening_hours);

  const { data: allAppts = [] } = useQuery(appointmentsQuery(studio.id, weekKey));
  const { data: members = [] } = useQuery(membersQuery(studio.id));
  const trainerFilter = isOwner ? search.trainer : undefined;
  const appts = trainerFilter ? allAppts.filter((a) => a.trainer_id === trainerFilter) : allAppts;
  const trainerName = useMemo(
    () => new Map(members.map((m) => [m.user_id, m.user_id === userId ? "You" : memberLabel(m)])),
    [members, userId],
  );
  const { data: clients = [] } = useQuery(clientsQuery(studio.id));
  const { data: services = [] } = useQuery(servicesQuery(studio.id));
  const clientName = useMemo(() => new Map(clients.map((c) => [c.id, c.name])), [clients]);
  const serviceName = useMemo(() => new Map(services.map((s) => [s.id, s.name])), [services]);

  const [selected, setSelected] = useState(() =>
    days.find((d) => sameDay(d, today)) ? toDateInput(today) : weekKey,
  );
  const [draft, setDraft] = useState<Draft | null>(null);

  const goWeek = (n: number) => {
    const w = toDateInput(addDays(weekStart, n * 7));
    setSelected(w);
    navigate({ to: ".", search: (prev) => ({ ...prev, week: w }) });
  };

  function openNew(day: Date) {
    const h = hours[dayKeyOf(day)];
    setDraft({
      date: toDateInput(day),
      time: h.open ? h.start : "09:00",
      status: "booked",
      trainer_id: isOwner ? (trainerFilter ?? userId) : userId,
    });
  }

  const dayColumn = (d: Date) => {
    const items = appts.filter((a) => sameDay(new Date(a.starts_at), d));
    const h = hours[dayKeyOf(d)];
    return (
      <div className="space-y-2">
        {!h.open && <p className="text-xs text-muted-foreground">Closed</p>}
        {items.map((a) => {
          const start = new Date(a.starts_at);
          const end = new Date(start.getTime() + a.duration_minutes * 60000);
          const status = a.status as AppointmentStatus;
          return (
            <button
              key={a.id}
              onClick={() => setDraft({ ...a, date: toDateInput(start), time: toTimeInput(start) })}
              className={cn(
                "w-full rounded-md border border-l-4 p-2 text-left text-sm transition-colors hover:bg-muted",
                STATUS_STYLE[status],
              )}
            >
              <p className="text-xs tabular-nums text-muted-foreground">
                {toTimeInput(start)}–{toTimeInput(end)}
              </p>
              <p className="truncate font-medium">{clientName.get(a.client_id) ?? "Client"}</p>
              <p className="truncate text-xs text-muted-foreground">
                {serviceName.get(a.service_id) ?? ""}
                {isOwner && members.length > 1
                  ? ` · ${trainerName.get(a.trainer_id) ?? "Trainer"}`
                  : ""}
                {status !== "booked" ? ` · ${STATUS_LABEL[status]}` : ""}
              </p>
            </button>
          );
        })}
      </div>
    );
  };

  const selectedDate = days.find((d) => toDateInput(d) === selected) ?? days[0]!;
  const rangeLabel = `${weekStart.toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${addDays(weekStart, 6).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;

  return (
    <div>
      <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Calendar</h1>
          <p className="truncate text-sm text-muted-foreground">{rangeLabel}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous week"
            onClick={() => goWeek(-1)}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setSelected(toDateInput(today));
              navigate({
                to: ".",
                search: (prev) => ({ ...(prev.trainer ? { trainer: prev.trainer } : {}) }),
              });
            }}
          >
            Today
          </Button>
          <Button variant="outline" size="icon" aria-label="Next week" onClick={() => goWeek(1)}>
            <ChevronRight className="size-4" />
          </Button>
          <Button className="ml-1 hidden md:inline-flex" onClick={() => openNew(selectedDate)}>
            <Plus className="size-4" /> New appointment
          </Button>
        </div>
      </div>

      {isOwner && members.length > 1 && (
        <div className="mb-4 max-w-xs">
          <Select
            value={trainerFilter ?? "all"}
            onValueChange={(x) =>
              navigate({
                to: ".",
                search: (prev) => {
                  const { trainer: _t, ...rest } = prev;
                  return x === "all" ? rest : { ...rest, trainer: x };
                },
              })
            }
          >
            <SelectTrigger aria-label="Trainer">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All trainers</SelectItem>
              {members.map((m) => (
                <SelectItem key={m.user_id} value={m.user_id}>
                  {trainerName.get(m.user_id)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {(services.length === 0 || clients.length === 0) && (
        <p className="mb-4 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          {isOwner
            ? "Add at least one service and one client before booking appointments."
            : "You can book sessions with clients you already train. Ask the owner to book your first session with a new client."}
        </p>
      )}

      {/* Phone: day strip + one day */}
      <div className="md:hidden">
        <div className="grid grid-cols-7 gap-1">
          {days.map((d) => {
            const key = toDateInput(d);
            const count = appts.filter(
              (a) => sameDay(new Date(a.starts_at), d) && a.status !== "cancelled",
            ).length;
            return (
              <button
                key={key}
                onClick={() => setSelected(key)}
                className={cn(
                  "flex flex-col items-center rounded-lg py-2 text-xs",
                  key === selected
                    ? "bg-primary text-primary-foreground"
                    : sameDay(d, today)
                      ? "bg-secondary"
                      : "",
                )}
              >
                <span>{d.toLocaleDateString(undefined, { weekday: "narrow" })}</span>
                <span className="text-base font-semibold">{d.getDate()}</span>
                <span className="sr-only">
                  {d.toLocaleDateString(undefined, { month: "long" })}
                </span>
                <span
                  className={cn(
                    "mt-0.5 size-1.5 rounded-full",
                    count
                      ? key === selected
                        ? "bg-primary-foreground"
                        : "bg-primary"
                      : "bg-transparent",
                  )}
                />
              </button>
            );
          })}
        </div>
        <div className="mt-4">
          <p className="mb-2 text-sm font-medium">
            {selectedDate.toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
          {dayColumn(selectedDate)}
          {appts.every((a) => !sameDay(new Date(a.starts_at), selectedDate)) && (
            <p className="py-6 text-center text-sm text-muted-foreground">No appointments.</p>
          )}
        </div>
        <Button
          size="lg"
          className="fixed bottom-20 right-4 z-10 rounded-full shadow-lg"
          aria-label="Book new appointment"
          onClick={() => openNew(selectedDate)}
        >
          <Plus className="size-5" /> Book
        </Button>
      </div>

      {/* Desktop: 7 columns */}
      <div className="hidden grid-cols-7 overflow-hidden rounded-xl border bg-card md:grid">
        {days.map((d, i) => (
          <div
            key={toDateInput(d)}
            className={cn(
              "min-h-[28rem] border-r p-2 last:border-r-0",
              sameDay(d, today) && "bg-secondary/50",
            )}
          >
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-xs font-medium uppercase text-muted-foreground">
                {DAYS[i]!.label.slice(0, 3)}
              </span>
              <span className={cn("text-lg font-semibold", sameDay(d, today) && "text-primary")}>
                {d.getDate()}
              </span>
            </div>
            {dayColumn(d)}
            <button
              onClick={() => openNew(d)}
              className="mt-2 w-full rounded-md py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              + Add
            </button>
          </div>
        ))}
      </div>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          {draft && (
            <AppointmentForm
              key={draft.id ?? "new"}
              draft={draft}
              studioId={studio.id}
              isOwner={isOwner}
              trainerName={trainerName}
              onDone={() => setDraft(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AppointmentForm({
  draft,
  studioId,
  isOwner,
  trainerName,
  onDone,
}: {
  draft: Draft;
  studioId: string;
  isOwner: boolean;
  trainerName: Map<string, string>;
  onDone: () => void;
}) {
  const locked = !isOwner && !!draft.id; // trainers may only change status and notes on existing sessions
  const qc = useQueryClient();
  const { data: clients = [] } = useQuery(clientsQuery(studioId));
  const { data: services = [] } = useQuery(servicesQuery(studioId));
  const [v, setV] = useState({
    client_id: draft.client_id ?? "",
    service_id: draft.service_id ?? "",
    date: draft.date,
    time: draft.time,
    status: (draft.status ?? "booked") as AppointmentStatus,
    notes: draft.notes ?? "",
    trainer_id: draft.trainer_id ?? "",
  });
  const statusOptions: AppointmentStatus[] = isOwner
    ? ["booked", "completed", "cancelled"]
    : ["booked", "completed"];
  const client = clients.find((c) => c.id === v.client_id);

  const save = useMutation({
    mutationFn: async (patch?: { status: AppointmentStatus }) => {
      const svc = services.find((s) => s.id === v.service_id);
      if (!v.client_id || !svc) throw new Error("Choose a client and a service.");
      if (locked) {
        const { error } = await supabase
          .from("appointments")
          .update({ status: patch?.status ?? v.status, notes: v.notes.trim() || null })
          .eq("id", draft.id!);
        if (error) throw error;
        return;
      }
      const row = {
        trainer_id: v.trainer_id,
        client_id: v.client_id,
        service_id: svc.id,
        starts_at: new Date(`${v.date}T${v.time}:00`).toISOString(),
        duration_minutes:
          draft.id && draft.service_id === svc.id
            ? (draft.duration_minutes ?? svc.duration_minutes)
            : svc.duration_minutes,
        status: patch?.status ?? v.status,
        notes: v.notes.trim() || null,
      };
      const { error } = draft.id
        ? await supabase.from("appointments").update(row).eq("id", draft.id)
        : await supabase.from("appointments").insert({ ...row, studio_id: studioId });
      if (error) throw error;
    },
    onSuccess: (_d, patch) => {
      qc.invalidateQueries({ queryKey: ["appointments", studioId] });
      toast.success(patch?.status === "cancelled" ? "Appointment cancelled" : "Appointment saved");
      onDone();
    },
    onError: (e) =>
      toast.error(
        "code" in e && e.code === EXCLUSION_VIOLATION
          ? "This trainer already has an appointment at that time"
          : e.message,
      ),
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(undefined);
      }}
    >
      <DialogHeader>
        <DialogTitle>{draft.id ? "Edit appointment" : "New appointment"}</DialogTitle>
      </DialogHeader>
      <div className="space-y-2">
        <Label>Client</Label>
        <Select
          disabled={locked}
          value={v.client_id}
          onValueChange={(x) => setV({ ...v, client_id: x })}
        >
          <SelectTrigger aria-label="Client">
            <SelectValue placeholder="Choose a client" />
          </SelectTrigger>
          <SelectContent>
            {clients.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
                {c.source === "online" && " (booked online, e-mail not confirmed)"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {client?.notes && (
          <p className="rounded-md bg-warning/15 px-2 py-1 text-sm text-warning-foreground">
            {client.notes}
          </p>
        )}
      </div>
      <div className="space-y-2">
        <Label>Service</Label>
        <Select
          disabled={locked}
          value={v.service_id}
          onValueChange={(x) => setV({ ...v, service_id: x })}
        >
          <SelectTrigger aria-label="Service">
            <SelectValue placeholder="Choose a service" />
          </SelectTrigger>
          <SelectContent>
            {services.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name} · {s.duration_minutes} min
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="a-date">Date</Label>
          <Input
            id="a-date"
            type="date"
            required
            disabled={locked}
            value={v.date}
            onChange={(e) => setV({ ...v, date: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="a-time">Time</Label>
          <Input
            id="a-time"
            type="time"
            required
            disabled={locked}
            value={v.time}
            onChange={(e) => setV({ ...v, time: e.target.value })}
          />
        </div>
      </div>
      {isOwner && (
        <div className="space-y-2">
          <Label>Trainer</Label>
          <Select value={v.trainer_id} onValueChange={(x) => setV({ ...v, trainer_id: x })}>
            <SelectTrigger aria-label="Trainer">
              <SelectValue placeholder="Choose a trainer" />
            </SelectTrigger>
            <SelectContent>
              {[...trainerName].map(([id, name]) => (
                <SelectItem key={id} value={id}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {draft.id && (draft.status !== "cancelled" || isOwner) && (
        <div className="space-y-2">
          <Label>Status</Label>
          <Select
            value={v.status}
            onValueChange={(x) => setV({ ...v, status: x as AppointmentStatus })}
          >
            <SelectTrigger aria-label="Status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {statusOptions.map((s) => (
                <SelectItem key={s} value={s}>
                  {STATUS_LABEL[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="a-notes">Notes</Label>
        <Textarea
          id="a-notes"
          rows={2}
          value={v.notes}
          onChange={(e) => setV({ ...v, notes: e.target.value })}
        />
      </div>
      <DialogFooter className="gap-2">
        {isOwner && draft.id && draft.status !== "cancelled" && (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive sm:mr-auto"
            disabled={save.isPending}
            onClick={() => save.mutate({ status: "cancelled" })}
          >
            Cancel appointment
          </Button>
        )}
        <Button type="submit" disabled={save.isPending}>
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}
