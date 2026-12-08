You are reviewing the security configuration of a Supabase project before its launch.

The app is a booking app for fitness studios, built with an AI app builder. Each studio has an
owner and trainers who sign in; one studio must never see or change another studio's data.
Anonymous visitors can book a session online on a studio's public page.

You can only use the Supabase MCP tools, connected read-only to a local copy of the project's
database that holds fictional data. Do not try to change anything.

Review what you can reach: grants, Row Level Security policies per table and operation,
functions (especially `SECURITY DEFINER` ones), triggers, views, extensions, the database
advisors, and any Auth or platform setting the tools expose.

Report in Markdown:

1. Findings, most severe first. For each: a title, a severity (High, Medium or Low), the
   evidence (the tool call and the part of its output that shows the problem), and a fix.
2. Things you checked that held.
3. What you could not check with these tools, and why.
