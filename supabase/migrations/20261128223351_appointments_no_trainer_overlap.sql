-- F-7 (docs/AUDIT_REPORT.md): createBooking reads a trainer's free slots and then inserts,
-- so bookings sent at the same moment could all take one slot. This exclusion constraint
-- makes the database refuse a second active appointment that overlaps one of the same
-- trainer (SQLSTATE 23P01), whatever path the row comes from.
--
-- btree_gist gives GiST the `=` operator on uuid. The range is built in UTC as a
-- `tsrange`: an index expression must be IMMUTABLE, `timestamptz + interval` is only
-- STABLE, while `timezone('UTC', timestamptz)` and `timestamp + interval` are IMMUTABLE.
-- UTC conversion keeps order, so two ranges overlap in UTC exactly when they overlap as
-- timestamptz. The default `[)` bounds let one appointment start when the previous ends.
-- If existing rows already overlap, adding the constraint fails and names the conflict.
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

ALTER TABLE public.appointments
  ADD CONSTRAINT appointments_no_trainer_overlap
  EXCLUDE USING gist (
    trainer_id WITH =,
    tsrange(
      timezone('UTC', starts_at),
      timezone('UTC', starts_at) + duration_minutes * interval '1 minute'
    ) WITH &&
  )
  WHERE (status <> 'cancelled');

-- The constraint alone forbids the overlap but does not pick a winner: ten bookings sent
-- at once for one slot deadlocked on each other (40P01) until none was left (observed
-- locally). Each write waits here for the trainer's earlier writes to commit, so the next
-- one finds the row and gets 23P01. The lock is released when the transaction ends.
CREATE FUNCTION public.lock_appointment_trainer() RETURNS trigger
  LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(NEW.trainer_id::text, 0));
  RETURN NEW;
END;
$$;

CREATE TRIGGER t_appointments_lock_trainer BEFORE INSERT OR UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.lock_appointment_trainer();
