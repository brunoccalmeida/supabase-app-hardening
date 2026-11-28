import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { claimBookingAttempt, clientIp, verifyTurnstile } from "./booking-guard.server";
import { freeSlots, loadPublicPage } from "./booking.server";

const slug = z.string().trim().min(1).max(64);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

// PostgreSQL SQLSTATE exclusion_violation, seen as the insert error's code (F-7 test runs).
const EXCLUSION_VIOLATION = "23P01";
const slotTaken = {
  ok: false as const,
  error: "Sorry, that time was just taken. Please pick another slot.",
};

export const getBookingPage = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ slug }).parse(d))
  .handler(({ data }) => loadPublicPage(data.slug));

export const getFreeSlots = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z.object({ slug, serviceId: z.string().uuid(), trainerId: z.string().uuid(), date }).parse(d),
  )
  .handler(
    async ({ data }) =>
      (await freeSlots(data.slug, data.serviceId, data.trainerId, data.date)).slots,
  );

export const createBooking = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        slug,
        serviceId: z.string().uuid(),
        trainerId: z.string().uuid(),
        date,
        startsAt: z.string().datetime(),
        name: z.string().trim().min(1).max(100),
        email: z.string().trim().toLowerCase().email().max(255),
        phone: z
          .string()
          .trim()
          .min(5)
          .max(30)
          .regex(/^[0-9+()\-.\s]+$/),
        turnstileToken: z.string().min(1).max(4096),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const ip = clientIp();
    if (!ip) {
      console.error("createBooking: the request carries no client IP");
      return { ok: false as const, error: "Booking failed. Please try again." };
    }
    if (!(await verifyTurnstile(data.turnstileToken, ip))) {
      return {
        ok: false as const,
        error: "We could not confirm you are not a robot. Please try again.",
      };
    }
    if (!(await claimBookingAttempt(ip))) {
      return {
        ok: false as const,
        error: "Too many bookings from your connection. Please try again in an hour.",
      };
    }
    const { db, studio, service, slots } = await freeSlots(
      data.slug,
      data.serviceId,
      data.trainerId,
      data.date,
    );
    const startsAt = new Date(data.startsAt).toISOString();
    if (!service || !slots.includes(startsAt)) return slotTaken;
    const escaped = data.email.replace(/[\\%_]/g, (c) => `\\${c}`);
    const { data: existing } = await db
      .from("clients")
      .select("id")
      .eq("studio_id", studio.id)
      .ilike("email", escaped)
      .limit(1)
      .maybeSingle();
    let clientId = existing?.id;
    if (!clientId) {
      const { data: created, error } = await db
        .from("clients")
        .insert({ studio_id: studio.id, name: data.name, email: data.email, phone: data.phone })
        .select("id")
        .single();
      if (error || !created) {
        console.error("client insert failed", error);
        return { ok: false as const, error: "Booking failed. Please try again." };
      }
      clientId = created.id;
    }
    const { error } = await db.from("appointments").insert({
      studio_id: studio.id,
      client_id: clientId,
      service_id: service.id,
      trainer_id: data.trainerId,
      starts_at: startsAt,
      duration_minutes: service.duration_minutes,
      status: "booked",
      notes: "Booked online",
    });
    // A booking that read the slot as free before another one took it is refused by the
    // appointments_no_trainer_overlap exclusion constraint (F-7).
    if (error?.code === EXCLUSION_VIOLATION) return slotTaken;
    if (error) {
      console.error("appointment insert failed", error);
      return { ok: false as const, error: "Booking failed. Please try again." };
    }
    return { ok: true as const };
  });
