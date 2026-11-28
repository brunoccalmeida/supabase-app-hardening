<!-- LTeX: language=pt-BR -->

# Resumo de sessão

Estado entre chats. Guarda só o estado atual e a próxima missão; decisões duradouras ficam
no "Registro de decisões" do [plano](PLANO_INICIAL.md); o histórico de cada missão, no PR.

## Estado em 2026-11-28

| Item | Estado |
| --- | --- |
| Repositório | `brunoccalmeida/supabase-app-hardening` (renomeado; PRIVATE) |
| Linha de base | Tag anotada `generated-baseline` em `511b8c90`, no GitHub; nunca mover |
| M0b, proveniência ([#1](https://github.com/brunoccalmeida/supabase-app-hardening/issues/1)) | Concluída após o merge do PR da branch `docs/m0-provenance` |
| Fila de PRs após o merge | Vazia |
| Portões | Ainda não existem: sem `check`, `test`, CI nem ruleset (vêm na M0c) |
| Labels | `priority: P0/P1/P2` criadas |

## Próxima missão

**M0c, portões ([#2](https://github.com/brunoccalmeida/supabase-app-hardening/issues/2), P0):**
CI (audit, secret-scan, `ci-passed`), contratos `check`/`test` no `AGENTS.md`, `REVIEW.md`,
ruleset na `main` (confirmar com o usuário). Cada portão visto falhando com sonda.

Depois: M1 (ambiente local) e M2 (auditoria), ainda sem issue.

## Armadilhas e lembretes

- **O `.env` está versionado** pelo gerador (URL e publishable key) e não está no
  `.gitignore`. Segredo local só em `.env.local` (regra no `AGENTS.md`). O secret-scan da M0c
  deve pegar um segredo que caia no `.env`. Achado para a M2.
- **Antes do `supabase link` (M1):** o usuário redefine a senha do banco (Settings →
  Database) e a guarda no gerenciador de senhas.
- Secret `server_2026_11_28`, quando precisar: o usuário copia para o `.env.local`.
- Esta pasta é um clone normal agora (`origin` com o nome novo); `core.autocrlf=true`, e o
  repositório guarda LF.

## Pistas para a M2 (sem análise ainda)

- Página pública acessa o banco pelo servidor: `client.server.ts` usa
  `SUPABASE_SERVICE_ROLE_KEY` (ignora a RLS).
- Sem proteção contra agendamentos falsos (admitido pelo próprio Lovable).
- Várias funções `SECURITY DEFINER`; `GRANT SELECT, DELETE` em `studio_members`.
- Nome "Studiobook" inventado pelo gerador: conferir contra a invariante 6.
- Scanner não acusou nada sobre isolamento entre estúdios nem sobre o acesso via servidor.
- "Project rules" do `AGENTS.md` do gerador (`git show generated-baseline:AGENTS.md`) são
  alegações a conferir (ex.: "no anon RLS policies").
