-- Auditoria de segurança do GestorPro (SOMENTE LEITURA)
-- Como usar: Supabase -> SQL Editor -> colar tudo -> Run.
-- Não altera nada. Confira os resultados com a Muse antes de vender acesso.

-- 1) Quais tabelas estão SEM Row Level Security (RLS)?
--    Tabela sem RLS + chave publicável no navegador = qualquer pessoa com a
--    chave pode ler/escrever direto na API. O ideal: rls_ativo = true em todas.
select c.relname as tabela, c.relrowsecurity as rls_ativo
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by c.relrowsecurity, c.relname;

-- 2) Políticas existentes (quem pode fazer o quê em cada tabela)
select tablename as tabela, policyname as politica, roles, cmd as operacao,
       qual as condicao_leitura, with_check as condicao_escrita
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- 3) Permissões diretas para anon/authenticated (sem passar por política)
select table_name as tabela, grantee as papel, privilege_type as permissao
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated')
order by table_name, grantee, privilege_type;
