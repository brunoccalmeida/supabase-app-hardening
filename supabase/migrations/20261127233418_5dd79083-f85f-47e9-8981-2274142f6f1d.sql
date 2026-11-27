REVOKE EXECUTE ON FUNCTION public.is_studio_owner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_studio_owner(uuid) TO authenticated;
CREATE INDEX appointments_client_idx ON public.appointments (client_id);
CREATE INDEX appointments_service_idx ON public.appointments (service_id);
CREATE INDEX clients_studio_idx ON public.clients (studio_id);
CREATE INDEX services_studio_idx ON public.services (studio_id);