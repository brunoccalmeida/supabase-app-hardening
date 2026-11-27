CREATE OR REPLACE FUNCTION public.check_appointment_write() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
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
    IF NEW.status <> OLD.status AND (OLD.status = 'cancelled' OR NEW.status NOT IN ('booked','completed')) THEN
      RAISE EXCEPTION 'Only the owner can cancel or restore appointments';
    END IF;
  END IF;
  RETURN NEW;
END $$;