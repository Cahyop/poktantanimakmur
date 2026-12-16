CREATE TABLE public.export_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  laporan_key text NOT NULL,
  judul text NOT NULL,
  format text NOT NULL,
  nama text NOT NULL,
  instansi text NOT NULL,
  catatan text,
  identitas_dicantumkan boolean NOT NULL DEFAULT true,
  oleh_admin boolean NOT NULL DEFAULT false,
  CONSTRAINT export_logs_format_check CHECK (format IN ('pdf', 'csv')),
  CONSTRAINT export_logs_key_check CHECK (char_length(laporan_key) BETWEEN 1 AND 200),
  CONSTRAINT export_logs_judul_check CHECK (char_length(judul) BETWEEN 1 AND 300),
  CONSTRAINT export_logs_nama_check CHECK (char_length(btrim(nama)) BETWEEN 2 AND 100),
  CONSTRAINT export_logs_instansi_check CHECK (char_length(btrim(instansi)) BETWEEN 2 AND 150),
  CONSTRAINT export_logs_catatan_check CHECK (catatan IS NULL OR char_length(catatan) <= 300)
);

CREATE INDEX export_logs_key_created_idx ON public.export_logs (laporan_key, created_at DESC);
CREATE INDEX export_logs_created_idx ON public.export_logs (created_at DESC);

GRANT INSERT (laporan_key, judul, format, nama, instansi, catatan, identitas_dicantumkan, oleh_admin)
  ON public.export_logs TO anon, authenticated;
GRANT SELECT ON public.export_logs TO authenticated;
GRANT ALL ON public.export_logs TO service_role;

ALTER TABLE public.export_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Pengunjung mencatat export dengan identitas" ON public.export_logs
  FOR INSERT TO anon
  WITH CHECK (oleh_admin = false AND identitas_dicantumkan = true);

CREATE POLICY "Pengguna masuk mencatat export" ON public.export_logs
  FOR INSERT TO authenticated
  WITH CHECK ((oleh_admin = false AND identitas_dicantumkan = true) OR (SELECT public.is_ledger_admin()));

CREATE POLICY "Admin membaca riwayat export" ON public.export_logs
  FOR SELECT TO authenticated
  USING ((SELECT public.is_ledger_admin()));

CREATE FUNCTION public.export_stats(p_key text)
RETURNS TABLE (jumlah bigint, terakhir timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT count(*), max(created_at)
  FROM public.export_logs
  WHERE laporan_key = p_key;
$$;

REVOKE EXECUTE ON FUNCTION public.export_stats(text) FROM public;
GRANT EXECUTE ON FUNCTION public.export_stats(text) TO anon, authenticated, service_role;