import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: invited, error } = await supabaseAdmin.auth.admin.inviteUserByEmail(data.email, {
      redirectTo: `${origin}/set-password`,
      data: { display_name: data.name },
    });
    if (error || !invited.user) {
      console.error("invite failed", error);
      return {
        ok: false as const,
        error: /already|registered|exists/i.test(error?.message ?? "")
          ? "This email already has an account, so it can't be invited."
          : "The invitation couldn't be sent. Please try again.",
      };
    }
    const { error: insErr } = await supabaseAdmin.from("studio_members").insert({
      studio_id: studio.id,
      user_id: invited.user.id,
      role: "trainer",
      email: data.email,
      display_name: data.name,
    });
    if (insErr) {
      console.error("member insert failed", insErr);
      return { ok: false as const, error: "This person already belongs to a studio." };
    }
    return { ok: true as const };
  });
