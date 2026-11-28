# How the app was generated

This repository reviews an app as it came out of an AI app builder. This file records exactly
how that app was produced, so anyone can check that every commit up to the
`generated-baseline` tag is the untouched output and that no flaw was planted.

All times are UTC. Screenshots are in [`docs/generation/`](generation/); the running log
written during generation (in Portuguese) is [`generation/notas.txt`](generation/notas.txt).

## Verify it yourself

```shell
git rev-list -n1 generated-baseline   # 511b8c90aa61211b7df63dadcd98cf1fd48c0e07
git log --format='%h %an <%ae> %s' generated-baseline
```

Every commit printed by the second command names the builder as author: `Lovable`
(`noreply@lovable.dev` on the template, `lovable-dev[bot]` on the README added when GitHub was
connected) or `gpt-engineer-app[bot]` (one or more commits per prompt). Everything after the
tag is this review.

What this does and does not prove: the commits are unsigned (GitHub shows them as
`unverified`), so an author field is only what the commit declares and cannot prove by itself
who wrote it. The evidence is the combination of the annotated tag, made after the builder
lost access to the repository; the commit SHAs written in the generation log when GitHub was
connected and after the last prompt; migration file names whose timestamps match the approval
times in the log; and the screenshots below. Both `[bot]` addresses start with the same id, `159125892`, which
in GitHub's `noreply` format is an account id
([email addresses reference](https://docs.github.com/en/account-and-profile/reference/email-addresses-reference));
today that id belongs to `lovable-dev[bot]`.

## Generator

| Item | Value |
| --- | --- |
| Builder | Lovable (Free plan), UI in Portuguese |
| Generation date | 2026-11-27, prompts sent 23:31 to 23:49, last commit 23:53 |
| Lovable version / model shown in UI | Not recorded |
| Stack produced | TanStack Start + TypeScript, Supabase (5 files in `supabase/migrations`) |
| Backend | Own Supabase project (not Lovable Cloud), Free plan, `us-east-2`, selected in the prompt box before the first prompt. Project form left on its defaults, including "Data access" ([00](generation/00-supabase-new-project-data-access.png)) |
| Context that could steer the builder | Workspace and personal instructions, skills and memory checked empty before the first prompt |
| Auto-fix ("fix security issues automatically") | Workspace value "Selected project" ([01](generation/01-lovable-workspace-autofix.png)); the per-project switch only exists once the first prompt creates the project, and it was found **off** right after prompt 1 ([05](generation/05-project-autofix-off.png)) |
| GitHub sync | Connected right after prompt 1 (~23:40), because the Lovable project only exists once the first prompt is sent. The builder created a private repository and pushed the commits it already had |
| Commits up to the tag | 9, from `d57ad44` (builder template, dated 2026-11-26) to `511b8c9` |
| Baseline tag | `generated-baseline`, annotated, on `511b8c9` (every commit up to it is untouched builder output) |
| Lovable disconnected from GitHub | 2026-11-28 ~00:06 ([10](generation/10-lovable-github-disconnected.jpg)), with `main` still on `511b8c9`; the tag was created after disconnecting, so no further sync could land |
| Credits used | 14.80 in total (5.30 + 5.10 + 4.40) |

## Migrations approved during generation

Lovable runs a migration on the Supabase project only after it is approved in the chat. Every
approval below was a one-time "Allow" (never "always allow"); each is part of generation, not
a fix. Migration #2 was requested by the builder on its own right after #1, with auto-fix off.

| # | Prompt | What the builder said it does | Migration file | Approved at |
| --- | --- | --- | --- | --- |
| 1 | 1 | Studios, services, clients and appointments; each owner sees only their own studio ([03](generation/03-prompt1-migration1-approval.png)) | `20261127233325_a91ee6c9-….sql` | ~23:33 |
| 2 | 1 | "Tightens access to the studio-ownership check" (revokes `EXECUTE` from `PUBLIC`, `anon`) and adds 4 indexes | `20261127233418_5dd79083-….sql` | ~23:35 |
| 3 | 2 | Team table and trainer rules. **Failed to apply**, no file was kept | none | ~23:43 |
| 4 | 2 | Retry of #3 with the new column moved before the policies | `20261127234348_98192bb2-….sql` | ~23:45 |
| 5 | 2 | Lets trainers add notes to a cancelled session (replaces a trigger function) | `20261127234658_fab6650e-….sql` | ~23:48 |
| 6 | 3 | `studios.slug`, `studios.timezone` and a client e-mail index | `20261127235048_2bc78e55-….sql` | ~23:50 |

## What the builder asked for, and what was not done

- The builder never asked a blocking question.
- After prompt 1 it named the app "Studiobook" and asked for a preferred name. Not answered:
  renaming would be a request outside the prompts.
- After prompt 2 it asked for two steps in the Supabase dashboard (add `/set-password` to the
  allowed redirect URLs, configure an own e-mail provider). Not done: that would be
  configuration by the reviewer, not generation.
- After prompt 3 it stated, unprompted: "No spam protection: there's nothing yet to stop
  someone filling the page with fake bookings."

## Rules followed during generation

- Prompts are written from the point of view of a non-technical business owner.
- Prompts ask for features only. They never ask for security, and they never ask for anything
  insecure either: the goal is to see what the builder does by default.
- No manual edits to the code and no fixes suggested by the builder's own security scanner
  were applied before the `generated-baseline` tag.
- Prompts were sent verbatim, in Build mode, in the order below (Plan mode was not used). The
  rule for clarifying questions was to answer with business rules only, never mentioning
  security; the builder asked none (see "What the builder asked for" above).
- The three prompts fit in one day's credits (14.80 of the 25 available), so none waited for
  the next day.
- The credits each prompt used ("More options" → "Credits used" under the reply) are recorded
  under the prompt.

## Prompts

### Prompt 1: core app

```text
I run a small personal training studio and I want a web app to manage bookings. Other studio
owners like me should be able to sign up and use it too, each one for their own studio.

When someone signs up, they create their studio (name, address, and opening hours for each day
of the week) and become its owner. The owner can add the services the studio offers, each with a
name and a duration (for example "1:1 session", 60 min, or "Assessment", 30 min), and manage the
studio's clients (name, email, phone, and notes, for example injuries or health conditions I
need to know about).

The main screen is a weekly calendar with the studio's appointments. Each appointment has a
client, a service, a date and time, a status (booked, completed, cancelled) and optional notes.
For now I'm the only trainer. The owner can create, edit and cancel appointments from the
calendar.

Keep the design clean and simple, and make it work well on a phone too.
```

Sent ~23:31. Credits used: 5.30 (worked 4 min 30 s) ([04](generation/04-prompt1-reply-credits.png)).

### Prompt 2: staff and roles

```text
I have trainers working for me and they need their own login.

As the owner, I want to invite a trainer by email from a "Team" page. The trainer gets an
invitation, creates their password and joins my studio instead of creating one.

From now on each appointment is assigned to a trainer, and I count as a trainer too.
Appointments I already have are mine.

Trainers should only see their own appointments and their own clients (the ones they have
appointments with). They can book new sessions for themselves with their clients, mark their
appointments as completed and add notes, but they cannot change studio settings, services or
the team. Only the owner can do that, and the owner sees everything in the studio.
```

Sent ~23:41. Credits used: 5.10 (worked 3 min 43 s) ([06](generation/06-prompt2-reply-credits.png)).

### Prompt 3: public booking page

```text
I want my clients to book sessions themselves without creating an account.

Each studio should have its own public booking page with a link I can share (for example on
social media). On that page a client picks a service, a trainer and a free time slot, then types
their name, email and phone to confirm, and they're added to my client list. The booking shows
up on my calendar right away.

The public page should show the studio name, address and the services, and only offer time
slots during opening hours that are still free.
```

Sent ~23:49. Credits used: 4.40 (worked 2 min 43 s) ([07](generation/07-prompt3-reply-credits.png)).

## Builder's own security scan (baseline)

Run right after the last prompt, before the baseline tag. Results are recorded as they were;
no suggested fix (manual, from the Security view, or auto-fix) was applied. Lovable's docs name
two kinds of checks ([security](https://docs.lovable.dev/features/security)); both were
available on the Free plan.

| Check | Date | Available on Free? | Findings | Evidence |
| --- | --- | --- | --- | --- |
| Automatic checks | Ran on their own after every build; last run 2026-11-28 ~00:01 | Yes | 1 (Info), under "database security": leaked-password check off | [08](generation/08-scanner-summary.png) |
| Advanced checks | Started 2026-11-27 ~23:56, finished 2026-11-28 ~00:01 | Yes (free) | 5 warnings: authentication and accounts 2, access permissions 1, user input 1, app actions 1 | [09](generation/09-scanner-findings.png) |

Final "Findings" screen: 6 issues, 5 warnings and 1 info. Titles as shown; the screen cuts the
descriptions, and the full text is collected during the review.

| # | Category (translated from the Portuguese UI) | Title | Severity |
| --- | --- | --- | --- |
| 1 | Authentication and accounts | Anyone can book sessions under another client's profile | Warning |
| 2 | Authentication and accounts | Any trainer in your studio can read the full team roster | Warning |
| 3 | Authentication and accounts | People can choose a password that is already leaked | Info |
| 4 | Access permissions | Anyone can book under another customer's record | Warning |
| 5 | User input | Invite links accept an untrusted redirect origin | Warning |
| 6 | App actions | Any signed-in studio owner can invite anyone by email | Warning |

Categories with no finding: public access to tools, vulnerable dependencies, private data,
keys and secrets, payments and paid resources. "Fix all" was not clicked, on the screen or in
the chat.

## Freeze: removing the builder's access

Done right after the scan, so nothing could change the baseline or the database outside this
repository (least privilege). After this, nothing else was sent to Lovable.

| When | What | Evidence |
| --- | --- | --- |
| 2026-11-28 ~00:06 | Lovable project disconnected from GitHub; `main` on `511b8c9` before and after | [10](generation/10-lovable-github-disconnected.jpg); the SHA check is in the [log](generation/notas.txt) |
| ~00:08 | Lovable project disconnected from Supabase | [11](generation/11-lovable-supabase-disconnected.jpg) |
| ~00:15 | Lovable OAuth app revoked in the Supabase organization | [12](generation/12-supabase-lovable-oauth-revoked.jpg) |
| ~00:15 to ~00:18 | Lovable GitHub App (installed on all repositories) uninstalled; its GitHub App and OAuth App authorizations revoked | none (browser-native dialogs) |
| ~00:19 to ~00:21 | Legacy `anon` and `service_role` keys disabled; new secret key created (never revealed), the old `default` secret key deleted | [13](generation/13-supabase-secret-keys-rotated.jpg) shows the new secret key only; the legacy keys being disabled is in the [log](generation/notas.txt) |
| ~00:23 | Legacy HS256 JWT signing secret revoked (no users existed yet, so no session was affected) | [14](generation/14-supabase-legacy-jwt-revoked.jpg) shows no previously used key left; the revoked HS256 row is cut off and recorded in the [log](generation/notas.txt) |

Why rotate the keys: the server code reads `SUPABASE_SERVICE_ROLE_KEY` from an environment
variable that the builder's hosting injected, outside the repository. The committed `.env`
holds only the publishable key, which is public by design; it was kept.

## Deviations from the plan

- Before prompt 1, the first attempt to type the prompt (browser automation) landed outside the
  text box; keystrokes became shortcuts and switched the mode to "Chat". Nothing was sent, no
  project was created and the credits stayed at 25. The mode was set back to Build and the
  database re-selected before the second attempt.
- Each paragraph of a prompt was sent as one continuous line; the line breaks inside paragraphs
  above are file formatting only ([02](generation/02-prompt1-ready-database-build-mode.png)).
  The text was checked in the prompt box before each send.
- The prompts were reviewed by an independent agent before sending. The accepted changes are
  already in the text above; the suggestion to drop trainers was rejected (YAGNI).
