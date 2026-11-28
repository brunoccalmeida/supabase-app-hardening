# Studio Session Manager

I run a small personal training studio and I want a web app to manage bookings. Other studio owners like me should be able to sign up and use it too, each one for their own studio.

When someone signs up, they create their studio (name, address, and opening hours for each day of the week) and become its owner. The owner can add the services the studio offers, each with a name and a duration (for example "1:1 session", 60 min, or "Assessment", 30 min), and manage the studio's clients (name, email, phone, and notes, for example injuries or health conditions I need to know about).

The main screen is a weekly calendar with the studio's appointments. Each appointment has a client, a service, a date and time, a status (booked, completed, cancelled) and optional notes. For now I'm the only trainer. The owner can create, edit and cancel appointments from the calendar.

Keep the design clean and simple, and make it work well on a phone too.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/013db954-91e6-47b0-9f83-01302816fd17).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Run locally in ~10 minutes

Runs the app against a local Supabase stack seeded with two fictional studios. Nothing here
touches the hosted project.

You need [Git](https://git-scm.com/), [Docker](https://docs.docker.com/get-started/get-docker/)
(running), and [bun](https://bun.com/docs/installation) at the version in `.bun-version`.

1. Clone and install:

   ```sh
   git clone https://github.com/brunoccalmeida/supabase-app-hardening.git
   cd supabase-app-hardening
   bun install --frozen-lockfile
   ```

2. Start the local stack (the first run downloads the Docker images and takes a few minutes):

   ```sh
   bun run db:start
   ```

3. Print the local keys:

   ```sh
   bun x supabase status -o env
   ```

4. Create a file named `.env.local` in the repository root (Git ignores it). Put the
   `PUBLISHABLE_KEY` and `SECRET_KEY` values from step 3 in place of the placeholders, and
   choose a password of at least 6 characters for the seeded users:

   ```sh
   VITE_SUPABASE_URL=http://127.0.0.1:54321
   VITE_SUPABASE_PUBLISHABLE_KEY=<PUBLISHABLE_KEY>
   SUPABASE_URL=http://127.0.0.1:54321
   SUPABASE_PUBLISHABLE_KEY=<PUBLISHABLE_KEY>
   SUPABASE_SERVICE_ROLE_KEY=<SECRET_KEY>
   SEED_USER_PASSWORD=<choose-a-password>
   VITE_TURNSTILE_SITE_KEY=1x00000000000000000000AA
   TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
   ```

   `.env.local` overrides the committed `.env`, which points at the hosted project. The seed
   refuses to run unless `SUPABASE_URL` is a local address. The two Turnstile values are
   Cloudflare's always-pass test keys
   ([testing](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)): the
   booking page needs a Turnstile token, and the isolation tests refuse any other secret. A
   deployment needs a Turnstile widget of its own, with its site key in
   `VITE_TURNSTILE_SITE_KEY` and its secret key in `TURNSTILE_SECRET_KEY`; without the secret
   key, online booking fails.

5. Reset the database, seed it, and check that every seeded user can sign in:

   ```sh
   bun run smoke
   ```

   It ends with four `ok:` lines. To reseed later, run it again: the seed only runs on a
   freshly reset database.

   The isolation tests (what one studio can do to another, and what an anonymous visitor
   can do, through the Data API and the app's server functions) run against the same seeded
   stack. They start the app's dev server themselves, so port 8080 must be free (stop
   `bun run dev` first):

   ```sh
   bun run test:isolation
   ```

   Tests for open defects are counted as `expected fail`; see
   [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md).

   CI runs the same tests on every pull request, on a fresh local stack, together with the
   Security Advisor's security lints (the `rls-gates` job in
   [.github/workflows/ci.yml](.github/workflows/ci.yml)). The local advisor runs fewer lints
   than the one in the Supabase dashboard: it lacks lint 0029, which the dashboard raises for
   F-2, so F-2 is gated by its known-issue test (KI-2), and the dashboard advisor stays outside
   CI. To run the advisor locally:

   ```sh
   bun x supabase db advisors --type security --level info --fail-on info
   ```

6. Start the app and sign in at <http://localhost:8080/auth> with one of the users below and
   your `SEED_USER_PASSWORD`:

   ```sh
   bun run dev
   ```

| Studio              | Owner                 | Trainer                 |
| ------------------- | --------------------- | ----------------------- |
| Alder Street Studio | `owner.a@example.com` | `trainer.a@example.com` |
| Birch Lane Studio   | `owner.b@example.com` | `trainer.b@example.com` |

The seeded appointments have fixed dates in the weeks of 30 November and 7 December 2026;
move the calendar to those weeks to see them. The public booking pages are `/book/studio-a` and `/book/studio-b`. All
names, emails and IDs are fictional and fixed in [`scripts/seed/data.ts`](scripts/seed/data.ts).

Stop the stack with `bun run db:stop`.
