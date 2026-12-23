<!-- LTeX: language=pt-BR -->

# Resumo de sessão

Estado entre chats. Guarda só o estado atual e a próxima missão; decisões duradouras ficam
no "Registro de decisões" do [plano](PLANO_INICIAL.md); o histórico de cada missão, no PR.

## Estado em 2026-12-22

| Item | Estado |
| --- | --- |
| Repositório | `brunoccalmeida/supabase-app-hardening`, **público** (ruleset exige; ver o plano) |
| Projeto Supabase ao vivo | **Pausado** (`INACTIVE`) desde 2026-11-30. Restaurado só para a M5b-12 ([#67](https://github.com/brunoccalmeida/supabase-app-hardening/issues/67)): 8 migrations da M5 no `db push`, SSL, senha mínima 15 e Network Restrictions com listas vazias aplicados; advisor sem nenhum aviso; numa terceira janela (02:08 a 02:16 UTC), só sondas: portas 5432 e 6543 do pooler e host direto (IPv6), liberado e não liberado; restrições e SSL sobreviveram à pausa. Postgres `17.12.0.002` (a restauração não mudou a versão), banco sem linhas. SMTP (O-5) e Site URL/Redirect URLs (O-4) ficam na [#87](https://github.com/brunoccalmeida/supabase-app-hardening/issues/87), bloqueada |
| Relatório de auditoria | `docs/AUDIT_REPORT.md`: banco (M2a, [#22](https://github.com/brunoccalmeida/supabase-app-hardening/issues/22)) e chaves/servidor (M2b, [#23](https://github.com/brunoccalmeida/supabase-app-hardening/issues/23)) e Auth/abuso (M2c, [#24](https://github.com/brunoccalmeida/supabase-app-hardening/issues/24)) feitos: F-1 Low, F-2 Low, F-3 Medium, F-4 High, F-5 High, F-6 Medium, F-7 Low, F-8 High, F-9 Medium, 7 observações, resumo executivo com a ordem das correções. Relatório completo. F-8 **mitigado** na M5a-1 ([#44](https://github.com/brunoccalmeida/supabase-app-hardening/issues/44)): Turnstile e limite de 5 por visitante (IPv4 ou /64 do IPv6) por hora; a confirmação por e-mail fica com o F-6. F-5 **corrigido** na M5a-2 ([#45](https://github.com/brunoccalmeida/supabase-app-hardening/issues/45)): convite pendente que o convidado aceita. F-4 **corrigido na config, não aplicado** na M5b-1 ([#56](https://github.com/brunoccalmeida/supabase-app-hardening/issues/56)): Network Restrictions ligadas no `supabase/config.jsonc`, listas vazias. F-3 **corrigido na config, não aplicado** na M5b-2 ([#57](https://github.com/brunoccalmeida/supabase-app-hardening/issues/57)): `db.ssl_enforcement` ligado. F-9 **corrigido na config e no app, não aplicado** na M5b-3 ([#58](https://github.com/brunoccalmeida/supabase-app-hardening/issues/58)): mínimo de 15, sem regra de composição (NIST 800-63B-4), decisão no plano. F-6 **corrigido** na M5b-4 ([#59](https://github.com/brunoccalmeida/supabase-app-hardening/issues/59)): ficha própria por agendamento online (`clients.source = 'online'`, selo na UI); nota refeita (impacto novo: o trainer escolhido lia a ficha com notas de saúde), segue Medium. O-5 **configurada, não aplicada** na M5b-5 ([#60](https://github.com/brunoccalmeida/supabase-app-hardening/issues/60)): SMTP do Resend e 4 e-mails do Auth por hora em `supabase/hosted/auth-config.json` (corpo do `PATCH /config/auth` da Management API, sem `smtp_pass`); remetente provisório em `example.com` até o domínio do cliente. F-1 **corrigido** na M5b-6 ([#61](https://github.com/brunoccalmeida/supabase-app-hardening/issues/61)): FKs compostas `(service_id, studio_id)` e `(client_id, studio_id)` contra `UNIQUE (id, studio_id)`; decisão no plano. F-2 **corrigido** na M5b-7 ([#62](https://github.com/brunoccalmeida/supabase-app-hardening/issues/62)): helpers em `private` por `ALTER FUNCTION ... SET SCHEMA`, `EXECUTE` mantido, sem `USAGE` no schema (decisão no plano); o lint 0029 do advisor hospedado sumiu depois do push (M5b-12). O-1 **corrigida** na M5b-8 ([#63](https://github.com/brunoccalmeida/supabase-app-hardening/issues/63)): `TRUNCATE`, `REFERENCES`, `TRIGGER` e `MAINTAIN` revogados de `anon` e `authenticated` nas tabelas e nos default privileges do `postgres` em `public`; os do `supabase_admin` o `postgres` não muda (decisão no plano). O-2 **corrigida** na M5b-9 ([#64](https://github.com/brunoccalmeida/supabase-app-hardening/issues/64)): `search_path = ''` nas 6 funções `SECURITY DEFINER` (3 helpers em `private`, 3 triggers em `public`) por `ALTER FUNCTION ... SET`, sem mudar os corpos, já qualificados. O-3 **corrigida** na M5b-10 ([#65](https://github.com/brunoccalmeida/supabase-app-hardening/issues/65)): `.env` fora do índice e no `.gitignore`, com `tests/config/env-file.test.ts` perguntando ao Git; as 2 entradas do `.gitleaksignore` ficam, porque o secret-scan lê todo o histórico do `HEAD`. O-4 **corrigida** na M5b-11 ([#66](https://github.com/brunoccalmeida/supabase-app-hardening/issues/66)): `inviteTrainer` monta o link pelo `APP_URL` (origem do app, variável do servidor) e não recebe mais `redirectTo`; sem `APP_URL` recusa convidar; o hospedado precisa da origem real na Site URL e nos Redirect URLs ([#87](https://github.com/brunoccalmeida/supabase-app-hardening/issues/87)). F-3, F-4, F-9, F-2, O-1 e O-2 **aplicados no hospedado** na M5b-12 ([#67](https://github.com/brunoccalmeida/supabase-app-hardening/issues/67)), com sondas de conexão e de cadastro no relatório. As duas tabelas do relatório e a de "Builder's claims" conferidas contra o status de cada seção na [#79](https://github.com/brunoccalmeida/supabase-app-hardening/issues/79). Regras `security-` da skill oficial `supabase-postgres-best-practices` (commit `c9be0e9`) conferidas na [#94](https://github.com/brunoccalmeida/supabase-app-hardening/issues/94): seção "Cross-check against Supabase's Postgres best practices", sem achado novo; performance da RLS nas Limitations. O-7 **corrigida, não aplicada** na [#96](https://github.com/brunoccalmeida/supabase-app-hardening/issues/96): o trainer lê só a própria linha de `studio_members` e o owner a equipe toda (policy "Members see their own row, owners the team"); a migration ainda não foi para o hospedado. F-10 (Low) **corrigido** na [#154](https://github.com/brunoccalmeida/supabase-app-hardening/issues/154): CSP com nonce por resposta, `frame-ancestors 'none'`, `nosniff` e referrer policy no `src/server.ts`, e `public/_headers` para os arquivos estáticos; achado pelo scan passivo do ZAP da [#122](https://github.com/brunoccalmeida/supabase-app-hardening/issues/122); O-8 (SRI ausente no CSS do Google Fonts) aceita |
| Skill de achado de auditoria | `/supabase-audit:writing-audit-findings`, do plugin `supabase-audit` ([automation-template#119](https://github.com/brunoccalmeida/automation-template/issues/119)), instalado com escopo de projeto e ligado no `.claude/settings.json` ([#88](https://github.com/brunoccalmeida/supabase-app-hardening/issues/88)); a cópia pessoal em `~/.claude/skills/` foi apagada. Avaliação (método, resultado e limitações) da [#35](https://github.com/brunoccalmeida/supabase-app-hardening/issues/35) no "Registro de decisões" do plano (2026-11-29) |
| Linha de base | Tag anotada `generated-baseline` em `511b8c90`, no GitHub; nunca mover |
| Núcleo do automation-template | v1.0.1 adotado na M0c-a ([#4](https://github.com/brunoccalmeida/supabase-app-hardening/issues/4)); a atualização para a v2.2.0 é a [#187](https://github.com/brunoccalmeida/supabase-app-hardening/issues/187) (P2): simulada num clone, sem conflito e sem rodar o `check` nem a CI; o `copier update` pula o `docs/ai-workflow/README.md` ([automation-template#204](https://github.com/brunoccalmeida/automation-template/issues/204)) |
| Portões do núcleo no CI | `core-checks` (encoding, gitleaks, zizmor) e `ci-passed`; vistos falhando no CI, exceto o secret-scan, visto falhando num clone local (ver o plano) |
| Portões da stack no CI | `check`, `test` e `audit` (bun 1.4.5 de `.bun-version`), no `needs` do `ci-passed` (M0c-b, [#5](https://github.com/brunoccalmeida/supabase-app-hardening/issues/5)) |
| Portões de RLS no CI | Job `rls-gates`, no `needs` do `ci-passed` (M4, [#26](https://github.com/brunoccalmeida/supabase-app-hardening/issues/26)): stack local com o CLI do `package.json`, `supabase db advisors --type security --level info --fail-on info`, `bun run test:db` (pgTAP, desde a M5b-8), `bun run smoke` e `bun run test:isolation`; cerca de 80 s. Sonda RED da M4 (RLS desligada em `clients`) reprovou o advisor e a suíte de isolamento; a do `test:db` (migration da O-1 apagada) reprovou o passo dele na M5b-8; decisões no plano. Primeiro passo do job reserva as portas do stack (`net.ipv4.ip_local_reserved_ports=54320-54329`), porque estão na faixa efêmera do Linux; quando o `start` falha, um passo mostra quem ocupa as portas e os passos de banco não rodam ([#74](https://github.com/brunoccalmeida/supabase-app-hardening/issues/74)) |
| DAST no CI | Job `dast`, no `needs` do `ci-passed` ([#122](https://github.com/brunoccalmeida/supabase-app-hardening/issues/122)): `bun run build`, `wrangler dev --local` em `localhost:8787` contra o stack semeado, scan passivo do ZAP 2.17.1 (imagem por digest) pela `zaproxy/action-af` com `.github/zap/af-plan.yaml` (`spiderClient` em `/auth` e `/book/studio-a`); um passo reprova qualquer alerta acima de Info no JSON. Um só alerta triado desce para Info por `alertFilter`, o SRI do Google Fonts (O-8, aceito); os três filtros do F-10 saíram na [#154](https://github.com/brunoccalmeida/supabase-app-hardening/issues/154). Não usar o job `exitStatus`: conta alertas filtrados (zaproxy/zaproxy#9021). Sonda: filtro da CSP removido reprovou o job. Depois do build, `bun scripts/bundle-secrets/check.ts .output/public` reprova secret key (`sb_secret_` mais o corpo; o prefixo sozinho vem no supabase-js) ou JWT com `role` `service_role` nos arquivos do cliente ([#139](https://github.com/brunoccalmeida/supabase-app-hardening/issues/139)); só vê as variáveis do job. Qualquer `VITE_` do ambiente do build vai para o bundle, mesmo sem leitura, porque o código lê `import.meta.env["…"]` com colchetes ([#164](https://github.com/brunoccalmeida/supabase-app-hardening/issues/164)). A data de compatibilidade do Worker é fixa no `wrangler.jsonc`, e `bun scripts/compatibility-date/check.ts` reprova o build que saia com outra ([#190](https://github.com/brunoccalmeida/supabase-app-hardening/issues/190)); decisão no plano |
| Ordem das migrations no CI | Job `migration-order`, no `needs` do `ci-passed` ([#50](https://github.com/brunoccalmeida/supabase-app-hardening/issues/50)): `bun scripts/migrations/check-order.ts HEAD^1` reprova migration adicionada cujo timestamp não é posterior a todas as do primeiro pai (a ponta da `main`); a regra está em `scripts/migrations/order.ts`, com teste unitário |
| Ruleset na `main` | "Protect main" ativo desde 2026-11-27 (`/new-project`, da branch da M0c-a): só PR com squash, `ci-passed` obrigatório e branch atualizada, sem bypass; labels e merge (só squash, auto-merge) aplicados e lidos de volta. Desde 2026-12-05 ([#121](https://github.com/brunoccalmeida/supabase-app-hardening/issues/121)) também a regra `code_scanning`: alerta do CodeQL de segurança High+ ou de nível `error` barra o merge; reaplicado com `/new-project` e lido de volta |
| SAST (CodeQL) | `.github/workflows/codeql.yml` (advanced setup, [#121](https://github.com/brunoccalmeida/supabase-app-hardening/issues/121)): `javascript-typescript`, `build-mode: none`, suite `security-extended`, em todo PR e push na `main`, sem filtro de path; fora do `ci-passed`, porque quem barra é o ruleset. 0 alertas no código atual; sonda (`eval` de parâmetro da URL) deixou o PR `BLOCKED` com o `ci-passed` verde. Decisões no plano |
| Dependabot | Alertas e security updates ligados à mão; o template não liga ([automation-template#98](https://github.com/brunoccalmeida/automation-template/issues/98)) |
| Dependabot version updates | `github-actions` e `bun`, semanais, cooldown de 7 dias; `@tanstack/react-start`, `@tanstack/react-router` e `@tanstack/router-plugin` num grupo só, nas version e nas security updates ([#128](https://github.com/brunoccalmeida/supabase-app-hardening/issues/128)) |
| Contratos | `check` = `bun run check`, `test` = `bun run test` (só o projeto `unit` do Vitest), `smoke` = `bun run smoke` (dono do stack + reset + seed + login dos 4 usuários; exige a stack de pé e o `.env.local`) |
| Supabase local | CLI 3.4.0 fixado no `package.json`; `supabase/config.jsonc`; as 5 migrations do gerador aplicam sem alteração (M1a, [#15](https://github.com/brunoccalmeida/supabase-app-hardening/issues/15)). Versões de serviço padrão do CLI, as mesmas da CI, sem os `supabase/.temp/*-version` que o `link` grava ([#99](https://github.com/brunoccalmeida/supabase-app-hardening/issues/99); passo em "Armadilhas"). Sobe só banco, Auth, REST, kong e Mailpit, como a CI: Studio, Realtime, Storage, Edge Runtime e Analytics desligados no `config.jsonc` ([#155](https://github.com/brunoccalmeida/supabase-app-hardening/issues/155)); higiene do Docker no README, "Docker hygiene". As portas publicadas ficam em todas as interfaces ([#179](https://github.com/brunoccalmeida/supabase-app-hardening/issues/179)) |
| Seed | `bun run db:seed` (`scripts/seed/`): 2 estúdios × (dono + trainer) com login, IDs fixos em `scripts/seed/data.ts`; só roda depois de `supabase db reset` (M1b, [#16](https://github.com/brunoccalmeida/supabase-app-hardening/issues/16)). O seed, o `smoke` (primeiro passo, `bun run db:check-owner`) e o `globalSetup` do isolamento recusam um stack local de outro projeto: o container que publica a porta do `SUPABASE_URL` precisa do label `com.supabase.cli.project` igual ao `project_id` do `config.jsonc` (`scripts/seed/stack-owner.ts`, [#85](https://github.com/brunoccalmeida/supabase-app-hardening/issues/85)) |
| App local | `bun run dev` em <http://localhost:8080>, contra a stack local pelo `.env.local`; passos no README, "Run locally" |
| Milestone "MVP" | Prazo 2026-12-09; issues [#21](https://github.com/brunoccalmeida/supabase-app-hardening/issues/21) (M2, mãe de #22–#24) a [#27](https://github.com/brunoccalmeida/supabase-app-hardening/issues/27) (M5a), divididas na missão de plano ([#20](https://github.com/brunoccalmeida/supabase-app-hardening/issues/20)) |
| Testes de isolamento | `bun run test:isolation` (Vitest, projeto `isolation`, `tests/isolation/`), exige o stack semeado e a porta 8080 livre (o `globalSetup` sobe o servidor de dev do app): matriz entre estúdios com owner A, trainer A e anon, e leitura total do anon (61 testes, M3a, [#39](https://github.com/brunoccalmeida/supabase-app-hardening/issues/39)); o KI-2 (F-2), aberto na M3a, virou teste comum na M5b-7, em `f2-definer-helpers.test.ts`, com controles positivos das policies; viraram teste comum o KI-5 (F-7) na M5a-0 ([#47](https://github.com/brunoccalmeida/supabase-app-hardening/issues/47)), o KI-6 (F-8) na M5a-1, com `f8-booking-bot-check.test.ts`, o KI-3 (F-5) na M5a-2, em `f5-pending-invitation.test.ts`, o KI-4 (F-6) na M5b-4, em `f6-booking-existing-client.test.ts`, e o KI-1 (F-1) na M5b-6, em `f1-cross-studio-references.test.ts`. F-9 em `f9-password-policy.test.ts` (M5b-3; o Auth local aplica a política). O-4 em `o4-invite-link-origin.test.ts` (M5b-11; lê o e-mail no Mailpit). O-7 em `o7-team-roster.test.ts` (#96; uma segunda trainer em A como fixture do `observer`). Linha 1.1 do modelo de ameaças em `forged-token.test.ts` ([#130](https://github.com/brunoccalmeida/supabase-app-hardening/issues/130)): tokens com `sub` ou `exp` alterado e `alg: none` contra o `acceptInvitation`, onde o middleware é a única barreira. Linhas 1.7, Identifying e T.3 em `public-booking-scope.test.ts` ([#131](https://github.com/brunoccalmeida/supabase-app-hardening/issues/131)). Linha 2.3 em `trainer-own-studio-limits.test.ts` ([#132](https://github.com/brunoccalmeida/supabase-app-hardening/issues/132)): trainer A no próprio estúdio muda notas e status e não muda os outros campos nem o próprio papel. CAPTCHA no cadastro e no login em `f9-auth-captcha.test.ts` ([#72](https://github.com/brunoccalmeida/supabase-app-hardening/issues/72)); todo login com senha dos testes e do seed manda o token fictício de `scripts/seed/turnstile.ts`. 134 testes no total, todos passam; nenhum KI aberto no `docs/KNOWN_ISSUES.md`. Exige `TURNSTILE_SECRET_KEY` de teste (README, "Run locally"). No CI pelo job `rls-gates` (M4); convenções em `.claude/rules/isolation-tests.md` |
| Testes E2E (Playwright) | `bun run test:e2e` (`tests/e2e/`, `playwright.config.ts`; M6, [#92](https://github.com/brunoccalmeida/supabase-app-hardening/issues/92)): cadastro e login, criar e cancelar agendamento, mensagem legível do calendário para horário sobreposto, num agendamento novo e num cancelado que volta a "booked" ([#48](https://github.com/brunoccalmeida/supabase-app-hardening/issues/48)), convite aceito pelo trainer, páginas abertas por URL e axe (WCAG A e AA), nos projetos `desktop` e `mobile` (Pixel 7), só Chromium; a página pública de agendamento com o navegador em `de-DE`, sem erro de hidratação e com as datas em inglês ([#103](https://github.com/brunoccalmeida/supabase-app-hardening/issues/103): locale fixo `en-US` nas datas da página); a jornada pública de agendamento ([#104](https://github.com/brunoccalmeida/supabase-app-hardening/issues/104)): o visitante escolhe serviço, trainer, dia e horário, passa pelo widget do Turnstile e agenda, o banco confere a ficha `source = 'online'` e o agendamento, o axe varre o formulário com o widget e o dono vê o selo de cliente online no calendário; 26 testes. Esse teste usa `test.slow()` (duas jornadas com a Siteverify real) Exige o stack semeado, `MAILPIT_URL` e a porta 8080 livre (o `globalSetup` sobe o servidor de dev por `tests/support/dev-server.ts`, o mesmo do isolamento); o navegador uma vez com `bun x playwright install chromium`. No CI, no job `rls-gates`, depois do `test:isolation`; relatório HTML como artefato quando falha. Convenções em `.claude/rules/e2e-tests.md` |
| Testes de banco (pgTAP) | `bun run test:db` (`supabase test db`, arquivos em `supabase/tests/database/`), só precisa do stack de pé; cada arquivo em `begin`/`rollback`. Hoje a matriz entre estúdios (M3b, [#91](https://github.com/brunoccalmeida/supabase-app-hardening/issues/91): owner A, trainer A e anon contra o estúdio B, 6 tabelas com `studio_invitations`, 69 asserções, fixtures próprias porque roda antes do seed, `set local role` + `request.jwt.claim.sub`, sem basejump), o da O-1 (M5b-8, catálogo de privilégios) e o da O-2 (M5b-9, `proconfig` das funções `SECURITY DEFINER`) e o da linha 2.7 do modelo de ameaças ([#133](https://github.com/brunoccalmeida/supabase-app-hardening/issues/133), `no_auth_metadata_in_rules.test.sql`: nenhuma policy nem corpo de função em `public` e `private` lê `user_metadata`/`app_metadata`); 78 asserções no total |
| M3 | Issue-mãe [#25](https://github.com/brunoccalmeida/supabase-app-hardening/issues/25): M3a [#39](https://github.com/brunoccalmeida/supabase-app-hardening/issues/39) e M3c [#40](https://github.com/brunoccalmeida/supabase-app-hardening/issues/40) feitas; #25 fechada. F-3 e F-4 sem teste local (configuração do projeto hospedado); o F-9 ganhou teste na M5b-3 |
| M5a | Feita: issue-mãe [#27](https://github.com/brunoccalmeida/supabase-app-hardening/issues/27) fecha com a M5a-3 [#46](https://github.com/brunoccalmeida/supabase-app-hardening/issues/46). F-7 e F-5 corrigidos, F-8 mitigado; README mínimo (At a Glance, Before/After, comparação com o scanner, "What this review does not cover") e app renomeado para "Studio Session Manager" (O-6 feita). MVP completo |
| M5b | Issue-mãe [#53](https://github.com/brunoccalmeida/supabase-app-hardening/issues/53) (P1), sub-issues [#56](https://github.com/brunoccalmeida/supabase-app-hardening/issues/56)–[#66](https://github.com/brunoccalmeida/supabase-app-hardening/issues/66), um PR por achado. M5b-1 (F-4), M5b-2 (F-3), M5b-3 (F-9), M5b-4 (F-6), M5b-5 (O-5), M5b-6 (F-1), M5b-7 (F-2), M5b-8 (O-1), M5b-9 (O-2), M5b-10 (O-3) M5b-11 (O-4) e M5b-12 (implantação no hospedado, [#67](https://github.com/brunoccalmeida/supabase-app-hardening/issues/67)) feitas; a #53 fica aberta enquanto a sub-issue [#87](https://github.com/brunoccalmeida/supabase-app-hardening/issues/87) (SMTP e origem pública, bloqueada por domínio do cliente e deploy) estiver aberta; juntar a ficha online a um cliente existente ficou para a [#75](https://github.com/brunoccalmeida/supabase-app-hardening/issues/75) (P2); CAPTCHA no cadastro e no login feito só no stack local na [#72](https://github.com/brunoccalmeida/supabase-app-hardening/issues/72); no hospedado vai com a [#87](https://github.com/brunoccalmeida/supabase-app-hardening/issues/87). Configurações do projeto hospedado (F-4, F-3, F-9) vão para o `supabase/config.jsonc` como intenção declarada (o SMTP da O-5, para o `supabase/hosted/auth-config.json`, porque o stack local o usaria); aplicados no remoto na M5b-12, por comandos específicos (nunca `config push` do arquivo inteiro) |
| Turnstile | Chaves de teste no `.env.local` e no CI; o deploy precisa de widget próprio (`VITE_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`), e sem a secret o agendamento online falha; sem a site key, a tela `/auth` não deixa ninguém cadastrar nem entrar. Desde a [#72](https://github.com/brunoccalmeida/supabase-app-hardening/issues/72) o Auth local também lê a `TURNSTILE_SECRET_KEY` (`auth.captcha` no `config.jsonc`), e sem ela todo login falha com `captcha_failed`; na CI as duas chaves de teste ficam no `env` do job `rls-gates` |
| README | Completo desde a M7 ([#93](https://github.com/brunoccalmeida/supabase-app-hardening/issues/93)), só em inglês (decisão no plano): At a Glance, "How this maps to a client brief", Before/After, comparação com o scanner, "What this review does not cover" ampliado, "Run locally". Só a linha de Before / After repete as ressalvas ("Still open") da seção do relatório; o mapeamento do brief e a tabela do scanner apontam para ela, exceto a O-7 (sem linha ali) e o F-9 no scanner ([#108](https://github.com/brunoccalmeida/supabase-app-hardening/issues/108)). `tests/config/finding-caveats.test.ts` confere presença e status; a lista dos lugares em `.claude/rules/finding-status.md` |
| Modelo de ameaças | `docs/THREAT_MODEL.md` ([#123](https://github.com/brunoccalmeida/supabase-app-hardening/issues/123)), em inglês, com link no At a Glance do README: DFD em Mermaid com 5 fronteiras e os caminhos da secret key, STRIDE por fronteira, isolamento entre estúdios e passada curta de LINDDUN; cada linha aponta para o achado e o teste, ou diz "Not reviewed". Segue a `finding-status.md`; o `finding-caveats.test.ts` confere que cita todo ID que o README cita e as ressalvas. Os controles só conferidos à mão ficaram para a [#125](https://github.com/brunoccalmeida/supabase-app-hardening/issues/125) (P1), dividida em 5 sub-issues ([#130](https://github.com/brunoccalmeida/supabase-app-hardening/issues/130) a [#134](https://github.com/brunoccalmeida/supabase-app-hardening/issues/134)); a linha 1.1 tem teste desde a #130, 1.7, Identifying e T.3 desde a [#131](https://github.com/brunoccalmeida/supabase-app-hardening/issues/131) (`public-booking-scope.test.ts`) e 2.3 desde a [#132](https://github.com/brunoccalmeida/supabase-app-hardening/issues/132) (`trainer-own-studio-limits.test.ts`) e 2.7 desde a [#133](https://github.com/brunoccalmeida/supabase-app-hardening/issues/133) (`no_auth_metadata_in_rules.test.sql`) e 5.3 desde a [#134](https://github.com/brunoccalmeida/supabase-app-hardening/issues/134) (`previewAuthStorage.test.ts`), o que fecha a #125. A busca de chave secreta no bundle (3.3) roda na CI desde a [#139](https://github.com/brunoccalmeida/supabase-app-hardening/issues/139); só à mão seguem as configurações do hospedado (3.4) |
| Junção de fichas online | [#75](https://github.com/brunoccalmeida/supabase-app-hardening/issues/75): o dono junta uma ficha `online` a uma ficha `staff` do mesmo estúdio na tela de clientes; função `public.merge_online_client`, `SECURITY INVOKER` (a RLS de dono decide), sem `EXECUTE` para `anon`. Só no stack local |
| Revisão por agente (M8) | [#95](https://github.com/brunoccalmeida/supabase-app-hardening/issues/95): seção "Cross-check against an AI agent with the Supabase MCP server" do `docs/AUDIT_REPORT.md`; prompt, `mcp.json` e os 3 relatórios crus em `docs/agent-review/`. O agente pegou F-1, F-2 e O-1 nas 3 rodadas, o F-7 em 1, e perdeu o que vive no código do servidor e no hospedado |
| Trava dos testes de aceitação | [#120](https://github.com/brunoccalmeida/supabase-app-hardening/issues/120), opção B: os 23 arquivos de `scripts/test-lock/locked-paths.ts` (pgTAP, testes de isolamento, o teste E2E do F-10 e o marcador de falha conhecida) travados por managed settings em `C:\Program Files\ClaudeCode\` (deny de `Edit` e hook em `Bash`/`PowerShell`), instalados pelo dono em 2026-12-08 e reinstalados a cada teste que entra na lista (o do F-10, na #154); o `SessionStart` avisa quando a instalação difere do repositório; o job `test-lock` da CI, no `needs` do `ci-passed`, lista no resumo do job os arquivos travados mudados, sem reprovar. O hook barra todo comando de shell cujo texto cite o nome de um arquivo travado, até numa mensagem de commit. Como destravar, no AGENTS.md; lacunas, no README ("Acceptance-test lock"); decisão no plano |
| Hook de download de pacotes | [#151](https://github.com/brunoccalmeida/supabase-app-hardening/issues/151): hook `PreToolUse` em `Bash`/`PowerShell` no `.claude/settings.json` (`scripts/package-download/`) barra `bunx`, `bun x`, `npx`, `npm exec` e `npm x` de pacote com versão ou tag, fora do `node_modules` do `cwd` do comando, spec que não é nome ou flag desconhecida; o caminho seguro (`bun add -d`, depois `bun x --no-install`) no AGENTS.md; decisão e custos aceitos no plano |
| TanStack Start/Router | `react-start` 1.170.1, `react-router` 1.171.0, `router-plugin` 1.170.1 ([#128](https://github.com/brunoccalmeida/supabase-app-hardening/issues/128)); server functions usam `.validator()`, porque o `.inputValidator()` foi removido. Avisos do build ninguém lê ainda: [#156](https://github.com/brunoccalmeida/supabase-app-hardening/issues/156) |
| Fila de PRs | 6 do Dependabot (#181 a #186). O #184 (`sonner` 2.0.8) reprova no teste E2E do F-10: deve precisar do hash novo na CSP ("Armadilhas"). O #182 (`@vitejs/plugin-react` 5 para 6) é versão major |
| Contribuição no `supabase/mcp` | [#174](https://github.com/brunoccalmeida/supabase-app-hardening/issues/174) (P1), **à espera da revisão dos mantenedores**: aceite na `supabase/mcp#748` em 2026-12-21 e PR `supabase/mcp#781` aberto em 2026-12-22 (`list_tables` soma as partições pelo `pg_inherits`). A CI deles só roda quando um mantenedor a libera. Não apagar o fork `brunoccalmeida/mcp` com o PR aberto. Clone em `C:\Projects\supabase-mcp`, texto do PR e reprodução em `C:\Projects\supabase-mcp-rows-repro`, só na máquina do dono |
| Lacunas dos testes | Os testes conferem o resultado e quase não conferem o que o código exige ou causa além dele (versão mínima, travas, volume, falha do que chama). Levantamento do código existente na [#188](https://github.com/brunoccalmeida/supabase-app-hardening/issues/188) (P2), com duas suspeitas ainda não reproduzidas; a regra para código novo está proposta na [automation-template#206](https://github.com/brunoccalmeida/automation-template/issues/206) |
| `eslint-plugin-react-hooks` | 7.1.1 ([#165](https://github.com/brunoccalmeida/supabase-app-hardening/issues/165)): o `recommended` liga as regras do React Compiler (`set-state-in-effect`, `purity`...); os três arquivos do gerador que elas reprovavam (`carousel`, `sidebar`, `use-mobile`) não eram usados e saíram, junto com o `embla-carousel-react` |

## Próxima missão

1. Primeiro, ver se o PR `supabase/mcp#781` teve resposta: estado, comentários e revisões
   (`gh pr view 781 -R supabase/mcp --comments`) e comentários em linhas do diff
   (`gh api repos/supabase/mcp/pulls/781/comments`). Com pergunta ou pedido de mudança, a
   [#174](https://github.com/brunoccalmeida/supabase-app-hardening/issues/174) (P1) é a missão; com merge, falta só
   conferir os critérios dela e fechá-la; fechado sem merge, a missão é fechar a #174 com o que foi
   aprendido; sem resposta, segue a fila abaixo.
2. A [#139](https://github.com/brunoccalmeida/supabase-app-hardening/issues/139) (chave
   secreta no bundle) está feita. Não sobra outra P1 livre (a #53 e a #87 seguem `blocked`; a #145,
   P2, também, porque depende da mesma janela no hospedado); entre as P2 livres, a de menor
   número é a [#156](https://github.com/brunoccalmeida/supabase-app-hardening/issues/156) (avisos do build na
   CI), depois a [#164](https://github.com/brunoccalmeida/supabase-app-hardening/issues/164) (todo `VITE_`
   do build vai para o bundle), a [#166](https://github.com/brunoccalmeida/supabase-app-hardening/issues/166)
   (34 componentes de `src/components/ui/` sem uso e suas dependências), a [#176](https://github.com/brunoccalmeida/supabase-app-hardening/issues/176) (login do E2E depende da Cloudflare) e a [#177](https://github.com/brunoccalmeida/supabase-app-hardening/issues/177) (servidor de dev exposto na rede local) e a [#179](https://github.com/brunoccalmeida/supabase-app-hardening/issues/179) (portas do stack local em todas as interfaces), a [#187](https://github.com/brunoccalmeida/supabase-app-hardening/issues/187) (template v2.2.0) e a [#188](https://github.com/brunoccalmeida/supabase-app-hardening/issues/188) (levantamento do que o código exige e causa). Quem mudar uma fronteira, um achado ou um status atualiza o
   `docs/THREAT_MODEL.md` (seção 4 dele). Quem corrigir um achado põe o teste dele em
   `scripts/test-lock/locked-paths.ts` e pede ao dono para reinstalar a trava.
3. A migration da O-7 (`20261130190000_…`), a da junção de fichas (`20261208120000_…`, #75) e o
   CAPTCHA do Auth (widget Turnstile próprio da origem pública) vão para o hospedado junto com o que
   a [#87](https://github.com/brunoccalmeida/supabase-app-hardening/issues/87) aplicar; na mesma janela, a
   [#145](https://github.com/brunoccalmeida/supabase-app-hardening/issues/145) lê os default
   privileges de funções em `public` no hospedado.
4. Leituras no remoto seguem as duas regras do plano: "observado depois da restauração" e
   evidência do banco vinda das migrations da tag no stack local.

## Armadilhas e lembretes

- **Migrations da tag no stack local** (#95): numa cópia da tag (`git worktree add --detach`),
  troque o `config.toml` pelo `supabase/config.jsonc` atual, copie de `supabase/.temp/` só
  `start-secrets` (sem `project-ref`, `linked-project.json` nem `*-version`, ver #99) e apague o `.env`
  do gerador, cujo `SUPABASE_PROJECT_ID` faz o CLI procurar o container do projeto hospedado. Então
  `supabase db reset` na cópia e `bun run db:seed` no repositório; no fim, `bun run smoke` volta o
  banco à `main`.
- **Depois de todo `supabase link`** (#99): o `link` grava em `supabase/.temp/` as versões de
  serviço do hospedado, e o `supabase start` as usa como tag de imagem. A do PostgREST
  (`v17.1`) não existe nos registries, e as outras tiram o stack das versões da CI. Com o stack
  parado: `rm -f supabase/.temp/*-version` (o `project-ref` fica, o vínculo também), depois
  `bun run db:start`. Visto funcionando em 2026-12-08: Auth v2.198.0, Storage v1.98.8, PostgREST
  v16.6 e Postgres 17.12.0.002, as mesmas imagens do `rls-gates`. Decisão no plano.
- **Config do Auth local só muda com reinício** (#72): o CLI lê o `.env.local` da raiz ao subir o
  stack, uma variável do shell vence o arquivo, e um container do Auth que já existe não pega
  config nova. Depois de mudar `supabase/config.jsonc` ou a `TURNSTILE_SECRET_KEY`: `bun run
  db:stop` e `bun run db:start`.

- **`localStorage` some no Vitest com Node 25+** (#134): o Node liga o próprio Web Storage por
  padrão desde a 25.0.0 ([globals](https://nodejs.org/api/globals.html#localstorage)); sem
  `--localstorage-file`, no Node 26 desta máquina, ele encobriu o do jsdom e `localStorage` veio
  `undefined`. A CI usa o Node 24 do runner e não vê o problema. Teste que usa storage injeta um em
  memória com `vi.stubGlobal` (ver `previewAuthStorage.test.ts`).
- **E2E que depende da data** (#141): fixar a semana na URL não basta, porque o calendário ainda
  segue a data do navegador (no celular, abre no dia de hoje se ele cai na semana; destaca hoje).
  Todo teste que abre uma semana fixa do calendário chama `fixTodayInSeededWeek` de
  `tests/e2e/session.ts` antes do `goto`.
- **Desfazer sonda sem perder edição** (#141): `git checkout <arquivo>` volta o arquivo inteiro ao
  último commit e apaga também a correção ainda não commitada. Desfaça só a linha da sonda, ou
  commite a correção antes da sonda.
- **Toast some em 4 s** (#48): o sonner fecha o toast sozinho, e um `toHaveCount(0)` sobre o
  texto dele passa só porque espera o toast sumir. Afirme o texto inteiro do toast com
  `toHaveText`, que mostra o texto recebido quando falha.
- **Server function que lança responde 200** (#130): o TanStack Start serializa o erro no corpo
  (`"c":"$TSR/Error"`) com status 200. Recusa se afirma pela mensagem no `reply.text` e pelo estado
  do banco, nunca pelo status.
- **Duas camadas atrás do `createBooking`** (#131): com o filtro de estúdio do handler removido, o
  banco ainda barra a escrita (o trigger `check_appointment_write` para o trainer, a FK da F-1 para o
  serviço) e a resposta vira "Booking failed". Por isso o teste afirma a mensagem de recusa do
  handler, e a sonda das asserções de banco desliga as duas camadas (volta com `bun run smoke`).
- **UPDATE também passa pela policy de SELECT** (#132): quando o UPDATE lê colunas (o `WHERE` do
  PostgREST lê), a linha nova precisa passar pela policy de SELECT
  ([PostgreSQL 17, tabela 298, nota a](https://www.postgresql.org/docs/17/sql-createpolicy.html)).
  Por isso o trainer não troca `trainer_id` nem `studio_id` mesmo com o trigger e o `WITH CHECK` do
  UPDATE desligados; a sonda precisa abrir também a de SELECT.
- **Clique antes da hidratação** (M6): em `/auth`, que o servidor renderiza, o Playwright
  preenche e clica antes de o React ligar o formulário, e o envio nativo recarrega a página
  (URL `/auth?`, campos vazios). Use `waitForHydratedForm` de `tests/e2e/session.ts`.
- **Chromium herda a localidade da máquina** (pt-BR aqui): o `playwright.config.ts` fixa
  `en-US` e `UTC`.
- **Playwright no Node, não no Bun** (M6): `bun run test:e2e` roda o `playwright test` pelo
  shebang, no Node (26 aqui; no CI, o 24 da imagem `ubuntu-latest`, hoje Ubuntu 26.04).

- **`address already in use` numa porta do stack** (#74): uma conexão de saída que recebeu a porta
  como porta de origem efêmera basta para o `supabase start` falhar (a sonda do PR reproduziu). No
  CI a faixa 54320-54329 fica reservada; numa máquina Linux de desenvolvimento, o mesmo `sysctl`.

- **TODO do pgTAP não reprova quando passa** (M3b): o `supabase test db` dá `Result: PASS` e só
  lista `TODO passed` no resumo. Um KI em pgTAP precisa de mecanismo estrito antes de entrar
  (plano, "Falha conhecida (KI) em cada camada").
- **Teste pgTAP com ataques de vários atores:** recrie o alvo entre um ator e outro, senão o que
  passou para um reprova o seguinte com a mensagem errada (M3b).
- **Senha do seed com 15 caracteres ou mais** (F-9, M5b-3): o Auth local recusa as mais curtas,
  também no `admin.createUser` do seed; o `smoke` falha com `weak_password`. Mudança no `auth`
  do `config.jsonc` só vale depois de `supabase stop` e `start`.
- **Usuário com senha anterior à política:** o `admin.createUser` com `password_hash` (bcrypt do
  `extensions.crypt` no banco local) pula a checagem de força; foi assim que se viu o login dele
  devolver sessão com `weak_password` (M5b-3).
- **`ssl-enforcement` e `network-restrictions` exigem `--experimental` no CLI 3.4.0:** sem o
  flag, o binário responde `ExperimentalRequiredError` (observado na M5b-2); o `--help` não diz.
- **O stack local não aplica `db.ssl_enforcement` nem `db.network_restrictions`:** com os dois
  ligados, o Postgres local seguiu com `ssl` off e o `bun run smoke` passou (M5b-2). A prova do
  remoto são as sondas da M5b-12, no relatório.
- **SMTP do hospedado fica fora do `config.jsonc`** (M5b-5): ligado ali, o Auth local manda
  pelo Resend em vez do Mailpit (código do CLI 3.4.0, `gotrue.service.ts`). A intenção fica em
  `supabase/hosted/auth-config.json`, sem `smtp_pass`; a [#87](https://github.com/brunoccalmeida/supabase-app-hardening/issues/87) não aplica enquanto o
  remetente for `example.com`, porque o Resend só envia de domínio verificado.
- **Nunca `config push` do `config.jsonc` inteiro:** o `config diff` da M5b-12 mostrou que ele
  desligaria a confirmação de e-mail e o TOTP do remoto e trocaria Site URL e Redirect URLs. Para o
  remoto, comandos específicos; Auth pelo painel.
- **Migration nova no remoto exige liberar o endereço:** com as Network Restrictions aplicadas, o
  próprio CLI recebe `EADDRNOTALLOWED`. Procedimento (testado na M5b-12) no F-4 do relatório:
  `--append` do `/32`, esperar `applied` (passa por `stored`), push, `update` sem endereço, esperar
  `applied`. O remoto precisa estar restaurado antes.
- **CLI no remoto, modo agente:** `db query --remote` exige `--read-only` (ou `--yes` com
  consentimento); mutações (`db push`, `*-enforcement update`) exigem `--yes`. O CLI entra por um
  papel de login temporário, sem a senha do banco. `projects list -o json` sai formatado (com
  espaço depois de `:`): `grep` por `"status":"X"` não acha.
- **Erro de conexão mostra o IP de quem conecta** (pooler: IPv4; `pg_hba` do host direto: IPv6): ocultar antes de publicar.
- **IPv6: o Windows tem, o container Docker não.** Host direto (só AAAA) se testa do Windows, com o `Bun.SQL` (`sslmode` na URL); `curl -6 https://supabase.com` falha por falta de AAAA do site, não da rede. Endereço não liberado no host direto dá timeout, sem resposta.
- **Chave de teste do Turnstile aceita qualquer token** (observado com `curl`: `forged.token` deu
  `success: true`); o pesquisador tinha relatado o contrário, por um resumo da página. Recusa de
  token só se prova com o `fetch` simulado.
- **Agendamento online cria ficha com o e-mail digitado** (F-6, M5b-4), inclusive e-mails de
  clientes do seed: a limpeza dos testes apaga as fichas `source = 'online'`, não só as do
  `TEST_DOMAIN`. Para ver a UI de owner no navegador sem o `.env.local`, defina uma senha
  temporária pelo admin API do stack local e rode `bun run smoke` depois.
- **Limite por visitante dura uma hora no banco:** teste e uso manual do app no mesmo IP gastam a cota;
  nos testes, `newVisitorIp()`; no navegador local (IP `::1`), `bun run smoke` zera.
- **Plugin de projeto em outro clone ou máquina:** o `enabledPlugins` commitado liga o plugin, mas
  não o baixa; em cada clone, depois de confiar na pasta, rode
  `claude plugin install supabase-audit@brunoccalmeida-plugins --scope project` (e o mesmo para o
  `mission`) ([Choose an install scope](https://code.claude.com/docs/en/discover-plugins.md#choose-an-install-scope);
  [plugin não instalado](https://code.claude.com/docs/en/plugins/loading.md#enabled-in-project-settings-but-not-installed)).
- **Backup de sonda fora do `$TMP`:** na M5a-1 um `cp` para o `$TMP` deixou a mutação no arquivo
  (não versionado); use um caminho absoluto do scratchpad e confira com `grep` depois de desfazer.
- **Migration de branch rebaseada fica fora de ordem:** o CLI aplica as migrations pela ordem do
  timestamp, e no 3.4.0 um arquivo anterior à última aplicada faz o `db push` recusar e pedir
  `--include-all` (`ERR_MISSING_REMOTE` em `apps/cli/src/command-internal/migration-pending.ts`, tag
  `v3.4.0`). O job `migration-order` barra isso no PR ([#50](https://github.com/brunoccalmeida/supabase-app-hardening/issues/50)):
  depois do rebase, renomeie a da branch para um timestamp novo (só se ela nunca foi aplicada no remoto).
- **Vitest pelo Git Bash quebra o `vi.mock`** de `booking-guard.server.test.ts` (5 de 10 falharam
  com o caminho `/c/...`); pelo PowerShell ou `bun run test` passa. Sondas de mutação: rodar pelo PowerShell.
- **`APP_URL=http://localhost:8080` e `MAILPIT_URL=http://127.0.0.1:54324` no `.env.local`** (O-4,
  M5b-11): sem eles o `globalSetup` da suíte de isolamento recusa começar, e o convite falha. O `config.jsonc` libera só `http://localhost:8080/set-password`;
  outra porta no dev cai no `site_url`.
- **Outro stack local nas portas 5432x:** o `supabase start` falha com `port is already allocated`,
  e a suíte roda **contra o outro projeto** se as chaves locais coincidem (M5b-11, [#85](https://github.com/brunoccalmeida/supabase-app-hardening/issues/85)).
  `docker ps` antes; pare o outro com `supabase stop --project-id <id>` (guarda os dados).
- **Stack deixado de pé volta sozinho:** os containers do CLI 3.4.0 têm restart policy
  `unless-stopped` (o `edge_runtime`, `no`); ao terminar, `bun run db:stop` (remove os containers,
  guarda os volumes). Para ver dados sem o Studio: `docker exec` com `psql` ("Leitura do catálogo local", abaixo) ou o
  Studio ligado só na sessão, sem commitar ([#155](https://github.com/brunoccalmeida/supabase-app-hardening/issues/155)).
- **Pipe esconde o código de saída:** `cmd | tail` devolve o do `tail`; na M5b-11 um `db:start`
  falho seguiu como sucesso. Comando que decide o próximo passo vai sem pipe (saída num arquivo).
- **Comandos Git encadeados com `&&`, nunca `;`:** na M4 um `git revert -q` inválido seguido
  de `; git commit --amend` reescreveu a mensagem do commit da sonda em vez de revertê-lo.
- **Citação de documentação pelo texto bruto:** o WebFetch (e o pesquisador) devolve um resumo
  feito por modelo, e não o texto original. Na [#69](https://github.com/brunoccalmeida/supabase-app-hardening/issues/69), a frase "a new instance is created"
  da página de upgrade, citada desde a M2a como se fosse sobre a restauração, era do processo de
  upgrade. Antes de citar, leia o `.md` da página (`curl -sL <url>.md`) ou o fonte no GitHub (o
  OWASP Risk Rating está em `OWASP/www-community`, `pages/OWASP_Risk_Rating_Methodology.md`).
  A `project-pausing` redireciona para a `free-project-pausing`.
- **Fontes antes de interpretar:** na M2a, três interpretações saíram antes da fonte e
  precisaram de nova pesquisa. Ordem: fatos, depois fontes, depois classificação.
- **Backup do remoto** (`~/Downloads/db_cluster-28-11-2026@00-53-55.backup.gz`, sha256
  `98aa7667…1c624c4`) fica fora do Git: o histórico de migrations dele grava o e-mail da conta.
- **Advisor local ≠ advisor do painel:** o CLI 3.4.0 não acusa o lint 0029 que o remoto acusa
  (anotado na [#26](https://github.com/brunoccalmeida/supabase-app-hardening/issues/26)).
- **Projeto Free restaurado volta a pausar por inatividade** (cerca de uma semana sem uso,
  segundo a página de pausa do Supabase). Leituras no remoto acabaram na M2c; restaurar de novo só com motivo registrado no plano.
- **SQL Editor do painel:** rascunho não salvo bloqueia a navegação ("Leave site?"); a grade de
  resultados é virtualizada, role para ler todas as linhas.

- **`.env` fora do Git desde a M5b-10** (O-3): segredo e valores locais só em `.env.local`.
  O commit `9fb9e61b` do gerador segue no histórico com as 2 publishable keys, triadas no
  `.gitleaksignore`; sem essas entradas o secret-scan reprova (sonda da M5b-10), porque lê
  todo o histórico do `HEAD`.
- **Containers com a ref remota depois do pull da M5b-10:** numa cópia de trabalho antiga, o pull
  apaga o `.env` (era versionado e sem alteração), mas os containers e volumes criados com o
  `SUPABASE_PROJECT_ID` dele (`supabase_db_ozldnnpzmhdlapbizawc`) ficam, e um `stop` comum já
  mira o `project_id` do `config.jsonc`. Remova-os com
  `bun x supabase stop --project-id ozldnnpzmhdlapbizawc --no-backup` (flag do `stop --help` do
  CLI 3.4.0); depois `bun run db:start` e `bun run smoke`. Um `.env` que sobrar na raiz,
  ignorado agora, ainda manda no CLI e no Vite. Num clone limpo os nomes vêm do `project_id` do
  `config.jsonc` (`supabase_db_supabase-app-hardening`, visto na M5b-10). Nunca rode `db reset --remote`.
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
- **O bun do winget não traz `bunx`**, só o `bun.exe`; use `bun x --no-install <ferramenta>` ou
  `node_modules/.bin/<ferramenta>`.
- **O hook de download (#151) lê o texto do comando:** um `echo`, um `grep` ou uma mensagem de
  commit que cite uma chamada barrada (`npx <pacote>`, `bun x <pacote>@<versão>`) também é barrado;
  mande a mensagem por arquivo (`git commit -F`, `gh pr create --body-file`) e busque com o Grep.
- **O agente não lê nem grava `.env*`** (regra de permissão), nem o `.env.local`: o dono cria
  esse arquivo pelo modelo do README. Para rodar algo com outras variáveis, passe-as pelo
  shell, que vence o `.env.local` no bun e no Vite.
- **Server function por HTTP** (M2b; base para os testes da M3): no `bun run dev`, `POST`/`GET`
  em `/_serverFn/<id>`, com `id` = base64url de `{"file":"/src/lib/<arquivo>?tss-serverfn-split","export":"<nome>_createServerFn_handler"}`,
  corpo `toJSONAsync({ data })` do `seroval`, header `x-tsr-serverFn: true` e `Origin` do app
  (sem `Origin`, o CSRF responde 403). E-mails do stack local no Mailpit (`127.0.0.1:54324`).
- **Servidor de dev recém-iniciado recusa o ID do `inviteTrainer`** até o navegador carregar o
  `team.functions.ts` (M3c); o `globalSetup` carrega os módulos antes. Chamada direta a um
  `bun run dev` novo precisa do mesmo passo.
- **Python no Windows grava CRLF** em modo texto: use `newline=""` ou rode o Prettier depois.
- **Seed só em banco recém-resetado:** rodar de novo sem reset falha ("already exists"); use
  `bun run smoke`, que reseta, semeia e confere.
- **Volume do banco sobrevive ao `supabase stop`:** para provar um banco novo, `supabase stop
  --no-backup` antes do `start`.
- **README (completo desde a M7):** a tabela Before/After, o mapeamento para o briefing e a comparação com o scanner só dizem o que o relatório e os testes provam; cada correção nova acrescenta a sua linha e revê as ressalvas "Still open" das outras seções do README. Todo item do scanner tem veredito desde a [#54](https://github.com/brunoccalmeida/supabase-app-hardening/issues/54) (lista da equipe: O-7).
- **Status de achado em vários lugares** (#79, #108): a lista completa e o passo de releitura estão em `.claude/rules/finding-status.md`; o `finding-caveats.test.ts` pega ressalva ou status ausente, não ressalva incompleta.
- **Sonda de mutação contamina entre testes:** com a RLS desligada, o delete de um teste apaga o
  que o seguinte confere (cascata do estúdio, vínculo do trainer). Rode a sonda por ator
  (`-t "owner A"`, sem `--` depois de `bun run test:isolation`), cada vez num banco recém-semeado.
- **`supabase test db` roda como `postgres`** (observado com `diag(current_user)`, M5b-8), o mesmo
  papel das migrations: por isso a tabela que o teste da O-1 cria na transação mostra os default
  privileges certos. Teste pgTAP que muda de papel (`set role`) volta antes de criar objetos.
- **Leitura do catálogo local:** `docker exec supabase_db_supabase-app-hardening psql -U postgres -At -c "…"`
  (com um `.env` antigo na raiz, o nome leva a ref remota, ver acima); serve para conferir OID, ACL e `pg_policies` (M5b-7).
- **`jq` não está instalado** no Git Bash local; use Python (`python -I`) para JSON.
- **Antes do primeiro `supabase link`** (nem a M1a nem a M1b o usam): o dono redefine a senha do banco (Settings →
  Database) e a guarda no gerenciador de senhas.
- `core.autocrlf=true` na máquina, mas o `.gitattributes` (`eol=lf`) manda; o repositório
  guarda LF.
- **Índice de FK na ordem da FK** (M5b-6): o lint 0001 (`unindexed_foreign_keys`) só aceita
  índice cujas primeiras colunas sejam as da FK, na ordem; `(studio_id, client_id)` não cobre a
  FK `(client_id, studio_id)` (sonda local). O CI só roda `--type security`, então o lint de
  performance não reprova; confira com `db advisors --local --type all --level info`.

- **Pacotes TanStack Start/Router andam juntos** (#128): o `@tanstack/react-start` fixa a versão
  exata do `@tanstack/react-router`; o par certo está em `npm view @tanstack/react-start@<v>
  dependencies`. Com versões desencontradas, o `bun.lock` guarda duas cópias do router.

- **CSP (#154):** recurso externo novo (script, fonte, API) só carrega depois de entrar na lista do
  `src/lib/security-headers.ts`; biblioteca que injeta `<style>` precisa do nonce (`get-nonce`) ou de
  hash. Atualização da `sonner` que muda o CSS reprova o `f10-security-headers.spec.ts`, com o bloqueio
  na mensagem: recalcule o hash.
- **Windows reserva as portas do stack** (#154, 2026-12-17): containers de pé sem porta publicada e
  "No running Docker container publishes port 54321". `netsh interface ipv4 show excludedportrange
  protocol=tcp` mostrava 54270 a 54369. O dono reservou 54320 a 54329 (`add excludedportrange …
  store=persistent`, com o `winnat` parado, terminal de administrador); depois, `db:stop` e `db:start`.
- **Ferramenta de teste roda pelo script do `package.json`** (`bun run test`, `test:e2e`, `dev`), não
  por `bun x --no-install` (#154): por ele, o Vitest mostrou a raiz como `c:/` em vez de `C:/` e
  ignorou um `vi.mock` (os testes passaram pelo motivo errado), o Playwright disse "did not expect
  test() to be called here" e o Vite respondeu 404. A grafia da pasta como causa comum é inferência.
- **Git Bash converte `/auth` em caminho do Windows** (#154): `-g "/auth …"` no Playwright não acha
  teste nenhum; tire a barra e confira quantos rodaram.

## Pistas para as próximas missões

- O `supabase/config.jsonc` é nosso (M1a), não do gerador: nunca é evidência da configuração
  do cliente. No remoto, "Confirm email" está ligado; no local, desligado.
- App renomeado para "Studio Session Manager" na M5a-3 (O-6); o histórico até `generated-baseline` e o `docs/GENERATION.md` mantêm "Studiobook", o nome que o gerador deu.
- Scanner do gerador: acusou o F-5 (convite), o F-6 (agendamento em nome de cliente) e o
  `redirectTo` (O-4); não acusou isolamento entre estúdios (F-1) nem a plataforma (F-3, F-4)
  (comparação completa no README, "Compared with the builder's own scanner"). O próprio gerador admitiu a falta de proteção contra agendamentos
  falsos (F-8).
- Ordem das correções: a do resumo executivo do relatório; o SMTP próprio (O-5) só depois da
  correção do F-5, porque o torna alcançável no remoto.
