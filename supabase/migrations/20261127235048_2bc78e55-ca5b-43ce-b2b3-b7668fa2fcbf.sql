ALTER TABLE public.studios ADD COLUMN slug text NOT NULL DEFAULT substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
ALTER TABLE public.studios ADD CONSTRAINT studios_slug_key UNIQUE (slug);
ALTER TABLE public.studios ADD COLUMN timezone text NOT NULL DEFAULT 'UTC';
CREATE INDEX clients_studio_email_idx ON public.clients (studio_id, lower(email));