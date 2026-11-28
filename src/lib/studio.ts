import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Studio = Tables<"studios">;
export type Service = Tables<"services">;
export type Client = Tables<"clients">;
export type Appointment = Tables<"appointments">;
export type AppointmentStatus = "booked" | "completed" | "cancelled";

export * from "./studio-hours";
import { DAYS, type DayKey } from "./studio-hours";

/** Monday-based day key for a date (JS getDay: 0 = Sunday). */
export function dayKeyOf(date: Date): DayKey {
  const idx = (date.getDay() + 6) % 7;
  return DAYS[idx]!.key;
}

/** Monday 00:00 local of the week containing date. */
export function startOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export function addDays(date: Date, n: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

export function toDateInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function toTimeInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}
export function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export async function requireUserId(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Not signed in");
  return data.user.id;
}

export type Member = Tables<"studio_members">;
export type Role = "owner" | "trainer";
export type StudioCtx = { studio: Studio; role: Role; userId: string };

export const studioQuery = queryOptions({
  queryKey: ["studio"],
  queryFn: async (): Promise<StudioCtx | null> => {
    const uid = await requireUserId();
    const { data: m, error } = await supabase
      .from("studio_members")
      .select("role, studio_id")
      .eq("user_id", uid)
      .maybeSingle();
    if (error) throw error;
    if (!m) return null;
    const { data: studio, error: e2 } = await supabase
      .from("studios")
      .select("*")
      .eq("id", m.studio_id)
      .single();
    if (e2) throw e2;
    return { studio, role: m.role as Role, userId: uid };
  },
});

export const membersQuery = (studioId: string) =>
  queryOptions({
    queryKey: ["members", studioId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("studio_members")
        .select("*")
        .eq("studio_id", studioId)
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });

export function memberLabel(m: Pick<Member, "display_name" | "email">) {
  return m.display_name || m.email || "Trainer";
}

export const servicesQuery = (studioId: string) =>
  queryOptions({
    queryKey: ["services", studioId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("services")
        .select("*")
        .eq("studio_id", studioId)
        .order("name");
      if (error) throw error;
      return data;
    },
  });

export const clientsQuery = (studioId: string) =>
  queryOptions({
    queryKey: ["clients", studioId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("*")
        .eq("studio_id", studioId)
        .order("name");
      if (error) throw error;
      return data;
    },
  });

export const appointmentsQuery = (studioId: string, weekStart: string) =>
  queryOptions({
    queryKey: ["appointments", studioId, weekStart],
    refetchInterval: 30000, // online bookings appear without a reload
    queryFn: async () => {
      const from = new Date(`${weekStart}T00:00:00`);
      const to = addDays(from, 7);
      const { data, error } = await supabase
        .from("appointments")
        .select("*")
        .eq("studio_id", studioId)
        .gte("starts_at", from.toISOString())
        .lt("starts_at", to.toISOString())
        .order("starts_at");
      if (error) throw error;
      return data;
    },
  });

import { useSuspenseQuery } from "@tanstack/react-query";
/** The signed-in user's studio and role; the _authenticated layout guarantees it exists. */
export function useStudioCtx(): StudioCtx & { isOwner: boolean } {
  const { data } = useSuspenseQuery(studioQuery);
  if (!data) throw new Error("No studio");
  return { ...data, isOwner: data.role === "owner" };
}
export function useStudio(): Studio {
  return useStudioCtx().studio;
}
