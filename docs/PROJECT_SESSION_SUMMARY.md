<!-- LTeX: language=pt-BR -->

# Resumo de sessão

Estado entre chats. Guarda só o estado atual e a próxima missão; decisões duradouras ficam
no "Registro de decisões" do [plano](PLANO_INICIAL.md); o histórico de cada missão, no PR.

## Estado em 2026-11-27

| Item | Estado |
| --- | --- |
| Repositório | `brunoccalmeida/supabase-app-hardening`, **público** (ruleset exige; ver o plano) |
| Projeto Supabase ao vivo | Pausado (API responde `540`) até as correções; restaurável por 1 ano |
| Linha de base | Tag anotada `generated-baseline` em `511b8c90`, no GitHub; nunca mover |
| Núcleo do automation-template | v1.0.1 adotado na M0c-a ([#4](https://github.com/brunoccalmeida/supabase-app-hardening/issues/4)); `copier update` funciona |
| Portões no CI | `core-checks` (encoding, gitleaks, zizmor) e `ci-passed`; vistos falhando no CI, exceto o secret-scan, visto falhando num clone local (ver o plano) |
| Ruleset na `main` | "Protect main" ativo desde 2026-11-27 (`/new-project`, da branch da M0c-a): só PR com squash, `ci-passed` obrigatório e branch atualizada, sem bypass; labels e merge (só squash, auto-merge) aplicados e lidos de volta |
| Dependabot | Alertas e security updates ligados à mão; o template não liga ([automation-template#98](https://github.com/brunoccalmeida/automation-template/issues/98)) |
| Contratos `check`/`test` | Não definidos; vêm na M0c-b |
| Fila de PRs após o merge | Vazia |

## Próxima missão

1. **M0c-b, portões da stack bun ([#5](https://github.com/brunoccalmeida/supabase-app-hardening/issues/5), P0):**
   `check`, `bun audit`, Vitest no CI, Dependabot bun, contratos `check`/`test`, `REVIEW.md`.

Depois: M1 (ambiente local) e M2 (auditoria), ainda sem issue.

## Armadilhas e lembretes

- **O `.env` está versionado** pelo gerador (URL e publishable key); segredo local só em
  `.env.local`. As 2 publishable keys estão triadas no `.gitleaksignore`; qualquer outra
  chave no `.env` reprova o secret-scan (sonda feita). Tirar o `.env` do Git é achado da M2.
- **Sonda de segredo nunca na branch do PR:** o secret-scan varre todos os commits do PR, e
  sem force push o segredo falso não sai mais. Sondar num clone local com o mesmo comando.
- **`jq` não está instalado** no Git Bash local; use Python (`python -I`) para JSON.
- **Antes do `supabase link` (M1):** o dono redefine a senha do banco (Settings →
  Database) e a guarda no gerenciador de senhas.
- `core.autocrlf=true` na máquina, mas o `.gitattributes` (`eol=lf`) manda; o repositório
  guarda LF.

## Pistas para a M2 (sem análise ainda)

- Página pública acessa o banco pelo servidor: `client.server.ts` usa
  `SUPABASE_SERVICE_ROLE_KEY` (ignora a RLS).
- Chaves JWT legadas `anon`/`service_role` ainda habilitadas ao lado das novas.
- Sem proteção contra agendamentos falsos (admitido pelo próprio Lovable).
- Várias funções `SECURITY DEFINER`; `GRANT SELECT, DELETE` em `studio_members`.
- Nome "Studiobook" inventado pelo gerador: conferir contra a invariante 6.
- Scanner não acusou nada sobre isolamento entre estúdios nem sobre o acesso via servidor.
- "Project rules" do `AGENTS.md` do gerador (`git show generated-baseline:AGENTS.md`) são
  alegações a conferir (ex.: "no anon RLS policies").
