REVOKE ALL ON public.quote_shares FROM anon, authenticated;
GRANT ALL ON public.quote_shares TO service_role;