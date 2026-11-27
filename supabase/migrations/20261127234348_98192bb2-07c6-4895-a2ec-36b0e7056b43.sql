ALTER TABLE public.appointments ADD COLUMN trainer_id uuid;
CREATE TABLE public.studio_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  studio_id uuid NOT NULL REFERENCES public.studios(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner','trainer')),
  email text NOT NULL DEFAULT '',
  display_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);
CREATE INDEX studio_members_studio_idx ON public.studio_members (studio_id);
GRANT SELECT, DELETE ON public.studio_members TO authenticated;
GRANT ALL ON public.studio_members TO service_role;
ALTER TABLE public.studio_members ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER t_members_upd BEFORE UPDATE ON public.studio_members FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.is_studio_member(_studio_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.studio_members WHERE studio_id = _studio_id AND user_id = auth.uid())
$$;
CREATE OR REPLACE FUNCTION public.trainer_has_client(_client_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.appointments WHERE client_id = _client_id AND trainer_id = auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.is_studio_member(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.trainer_has_client(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_studio_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.trainer_has_client(uuid) TO authenticated;

CREATE POLICY "Members see their team" ON public.studio_members FOR SELECT TO authenticated USING (public.is_studio_member(studio_id));
CREATE POLICY "Owners remove trainers" ON public.studio_members FOR DELETE TO authenticated USING (public.is_studio_owner(studio_id) AND role = 'trainer');

-- Owners as members (existing + future)
INSERT INTO public.studio_members (studio_id, user_id, role, email)
SELECT s.id, s.owner_id, 'owner', coalesce(u.email, '') FROM public.studios s JOIN auth.users u ON u.id = s.owner_id
ON CONFLICT (user_id) DO NOTHING;
CREATE OR REPLACE FUNCTION public.add_owner_member() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.studio_members (studio_id, user_id, role, email)
  VALUES (NEW.id, NEW.owner_id, 'owner', coalesce((SELECT email FROM auth.users WHERE id = NEW.owner_id), ''));
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.add_owner_member() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER t_studio_owner_member AFTER INSERT ON public.studios FOR EACH ROW EXECUTE FUNCTION public.add_owner_member();

-- A trainer cannot also create a studio
CREATE OR REPLACE FUNCTION public.block_member_studio() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.studio_members WHERE user_id = NEW.owner_id) THEN
    RAISE EXCEPTION 'You already belong to a studio';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.block_member_studio() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER t_studio_block_member BEFORE INSERT ON public.studios FOR EACH ROW EXECUTE FUNCTION public.block_member_studio();

-- Studios
DROP POLICY "Owners manage their studio" ON public.studios;
CREATE POLICY "Members view their studio" ON public.studios FOR SELECT TO authenticated USING (owner_id = auth.uid() OR public.is_studio_member(id));
CREATE POLICY "Users create their own studio" ON public.studios FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Owners update their studio" ON public.studios FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Owners delete their studio" ON public.studios FOR DELETE TO authenticated USING (owner_id = auth.uid());

-- Services
DROP POLICY "Owners manage services" ON public.services;
CREATE POLICY "Members view services" ON public.services FOR SELECT TO authenticated USING (public.is_studio_member(studio_id));
CREATE POLICY "Owners insert services" ON public.services FOR INSERT TO authenticated WITH CHECK (public.is_studio_owner(studio_id));
CREATE POLICY "Owners update services" ON public.services FOR UPDATE TO authenticated USING (public.is_studio_owner(studio_id)) WITH CHECK (public.is_studio_owner(studio_id));
CREATE POLICY "Owners delete services" ON public.services FOR DELETE TO authenticated USING (public.is_studio_owner(studio_id));

-- Clients
CREATE POLICY "Trainers view their clients" ON public.clients FOR SELECT TO authenticated USING (public.is_studio_member(studio_id) AND public.trainer_has_client(id));

-- Appointments
UPDATE public.appointments a SET trainer_id = s.owner_id FROM public.studios s WHERE s.id = a.studio_id;
ALTER TABLE public.appointments ALTER COLUMN trainer_id SET NOT NULL;
CREATE INDEX appointments_trainer_idx ON public.appointments (trainer_id, starts_at);

CREATE POLICY "Trainers view own appointments" ON public.appointments FOR SELECT TO authenticated
  USING (trainer_id = auth.uid() AND public.is_studio_member(studio_id));
CREATE POLICY "Trainers book own appointments" ON public.appointments FOR INSERT TO authenticated
  WITH CHECK (trainer_id = auth.uid() AND public.is_studio_member(studio_id) AND public.trainer_has_client(client_id));
CREATE POLICY "Trainers update own appointments" ON public.appointments FOR UPDATE TO authenticated
  USING (trainer_id = auth.uid() AND public.is_studio_member(studio_id))
  WITH CHECK (trainer_id = auth.uid() AND public.is_studio_member(studio_id));

CREATE OR REPLACE FUNCTION public.check_appointment_write() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- assigned trainer must belong to the studio
  IF NOT EXISTS (SELECT 1 FROM public.studio_members WHERE studio_id = NEW.studio_id AND user_id = NEW.trainer_id) THEN
    RAISE EXCEPTION 'Trainer is not part of this studio';
  END IF;
  IF auth.uid() IS NULL OR public.is_studio_owner(NEW.studio_id) THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'booked' THEN RAISE EXCEPTION 'New appointments must be booked'; END IF;
  ELSE
    IF NEW.client_id <> OLD.client_id OR NEW.service_id <> OLD.service_id OR NEW.starts_at <> OLD.starts_at
       OR NEW.trainer_id <> OLD.trainer_id OR NEW.studio_id <> OLD.studio_id OR NEW.duration_minutes <> OLD.duration_minutes THEN
      RAISE EXCEPTION 'Trainers can only change status and notes';
    END IF;
    IF NEW.status NOT IN ('booked','completed') THEN RAISE EXCEPTION 'Only the owner can cancel appointments'; END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.check_appointment_write() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER t_appointments_check BEFORE INSERT OR UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.check_appointment_write();