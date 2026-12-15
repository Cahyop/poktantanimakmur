CREATE TABLE public.ledger_states (
  user_id uuid PRIMARY KEY,
  data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ledger_states TO authenticated;
GRANT ALL ON public.ledger_states TO service_role;

ALTER TABLE public.ledger_states ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Pengguna dapat membaca data keuangan sendiri"
ON public.ledger_states FOR SELECT TO authenticated
USING (user_id = (select auth.uid()));

CREATE POLICY "Pengguna dapat membuat data keuangan sendiri"
ON public.ledger_states FOR INSERT TO authenticated
WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Pengguna dapat mengubah data keuangan sendiri"
ON public.ledger_states FOR UPDATE TO authenticated
USING (user_id = (select auth.uid()))
WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Pengguna dapat menghapus data keuangan sendiri"
ON public.ledger_states FOR DELETE TO authenticated
USING (user_id = (select auth.uid()));