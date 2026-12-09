import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { CheckCircle2, Clock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createBooking, getBookingPage, getFreeSlots } from "@/lib/booking.functions";
import { addDaysToDate, dayKeyOfDate, todayIn } from "@/lib/slots";
import { DAYS } from "@/lib/studio-hours";
import { cn } from "@/lib/utils";

// Cloudflare Turnstile widget (F-8, docs/AUDIT_REPORT.md); createBooking validates its token.
const TURNSTILE_SITE_KEY: string | undefined = import.meta.env["VITE_TURNSTILE_SITE_KEY"];

// The page is server-rendered: an explicit locale makes the server and the browser format dates
// alike (#103). English, like the rest of the page's text (<html lang="en">).
const DATE_LOCALE = "en-US";

const pageQuery = (slug: string) =>
  queryOptions({
    queryKey: ["booking-page", slug],
    queryFn: () => getBookingPage({ data: { slug } }),
  });

export const Route = createFileRoute("/book/$slug")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(pageQuery(params.slug)),
  head: ({ loaderData }) => {
    const title = loaderData ? `Book a session — ${loaderData.studio.name}` : "Book a session";
    const desc = loaderData
      ? `Book a training session at ${loaderData.studio.name}${loaderData.studio.address ? `, ${loaderData.studio.address}` : ""}.`
      : "Book a training session online.";
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  notFoundComponent: () => (
    <main className="flex min-h-screen items-center justify-center px-4 text-center">
      <div>
        <h1 className="text-xl font-semibold">Booking page not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">Check the link you were given.</p>
      </div>
    </main>
  ),
  errorComponent: () => (
    <main className="flex min-h-screen items-center justify-center px-4 text-center">
      <p className="text-sm text-muted-foreground">
        This page didn't load. Please refresh to try again.
      </p>
    </main>
  ),
  component: BookingPage,
});

function BookingPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(pageQuery(slug));
  const { studio, services, trainers } = data;
  const tz = studio.timezone;
  const today = todayIn(tz);
  const dates = Array.from({ length: 14 }, (_, i) => addDaysToDate(today, i));

  const [serviceId, setServiceId] = useState("");
  const [trainerId, setTrainerId] = useState(trainers.length === 1 ? trainers[0]!.id : "");
  const [date, setDate] = useState(today);
  const [slot, setSlot] = useState("");
  const [form, setForm] = useState({ name: "", email: "", phone: "" });
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstile = useRef<TurnstileInstance>(null);

  const fetchSlots = useServerFn(getFreeSlots);
  const book = useServerFn(createBooking);
  const ready = !!serviceId && !!trainerId;
  const slotsQ = useQuery({
    queryKey: ["slots", slug, serviceId, trainerId, date],
    queryFn: () => fetchSlots({ data: { slug, serviceId, trainerId, date } }),
    enabled: ready,
  });

  const timeFmt = new Intl.DateTimeFormat(DATE_LOCALE, {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
  });
  const dateFmt = (d: string, o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(DATE_LOCALE, { timeZone: "UTC", ...o }).format(
      new Date(`${d}T12:00:00Z`),
    );
  const service = services.find((s) => s.id === serviceId);
  const trainer = trainers.find((t) => t.id === trainerId);

  const submit = useMutation({
    mutationFn: () =>
      book({ data: { slug, serviceId, trainerId, date, startsAt: slot, ...form, turnstileToken } }),
    // A token is single-use: every attempt needs a new challenge.
    onSettled: () => {
      setTurnstileToken("");
      turnstile.current?.reset();
    },
    onSuccess: (r) => {
      if (r.ok) {
        setDone(slot);
        setError("");
      } else {
        setError(r.error);
        setSlot("");
        slotsQ.refetch();
      }
    },
    onError: () => setError("Please check your details and try again."),
  });

  if (done) {
    return (
      <Shell studio={studio}>
        <div className="rounded-xl border bg-card p-6 text-center">
          <CheckCircle2 className="mx-auto size-10 text-success" />
          <h2 className="mt-3 text-xl font-semibold">You're booked!</h2>
          <p className="mt-2 text-muted-foreground">
            {service?.name} with {trainer?.name} on{" "}
            {dateFmt(date, { weekday: "long", month: "long", day: "numeric" })} at{" "}
            {timeFmt.format(new Date(done))}.
          </p>
          <Button
            variant="outline"
            className="mt-6"
            onClick={() => {
              setDone(null);
              setSlot("");
              slotsQ.refetch();
            }}
          >
            Book another session
          </Button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell studio={studio}>
      {services.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          Online booking isn't available yet.
        </p>
      ) : (
        <div className="space-y-8">
          <Step n={1} title="Choose a service">
            <div className="grid gap-2 sm:grid-cols-2">
              {services.map((s) => (
                <Choice
                  key={s.id}
                  active={s.id === serviceId}
                  onClick={() => {
                    setServiceId(s.id);
                    setSlot("");
                  }}
                >
                  <span className="font-medium">{s.name}</span>
                  <span className="flex items-center gap-1 text-sm text-muted-foreground">
                    <Clock className="size-3.5" />
                    {s.duration_minutes} min
                  </span>
                </Choice>
              ))}
            </div>
          </Step>

          <Step n={2} title="Choose a trainer">
            <div className="grid gap-2 sm:grid-cols-2">
              {trainers.map((t) => (
                <Choice
                  key={t.id}
                  active={t.id === trainerId}
                  onClick={() => {
                    setTrainerId(t.id);
                    setSlot("");
                  }}
                >
                  <span className="font-medium">{t.name}</span>
                </Choice>
              ))}
            </div>
          </Step>

          <Step n={3} title="Pick a time">
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2">
              {dates.map((d) => {
                const closed = !studio.hours[dayKeyOfDate(d)].open;
                return (
                  <button
                    key={d}
                    disabled={closed}
                    onClick={() => {
                      setDate(d);
                      setSlot("");
                    }}
                    // relative: the sr-only month is absolutely positioned; without a
                    // positioned ancestor inside the scrolling strip, its containing block is the
                    // page's, the strip does not clip it, and on phones the page grew wider than
                    // the screen (CSS 2.1, 10.1 and 11.1.1).
                    className={cn(
                      "relative flex w-14 shrink-0 flex-col items-center rounded-lg border py-2 text-xs disabled:opacity-40",
                      d === date ? "border-primary bg-primary text-primary-foreground" : "bg-card",
                    )}
                  >
                    <span>{dateFmt(d, { weekday: "short" })}</span>
                    <span className="text-lg font-semibold">{dateFmt(d, { day: "numeric" })}</span>
                    <span className="sr-only">{dateFmt(d, { month: "long" })}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-3">
              {!ready ? (
                <p className="text-sm text-muted-foreground">
                  Choose a service and a trainer to see free times.
                </p>
              ) : slotsQ.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading times…</p>
              ) : (slotsQ.data ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No free times on this day. Try another day.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {slotsQ.data!.map((s) => (
                    <button
                      key={s}
                      onClick={() => setSlot(s)}
                      className={cn(
                        "rounded-md border py-2 text-sm tabular-nums",
                        s === slot
                          ? "border-primary bg-primary text-primary-foreground"
                          : "bg-card hover:border-primary",
                      )}
                    >
                      {timeFmt.format(new Date(s))}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Step>

          {slot && (
            <Step n={4} title="Your details">
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  submit.mutate();
                }}
              >
                <div className="space-y-2">
                  <Label htmlFor="b-name">Name</Label>
                  <Input
                    id="b-name"
                    required
                    maxLength={100}
                    autoComplete="name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="b-email">Email</Label>
                  <Input
                    id="b-email"
                    type="email"
                    required
                    maxLength={255}
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="b-phone">Phone</Label>
                  <Input
                    id="b-phone"
                    type="tel"
                    required
                    minLength={5}
                    maxLength={30}
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                {TURNSTILE_SITE_KEY ? (
                  <Turnstile
                    ref={turnstile}
                    siteKey={TURNSTILE_SITE_KEY}
                    onSuccess={setTurnstileToken}
                    onExpire={() => setTurnstileToken("")}
                    onError={() => setTurnstileToken("")}
                  />
                ) : (
                  <p role="alert" className="text-sm text-destructive">
                    Online booking is not configured yet. Please contact the studio.
                  </p>
                )}
                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={submit.isPending || !turnstileToken}
                >
                  Confirm {dateFmt(date, { weekday: "short", month: "short", day: "numeric" })} at{" "}
                  {timeFmt.format(new Date(slot))}
                </Button>
              </form>
            </Step>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </Shell>
  );
}

function Shell({
  studio,
  children,
}: {
  studio: {
    name: string;
    address: string;
    hours: Record<string, { open: boolean; start: string; end: string }>;
  };
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto max-w-2xl px-4 py-8">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{studio.name}</h1>
          {studio.address && (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="size-4 shrink-0" />
              {studio.address}
            </p>
          )}
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-muted-foreground">Opening hours</summary>
            <ul className="mt-2 space-y-1">
              {DAYS.map((d) => {
                const h = studio.hours[d.key];
                return (
                  <li key={d.key} className="flex max-w-xs justify-between">
                    <span>{d.label}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {h?.open ? `${h.start}–${h.end}` : "Closed"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </details>
        </div>
      </header>
      <div className="mx-auto max-w-2xl px-4 py-8">{children}</div>
      <footer className="pb-8 text-center text-xs text-muted-foreground">
        Powered by{" "}
        <Link to="/auth" className="underline">
          Studio Session Manager
        </Link>
      </footer>
    </main>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 flex items-center gap-2 font-semibold">
        <span className="flex size-6 items-center justify-center rounded-full bg-secondary text-xs text-secondary-foreground">
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Choice({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex flex-col items-start gap-0.5 rounded-lg border bg-card p-3 text-left transition-colors",
        active ? "border-primary ring-2 ring-primary/20" : "hover:border-primary/50",
      )}
    >
      {children}
    </button>
  );
}
