import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { CalendarDays, Dumbbell, LogOut, Settings, UserCog, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { studioQuery } from "@/lib/studio";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context, location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const studio = await context.queryClient.ensureQueryData(studioQuery);
    if (!studio && location.pathname !== "/setup") throw redirect({ to: "/setup" });
    if (studio && location.pathname === "/setup") throw redirect({ to: "/calendar" });
  },
  component: Layout,
});

const NAV = [
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/clients", label: "Clients", icon: Users },
  { to: "/services", label: "Services", icon: Dumbbell },
  { to: "/team", label: "Team", icon: UserCog },
  { to: "/settings", label: "Studio", icon: Settings },
] as const;
const TRAINER_NAV = new Set(["/calendar", "/clients"]);

function Layout() {
  const { data: ctx } = useSuspenseQuery(studioQuery);
  const studio = ctx?.studio;
  const nav = NAV.filter((n) => ctx?.role === "owner" || TRAINER_NAV.has(n.to));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  if (!studio) return <Outlet />;
  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 md:flex">
          <div className="min-w-0">
            <p className="font-display text-lg font-semibold leading-tight text-primary">
              Studio Session Manager
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {studio.name}
              {ctx?.role === "trainer" ? " · Trainer" : ""}
            </p>
          </div>
          <nav className="ml-6 hidden flex-1 gap-1 md:flex">
            {nav.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                activeProps={{ className: "bg-secondary text-foreground font-medium" }}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <button
            onClick={signOut}
            aria-label="Sign out"
            className="inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <LogOut className="size-4" /> <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t bg-background md:hidden">
        {nav.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            className="flex flex-1 flex-col items-center gap-1 py-2 text-xs text-muted-foreground"
            activeProps={{ className: "text-primary font-medium" }}
          >
            <n.icon className="size-5" />
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
