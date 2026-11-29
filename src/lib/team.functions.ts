import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { confirmedEmailOf } from "./invitation.server";

// F-5: an invite records a pending invitation and binds nothing; membership starts when the owner
// of the address accepts it (acceptInvitation). Once the invite e-mail is sent or Auth answers
// that the address has an account, the reply is the same, so it does not tell the inviter who is
// signed up; a failed send still answers with an error (docs/AUDIT_REPORT.md, F-5 "Still open").
export const inviteTrainer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        email: z.string().trim().toLowerCase().email(),
        name: z.string().trim().max(100),
        redirectTo: z.string().url(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: studio } = await context.supabase
      .from("studios")
      .select("id")
      .eq("owner_id", context.userId)
      .maybeSingle();
    if (!studio) throw new Error("Only the studio owner can invite trainers.");
    const origin = new URL(data.redirectTo).origin;

    // Under the owner's own rights: the insert policy lets an owner invite only to their studio.
    // An invitation already pending (23505) is kept, and its e-mail is sent again below.
    const { data: created, error: insErr } = await context.supabase
      .from("studio_invitations")
      .insert({ studio_id: studio.id, email: data.email, display_name: data.name })
      .select("id")
      .single();
    if (insErr && insErr.code !== "23505") {
      console.error("invitation insert failed", insErr);
      return { ok: false as const, error: "The invitation couldn't be sent. Please try again." };
    }

    // A new or still unconfirmed address gets Supabase's invite e-mail; one that already has a
    // confirmed account finds the invitation when it signs in, since Auth refuses to invite it
    // ("email_exists").
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.inviteUserByEmail(data.email, {
      redirectTo: `${origin}/set-password`,
      data: { display_name: data.name },
    });
    if (error && error.code !== "email_exists") {
      console.error("invite failed", error);
      if (created) {
        const { error: delErr } = await context.supabase
          .from("studio_invitations")
          .delete()
          .eq("id", created.id);
        if (delErr) console.error("removing the unsent invitation failed", delErr);
      }
      return { ok: false as const, error: "The invitation couldn't be sent. Please try again." };
    }
    return { ok: true as const };
  });

// The signed-in user's pending invitations, matched by their confirmed e-mail.
export const listMyInvitations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const email = await confirmedEmailOf(context.userId);
    if (!email) return [];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("studio_invitations")
      .select("id, studios(name)")
      .eq("email", email)
      .order("created_at");
    if (error) throw new Error(`could not read invitations: ${error.message}`);
    return data.map((i) => ({ id: i.id, studioName: i.studios.name }));
  });

const invitationInput = (d: unknown) => z.object({ invitationId: z.string().uuid() }).parse(d);

export const acceptInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(invitationInput)
  .handler(async ({ data, context }) => {
    const email = await confirmedEmailOf(context.userId);
    if (!email) return { ok: false as const, error: "Confirm your e-mail address first." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("accept_studio_invitation", {
      p_invitation_id: data.invitationId,
      p_user_id: context.userId,
      p_email: email,
    });
    if (error) {
      if (error.code === "23505") return { ok: false as const, error: error.message };
      if (error.code === "P0002") {
        return { ok: false as const, error: "This invitation is no longer available." };
      }
      console.error("accept invitation failed", error);
      return {
        ok: false as const,
        error: "The invitation couldn't be accepted. Please try again.",
      };
    }
    return { ok: true as const };
  });

export const declineInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(invitationInput)
  .handler(async ({ data, context }) => {
    const email = await confirmedEmailOf(context.userId);
    if (!email) return { ok: false as const, error: "Confirm your e-mail address first." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("studio_invitations")
      .delete()
      .eq("id", data.invitationId)
      .eq("email", email);
    if (error) {
      console.error("decline invitation failed", error);
      return {
        ok: false as const,
        error: "The invitation couldn't be declined. Please try again.",
      };
    }
    return { ok: true as const };
  });
