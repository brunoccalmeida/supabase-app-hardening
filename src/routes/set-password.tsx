import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MIN_PASSWORD_LENGTH, PASSWORD_HINT } from "@/lib/password-policy";

export const Route = createFileRoute("/set-password")({
  head: () => ({
    meta: [
      { title: "Join your studio — Studio Session Manager" },
      {
        name: "description",
        content: "Create your password to join your studio on Studio Session Manager.",
      },
      { property: "og:title", content: "Join your studio — Studio Session Manager" },
      {
        property: "og:description",
        content: "Create your password to join your studio on Studio Session Manager.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SetPassword,
});

function SetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<"wait" | "yes" | "no">("wait");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let done = false;
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) {
        done = true;
        setReady("yes");
      }
    });
    supabase.auth.getSession().then(({ data: d }) => {
      if (d.session) {
        done = true;
        setReady("yes");
      }
    });
    const t = setTimeout(() => {
      if (!done) setReady("no");
    }, 4000);
    return () => {
      clearTimeout(t);
      data.subscription.unsubscribe();
    };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    const { error } = await supabase.auth.updateUser({ password });
    setPending(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password saved. Accept your invitation to join the studio.");
    navigate({ to: "/calendar", replace: true });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <p className="font-display text-3xl font-semibold tracking-tight text-primary">
          Studio Session Manager
        </p>
        <div className="mt-8 rounded-xl border bg-card p-6 shadow-sm">
          {ready === "wait" && (
            <p className="text-sm text-muted-foreground">Opening your invitation…</p>
          )}
          {ready === "no" && (
            <p className="text-sm text-muted-foreground">
              This invitation link is invalid or has expired. Ask your studio owner to invite you
              again.
            </p>
          )}
          {ready === "yes" && (
            <form onSubmit={submit} className="space-y-4">
              <h1 className="text-lg font-semibold">Create your password</h1>
              <div className="space-y-2">
                <Label htmlFor="new-password">Password</Label>
                <Input
                  id="new-password"
                  type="password"
                  required
                  minLength={MIN_PASSWORD_LENGTH}
                  aria-describedby="password-hint"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <p id="password-hint" className="text-xs text-muted-foreground">
                  {PASSWORD_HINT}
                </p>
              </div>
              <Button type="submit" className="w-full" disabled={pending}>
                Join studio
              </Button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
