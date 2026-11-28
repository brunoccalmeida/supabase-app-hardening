import { notFound } from "@tanstack/react-router";
import { parseHours } from "./studio-hours";
import { addDaysToDate, computeSlots, todayIn, zonedToUtc, type Busy } from "./slots";

export const MAX_DAYS_AHEAD = 60;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function loadStudio(slug: string) {
  const db = await admin();
  const { data } = await db
    .from("studios")
    .select("id, name, address, opening_hours, timezone")
    .eq("slug", slug)
    .maybeSingle();
  if (!data) throw notFound();
  return { db, studio: data };
}

export async function loadPublicPage(slug: string) {
  const { db, studio } = await loadStudio(slug);
  const [{ data: services }, { data: members }] = await Promise.all([
    db
      .from("services")
      .select("id, name, duration_minutes")
      .eq("studio_id", studio.id)
      .order("name"),
    db
      .from("studio_members")
      .select("user_id, display_name, role")
      .eq("studio_id", studio.id)
      .order("created_at"),
  ]);
  return {
    studio: {
      name: studio.name,
      address: studio.address,
      timezone: studio.timezone,
      hours: parseHours(studio.opening_hours),
    },
    services: services ?? [],
    trainers: (members ?? []).map((m) => ({
      id: m.user_id,
      name: m.display_name || (m.role === "owner" ? studio.name : "Trainer"),
    })),
  };
}

export async function freeSlots(slug: string, serviceId: string, trainerId: string, date: string) {
  const { db, studio } = await loadStudio(slug);
  const today = todayIn(studio.timezone);
  if (date < today || date > addDaysToDate(today, MAX_DAYS_AHEAD))
    return { db, studio, service: null, slots: [] as string[] };
  const [{ data: service }, { data: member }] = await Promise.all([
    db
      .from("services")
      .select("id, duration_minutes")
      .eq("id", serviceId)
      .eq("studio_id", studio.id)
      .maybeSingle(),
    db
      .from("studio_members")
      .select("user_id")
      .eq("studio_id", studio.id)
      .eq("user_id", trainerId)
      .maybeSingle(),
  ]);
  if (!service || !member) return { db, studio, service: null, slots: [] as string[] };
  const dayStart = zonedToUtc(date, "00:00", studio.timezone);
  const { data: appts } = await db
    .from("appointments")
    .select("starts_at, duration_minutes")
    .eq("trainer_id", trainerId)
    .neq("status", "cancelled")
    .gte("starts_at", new Date(dayStart.getTime() - 24 * 3600000).toISOString())
    .lt("starts_at", new Date(dayStart.getTime() + 48 * 3600000).toISOString());
  const busy: Busy[] = (appts ?? []).map((a) => {
    const s = new Date(a.starts_at);
    return { start: s, end: new Date(s.getTime() + a.duration_minutes * 60000) };
  });
  const slots = computeSlots({
    date,
    timeZone: studio.timezone,
    hours: parseHours(studio.opening_hours),
    durationMinutes: service.duration_minutes,
    busy,
    now: new Date(),
  });
  return { db, studio, service, slots };
}
