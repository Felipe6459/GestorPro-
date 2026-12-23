-- GestorPro: servidor e so cadastro/informativo (decisao do Felipe, 2026-12-23).
-- Criar ou renovar cliente nao depende de creditos nem de compra de creditos.
-- Aplicar no SQL Editor do Supabase do GestorPro (este arquivo no repo nao
-- roda sozinho). Remove apenas gatilhos da tabela clients cuja funcao
-- barra por falta de credito/saldo do servidor.
do $$
declare
  r record;
begin
  for r in
    select t.tgname
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_proc p on p.oid = t.tgfoid
    where n.nspname = 'public'
      and c.relname = 'clients'
      and not t.tgisinternal
      and (
        pg_get_functiondef(p.oid) ilike '%sem créditos%'
        or pg_get_functiondef(p.oid) ilike '%sem creditos%'
        or pg_get_functiondef(p.oid) ilike '%créditos disponíveis%'
        or pg_get_functiondef(p.oid) ilike '%creditos disponiveis%'
      )
  loop
    execute format('drop trigger if exists %I on public.clients', r.tgname);
    raise notice 'Gatilho de trava de creditos removido: %', r.tgname;
  end loop;
end $$;
