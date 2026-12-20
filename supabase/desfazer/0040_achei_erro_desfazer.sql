-- Desfaz a 0040 (v50, Achei um erro). Apaga a função e os relatos guardados.
drop function if exists public.pokehub_bug_report(uuid, text, text, text, jsonb);
drop table if exists public.pokehub_bug_reports;
notify pgrst, 'reload schema';
