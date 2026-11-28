<!-- LTeX: language=pt-BR -->

# Resumo de sessão

Estado entre chats. Guarda só o estado atual e a próxima missão; decisões duradouras ficam
no "Registro de decisões" do [plano](PLANO_INICIAL.md); o histórico de cada missão, no PR.

## Estado em 2026-11-28

| Item | Estado |
| --- | --- |
| Repositório | `brunoccalmeida/supabase-app-hardening`, **público** (ruleset exige; ver o plano) |
| Projeto Supabase ao vivo | Pausado (API responde `540`) até as correções; restaurável por 1 ano |
| Linha de base | Tag anotada `generated-baseline` em `511b8c90`, no GitHub; nunca mover |
| Núcleo do automation-template | v1.0.1 adotado na M0c-a ([#4](https://github.com/brunoccalmeida/supabase-app-hardening/issues/4)); `copier update` funciona |
| Portões do núcleo no CI | `core-checks` (encoding, gitleaks, zizmor) e `ci-passed`; vistos falhando no CI, exceto o secret-scan, visto falhando num clone local (ver o plano) |
| Portões da stack no CI | `check`, `test` e `audit` (bun 1.4.5 de `.bun-version`), no `needs` do `ci-passed` (M0c-b, [#5](https://github.com/brunoccalmeida/supabase-app-hardening/issues/5)) |
| Ruleset na `main` | "Protect main" ativo desde 2026-11-27 (`/new-project`, da branch da M0c-a): só PR com squash, `ci-passed` obrigatório e branch atualizada, sem bypass; labels e merge (só squash, auto-merge) aplicados e lidos de volta |
| Dependabot | Alertas e security updates ligados à mão; o template não liga ([automation-template#98](https://github.com/brunoccalmeida/automation-template/issues/98)) |
| Dependabot version updates | `github-actions` e `bun`, semanais, cooldown de 7 dias |
| Contratos | `check` = `bun run check`, `test` = `bun run test`, `smoke` = `bun run smoke` (reset + seed + login dos 4 usuários; exige a stack de pé e o `.env.local`) |
| Supabase local | CLI 3.4.0 fixado no `package.json`; `supabase/config.jsonc`; as 5 migrations do gerador aplicam sem alteração (M1a, [#15](https://github.com/brunoccalmeida/supabase-app-hardening/issues/15)) |
| Seed | `bun run db:seed` (`scripts/seed/`): 2 estúdios × (dono + trainer) com login, IDs fixos em `scripts/seed/data.ts`; só roda depois de `supabase db reset` (M1b, [#16](https://github.com/brunoccalmeida/supabase-app-hardening/issues/16)) |
| App local | `bun run dev` em <http://localhost:8080>, contra a stack local pelo `.env.local`; passos no README, "Run locally" |
| Milestone "MVP" | Prazo 2026-12-09; issues [#21](https://github.com/brunoccalmeida/supabase-app-hardening/issues/21) (M2, mãe de #22–#24) a [#27](https://github.com/brunoccalmeida/supabase-app-hardening/issues/27) (M5a), divididas na missão de plano ([#20](https://github.com/brunoccalmeida/supabase-app-hardening/issues/20)) |
| Fila de PRs após o merge | Vazia |

## Próxima missão

1. **M2a, auditoria do banco** ([#22](https://github.com/brunoccalmeida/supabase-app-hardening/issues/22)),
   a primeira das três sub-issues da M2 ([#21](https://github.com/brunoccalmeida/supabase-app-hardening/issues/21));
   cria o `docs/AUDIT_REPORT.md`. Depois, M2b (#23) e M2c (#24).
2. No início da M2a, o dono decide se o projeto remoto pausado é restaurado só para leitura
   (Auth, SMTP, allowlist de redirect, schemas expostos, chaves legadas, SSL, Network
   Restrictions) ou se isso vai para as limitações; vale para a M2a, a M2b e a M2c.
3. Na M2a, conferir as regras `security-` da skill oficial `supabase-postgres-best-practices`
   (sem instalar) e, depois de 2–3 achados, decidir se cria a skill `audit-finding`
   (critérios no plano, registro de decisões, entrada de 2026-11-28 sobre skills e agentes).

## Armadilhas e lembretes

- **O `.env` está versionado** pelo gerador (URL e publishable key); segredo local só em
  `.env.local`. As 2 publishable keys estão triadas no `.gitleaksignore`; qualquer outra
  chave no `.env` reprova o secret-scan (sonda feita). Tirar o `.env` do Git é achado da M2.
- **Sonda de segredo nunca na branch do PR:** o secret-scan varre todos os commits do PR, e
  sem force push o segredo falso não sai mais. Sondar num clone local com o mesmo comando.
- **bun local via winget** (1.4.5): o `bun` não entra no PATH do Git Bash sem reiniciar o
  shell; use o caminho em `~/AppData/Local/Microsoft/WinGet/Packages/Oven-sh.Bun_*`. Ao trocar
  a versão em `.bun-version`, atualize também a local.
- **Cópia de trabalho com CRLF:** arquivos extraídos antes do `.gitattributes` ainda têm CRLF
  (o índice tem LF); o ESLint acusa `␍` neles. Um `prettier --write` ou um clone novo resolve.
- **`supabase gen types`** sai fora do formato do Prettier (rode `node_modules/.bin/prettier --write`
  no arquivo). Na M1a, o schema `public` bateu com o `types.ts` do app; o diff restante era só
  da versão do gerador, e o `types.ts` não foi regravado.
- **O `.env` versionado também manda no CLI:** o `SUPABASE_PROJECT_ID` dele sobrescreve o
  `project_id` do `config.jsonc` (os containers e volumes locais levam a ref remota), e o CLI
  sugere `--remote` para essa ref. Nunca rode `db reset --remote`.
- **O bun do winget não traz `bunx`**, só o `bun.exe`; use `bun x <ferramenta>` ou
  `node_modules/.bin/<ferramenta>`.
- **O agente não lê nem grava `.env*`** (regra de permissão), nem o `.env.local`: o dono cria
  esse arquivo pelo modelo do README. Para rodar algo com outras variáveis, passe-as pelo
  shell, que vence o `.env.local` no bun e no Vite.
- **Seed só em banco recém-resetado:** rodar de novo sem reset falha ("already exists"); use
  `bun run smoke`, que reseta, semeia e confere.
- **Volume do banco sobrevive ao `supabase stop`:** para provar um banco novo, `supabase stop
  --no-backup` antes do `start`.
- **README ainda é o do Lovable**, menos a seção "Run locally" (M1b). Reescrita na M5a.
- **`jq` não está instalado** no Git Bash local; use Python (`python -I`) para JSON.
- **Antes do primeiro `supabase link`** (nem a M1a nem a M1b o usam): o dono redefine a senha do banco (Settings →
  Database) e a guarda no gerenciador de senhas.
- `core.autocrlf=true` na máquina, mas o `.gitattributes` (`eol=lf`) manda; o repositório
  guarda LF.

## Pistas para a M2 (sem análise ainda; issue de cada uma entre parênteses)

- O `supabase/config.jsonc` é nosso (M1a), não do gerador: nunca é evidência da configuração
  do cliente.

- O `SUPABASE_PROJECT_ID` do `.env` versionado aponta o CLI local para o projeto remoto (ver
  as armadilhas); reforça o achado de tirar o `.env` do Git (#23).
- Página pública acessa o banco pelo servidor: `client.server.ts` usa
  `SUPABASE_SERVICE_ROLE_KEY` (ignora a RLS) (#23).
- Chaves JWT legadas `anon`/`service_role` e o JWT secret HS256: já desligados na geração,
  antes da pausa ([GENERATION.md](GENERATION.md), linhas da linha do tempo ~00:19 e ~00:23) (#23).
- Sem proteção contra agendamentos falsos (admitido pelo próprio Lovable) (#24).
- O calendário mostrou um agendamento das 09:00Z às 06:00, no fuso do navegador (UTC−3):
  parece ignorar o `timezone` do estúdio (visto na M1b, sem análise); vai para as limitações como bug funcional (#22).
- Várias funções `SECURITY DEFINER`; `GRANT SELECT, DELETE` em `studio_members` (#22).
- Nome "Studiobook" inventado pelo gerador: conferir contra a invariante 6 (#24).
- Scanner não acusou nada sobre isolamento entre estúdios nem sobre o acesso via servidor (comparação na M5a, #27).
- "Project rules" do `AGENTS.md` do gerador (`git show generated-baseline:AGENTS.md`) são
  alegações a conferir (ex.: "no anon RLS policies"), cada uma na sub-issue da sua superfície.
