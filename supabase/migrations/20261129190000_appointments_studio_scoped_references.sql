-- F-1 (docs/AUDIT_REPORT.md): the foreign keys only required the service and the client to
-- exist, so an appointment in studio A could point at studio B's service or client, and the
-- policies only check the appointment's own studio_id. The studio is now part of each
-- reference: the database refuses the row on every write path (policies, service_role,
-- SECURITY DEFINER functions), and also refuses moving a referenced client or service to
-- another studio (ON UPDATE NO ACTION, the default).
--
-- A foreign key must reference a unique constraint or index (Postgres 17, CREATE TABLE,
-- REFERENCES), hence UNIQUE (id, studio_id); id alone is already unique, so it adds no rule.
-- ADD FOREIGN KEY scans the existing rows, so this migration fails if any row already
-- crosses studios, instead of keeping it.
ALTER TABLE public.services ADD CONSTRAINT services_id_studio_id_key UNIQUE (id, studio_id);
ALTER TABLE public.clients ADD CONSTRAINT clients_id_studio_id_key UNIQUE (id, studio_id);

-- Same names and delete actions as the generated keys; only the column lists change.
ALTER TABLE public.appointments
  DROP CONSTRAINT appointments_client_id_fkey,
  DROP CONSTRAINT appointments_service_id_fkey,
  ADD CONSTRAINT appointments_client_id_fkey FOREIGN KEY (client_id, studio_id)
    REFERENCES public.clients (id, studio_id) ON DELETE CASCADE,
  ADD CONSTRAINT appointments_service_id_fkey FOREIGN KEY (service_id, studio_id)
    REFERENCES public.services (id, studio_id) ON DELETE RESTRICT;

-- Postgres does not index the referencing columns. The linter's unindexed_foreign_keys
-- (0001) counts an index as covering only when the key's columns are its leading columns,
-- in order; with client_id first, one index serves the key and the lookups by client_id
-- alone (trainer_has_client), so it replaces the single-column one. Same for service_id.
DROP INDEX public.appointments_client_idx;
CREATE INDEX appointments_client_idx ON public.appointments (client_id, studio_id);
DROP INDEX public.appointments_service_idx;
CREATE INDEX appointments_service_idx ON public.appointments (service_id, studio_id);
