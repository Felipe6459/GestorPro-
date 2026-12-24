# GestorPro — segurança, backup e estrutura (auditoria 2026-12-24)

## O que existe neste repositório (separação painel × CRM antigo)

| Parte | Onde | Estado |
|---|---|---|
| **Painel GestorPro (produção)** | `docs/` (painel.html + módulos .js) | No ar no GitHub Pages, é o que o Felipe usa |
| CRM antigo multi-negócio (academia/mercadinho/farmácia) | `src/`, `prisma/`, `package.json` (Next.js) | Parado; os checks dele (CI Fast Checks / Production Migration Status) ficam **ligados** por decisão do Felipe em 2026-12-19 |
| Banco | Supabase (projeto do painel) + `supabase/migrations/` | Produção |
| Bot WhatsApp | Serviço separado no FadeHost | Não fica neste repo |

A separação física (mover o CRM para outro repositório) **não** foi feita agora:
mover quebraria os checks que o Felipe decidiu manter ligados e não muda nada
para quem usa o painel. O mapa acima é a separação segura; a mudança física é
um passo futuro, com o "pode" dele.

## Backup automático (novo)

- `docs/backup-automatico.js`: ao abrir o painel logado, se o último backup
  tiver mais de 24h, salva cópia (clientes, servidores, despesas, pagamentos,
  acessos/MACs, modelos WhatsApp) no IndexedDB do aparelho, últimas 7 cópias.
- Cartão "💾 Backup automático" no Dashboard: fazer agora / baixar JSON.
- Só lê dados que o próprio login já enxerga; nenhuma chave nova, nenhuma
  escrita no banco. Restaurar é manual (com a Muse), para nunca sobrescrever
  dados bons sem querer.
- Limite honesto: a cópia fica no aparelho. Baixar o JSON de vez em quando é o
  que protege contra perder o celular. Backup no servidor (Supabase) depende
  do plano do Supabase — conferir em Database → Backups no painel deles.

## Auditoria de segurança (o que foi conferido no código)

1. **Chave no navegador é a publicável (publishable)** — feita para isso.
   Nenhuma `service_role` nos arquivos do painel (`docs/`); ela só aparece
   citada em documento de operação do CRM antigo. A proteção real é
   login + RLS: por isso o item 2 importa.
2. **RLS das tabelas do painel não está nas migrações deste repo** — só 2
   migrações ligam RLS (acessos/MACs e comissões de parceiro, 4 políticas).
   As tabelas principais (clients, servers, profiles, payments, expenses…)
   foram criadas fora daqui, então o estado real do RLS só aparece rodando
   `supabase/auditoria-seguranca.sql` no SQL Editor (somente leitura).
   **Antes de vender acesso a outros revendedores, rodar essa auditoria** —
   é nela que se confirma se um revendedor enxerga só os clientes dele
   (inclusive usuário/senha Sigma e lista M3U guardados no cadastro).
3. **Credenciais de demonstração públicas no README** são do CRM antigo
   (contas demo com dados fictícios, criadas pelo seed). Não são do painel,
   mas se um dia o CRM for vendido, trocar/remover antes.
4. Senhas Sigma e listas M3U dos clientes ficam no cadastro (necessário para
   o bot reenviar a lista). Nunca colar essas listas em chat ou arquivo
   público; o JSON de backup também as contém — guardar como senha.

## Testes

`test/backup-automatico.test.mjs` (node --test): intervalo de 24h, montagem
do backup, poda das cópias e nome do arquivo.
