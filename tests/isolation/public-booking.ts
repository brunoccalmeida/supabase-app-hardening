// The public booking page's two calls, getFreeSlots and createBooking, made by an anonymous
// visitor against studio A's trainer, plus the observer's cleanup of what they leave behind.
import { randomBytes } from "node:crypto";
import { expect } from "vitest";
import { studioA } from "../../scripts/seed/data";
import { observer } from "./clients";
import { callServerFn, resultOf } from "./server-fn";

const FILE = "booking.functions.ts";
const intro = studioA.services.find((s) => s.name === "Intro session");
if (!intro) throw new Error("seed changed: studio A has no Intro session");

export const trainerId = studioA.trainer.id;
export const serviceId = intro.id;

// Server-created rows have no fixed ID, so the tests mark them instead: every e-mail they
// send ends in this domain, createBooking notes every appointment "Booked online", which
// no seeded appointment carries, and marks every client it creates with source "online".
export const TEST_DOMAIN = "ki.example.test";
const BOOKED_ONLINE = "Booked online";

// The n-th weekday (Monday to Friday, open 06:00-21:00 in the seed) from two days ahead, in
// the studio's UTC time zone, so a slot is never in the past and stays inside the 60-day
// booking window.
export function upcomingWeekday(n: number): string {
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  day.setUTCDate(day.getUTCDate() + 2);
  let found = -1;
  for (;;) {
    const weekday = day.getUTCDay();
    if (weekday !== 0 && weekday !== 6 && ++found === n) return day.toISOString().slice(0, 10);
    day.setUTCDate(day.getUTCDate() + 1);
  }
}

const slotQuery = (date: string) => ({ slug: studioA.slug, serviceId, trainerId, date });

export async function freeSlots(date: string): Promise<string[]> {
  return resultOf<string[]>(await callServerFn(FILE, "getFreeSlots", "GET", slotQuery(date)));
}

export type Visitor = { name: string; email: string; phone: string };

// The token Cloudflare's Turnstile test sitekeys produce
// (https://developers.cloudflare.com/turnstile/troubleshooting/testing/).
export const DUMMY_TURNSTILE_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";

// A visitor's address, sent as CF-Connecting-IP, the header Cloudflare's edge sets to the
// client IP (https://developers.cloudflare.com/fundamentals/reference/http-headers/). Random
// in the IPv6 documentation prefix (RFC 3849), so each run and each test is a new visitor
// to the rate limit, whose counts outlive the run.
export function newVisitorIp(): string {
  const groups = randomBytes(8).toString("hex").match(/.{4}/g) ?? [];
  return `2001:db8:${groups.join(":")}::1`;
}

// trainerId and serviceId replace studio A's own, to book across studios on its page.
export type BookingOptions = {
  ip: string;
  turnstileToken?: string | null;
  trainerId?: string;
  serviceId?: string;
};

export async function book(
  date: string,
  startsAt: string,
  visitor: Visitor,
  { ip, turnstileToken = DUMMY_TURNSTILE_TOKEN, ...ids }: BookingOptions,
) {
  const token = turnstileToken === null ? {} : { turnstileToken };
  return callServerFn(
    FILE,
    "createBooking",
    "POST",
    { ...slotQuery(date), ...ids, startsAt, ...visitor, ...token },
    { "cf-connecting-ip": ip },
  );
}

// The trainer's active appointments starting in [from, from + minutes).
export async function activeAppointments(from: string, minutes: number) {
  const end = new Date(new Date(from).getTime() + minutes * 60000).toISOString();
  const { data, error } = await observer
    .from("appointments")
    .select("id, client_id, starts_at")
    .eq("trainer_id", trainerId)
    .neq("status", "cancelled")
    .gte("starts_at", from)
    .lt("starts_at", end);
  if (error) throw new Error(`observer could not read appointments: ${error.message}`);
  return data;
}

export async function removeOnlineBookings() {
  const appts = await observer
    .from("appointments")
    .delete()
    .eq("studio_id", studioA.id)
    .eq("notes", BOOKED_ONLINE);
  expect(appts.error).toBeNull();
  const clients = await observer
    .from("clients")
    .delete()
    .eq("studio_id", studioA.id)
    .like("email", `%@${TEST_DOMAIN}`);
  expect(clients.error).toBeNull();
  const online = await observer
    .from("clients")
    .delete()
    .eq("studio_id", studioA.id)
    .eq("source", "online");
  expect(online.error).toBeNull();
}
