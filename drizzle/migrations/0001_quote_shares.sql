CREATE TABLE public.quote_shares (
  token text PRIMARY KEY,
  snapshot jsonb NOT NULL,
  decisao text,
  decidido_em timestamptz,
  nome_responsavel text,
  comentario text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.quote_shares TO service_role;
ALTER TABLE public.quote_shares ENABLE ROW LEVEL SECURITY;