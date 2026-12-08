import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MIN_PASSWORD_LENGTH, PASSWORD_HINT } from "@/lib/password-policy";

// Auth requires a Cloudflare Turnstile token on sign-up and sign-in (F-9 follow-up, #72;
// auth.captcha in supabase/config.jsonc), the same widget as online booking (F-8).
const TURNSTILE_SITE_KEY: string | undefined = import.meta.env["VITE_TURNSTILE_SITE_KEY"];

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Studio Session Manager" },
      { name: "description", content: "Sign in or create your studio on Studio Session Manager." },
      { property: "og:title", content: "Sign in — Studio Session Manager" },
      {
        property: "og:description",
        content: "Sign in or create your studio on Studio Session Manager.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const turnstile = useRef<TurnstileInstance>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, captchaToken },
        });
        if (error) throw error;
        if (data.session) navigate({ to: "/calendar" });
        else setSent(true);
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
          options: { captchaToken },
        });
        if (error) throw error;
        navigate({ to: "/calendar" });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setPending(false);
      // A token is single-use: every attempt needs a new challenge.
      setCaptchaToken("");
      turnstile.current?.reset();
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <p className="font-display text-3xl font-semibold tracking-tight text-primary">
          Studio Session Manager
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Bookings for personal training studios.
        </p>
        <div className="mt-8 rounded-xl border bg-card p-6 shadow-sm">
          {sent ? (
            <div className="space-y-2">
              <h1 className="text-lg font-semibold">Check your email</h1>
              <p className="text-sm text-muted-foreground">
                We sent a confirmation link to {email}. Open it to finish creating your account.
              </p>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <h1 className="text-lg font-semibold">
                {mode === "signin" ? "Sign in" : "Create your account"}
              </h1>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={mode === "signup" ? MIN_PASSWORD_LENGTH : undefined}
                  aria-describedby={mode === "signup" ? "password-hint" : undefined}
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                {mode === "signup" && (
                  <p id="password-hint" className="text-xs text-muted-foreground">
                    {PASSWORD_HINT}
                  </p>
                )}
              </div>
              {TURNSTILE_SITE_KEY ? (
                <Turnstile
                  ref={turnstile}
                  siteKey={TURNSTILE_SITE_KEY}
                  onSuccess={setCaptchaToken}
                  onExpire={() => setCaptchaToken("")}
                  onError={() => setCaptchaToken("")}
                />
              ) : (
                <p role="alert" className="text-sm text-destructive">
                  Sign-in is not configured yet. Please contact support.
                </p>
              )}
              <Button type="submit" className="w-full" disabled={pending || !captchaToken}>
                {mode === "signin" ? "Sign in" : "Sign up"}
              </Button>
              <button
                type="button"
                className="w-full text-center text-sm text-muted-foreground hover:text-foreground"
                onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              >
                {mode === "signin"
                  ? "New here? Create an account"
                  : "Already have an account? Sign in"}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
