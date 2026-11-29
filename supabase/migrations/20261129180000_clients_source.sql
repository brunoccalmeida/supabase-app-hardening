-- F-6 (docs/AUDIT_REPORT.md): createBooking filed a public booking under the studio's
-- existing client whose e-mail matched, with nothing proving the visitor owns the address,
-- and that appointment also let the chosen trainer read the client (trainer_has_client).
-- Online bookings now always get their own client record; this column records where a
-- client came from, so the studio can tell a record typed by an anonymous visitor, whose
-- e-mail nobody confirmed, from one its staff created. Existing rows were all created by
-- staff or by the old createBooking, which cannot be told apart, so they keep 'staff'.
ALTER TABLE public.clients
  ADD COLUMN source text NOT NULL DEFAULT 'staff' CHECK (source IN ('staff', 'online'));
