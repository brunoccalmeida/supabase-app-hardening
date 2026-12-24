<!-- LTeX: language=pt-BR -->

# Plano inicial: supabase-app-hardening

> Plano oficial do projeto. Substitui o starter (gerado no claude.ai, hoje obsoleto em
> `docs/historico/project_scope.txt`), incorporando as avaliações de 2026-11-24 e 2026-11-25.
> Mudanças de rumo entram em "Registro de decisões".
>
> **Prazo do MVP: 2026-12-09** (2 semanas a partir de 2026-11-25). Ver "Marco citável" e
> "Regra de corte" em Missões.

## Objetivo

Repositório de portfólio que simula um serviço real de cliente: revisar a configuração de
segurança de um app gerado por IA (Lovable + Supabase) antes do lançamento, achar falhas de
segurança e de isolamento de dados entre empresas, documentar com evidência, travar com testes
e CI, e corrigir.

**Enquadramento (2026-11-25):** a vitrine (título do README, *At a Glance*) apresenta o projeto
como **pre-launch review of an AI-built app**, com o Supabase como o caso estudado. A demanda
por "revisar código escrito por IA" é maior que a de auditoria Supabase pura. O escopo real
continua sendo a configuração do Supabase (RLS, auth, chaves), e o README declara isso
explicitamente ("What this review does not cover", já na M5a) para não prometer mais do que entrega.

**Meta de negócio:** conseguir o primeiro contrato no Upwork. O repositório precisa convencer
um cliente que olha por ~2 minutos: **problema → prova → correção**.

Vagas-alvo (exemplos reais vistos em 2026-11): "2-hour security review of a Supabase app"
(Lovable, várias empresas no mesmo banco separadas por RLS), "Supabase security review: row-level
security, auth and functions", "Supabase / PostgreSQL RLS Security Expert — Independent Code Review".

## Cliente simulado

- SaaS multiempresa de agendamento para pequenos negócios de serviço (estúdios de personal
  trainer ou salões). Várias empresas no mesmo banco, separadas por RLS.
- Sem pagamento, cobrança ou nada financeiro, nem nos dados fictícios.
- Os prompts de "dono de negócio" pedem funcionalidades realistas que costumam quebrar RLS,
  **sem pedir segurança**:
  - página pública de agendamento (cliente final agenda sem login: anon insere, mas não lê
    agendamentos alheios);
  - convite de funcionário;
  - papéis dono × funcionário (funcionário vê só a própria agenda).
- **Nunca plantar falhas.** Se o app vier com poucos achados, o relatório diz isso com honestidade.

### Geração do app

- **Opção A (preferida):** Lovable, sincronizado com o GitHub.
- **Opção B:** agente de código, um único prompt de dono de negócio, sem revisão.
- **Regra:** todo commit até a tag `generated-baseline` é o app exatamente como saiu do
  gerador. Prompts, data e versão vão em `docs/GENERATION.md` (depois da tag). Os
  arquivos de planejamento entraram depois da tag, na M0b (2026-11-27, horário local).

## Conferências pendentes (antes/durante a Missão 0)

Cada item vira uma linha em `docs/GENERATION.md` com a evidência (print, link, versão).

- [x] Lovable Free sincroniza com o GitHub: sim, botão "Sync my code" visível no plano Free
      (2026-11-24). Confirmar na prática ao conectar.
- [x] Backend: **projeto Supabase próprio** (decidido 2026-11-24). Migrations ficam em
      `supabase/migrations` nos dois backends (<https://docs.lovable.dev/integrations/git-sync-overview>).
      O Lovable **não executa** migrations que chegam pelo Git: correções são aplicadas por nós
      com o Supabase CLI. Lovable Cloud vem ligado por padrão e não converte automaticamente:
      **conectar o Supabase antes do 1º prompt.**
- [x] Scan próprio do Lovable: existe, com "automatic checks" e "advanced checks" (os nomes
      "Quick/Deep" não aparecem na doc em 2026-11-27). Rodar é grátis; o fix pela visão Security
      tem 10 grátis/dia e depois gasta créditos. Não está documentado se o Free roda os advanced
      (<https://docs.lovable.dev/features/security>). **Decidido (2026-11-25): é a linha de
      base.** Rodar os dois logo após a geração e registrar data, versão e print no
      `GENERATION.md`. **Não aplicar nenhuma correção sugerida pelo scanner** antes da tag
      `generated-baseline`. O scanner só sugere, exceto o auto-fix opcional (ver abaixo).
- [x] Prompts de "dono de negócio" escritos e revisados **antes** de gastar créditos
      (página pública, convite, papéis; sem pedir segurança). Revisados pelo usuário e por
      agente independente e enviados em 2026-11-27 (`docs/GENERATION.md`).
- [x] Ordem de conexão (2026-11-27): o Supabase próprio é escolhido no seletor "Databases" da
      caixa de prompt, **antes do 1º prompt**, porque a troca de backend não é automática
      (<https://docs.lovable.dev/integrations/supabase>). Para o GitHub a ordem deixou de ser
      crítica com a tag `generated-baseline`; a doc não diz se um projeto vazio pode ser conectado.
- [x] Commits do sync (2026-11-27): autor `lovable-dev[bot]`, coautorados por quem disparou
      (<https://docs.lovable.dev/integrations/github>). Não está documentado se é um commit por
      prompt, por isso a invariante virou a tag `generated-baseline` (Registro de decisões).
      Observado (2026-11-28): 9 commits, de 3 autores do gerador: `gpt-engineer-app[bot]` (os
      commits dos prompts), `lovable-dev[bot]` (README ao conectar) e `Lovable
      <noreply@lovable.dev>` (template); vários commits por prompt.
- [x] Congelar (2026-11-27): desconectar o GitHub logo após a tag. O sync para, o repo continua
      com o histórico, e reconectar criaria **outro** repo. Com a `main` protegida, o Lovable
      enviaria para a branch `lovable-sync`, sem conflito com o ruleset
      (<https://docs.lovable.dev/integrations/github>).
- [x] Visibilidade e limites (2026-11-27): o repo nasce **privado** em todo plano, e renomear
      mantém o sync. O Supabase Free permite 2 projetos ativos (pausados não contam) e pausa
      após 7 dias sem atividade, com restauração pelo painel (<https://supabase.com/pricing>).
      Branching não está no Free, então o CI usa Supabase local.
- [x] Auto-fix do Lovable **desligado** antes do 1º prompt (workspace em "Projeto
      selecionado"; no projeto, conferido desligado após o prompt 1) (a doc não diz o estado padrão;
      <https://docs.lovable.dev/features/security>). Não pedir "revisão de segurança" no chat
      do Lovable: gasta créditos e pode alterar o código.
- [x] Nome do repositório (2026-11-28): o Lovable criou `studio-session-manager`, renomeado
      para `supabase-app-hardening` antes de qualquer referência ao nome (o GitHub redireciona
      Git e web, não redireciona sites do Pages nem actions;
      <https://docs.github.com/en/repositories/creating-and-managing-repositories/renaming-a-repository>).
      Arquivos desta pasta trazidos com `git init` + `remote add` + `fetch` + `checkout`.
- [x] Créditos do Lovable Free: 5/dia, máx. 30/mês. A geração usou 14,80 créditos num dia.
- [x] Supabase CLI: versão atual estável a fixar no CI. **Resolvido na M1a ([#15]):** 3.4.0
      fixado no `package.json`, config em `supabase/config.jsonc`. Em 2026-11-25 a mais recente é a
      **v3.4.0** (2026-11-24; <https://github.com/supabase/cli/releases/tag/v3.4.0>), em que
      `supabase init` gera `config.jsonc` em vez de `config.toml`. O Lovable gerou um
      `config.toml` só com o `project_id`, e a versão fixada usa o `config.jsonc`.
- [x] `supabase db advisors`: flags na versão fixada (`--help`), níveis aceitos por `--fail-on`
      (`warn` × `warning`) e saída 0 sem a flag. A M2a roda e confere os lints da 3.4.0; a M4
      prova o `--fail-on` com sonda RED. **Resolvido na M4 ([#26]):** ver o Registro de decisões.

**Bloqueiam a geração** (resolver antes do 1º prompt): revisão dos prompts e auto-fix
desligado. As demais podem esperar a missão que as usa.

### Roteiro da geração (executado em 2026-11-27/28; conta e créditos do usuário)

1. Supabase: confirmar que há vaga para um projeto ativo (máx. 2) e criar o projeto do app.
2. Lovable: vincular a organização Supabase ao workspace; conferir que o auto-fix está
   desligado (print).
3. Novo projeto: escolher o Supabase próprio no seletor "Databases" e enviar o prompt 1 do
   `docs/GENERATION.md`, palavra por palavra.
4. Conectar o GitHub (repo privado; renomear para `supabase-app-hardening` se vier outro nome).
   Só é possível depois do prompt 1, que cria o projeto do Lovable.
5. Prompts 2 e 3. Aprovar as migrations que o Lovable pedir e anotar cada uma. Pergunta de
   esclarecimento do Lovable: anotar pergunta e resposta.
6. Rodar os automatic checks e os advanced checks, registrar data, achados e print, **sem
   aplicar nenhum fix**.
7. Desconectar o GitHub (e o Supabase) no Lovable e revogar os acessos dele; **depois**, no
   clone, `git tag -a generated-baseline` no último commit do bot e push da tag. Nessa ordem
   nenhum sync pode chegar depois da tag.
8. Trazer os arquivos desta pasta para o clone (`git init` + `remote add` + `fetch` +
   `checkout`) e seguir a Parte B da M0 numa branch.

Adiadas para a Missão 3b (P1), junto com o pgTAP:

- [x] basejump test helpers: **não usados** (M3b, [#91]; Registro de decisões).
- [x] pgTAP: `todo_start()` / `todo_end()` confirmados; TODO que passa **não reprova** a execução
      (M3b, [#91]; Registro de decisões).

## Ferramentas

- Supabase CLI (`supabase start`; `supabase test db` só a partir da M3b), versão fixada no CI.
- pgTAP com `set local role` e `request.jwt.claim.sub`, sem basejump (M3b, [#91]).
- supabase-js nos testes TypeScript, rodando no **Vitest** (projeto `isolation`,
  `bun run test:isolation`), atacando pela API com a publishable key e os usuários do seed;
  decidido na M3a (Registro de decisões).
  Update/delete bloqueado por RLS pode responder 200 com 0 linhas: **sempre conferir o estado
  do banco, nunca só o status HTTP.**
- `supabase db advisors --type security --fail-on <nível>`.
- Playwright E2E (P1). gitleaks e zizmor entraram na M0c-a, com o núcleo do template.
- Harness do agente (já instalado em 2026-11-25): `AGENTS.md` + `CLAUDE.md` no formato do
  `doc-intake-pipeline`, plugin `mission` de `brunoccalmeida/automation-template` (skills
  `close-mission`/`ship-pr`, agentes `researcher`/`reviewer`), skills `supabase-docs` e
  `github-docs`. Tabela de contratos e `REVIEW.md` entraram na M0c; a stack é bun, então não
  há `pnpm-docs`.
- O `knownIssue()` do `brunoccalmeida/playwright-nextjs-e2e-ci` virou, na M3a, um helper
  próprio sobre o `test.fails` do Vitest (`tests/isolation/known-issue.ts`). CI, audit, secret-scan, `ci-passed` e Dependabot vieram do núcleo do template (M0c-a) e da
  M0c-b, não de cópia à mão.

### Falha conhecida (KI) em cada camada

| Camada | Mecanismo | Quando o bug é corrigido |
|---|---|---|
| TypeScript (supabase-js) | `knownIssue('KI-x', …)`, sobre o `test.fails` do Vitest | o teste passa → o runner acusa → remover o marcador no PR da correção |
| pgTAP (P1, M3b) | `todo_start('KI-x')` … `todo_end()` | aparece "TODO passed" no resumo, **sem reprovar** (medido na M3b, [#91]) → remover o bloco TODO no PR da correção; mecanismo estrito a decidir no primeiro KI em pgTAP |

## Missões

### MVP (P0): o mínimo para citar o projeto em proposta

**Prazo: 2026-12-09.** Protege o tempo das propostas das linhas B e C.

**Marco citável** (o repo já pode ir em proposta): M0 + M1 + M2 + 2–3 testes TS da M3 que
falham no app original. Isso já mostra **problema → prova**. M4 e M5a completam o
**→ correção**, mas não travam o uso do repo em propostas.

**Regra de corte:** se em 2026-12-09 o MVP não estiver completo, o que faltar de M4/M5a vira P1
e o repo segue sendo citado a partir do marco citável. O prazo não é esticado.

Estado: M0 e M1 concluídas. As missões do MVP que faltam estão no milestone "MVP" do GitHub,
com data de 2026-12-09, e cada uma tem issue própria: M2 [#21] (sub-issues M2a [#22], M2b
[#23], M2c [#24]), M3 [#25], M4 [#26], M5a [#27].

0. **Fundação enxuta (concluída).** Gerar o app, tag `generated-baseline` (app intacto), `docs/GENERATION.md`, regras, CI
   (audit, secret-scan, `ci-passed`), `check` e ruleset exigindo `ci-passed`; o CI veio do
   núcleo do template, não do repo anterior, e a stack é bun, não pnpm (ver a M0c). Dividida em 2026-11-27: **M0b** proveniência (issue #1) e **M0c** portões
   (issue #2). A M0c foi dividida de novo no mesmo dia: **M0c-a** adota o
   núcleo do automation-template (issue #4), em vez de copiar o CI à mão, e **M0c-b** traz os
   portões da stack, que é bun, não pnpm (issue #5).
1. **Ambiente local (concluída).** `supabase init/start`, migrations vindas do app, seed determinístico:
   2 empresas × 2 usuários (dono e funcionário) criados pela Auth local, agendamentos em cada
   empresa. README "rodar localmente em ~10 min". Dividida em 2026-11-27: **M1a** stack
   local (issue [#15]) e **M1b** seed e README (issue [#16]).
   **Lembrar o usuário antes do primeiro `supabase link`** (nenhuma das duas o usa, porque as
   migrations estão no repositório): redefinir a senha do banco do projeto
   `supabase-app-hardening` (Settings → Database) e guardá-la no gerenciador de senhas. A senha
   da criação foi gerada pelo formulário e não foi copiada por ninguém.
2. **Auditoria (coração do MVP).** Saída: `docs/AUDIT_REPORT.md` (EN), no formato do
   capítulo de relatório do OWASP WSTG, com severidade pela OWASP Risk Rating (ver o registro
   de decisões, #20). Sem corrigir ainda. Dividida em três sub-issues, um PR cada, e cada PR
   acrescenta seções ao relatório:
   - **M2a, banco:** estrutura do relatório (escopo, limitações, método de severidade),
     Security Advisor local, schemas expostos, RLS por tabela e operação (inclusive o que a UI
     esconde do trainer mas a API aceita), `GRANT`s, views, funções `SECURITY DEFINER`, uso de
     `user_metadata` em policies. Tudo o que passa direto pela Data API.
   - **M2b, chaves e servidor:** `.env` versionado, a secret key no servidor
     (`client.server.ts`, `booking.server.ts`, `booking.functions.ts`, `team.functions.ts`,
     `auth-middleware.ts`, `auth-attacher.ts` e o middleware de CSRF e de auth em `start.ts`): o que cada server function aceita, devolve e confere de quem chama,
     inclusive o `redirectTo` do convite; chaves JWT legadas, que o Supabase descontinua no
     começo de 2027 (<https://supabase.com/docs/guides/getting-started/api-keys>); chaves no
     bundle do front; o token de sessão repassado por `postMessage` em `previewAuthStorage.ts`.
   - **M2c, Auth e abuso:** configuração da Auth (inclusive SMTP próprio), agendamentos falsos em volume pela página
     pública, Storage e Edge Functions (o repositório não tem nenhum dos dois; o relatório diz
     isso), o nome "Studiobook" contra a invariante 6. Fecha com o resumo executivo.
   O `supabase/config.jsonc` foi gerado por nós na M1a, então não é evidência da configuração
   do cliente: Auth, SMTP, allowlist de redirect, schemas expostos, chaves legadas, SSL
   enforcement e Network Restrictions do cliente só existem no projeto remoto, que está
   pausado. Restaurá-lo só para leitura ou registrar esses pontos nas limitações é decisão do
   dono no início da M2a, e vale para as três sub-issues.
   As "Project rules" do `AGENTS.md` do gerador (`git show generated-baseline:AGENTS.md`) são
   alegações conferidas na sub-issue da superfície a que cada uma se refere.
3. **Testes de isolamento (supabase-js).** Ataques pela API com a chave anon e com usuários
   reais do seed: para cada tabela e operação, o que um usuário da empresa A pode e não pode
   na B; anon não lê nada privado. Cada achado da Missão 2 vira teste KI (tabela acima).
   Depende do seed da M1 com login real: sem pgTAP, todo teste passa pela Auth.
   Runner decidido na M3a: Vitest (Registro de decisões). Dividida em M3a (matriz, F-1, F-2)
   e M3c (F-5 a F-8, pelas server functions).
4. **Portões de RLS no CI.** GitHub Actions com Supabase local: start → migrations → seed →
   testes TS → advisors com `--fail-on`. RED: desligar a RLS de uma tabela num commit de
   sonda, revertido no mesmo PR, e ver 2 portões falharem (TS, advisor). Decide como o advisor trata os hits que já são
   achados conhecidos, para o `ci-passed` não deixar a `main` vermelha até a M5. Escopo
   detalhado depois da M3.
5a. **Primeiro antes/depois.** Issue-mãe; as sub-issues, um PR cada, saem depois da M2.
   Corrigir os 1–2 achados mais graves (um PR cada), tabela
   Before/After e README mínimo em EN com *At a Glance* (enquadramento "pre-launch review of
   an AI-built app"), comparação com o scan do Lovable e uma seção curta
   "What this review does not cover". Quais achados corrigir sai da severidade da M2.

### P1

3b. **pgTAP.** Mesma matriz de isolamento da M3 testada dentro do banco (pgTAP; o basejump ficou de fora, ver o Registro de decisões),
   KI via `todo_start`/`todo_end`, `supabase test db` como 3º portão no CI (RED volta a ser
   3 portões). Camada que o Supabase recomenda para testar RLS; aqui é refinamento, não
   requisito para o cliente decidir.
5b. Demais correções, um PR por achado, em ordem de severidade.
6. E2E das jornadas críticas (cadastro/login, criar/cancelar agendamento, convite de
   funcionário, isolamento por URL direta), projeto mobile, axe.
7. Vitrine completa: README (só em inglês, ver o Registro de decisões, M7), "How this maps to a client brief",
   "What this review does not cover" expandido (a versão curta entra na M5a).
7b. ~~Ferramental extra: zizmor/workflow-audit, sondas RED para cada portão da Missão 0.~~
    Entrou na M0c-a (ver o registro de decisões, 2026-11-27).

### P2

8. ~~Camada de IA: revisão com agente (MCP do Supabase, `get_advisors`) comparada à manual.~~
   Feita na [#95] (ver o registro de decisões, 2026-12-08).

## Regras

- Linguagem honesta: "security review of the Supabase configuration (RLS, auth, keys)",
  nunca "penetration test".
- Uma missão por chat, um PR aberto por vez, fechar com `/mission:close-mission`
  (regras completas em [AGENTS.md](../AGENTS.md)).
- Não mexer em outros repositórios em paralelo, exceto Dependabot.
- Nenhuma menção a empregador, nomes reais de empresas ou domínios financeiros.
- Toda versão de ferramenta e flag é conferida na doc oficial da versão usada, nunca de memória.

## Registro de decisões

- **2026-11-24:** o starter do claude.ai foi avaliado. Decidido: M0 enxuta (zizmor e sondas de
  cada portão viram P1); correção dos achados críticos + README mínimo entram no MVP (M5a);
  KI no pgTAP via TODO, no TypeScript via `test.fail` do Playwright; prompts incluem página
  pública, convite e papéis; nunca plantar falhas.
- **2026-11-24:** backend em projeto Supabase próprio (acesso total ao painel, `supabase link`
  e advisors no banco real; é o cenário das vagas). Repo se chama `supabase-app-hardening`.
- **2026-11-25:** revisão com a IA gerente de carreira. Decidido:
  - pgTAP e basejump saem do MVP e viram a M3b (P1). O MVP prova o isolamento só com
    supabase-js no runner do Playwright (ponta a ponta, ferramenta já dominada) + advisor no
    CI; o RED da M4 passa a 2 portões. Motivo: o MVP acumulava tecnologias novas demais
    para um portfólio que precisa sair rápido.
  - Prazo do MVP: 2026-12-09, com marco citável (M0–M2 + 2–3 testes TS) e regra de corte
    (o que faltar vira P1; o prazo não é esticado). Motivo: proteger as linhas B e C, que
    vêm primeiro no plano de carreira.
  - Scan do Lovable (Quick e Deep) é a linha de base, registrada no `GENERATION.md`, sem
    aplicar nenhuma correção do scanner antes do 1º commit. Motivo: a comparação "revisão ×
    scanner nativo" é conteúdo honesto mesmo se o app vier com poucos achados.
  - Enquadramento da vitrine: "pre-launch review of an AI-built app", Supabase como caso
    estudado, com "What this review does not cover" curto já na M5a para evitar overclaim.
  - `project_scope.txt` movido para `docs/historico/` como obsoleto.
- **2026-11-25:** harness instalado antes da geração do app. A fonte deixa de ser o
  `playwright-nextjs-e2e-ci` (cópia à mão) e passa a ser o plugin `mission` + o formato
  `AGENTS.md` do `doc-intake-pipeline`, o mais recente. Contratos `check`/`test` e
  `REVIEW.md` ficam para a M0, porque dependem da stack gerada. Os arquivos do harness ficam
  fora do 1º commit (app intacto). Skill nova `supabase-docs`, porque o site do Supabase só
  mostra a versão mais recente.
- **2026-11-27:** pesquisa das conferências que bloqueavam a geração (fontes nos itens da
  seção "Conferências pendentes"). Decidido:
  - Invariante 2 redefinida: em vez de "o 1º commit é o app intacto", vale "todo commit do
    `lovable-dev[bot]` até a tag `generated-baseline` é o app intacto", e o Lovable é
    desconectado do GitHub logo depois da tag. Motivo: a doc do Lovable não garante um commit
    único do sync; a tag funciona com qualquer número de commits, é verificável por quem lê o
    repo e dispensa gastar créditos num teste descartável. Squash foi descartado porque troca o
    autor e apaga a prova de que o código veio do bot.
  - Cliente simulado: estúdio de personal trainer. Motivo: notas de cliente tendem a conter
    informação sensível (lesões), o que dá impacto concreto a um vazamento entre empresas sem
    tocar em domínio financeiro.
  - Três prompts (núcleo → equipe e papéis → página pública), na ordem em que um dono de
    negócio pediria. O custo no modo Build varia com a complexidade (exemplos da doc: 0,50 a
    2,00 créditos; <https://docs.lovable.dev/introduction/plans-and-credits>), então a geração
    pode levar 2 dias. Sem modo Plan (cobra 1 crédito só para planejar). Se os créditos
    acabarem, continuar no dia seguinte, sem encurtar prompt.
- **2026-11-27:** revisão independente dos prompts antes do envio (nada bloqueante; melhorias
  aceitas e listadas em `docs/generation/notas.txt`). No Prompt 2, o trainer vê só os próprios
  clientes (os que têm agendamento com ele), não todos os do estúdio. Motivo: notas de cliente
  têm dado de saúde, que é dado sensível (LGPD art. 5º, II), e o princípio da necessidade
  limita o tratamento ao mínimo necessário (LGPD art. 6º, III;
  <https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm>); least privilege
  (<https://csrc.nist.gov/glossary/term/least_privilege>). Custo aceito: cliente novo entra
  pelo dono ou pela página pública.
- **2026-11-28:** M0 Parte B dividida em M0b (proveniência: tag, layout do repo,
  `GENERATION.md`) e M0c (CI, contratos, `REVIEW.md`, ruleset). Motivo: PRs atômicos e
  contexto curto; a proveniência não depende do CI. Custo aceito: o PR da M0b é o único sem
  `ci-passed`, porque o portão ainda não existe.
  - Tag `generated-baseline` **anotada** (autor, data e mensagem), porque o git indica tags
    anotadas para marcos publicados e leves para rótulos temporários
    (<https://git-scm.com/docs/git-tag>).
  - Invariante 2 vale para todos os autores do gerador, não só o `lovable-dev[bot]` (ver a
    conferência "Commits do sync"): o critério é "até a tag", não o autor.
  - O `AGENTS.md` do gerador foi substituído pelo deste projeto, e o original fica na tag. Motivo:
    o bloco do Lovable proíbe editar `supabase/migrations/`, que é por onde vêm as correções, e
    as "Project rules" dele são alegações do gerador a conferir na M2, não regras nossas.
- **2026-11-27:** M0c dividida em M0c-a (núcleo do automation-template, [#4]) e M0c-b
  (portões da stack bun, [#5]). Decidido:
  - Substitui, na decisão de 2026-11-24, "zizmor e sondas de cada portão viram P1": os
    dois vêm com o núcleo do template, então entram na M0 sem custo extra.
  - Adotar o núcleo do automation-template v1.0.1 por `copier copy` (`pack=none`, com
    `.copier-answers.yml` para o `copier update`) em vez de escrever o CI à mão. Motivo: os
    portões já foram provados com sondas no template (ADRs 0011–0013), e DRY entre projetos.
  - Repositório público: ruleset em repositório privado no GitHub Free é recusado (`403`).
    Secret scanning e push protection ligados. Projeto Supabase ao vivo pausado até as
    correções, para não expor um backend com achados de RLS abertos; CI e testes usam o
    Supabase local.
  - E-mail pessoal do dono fica no histórico (tagger da `generated-baseline` e commits da
    #3): reescrever moveria a tag e quebraria a invariante 2. Daqui em diante, `noreply`.
  - Dois idiomas como exceção ao núcleo (interno pt-BR, publicado em inglês) e `.env`
    versionado pelo gerador como exceção até a M2, ambos no `CLAUDE.md`.
  - `.claude/settings.json` segue o do template, sem as deny rules a mais que este
    repositório tinha (push na `main`, `Edit(.env)`). Motivo: a ADR 0010 do template já as
    descartou, com teste: `Read(.env)` também bloqueia Edit e Write, e o ruleset barra o push
    na `main` no servidor, onde reescrever o comando não contorna. Custo aceito: entre o
    merge da M0c-a e o `/new-project`, nada local barra push na `main`.
  - Sonda do secret-scan feita localmente (mesmo binário e comando do CI), não no PR: um
    segredo falso commitado na branch só sairia com force push, e o scan varre todos os
    commits do PR.
- **2026-11-27:** portões da stack bun (M0c-b, [#5]). Decidido:
  - Prettier só em código e configuração: `*.md` fica de fora, porque é prosa quebrada à mão
    e o Prettier a refaz (os itens "5a."/"3b." deste plano viravam parágrafo). Também ficam
    de fora os arquivos do template que não são markdown (`.copier-answers.yml`,
    `.claude/settings.json`, `.github/ISSUE_TEMPLATE/1-mission.yml`, `.github/rulesets/`,
    `core-checks.yml`), para o `copier update` não dar conflito.
  - O código do gerador foi formatado num commit `style:` só de forma. O relatório cita
    código do gerador pela tag `generated-baseline`, não pela `main`.
  - A versão do bun fica fixada em `.bun-version`, lida pelo `oven-sh/setup-bun` com
    `bun-version-file`. Não fica no `packageManager`, porque nenhuma documentação oficial diz
    se o Dependabot o atualiza. O `.bun-version` também não é atualizado pelo Dependabot, e
    a troca de versão é manual.
  - Auditoria com `bun audit --prod --audit-level=high`, como pede a issue. O template usa o
    OSV-Scanner no pack `ts-playwright`, mas aqui o `bun audit` já é nativo da stack.
  - `eslint . --max-warnings 0`: no `recommended` do `react-hooks` 5.2.0, o `exhaustive-deps`
    é `warn`, e um warning que não reprova passa em silêncio. A regra
    `react-refresh/only-export-components` fica desligada só em `src/components/ui/`, porque
    os componentes shadcn exportam as variantes junto por desenho.
  - Os contratos ficam só no `CLAUDE.md`. As respostas `cmd_check`/`cmd_test` do
    `.copier-answers.yml` continuam vazias, porque o template v1.0.1 renderiza o `CLAUDE.md`
    uma vez (`_skip_if_exists`) e não o regrava no `copier update`.
- **2026-11-27:** o `CLAUDE.md` e o `AGENTS.md` só guardam o que vale em toda sessão, para
  todo agente, e não expira com uma missão (regra em `.claude/rules/always-loaded.md`; com
  `paths:`, ela carrega quando o agente usa Read, Write ou Edit num dos dois, não no início
  da sessão: <https://code.claude.com/docs/en/memory.md>). Motivo: os dois entram em todo pedido de todo
  chat; o que tem prazo curto ou serve a uma missão só custa contexto nas outras e envelhece
  sem ninguém ver. Regra própria, e não o `agent-rules.md` do template, porque aquele não se
  edita aqui e não cobre o `AGENTS.md`. Saíram: do `AGENTS.md`, o ponteiro "Como foi gerado:
  `docs/GENERATION.md`" (só serve a quem mexe na proveniência; este plano já aponta para ele),
  o contexto da revisão sobre o `AGENTS.md` do gerador (já está neste registro, 2026-11-28, e
  nas pistas da M2 do resumo) e
  o motivo de estado do "nunca no `.env`" (já está na exceção do `CLAUDE.md`); do `CLAUDE.md`,
  a menção ao secret-scan, que é portão e não precisa de regra. Ficou a exceção do `.env`,
  porque o `core.md` exige exceções no `CLAUDE.md`; ela diz qual PR a apaga.
- **2026-11-27 (M1a):** M1 dividida em M1a (stack local, sem código próprio) e M1b (seed com
  usuários reais da Auth, primeiro TypeScript nosso). Motivo: riscos diferentes (ambiente ×
  código), cada PR prova uma coisa, e a M2 já pode usar a stack.
  - Supabase CLI como devDependency, em versão exata (3.4.0), para local e CI usarem a mesma
    (<https://supabase.com/docs/guides/local-development/cli/getting-started>).
  - Config em `supabase/config.jsonc`, o formato que o `supabase init` da v3 gera; o
    `config.toml` do gerador só tinha o `project_id` (o `init --force` o remove:
    <https://supabase.com/docs/reference/cli/supabase-init>). O arquivo passa pelo Prettier
    como o resto do repositório.
  - `smoke` = `supabase db reset`: recria o banco e reaplica todas as migrations, e falha com
    a stack parada ou com uma migration quebrada. O `supabase start` não serve, porque com a
    stack de pé não reaplica nada. Ele apaga os dados locais, que o seed da M1b recria.
  - A "stack experimental" que o CLI oferece (`experimental.stack`) não foi adotada: é
    experimental, e o CLI pede para perguntar ao dono antes.
- **2026-11-28 (M1b):** seed em TypeScript (`scripts/seed/`), rodado pelo bun depois do
  `supabase db reset`, e não em `seed.sql`. Motivo: a linha em `auth.users` de um `seed.sql`
  não tem senha e não serve para login
  (<https://supabase.com/docs/guides/local-development/cli-workflows>).
  - Os dados seguem os caminhos do app: o dono logado grava estúdio, serviços, clientes e
    agendamentos sob a RLS, e o vínculo do trainer sai do mesmo insert com a secret key do
    `inviteTrainer`. Três desvios, cada um com motivo:
    - `auth.admin.createUser` com senha no lugar do `inviteUserByEmail`, que deixa o
      usuário sem senha até ele seguir o link do e-mail;
    - `slug` fixo (`studio-a`, `studio-b`) no insert do estúdio, que no app sai do default
      aleatório da coluna: sem ele, nem o dado nem a URL `/book/...` seriam determinísticos;
    - agendamentos `completed` e `cancelled` inseridos já com esse status. Pela UI, todo
      agendamento nasce `booked` e muda por update. O insert direto do dono é o mesmo que o
      trigger `check_appointment_write` aceita, e evita um passo a mais. A M3 não deve tomar
      esses dois como o caminho do app para chegar a esses estados.
  - IDs, e-mails e datas fixos em `scripts/seed/data.ts`, que a M3 importa. O seed só roda num
    banco recém-resetado e falha com mensagem clara se o usuário já existe; a repetição se
    prova com reset + seed duas vezes (dump idêntico, menos `created_at`/`updated_at`).
  - O seed recusa uma `SUPABASE_URL` que não seja local. Motivo: o `.env` versionado traz a
    URL e a publishable key do projeto remoto; sem `.env.local`, o seed iria para a nuvem.
  - Variáveis em `.env.local`, que o bun carrega depois do `.env` e com precedência sobre ele
    (<https://bun.com/docs/runtime/environment-variables>). Que elas chegam ao servidor do app
    sob `bun run dev` foi visto rodando (a doc não diz), não documentado.
  - `smoke` = reset + seed + login de cada usuário do seed com a publishable key.
- **2026-11-28 ([#20]):** plano conferido contra o repositório e missões do MVP abertas como
  issues no milestone "MVP" (2026-12-09). Decidido:
  - M2 dividida em M2a (banco), M2b (chaves e servidor) e M2c (Auth e abuso), como sub-issues
    de uma issue-mãe. Motivo: uma mudança por PR, que se sustenta sozinha
    (<https://google.github.io/eng-practices/review/developer/small-cls.html>); a estrutura do
    relatório entra com os primeiros achados, não vazia. Sub-issues e milestones são o
    mecanismo do GitHub para dividir e agrupar trabalho
    (<https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/adding-sub-issues>).
  - Superfícies da M2 vêm do checklist oficial do Supabase
    (<https://supabase.com/docs/guides/security/production-checklist>) e das páginas de RLS,
    Data API, chaves e advisors. Ficam nas limitações do relatório: MFA da conta e da
    organização Supabase (configuração da conta do dono, não do app) e o bug de fuso do
    calendário (funcional, não de segurança).
  - Relatório no formato do OWASP WSTG v4.2 (<https://wstg.owasp.org/v4.2/5-Reporting>):
    resumo executivo, escopo, limitações; por achado, ID, título, facilidade de exploração,
    impacto, nota de risco, descrição e correção, mais reprodução e evidência.
  - Severidade pela OWASP Risk Rating
    (<https://community.owasp.org/OWASP_Risk_Rating_Methodology>), não pelo CVSS. Motivo
    (julgamento, sem fonte que o diga): o CVSS mede vulnerabilidade de produto, e o próprio
    guia diz que a nota base não serve sozinha para avaliar risco
    (<https://www.first.org/cvss/v4-0/user-guide>); a OWASP Risk Rating pesa probabilidade e
    impacto no contexto do app.
  - M3, M4 e M5a ficam com escopo grosso, dizendo o que depende da M2. Motivo (julgamento,
    sem fonte oficial): detalhar antes dos achados seria adivinhar e retrabalhar (YAGNI).
  - O runner dos testes de isolamento volta a ser decisão da M3: o app veio com o Vitest, e o
    Playwright não está instalado.
  - A M2 só relata: tirar o `.env` do Git e trocar chaves são correções da M5a/M5b (a exceção
    do `CLAUDE.md` some no PR dessa correção), não "até a M2" como dizia a entrada de
    2026-11-27.
- **2026-11-28:** avaliado se o projeto ganha com skills e agentes especializados além dos
  que já tem (`supabase-docs`, `github-docs`, `researcher`, `reviewer`). Critério oficial:
  só acrescentar complexidade quando ela melhora o resultado de forma demonstrável
  (<https://www.anthropic.com/engineering/building-effective-agents>); cada recurso custa
  contexto e ruído, e descrições sobrepostas fazem carregar a skill errada; skill quando o
  mesmo procedimento se repete, subagent quando uma tarefa lateral inunda a conversa
  (<https://code.claude.com/docs/en/features-overview>). Decidido:
  - Nenhum subagent novo. Auditoria em agentes paralelos (banco, chaves, Auth) não: as
    partes da M2 dependem do mesmo contexto, caso em que multiagente não serve e custa cerca
    de 15× os tokens de um chat
    (<https://www.anthropic.com/engineering/multi-agent-research-system>). Verificador de
    achados por modelo não (julgamento): a prova de um achado é a query e o estado do banco
    depois dela (invariante 4), mais forte que a opinião de outro modelo.
  - Skill `audit-finding` (reproduzir no stack local, registrar comando, saída e estado do
    banco, nota OWASP, modelo de achado) só na M2a, depois de 2–3 achados feitos à mão, e só
    se o modelo do `AUDIT_REPORT.md` não bastar; antes, 3 cenários com e sem a skill
    (<https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices>).
  - Convenções dos testes de isolamento (M3) vão para uma regra em `.claude/rules/` com
    `paths:`, não para skill: valem para uma área do código
    (<https://code.claude.com/docs/en/memory>).
  - A skill oficial `supabase-postgres-best-practices` (<https://github.com/supabase/agent-skills>)
    entra como fonte de conferência citada na M2a, não instalada: a descrição dela se
    sobrepõe à da `supabase-docs`, e o `npx skills` não mostrou como fixar versão.
  - Supabase MCP fica na missão 8 (P2): o stack local expõe só um subconjunto das
    ferramentas (não verificado se inclui `get_advisors`; a [#95] viu que inclui), e o risco principal é injeção de
    prompt (<https://supabase.com/docs/guides/getting-started/mcp>).
  - `/security-review` e os plugins `claude-security`/`security-guidance` leem código e diff,
    não um serviço rodando (<https://code.claude.com/docs/en/security-guidance>); daí
    (inferência) não veem RLS nem grants no banco. Servem, no máximo, de comparação na
    missão 8. Trail of Bits (<https://github.com/trailofbits/skills>) e Semgrep
    (<https://github.com/semgrep/skills>, beta): nenhuma skill de Supabase, Postgres ou RLS
    na tabela dos READMEs (o conteúdo das skills não foi lido).
  - Plugin de terceiros executa código com os privilégios do usuário
    (<https://code.claude.com/docs/en/plugins/security>): cada instalação precisa de motivo
    registrado aqui.
- **2026-11-28 (M2a, [#22]):** o projeto remoto pausado é restaurado só para leitura das
  configurações que o repositório não mostra (schemas expostos, grants, SSL, Network
  Restrictions, Auth, SMTP, allowlist de redirect); vale para a M2a, a M2b e a M2c, e ele
  volta a ser pausado depois da M2c. Nada é alterado no remoto pela revisão. Motivo: são os
  achados que o cliente não vê no código, e o `config.jsonc` local é nosso, não do cliente;
  a alternativa (tudo isso nas limitações) tirava do relatório os achados de plataforma.
  A restauração muda o projeto: cria *"a new instance… running the latest version of
  Supabase"* e sobe a versão menor do Postgres
  (<https://supabase.com/docs/guides/platform/upgrading>), e projetos restaurados desde
  2025-11-01 voltam sem as chaves legadas
  (<https://github.com/orgs/supabase/discussions/29260>); sobre Auth, SMTP, SSL e Network
  Restrictions só há o genérico *"previous state, including data and configurations"*
  (<https://supabase.com/docs/guides/platform/free-project-pausing>). Daí duas regras:
  - O que se lê no remoto entra no relatório como "observado depois da restauração em
    `AAAA-MM-DD`, Postgres `x.y`", nunca como o estado deixado pelo gerador (mudada em
    2026-11-30, [#69]: a citação acima é do processo de upgrade, não da restauração).
  - A evidência da camada de banco vem das migrations da tag `generated-baseline`,
    reproduzidas no stack local; o remoto é só comparação.
  As chaves legadas não dependem da restauração: foram desligadas na geração, antes da
  pausa, com print e log em [GENERATION.md](GENERATION.md).
- **2026-11-28 (M2c, [#24]):** o nome "Studiobook", escolhido pelo gerador, coincide com um
  produto real de agendamento para estúdios (busca na web em 2026-11-28), o que fere a
  invariante 6. Decidido com o dono: o app é renomeado na M5a ([#27]), junto com a reescrita
  do README; o histórico até `generated-baseline` fica como está, e o relatório (O-6) não
  cita o produto real. Alternativas descartadas: issue própria (a M5a já mexe na
  apresentação) e manter o nome (contraria a invariante).
- **2026-11-28 (M3a, [#39]):** runner dos testes de isolamento: **Vitest**, não o Playwright
  previsto. Fontes: o `test.fails` é estrito ("If it does, the test will pass, otherwise it
  will fail", <https://vitest.dev/api/test.md>), e `projects` separa um projeto `node` do de
  UI em jsdom (<https://vitest.dev/guide/projects.md>). Motivo (julgamento, YAGNI): o Vitest
  já veio com o app e é o contrato `test`; o Playwright entraria só pelo `webServer`
  (<https://playwright.dev/docs/test-webserver>), que só os testes de server function usam.
  Decorrências:
  - A M3 vira issue-mãe: M3a ([#39], matriz e F-1/F-2, só supabase-js) e M3c ([#40], F-5 a
    F-8 por HTTP nas server functions, que decide como subir o app e pode reabrir o
    Playwright com motivo). F-3, F-4 e F-9 ficam sem teste local: dependem de configuração do
    projeto hospedado, e a do stack local é nossa.
  - O contrato `test` segue sendo o projeto `unit`, que não precisa do stack; o `isolation`
    roda por `bun run test:isolation` e entra no CI na M4.
  - O estado do banco é lido por um observador com a secret key, que só arranja fixtures e lê;
    um observador filtrado pela RLS esconderia justamente a escrita que vazou. Os ataques usam
    só a publishable key e a sessão de um usuário do seed.
  - Cada teste da matriz foi visto falhando numa sonda local (RLS desligada nas 5 tabelas e
    `UNIQUE (user_id)` de `studio_members` removido), rodada por ator num banco recém-semeado,
    porque o delete de um ator contaminaria o do outro.
- **2026-11-28 (M3c, [#40]):** o servidor do app nos testes de server function sobe pelo
  **`globalSetup` do Vitest**, com o `createServer` + `listen()` da API JavaScript do Vite no
  próprio processo, não pelo `webServer` do Playwright. Fontes: o `globalSetup` roda antes dos
  workers, devolve o teardown e passa a URL por `provide`/`inject`
  (<https://vitest.dev/config/globalsetup.md>); o `createServer` lê o `vite.config.ts` do
  projeto (<https://vite.dev/guide/api-javascript.md>); o `webServer` roda um comando, espera a
  URL e mata o processo, e a doc avisa que o Windows ignora SIGTERM/SIGINT
  (<https://playwright.dev/docs/test-webserver>). Motivo (julgamento, YAGNI): nenhuma
  dependência nova, nenhum processo filho para matar no Windows, e o teardown é o
  `server.close()`. Decorrências, observadas na M3c:
  - Os testes ficam no projeto `isolation` (mesmas convenções, mesmo comando); a suíte passa a
    exigir a porta 8080 livre (o config do gerador usa `strictPort`).
  - O processo principal do Vitest não tinha as variáveis do `.env.local` (observado: o
    primeiro run parou em "Missing environment variable(s)"); o `globalSetup` as carrega com o
    `loadEnv` do Vite, em que o shell vence (código do `loadEnv` no Vite 8.1.7: o `process.env`
    é copiado por último), e recusa `SUPABASE_URL` fora do stack local antes de subir o servidor.
  - Num servidor de dev recém-iniciado, o ID do `inviteTrainer` é recusado ("Invalid server
    function ID", também no `bun run dev`) até o navegador carregar o `team.functions.ts`; o
    `globalSetup` carrega os módulos de cliente dos arquivos testados, como o navegador. Causa
    interna no compilador do TanStack Start não investigada: só afeta o servidor de dev e não
    muda o achado, que qualquer visitante dispara ao abrir o app.
  - A chamada de server function no corpo de um `knownIssue` nunca lança: chamada quebrada não
    grava nada, o teste passa e o `test.fails` estrito reprova a execução. Visto no primeiro
    RED do F-5, que passou por causa do ID recusado. Lançar a faria contar como `expected fail`.
    Só vale quando "nada gravado" faz a asserção passar; no F-7 ("exatamente um") zero linhas
    também reprova, e a rajada foi para o `beforeAll`, que exige ao menos um agendamento
    (achado do reviewer).
  - F-8 é provado num dia de um trainer (30 slots), não na janela de 60 dias do relatório: o
    mesmo defeito (nenhum limite) em cerca de 1 s. F-7 usa 10 pedidos paralelos (o relatório
    viu 3 de 5 vencerem) para que uma corrida perdida por acaso seja improvável.
- **2026-11-28 (M4, [#26]):** portões de RLS no CI, no job `rls-gates`, que está no `needs` do `ci-passed`.
  - **Advisor:** `supabase db advisors --type security --level info --fail-on info`, no stack local.
    - Fonte: o código do CLI na tag v3.4.0 (`apps/cli/src/command-internal/fail-on.ts` e
      `commands/db/advisors/advisors.handler.ts`). O `--fail-on` reprova um lint de nível `>=` ao
      pedido, mas só vê o que passou pelo `--level`, cujo padrão é `warn`. Por isso vai `--level
      info`. Os valores aceitos são `none|info|warn|error` (padrão `none`, exit 0 sem a flag).
      `warning` é recusado como valor inválido, com exit 1. Medido no CLI 3.4.0 local.
    - Sonda INFO, no local: uma tabela com RLS e sem policy gera `rls_enabled_no_policy`
      (INFO). Com o comando do gate, exit 1. Sem `--level info` ou com `--fail-on warn`, exit 0.
      As duas flags são necessárias. Os lints ERROR da sonda do CI reprovam em qualquer nível.
    - Nenhuma exceção para achado conhecido. No schema gerado, o advisor local de segurança não
      acusa nada, em nenhum nível (medido). O lint 0029 do F-2 não está no SQL de lints embutido
      no CLI. O F-2 fica travado pelo KI-2, e o advisor do painel segue fora do CI.
    - Motivo do nível mais estrito (fail fast): a linha de base está limpa, então qualquer lint de
      segurança novo é regressão.
    - Os lints de performance ficam fora (`--type security`): `auth_rls_initplan` e
      `multiple_permissive_policies` disparam no app gerado, e performance não é o escopo desta
      revisão.
  - **CLI:** o do `package.json`, via `bun x supabase`, não o `supabase/setup-cli` com `version:
    latest` do guia de CI do Supabase (<https://supabase.com/docs/guides/deployment/ci/testing>).
    Motivo: uma versão fixada só, acompanhada pelo Dependabot, no local e no CI.
    - O `start` exclui os serviços que os testes não usam. Ficam o banco, o gotrue, o postgrest, o
      kong e o Mailpit, que o F-5 usa.
  - **Variáveis:** as do `.env.local` saem do `supabase status -o json` do próprio run. A senha do
    seed é gerada por run, e o segredo e a senha são mascarados no log.
  - **Sonda RED:** uma migration com `alter table public.clients disable row level security`,
    revertida no mesmo PR. Reprovou os dois portões: o advisor com `rls_disabled_in_public` e
    `policy_exists_rls_disabled` (exit 1), e os testes com 13 falhas, todas em `clients`.
    - O passo dos testes roda mesmo com o advisor reprovado (`!cancelled()`), para a sonda mostrar
      os dois portões.
  - **KI-5 (F-7, corrida):** deu `expected fail` em todos os runs da M4. Uma passagem inesperada
    reprova o `ci-passed`, e é rodada de novo antes de ser lida como correção. Retry automático
    não entra, porque esconderia a passagem.
- **2026-11-28 (M5a-0, [#47]):** correção do F-7 no banco, numa migration nova.
  - **Constraint de exclusão** `appointments_no_trainer_overlap`: `EXCLUDE USING gist (trainer_id
    WITH =, tsrange(...) WITH &&) WHERE (status <> 'cancelled')`, com `btree_gist` no schema
    `extensions`. Fontes: PostgreSQL 17, "Constraints on Ranges" e `btree-gist.html` (uuid na
    lista); o Supabase instala extensões em `extensions` (guia "Postgres Extensions"); o
    `btree_gist` está nas `privileged_extensions` do `supautils.conf.j2` do repositório
    `supabase/postgres` (branch `develop`, não conferida contra a imagem hospedada).
  - **`tsrange` em UTC, não `tstzrange`:** expressão de índice exige `IMMUTABLE`, e
    `timestamptz + interval` é `STABLE` (`timestamptz_pl_interval`, `provolatile = 's'`, lido no
    catálogo do Postgres 17.12 local). `timezone('UTC', timestamptz)` e `timestamp + interval`
    são `IMMUTABLE`, e a conversão para UTC preserva a ordem, então a sobreposição é a mesma.
    Descartados: função `IMMUTABLE` que esconde um operador `STABLE` (rótulo falso) e coluna
    `ends_at` mantida por trigger (dado duplicado).
  - **Lock por trainer:** só a constraint não escolhe um vencedor. Com 10 pedidos paralelos, as
    inserções travaram umas nas outras (`40P01`, e os dois últimos por `statement timeout`),
    e nenhum agendamento ficou em 3 de 20 execuções locais. Um comentário no código do Postgres avisa
    (`execIndexing.c`: a exclusão é conferida depois de inserir no índice, e dois inserts
    simultâneos esperam um pelo outro). Um trigger `BEFORE INSERT OR UPDATE` toma
    `pg_advisory_xact_lock` pelo `trainer_id`, solto no fim da transação (PostgreSQL 17,
    "Advisory Locks"): as escritas do mesmo trainer entram em fila, e a seguinte recebe `23P01`.
    A chave sai de `hashtextextended(trainer_id::text, 0)`, que existe no catálogo
    (`IMMUTABLE`), mas não está na documentação; uma colisão de hash só faz dois trainers
    esperarem um pelo outro, sem afetar o resultado.
  - **Prova:** o KI-5 virou dois testes comuns (exatamente um agendamento ativo; os outros nove
    recebem "that time was just taken"), 25 execuções locais seguidas verdes.
  - **Calendário da equipe:** a constraint vale para qualquer escrita, então o dono também não
    grava mais um horário sobreposto (achado do reviewer). O calendário mostra o texto cru do
    Postgres num toast; a mensagem legível fica fora do escopo da #47 e foi para a [#48].

- **2026-11-28 (M5a, [#27], [#44]):** a M5a corrige **F-8 e F-5**, não o F-4. O F-4 (e o F-3 e o
  F-9) é configuração do painel: sem teste local, sem prova no CI, e o projeto está pausado. Vai
  para a M5b com os outros do painel. Decidido com o dono. Sub-issues: [#44] (F-8), [#45] (F-5),
  [#46] (README e nome).
  - **F-8 em duas camadas:** Turnstile validado no servidor e limite de 5 tentativas por visitante
    (IPv4, ou o /64 do IPv6) por hora, no Postgres. Fontes: OWASP API6:2023 (detecção de humano para fluxos sensíveis, com o
    exemplo da reserva), o guia do Cloudflare para formulários (Turnstile mais rate limiting, "the
    client-side widget alone does not protect your forms") e o ASVS 5.0 2.1.3/2.3.2/2.4.1 (limites
    documentados e anti-automação). A terceira camada, confirmar o e-mail antes de ocupar o
    horário, fica com o F-6 na M5b, porque depende do SMTP próprio (O-5).
  - **Limite no Postgres, não no binding `ratelimit` do Cloudflare:** a doc do binding diz que ele
    é aproximado e conta em cada local separado, e ele não roda no `vite dev`, então o CI não o
    provaria. O padrão segue o exemplo "Rate limit per IP" da Supabase (tabela em schema não
    exposto). A função é `security invoker` e só o `service_role` a executa.
  - **IPv6 contado pelo /64** (achado do reviewer): um host recebe o /64 inteiro e cria endereços
    aleatórios nele (RFC 4291 2.5.1, RFC 8981 3.4), e o rate limiting anterior do Cloudflare contava
    "IPv6 /64 IP range" (<https://developers.cloudflare.com/waf/reference/legacy/old-rate-limiting/>).
    Nenhuma norma fixa o prefixo da chave; /64 é julgamento, e um cliente com /56 ou /48 (RFC 6177)
    ainda tem muitas chaves.
  - **Chave do limite = IP**, apesar de o Cloudflare desaconselhar IP como chave (NAT, celular):
    num formulário anônimo, o e-mail é escolhido pelo atacante, e o IP é o único identificador que
    ele não escolhe (julgamento). O IP vem do `CF-Connecting-IP`, nunca do `X-Forwarded-For`, em
    que o Cloudflare acrescenta ao valor do cliente. Nenhuma página do Cloudflare encontrada diz que
    o cliente não consegue definir o `CF-Connecting-IP` na entrada de um Worker: limitação no
    relatório.
  - **Cliente:** `@marsidev/react-turnstile`, a biblioteca que a doc do Turnstile recomenda
    ("Cloudflare recommends @marsidev/react-turnstile"); o Cloudflare não publica componente React.
  - **Testes:** a suíte exige a chave secreta de teste que sempre aprova. Ela aceitou qualquer
    token quando testada (`curl` no siteverify com `forged.token`: `success: true`), então o caminho
    "token rejeitado" é provado no teste unitário de `verifyTurnstile`, com o `fetch` simulado.

- **2026-11-28 (M5a-2, [#45]):** correção do F-5 com convite pendente que o convidado aceita.
  - **Vínculo só no aceite:** o `inviteTrainer` grava em `public.studio_invitations` e não em
    `studio_members`. O dono vê, cria e cancela os convites do estúdio pela RLS; o convidado só
    chega à tabela pelas server functions (`listMyInvitations`, `acceptInvitation`,
    `declineInvitation`), com a secret key.
  - **Casamento pelo e-mail confirmado:** `auth.users.email` com `email_confirmed_at`, lido pelo
    admin API, e nunca o claim `email` do access token, que a doc descreve só como "User's email
    address" (<https://supabase.com/docs/guides/auth/jwt-fields>), sem dizer que é verificado, nem o
    `user_metadata`, editável pelo usuário (guia de RLS). O aceite é
    `public.accept_studio_invitation`, `security invoker` e executável só pelo `service_role`, o
    mesmo padrão do `claim_booking_attempt`: função `security definer` não fica em schema exposto
    (guia de RLS).
  - **E-mail do convite:** endereço novo continua recebendo o `inviteUserByEmail`, que cria a conta
    não confirmada. Decidido com o dono, contra a alternativa de não mandar e-mail. A direção do
    relatório pedia não criar conta em nome de outro; o desvio vale porque a conta já não prende o
    endereço: o dono real a retoma por cadastro, recuperação de senha ou link (Auth v2.199.0,
    `signup.go`, `recover.go`, `magic_link.go`). Endereço com conta (`email_exists`) só ganha o
    convite, e a resposta é a mesma de um envio feito; convite repetido reenvia o e-mail. Quando o
    envio falha (no remoto, hoje, o serviço embutido recusa endereços de fora do time; com SMTP
    próprio, ao estourar o limite de e-mail do Auth), a resposta ainda distingue conta existente de
    endereço novo. Responder sucesso nessa falha esconderia o erro do dono; o relatório registra o
    canal em "Still open".
  - **`types.ts` editado à mão**, só com a tabela e a RPC novas, como no F-8: o `supabase gen
    types` do CLI 3.4.0 também traz `graphql_public`, `ComputedFields` e tira o `PostgrestVersion`,
    mudanças fora da missão.
  - **Sem expiração (YAGNI):** o dono cancela o convite; o relatório registra.
- **2026-11-28 (M5a-3, [#46]):** o app passa a se chamar **"Studio Session Manager"**, escolhido
  pelo dono entre três candidatos. É o título que o próprio gerador deu ao README, descritivo e
  genérico; uma busca na web em 2026-11-28 não achou produto com esse nome exato (os mais próximos:
  "My Studio Sessions", "Studio Manager", "Session Studio"). Alternativas oferecidas e não
  escolhidas: os nomes inventados "Repwell" e "Slotwise". O README mínimo afirma só o que o relatório e os testes provam; o item do
  scanner que o relatório não classifica (lista da equipe) ficou como "Not rated" e foi para a [#54].
- **2026-11-28 (M5b-1, [#56]):** as três correções de configuração do projeto hospedado, F-4
  ([#56]), F-3 ([#57]) e F-9 ([#58]), entram como **configuração versionada** no
  `supabase/config.jsonc`, não por clique no painel, e o projeto remoto **segue pausado**.
  Decidido com o dono, que estranhou a primeira proposta (restaurar para mudar o painel):
  - **Fonte:** no CLI 3.4.0 o `supabase config push` envia `db.network_restrictions`,
    `db.ssl_enforcement` e o `auth` (código em
    <https://github.com/supabase/cli/tree/v3.4.0/apps/cli/src/commands/config/push>; o `--help`
    do binário: *"Pushes the properties your local config file declares to the linked
    project"*, com diff antes de gravar). O modelo de `config.jsonc` embutido no binário 3.4.0
    diz, nas listas de rede, *"Set empty array to block all IPs"*; nenhuma doc nem a API diz o
    que uma lista vazia **aplicada** faz, e o guia só descreve a do estado nunca aplicado, em que
    *"All IPs can connect"* (<https://supabase.com/docs/guides/platform/network-restrictions>).
    Daí a prova na aplicação, abaixo.
  - **Por que não restaurar agora:** o remoto roda o app como gerado, e as correções (F-5, F-7,
    F-8) só existem nas migrations locais; restaurar para mudar três configurações poria no ar
    a versão vulnerável, contra a decisão de 2026-11-27 (pausado até as correções). Sobre
    projeto pausado, a doc não diz se dá para mudar configuração, e nenhuma fonte achada
    (Supabase, OWASP, NIST, CISA) fala de manter fora do ar um app com falhas conhecidas: é
    julgamento nosso.
  - **Aplicar no remoto** vira uma missão de implantação ([#67]), depois das correções da M5b.
    A revisão da pesquisa (revisor sobre o relatório do pesquisador, conferido no binário 3.4.0)
    mudou o caminho:
    - **Nunca `config push` do arquivo inteiro:** ele declara valores só do stack local
      (`site_url` `http://127.0.0.1:3000`, redirects locais, `enable_confirmations: false`), e o
      push os levaria ao remoto, reabrindo o F-5 e piorando o O-4. `supabase config diff`
      antes de qualquer push; para o F-4, o comando específico `supabase network-restrictions
      update`. A sobreposição por projeto (`remotes` no `config.jsonc`) fica a avaliar na [#67],
      com fonte.
    - **O push pode não mudar nada:** num projeto que nunca teve restrições, o remoto já mostra
      listas vazias; o diff precisa mostrar a mudança, e o `network-restrictions get` precisa
      dar `status: applied` (o outro valor é `stored`) com `entitlement: allowed` antes da sonda.
      Esperar a condição, não um tempo.
    - **`db push` sempre conecta no Postgres** (direto ou pelo pooler; sem senha, com papel
      temporário criado pela Management API), e o CLI tem a mensagem pronta *"Make sure your
      local IP is allowed in Network Restrictions and Network Bans."*. Ordem: migrations, depois
      a restrição; cada migration futura libera o IP de quem implanta (`--append`) e o remove
      depois.
    - **Sonda pelo pooler IPv4,** com o erro esperado em cada fase escrito antes (senha errada
      antes, recusa da rede depois): o host direto pode ser só IPv6, e o container Docker local
      costuma não ter IPv6 (a confirmar com fonte na [#67]).

    Até lá, o relatório e o README dizem "fixed in config, not yet applied to the hosted project".
  - Prova local do F-4: só um teste que lê o `config.jsonc` (o stack local não aplica
    restrição de rede); prova a intenção declarada, não o estado implantado (prática de testar
    configuração como código: Conftest, Checkov; NIST SP 800-53 CM-2/CM-3, linha de base sob
    controle de configuração). Alternativas descartadas: restaurar e clicar no painel (sem
    rastro no repositório, expõe a versão vulnerável) e restaurar só para aplicar o F-4.
- **2026-11-29 ([#35]):** (onde a skill mora: substituído em 2026-11-30, [#88], pelo plugin
  `supabase-audit`) a skill de achado de auditoria **fica**, como `writing-audit-findings`,
  pessoal (`~/.claude/skills/`), não neste repositório: a auditoria daqui acabou, e o ganho é
  nas próximas revisões; levá-la ao plugin `mission` do automation-template é issue de lá,
  depois desta missão. O procedimento não vira seção do `AUDIT_REPORT.md` (não viaja), nem do
  `CLAUDE.md`: a doc manda skill para "a multi-step procedure", que "loads only when it's used"
  (<https://code.claude.com/docs/en/skills>, <https://code.claude.com/docs/en/memory>). O nome
  previsto na issue (`audit-finding`) passou à forma gerúndio que a best-practices recomenda
  ("Consider using gerund form", seção "Naming conventions").
  - **Método** (best-practices, "Build evaluations first",
    <https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices>; avaliação
    do `skill-creator`, <https://agentskills.io/skill-creation/evaluating-skills>): 3 cenários
    (F-1, F-2, F-3) refeitos do zero por subagentes novos, numa cópia da tag `generated-baseline`
    com stack local só das migrations do gerador e sem acesso a este repositório; linha de base
    sem skill primeiro, skill escrita só para as lacunas vistas; asserções binárias com
    evidência, a severidade conferida por script; comparador cego (juiz sem saber qual saída é
    qual), repetido com as posições trocadas; teste de acionamento com 20 pedidos (10 devem
    acionar, 10 "near-misses") × 3 execuções em `claude -p`, um pedido contando como acerto
    quando a maioria das 3 execuções acerta.
  - **A hipótese da issue não se confirmou:** nenhum dos 3 da linha de base apresentou
    interpretação antes da fonte; toda afirmação sobre Postgres ou Supabase veio com URL oficial.
    Inferência: as regras "source before proposing" do `core.md` e do `CLAUDE.md` global já
    cobrem isso. As lacunas reais: severidade sem método (3 de 3, dois a um nível do gabarito) e
    julgamento sem rótulo (2 de 3).
  - **v1** (severidade OWASP + rótulos): 13/15 contra 8/15 da linha de base nas asserções que
    discriminam, mas **1 a 2 contra a skill no comparador cego**. A rubrica media obediência à
    convenção; a skill piorou a correção do F-2 (moveria a função sem refazer a
    `check_appointment_write`, que a chama pelo nome) e afirmou "não documentado" sobre o
    restore, que a página de pausa documenta: *"The project will return to its previous state,
    including data and configurations"* (seção "Restoring a paused project",
    <https://supabase.com/docs/guides/platform/project-pausing>, conferida em 2026-11-29; não
    cita SSL nem restrições de rede).
  - **v2** (mais dois passos: listar o que depende da correção e, havendo stack local, testá-la
    com `ROLLBACK`; "não documentado" só depois de buscar e citar as páginas, e uma regra fixa
    de achado × observação): **6 a 0 no comparador cego** contra a linha de base, 3 a 0 com a v2
    em X e 3 a 0 com ela em Y, o que descarta o viés de posição nesta amostra. Os juízes citam a
    correção testada, as dependências mapeadas e a prova reproduzível, não a severidade. Nas
    asserções, 11/15 contra 8/15: o ganho mensurável ali é só de convenção (rótulos 3/3 contra
    1/3, linha OWASP 2/3 contra 0/3); o nível igual ao gabarito empatou (1/3) e a
    classificação piorou (2/3 contra 3/3), porque a regra fixa levou o F-3 a observação.
  - **v3, a instalada:** a v2 sem a regra fixa (a fronteira achado × observação passa a ser
    julgamento declarado em uma frase) e com a descrição ajustada. **Não foi rodada nos
    cenários**; foi medida só no acionamento: 20/20, verdadeiro positivo 100% e falso positivo
    0%, todas as 3 execuções de cada pedido acertaram. Inferência: a v3 mantém o ganho da v2,
    porque a regra retirada não está entre os motivos dos juízes (correção testada,
    dependências, prova reproduzível) e foi a causa da única regressão da v2 nas asserções.
  - **Os fatores OWASP não deram o mesmo nível:** no F-1, a v1 deu Low e a v2 deu Medium, com
    os mesmos fatores de likelihood (versões diferentes, uma execução cada, então variância e
    versão se misturam); um juiz cego achou o Medium do F-3 inflado, e o nosso relatório também
    dá Medium. Ficam porque mostram os fatores e as médias ao cliente, não pela promessa de
    mesmo nível.
  - **Limitações:** 1 execução por braço e versão; só Opus (o único usado); notas das asserções
    dadas pelo autor da skill; no S1 da linha de base, o agente do S2, rodando ao mesmo tempo no
    mesmo stack, apagou pelo padrão de e-mail os dados de teste do S1; o agente do S1 notou e
    limitou a evidência aos próprios estúdios, e o resultado entrou na comparação. Dali em
    diante, cenários com stack rodaram um de cada vez, com reset entre eles; numa próxima
    avaliação, limpeza só pelos IDs que o agente criou. No acionamento só a ferramenta `Skill`
    estava liberada, o que pode inflar os positivos (os negativos ficaram em 0). As saídas, as
    asserções e as notas dos juízes estão no corpo do PR; os arquivos ficaram fora do Git.
    Custo: cerca de 1,5 milhão de tokens de subagentes, mais as 60 execuções de acionamento.
- **2026-11-29 (M5b-3, [#58]):** política de senha do F-9: **mínimo de 15, sem regra de
  composição**, no `auth` do `supabase/config.jsonc` e nos formulários de cadastro e de
  set-password (o login não pede mínimo, para não barrar quem tem senha antiga curta). A issue
  pedia "≥ 8 com exigência de caracteres", como o guia da Supabase
  (<https://supabase.com/docs/guides/auth/password-security>: *"Use the strongest option of
  requiring digits, lowercase and uppercase letters, and symbols"*); decidido com o dono, depois
  de uma segunda pesquisa por todas as famílias de fonte, porque as normas dizem o contrário
  para senha como fator único (o app não tem MFA):
  - **Normas:** NIST SP 800-63B-4 (final, 31/07/2025; seção 3.1.1.2: *"a minimum of 15
    characters"* e *"SHALL NOT impose other composition rules"*); OWASP ASVS 5.0, 6.2.1 (8, com
    *"a minimum of 15 characters is strongly recommended"*) e 6.2.5 (sem regra de composição);
    OWASP Authentication Cheat Sheet (15 sem MFA); UK NCSC (*"not recommend the use of
    complexity requirements"*). Só por resumo secundário, sem a fonte lida: ISM da ASD (15, sem
    complexidade) e CIS (14). Os provedores de identidade (Entra, Cognito, Auth0) ainda oferecem
    composição com mínimo 8; é compatibilidade, não recomendação.
  - **Lacuna:** NIST e ASVS exigem lista de senhas comuns ou vazadas; a proteção da Supabase é
    só do Pro, e o CLI local não a configura. Nenhuma fonte achada diz como compensar; fica como
    "Still open" no relatório.
  - **Usuário com senha antiga curta:** observado no stack local, o login devolve sessão e
    `weak_password` (`reasons: ["length"]`); o supabase-js trata como sucesso
    (`data.weakPassword`). O app não pede a troca; fica no relatório, e afeta só as contas do
    remoto anteriores à [#67].
  - **Prova:** o Auth local aplica `minimum_password_length` e `password_requirements` (CLI
    3.4.0, `packages/stack/src/services/AuthSettings.ts`), e o Auth confere a força no
    cadastro, no `PUT /user` e no admin com senha; daí um teste de isolamento real, não a
    leitura do arquivo como no F-3 e no F-4. A senha do seed passa a ter 15 ou mais (o CI já
    gera 32).
  - **CAPTCHA no cadastro e no login:** fica para a [#72] (P2). Ligado, exige token em todo
    login com senha (seed, `smoke`, `signedIn()` dos testes), e nenhuma fonte achada diz se o
    plano Free o inclui; com 15 caracteres, adivinhar fica bem mais caro.
- **2026-12-08 ([#72]):** **CAPTCHA (Cloudflare Turnstile) no cadastro e no login, só no stack
  local.** `auth.captcha` no `supabase/config.jsonc`, com o secret por
  `env(TURNSTILE_SECRET_KEY)`, a mesma variável do F-8; a tela `/auth` usa o mesmo widget da
  página de agendamento e passa `captchaToken` em `signUp` e `signInWithPassword`.
  - **Fontes:** o CLI 3.4.0 passa `auth.captcha` ao Auth como `GOTRUE_SECURITY_CAPTCHA_*`
    (`packages/stack/src/services/AuthSettings.ts`, tag `v3.4.0`) e resolve `env(NOME)` em
    qualquer folha de texto (`packages/config/src/lib/env.ts`); o Auth v2.198.0, o do CLI 3.4.0,
    exige o token em `/signup`, `/token` com senha, `/otp`, `/magiclink`, `/recover` e `/resend`,
    não no refresh nem no admin, e recusa sem token com `captcha_failed`
    (`internal/api/middleware.go`, tag `v2.198.0`).
  - **Observado:** o CLI lê o `.env.local` da raiz (o valor não estava no shell); uma variável do
    shell vence o arquivo; um container do Auth que já existe só pega a configuração nova depois
    de `supabase stop` e `start`. Daí o README pedir o reinício depois de criar o `.env.local`, e
    a CI pôr as chaves de teste no `env` do job `rls-gates`, antes do `supabase start`.
  - **Testes e seed:** todo login com senha passa o token fictício da Cloudflare
    (`scripts/seed/turnstile.ts`), que só o secret de teste "sempre aprova" aceita. Exigência
    nova, não atalho: sem o token, o `signsIn(changer, fourteen)` do F-9 daria `false` pelo
    CAPTCHA e não pela senha.
  - **Hospedado fica para a [#87]:** precisa de um widget Turnstile com chaves próprias para a
    origem pública do app, que vem com o deploy; e nenhuma fonte achada diz se o plano Free
    inclui CAPTCHA (a página de preços não tem a linha). A ressalva do F-9 passa de "sem CAPTCHA"
    para "CAPTCHA só local".
- **2026-11-29 (M5b-4, [#59]):** correção do F-6: **todo agendamento online cria uma ficha
  própria**, marcada em `clients.source = 'online'` (as demais ficam `'staff'`), com o selo
  "Booked online, e-mail not confirmed" na lista de clientes e no seletor do calendário. A
  confirmação do e-mail antes de ligar ao cliente existente ficou de fora, porque exige SMTP
  próprio (O-5, [#60]) e juntaria duas missões num PR. Decidido com o dono.
  - **Fontes:** Supabase Auth (<https://supabase.com/docs/guides/auth/identities>, "How Auth
    links identities": *"Linking an identity to a user with an unverified email address could
    lead to pre-account takeover attacks"*) e OWASP Authentication Cheat Sheet ("Secure Federated
    Account Linking": *"Do not automatically link accounts solely because their `email` … match"*),
    ambas conferidas literalmente. As duas falam de contas de login; a ficha de cliente é
    analogia (juízo).
  - **Impacto novo, achado na missão:** o agendamento anônimo com o e-mail de um cliente torna
    `trainer_has_client` verdadeiro para o trainer escolhido, que passa a ler a ficha (com as
    notas de saúde). Visto falhando como teste comum; nota do F-6 refeita com a skill
    `writing-audit-findings`: confidencialidade 0 → 6, impacto 3.25 → 4.75, segue Medium.
  - **Ficha órfã:** se o insert do agendamento falha (horário tomado), a ficha criada para ele
    é apagada; teste no `f7-concurrent-double-booking.test.ts`, visto falhando por mutação (10
    fichas em vez de 1).
  - **Fica aberto:** uma pessoa pode ter duas fichas, e o app não tem como juntá-las; o estúdio
    faz isso à mão. A terceira camada do F-8 (confirmar antes de ocupar o horário) segue com o
    SMTP.
- **2026-11-29 (M5b-5, [#60]):** O-5 **configurada, não aplicada**: SMTP do **Resend** (escolha
  do dono) e no máximo **4 e-mails do Auth por hora**, declarados em
  `supabase/hosted/auth-config.json`, que é o corpo exato do `PATCH /v1/projects/{ref}/config/auth`
  da Management API, sem o `smtp_pass`. A [#67] envia o arquivo como está, com a API key vinda do
  ambiente. Decidido com o dono.
  - **Por que não no `supabase/config.jsonc`:** no código do CLI v3.4.0 (`gotrue.service.ts`),
    com `auth.email.smtp` ligado, o Auth local envia por esse servidor em vez do Mailpit, e os
    testes de convite leem o Mailpit. O bloco `remotes` foi descartado por três motivos: não ficou
    confirmado que o `start` o ignora, o `.env` versionado dá ao stack local a ref do projeto
    hospedado, e aplicá-lo exigiria `config push`.
  - **Limite de 4 por hora (juízo, com fontes):** com SMTP próprio o projeto começa em 30 por
    hora (<https://supabase.com/docs/guides/auth/auth-smtp>). O plano Free do Resend manda "100
    emails/day" e pode pausar o envio acima de "4%" de bounce
    (<https://resend.com/docs/knowledge-base/account-quotas-and-limits.md>). Sem CAPTCHA no
    cadastro ([#72]), um abuso esgotaria a cota em cerca de 3 horas; 4 por hora dá 96 por dia.
    Sobe junto com o plano. O limite vale também para o convite admin (com a secret key): no Auth
    v2.199.0, `sendInvite` e `sendConfirmation` passam pelo mesmo limitador em `sendEmail`
    (`mail.go`), sem isenção (leitura do código por resumo do pesquisador; a doc de rate limits diz
    "All email-sending Auth endpoints").
  - **O que o limite não cobre:** a taxa de bounce, porque e-mails para endereços inventados ainda
    podem pausar o Resend até a [#72]. Como o limite é por projeto, 4 cadastros falsos numa hora
    também seguram as confirmações e os convites reais daquela hora. O serviço embutido dá 2 por hora.
  - **Remetente provisório:** `no-reply@auth.example.com`. O Resend só envia a outros
    destinatários a partir de um domínio verificado
    (<https://resend.com/docs/knowledge-base/403-error-domain-mismatch.md>), e num serviço real o
    domínio é do cliente. `example.com` é reservado pelo IANA "which can be used as examples"
    (RFC 2606, seção 3). A [#67] recusa aplicar enquanto o remetente for `example.com`; até a
    troca, o app não recebe usuários reais.
- **2026-11-29 (M5b-6, [#61]):** F-1 **corrigido** com chave estrangeira composta:
  `UNIQUE (id, studio_id)` em `services` e `clients`, e as FKs de `appointments` em
  `(service_id, studio_id)` e `(client_id, studio_id)`, com os mesmos nomes e ações de delete.
  Padrão para toda tabela nova que referencie linha de outra tabela com `studio_id`.
  - **Por que não policy nem trigger:** a FK é checada pelo Postgres em toda escrita, qualquer
    que seja o papel, e o `ON UPDATE NO ACTION` recusa mover para outro estúdio uma linha já
    referenciada (<https://www.postgresql.org/docs/17/sql-createtable.html>, `REFERENCES`). A
    policy só cobre a RLS; um trigger em `appointments` exigiria código próprio e não veria a
    mudança na linha referenciada. Essas duas propriedades vêm da documentação e não têm teste
    próprio: a convenção dos testes de isolamento não deixa o `observer` escrever como atacante,
    e pelo owner quem recusa é a policy.
  - **Índice na ordem da FK:** o lint `unindexed_foreign_keys` (0001) do advisor só aceita um
    índice cujas primeiras colunas sejam as da FK, na ordem (SQL do
    [splinter](https://github.com/supabase/splinter), `lints/0001_unindexed_foreign_keys.sql`).
    Sonda local: o índice em `(studio_id, client_id)` fez o lint disparar. Com o `client_id` na
    frente, um índice só atende à FK e à busca por `client_id` (`trainer_has_client`), por isso
    substitui o antigo.
- **2026-11-29 (M5b-7, [#62]):** F-2 **corrigido** movendo os três helpers para `private` com
  `ALTER FUNCTION ... SET SCHEMA`, que mantém OID e ACL (lidos no catálogo local): as 16
  policies passam a chamar `private.*` sem ser recriadas. O `check_appointment_write` foi
  redefinido porque o corpo PL/pgSQL acha `is_studio_owner` pelo nome. A dependência por OID
  não está escrita na documentação do Postgres; a prova é o catálogo e os testes.
  - **Sem `USAGE` em `private` para o `authenticated`**, ao contrário do exemplo "Avoid recursive
    policies" do [guia de RLS](https://supabase.com/docs/guides/database/postgres/row-level-security),
    que concede. Motivo: a doc do Postgres descreve o `USAGE` como o direito de "look up" objetos
    no schema (<https://www.postgresql.org/docs/17/ddl-priv.html>), e a política guarda a
    função já resolvida. Prova local: a matriz de isolamento passa sem o `USAGE`, e com o
    `private` exposto na API (sonda) a chamada `rpc` ainda morre em `42501`. É uma segunda trava
    contra uma exposição por engano. O `EXECUTE` fica, porque a política roda com os direitos de
    quem consulta (<https://www.postgresql.org/docs/17/sql-createpolicy.html>).
  - **Controles positivos:** a matriz entre estúdios só confere o que fica escondido, então um
    helper que as policies não conseguem mais chamar passaria nela. O teste do F-2 confere
    também que owner e trainer de A leem o que cada helper lhes dá. Padrão para mudança em
    função usada por policy.
  - **search_path** dos helpers segue `public`: o vazio é a O-2 ([#64]).
- **2026-11-29 (M5b-8, [#63]):** O-1 **corrigida**: `REVOKE TRUNCATE, REFERENCES, TRIGGER,
  MAINTAIN` de `anon` e `authenticated` em todas as tabelas de `public` e nos default privileges
  do `postgres` em `public`.
  - **Só o `postgres`.** O catálogo local tem duas entradas de default privileges em `public`, a do
    `postgres` e a do `supabase_admin`, ambas por schema. O `postgres` não pode mudar as do
    `supabase_admin` ([troubleshooting do Supabase](https://supabase.com/docs/guides/troubleshooting/cant-change-the-default-privileges-of-supabase_admin-in-the-public-schema)),
    e elas só valem para objetos que o `supabase_admin` cria. O `REVOKE` por schema só desfaz um
    `GRANT` por schema ([ALTER DEFAULT PRIVILEGES](https://www.postgresql.org/docs/17/sql-alterdefaultprivileges.html)):
    a [#67] lê o `pg_default_acl` do remoto depois do push.
  - **`service_role` fora:** a issue e a O-1 tratam só os papéis que um cliente alcança; o
    `service_role` já ignora a RLS.
  - **pgTAP entra aqui, não na M3b:** privilégio de tabela não aparece pela Data API, então o teste
    lê o catálogo (`supabase test db`, sem dependência npm: o CLI roda o `pg_prove`). O arquivo
    segue o guia [Testing RLS](https://supabase.com/docs/guides/database/postgres/testing-row-level-security)
    (`begin`, `create extension if not exists pgtap with schema extensions`, `rollback`). Novo passo
    `bun run test:db` no job `rls-gates`. A M3b (matriz em pgTAP, basejump, KI por TODO) segue como
    estava. O teste cria uma tabela como `postgres` dentro da transação para provar os default
    privileges pelo efeito, com o `SELECT` do `authenticated` como controle de que a entrada
    continua lá.
- **2026-11-30 (M5b-12, [#67]):** o projeto hospedado foi **restaurado** (início às 01:31 UTC) só
  para receber as correções da M5b, e **pausado de novo** no fim, a pedido do dono. Motivo: com
  todas as correções feitas, ele deixa a pausa uma vez, como decidido na M5b-1. A restauração
  devolve "data and configurations"
  ([free project pausing](https://supabase.com/docs/guides/platform/free-project-pausing)); a
  documentação não diz se um projeto pausado aceita mudança de configuração, por isso nada foi
  mudado antes de ele estar `ACTIVE_HEALTHY`. O Postgres ficou em `17.12.0.002`.
  - **Escopo dividido:** SMTP (O-5) e Site URL/Redirect URLs (O-4) saíram para a [#87], bloqueada.
    O Resend só envia de domínio verificado por SPF e DKIM
    ([add a domain](https://resend.com/docs/add-a-domain)), o remetente é um `example.com`
    reservado ([RFC 2606](https://www.rfc-editor.org/rfc/rfc2606.html)), e o app não tem deploy
    público. Sem SMTP próprio o Auth hospedado só entrega ao time do projeto
    ([custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)), então a O-4 hospedada só passa
    a valer junto com a O-5. Fechar a [#67] com critério aberto contradiria o Scrum Guide (item fora
    da Definition of Done "returns to the Product Backlog").
  - **Cada ajuste pelo seu caminho, nunca `config push`:** o `config diff` mostrou que o push do
    arquivo desligaria a confirmação de e-mail e o TOTP e trocaria Site URL e Redirect URLs pelos
    locais. SSL e rede pelos comandos `--experimental` do CLI; senha mínima pelo painel, porque o CLI
    3.4.0 não tem comando direcionado de Auth e a Management API exigiria o agente manusear o token
    do dono (campos `password_min_length` e `password_required_characters` no schema
    `UpdateAuthConfigBody` de <https://api.supabase.com/api/v1-json>).
  - **Override `remotes` avaliado e descartado:** o guia de config do CLI diz que o bloco
    `remotes` aceita as opções da raiz, mas o descreve para branches persistentes
    ([CLI config](https://supabase.com/docs/guides/local-development/cli/config),
    [branching configuration](https://supabase.com/docs/guides/deployment/branching/configuration));
    nenhuma fonte achada confirma que `config push --remote=<ref>` aplica o bloco a um projeto
    avulso, e o `config push` não tem flag de seção. Usar seria adivinhar; o caminho direcionado
    não depende disso.
  - **Ordem:** `db push` (banco vazio, sem risco de dado quebrar constraint nova), SSL, senha, e as
    Network Restrictions por último, porque bloqueiam também a conexão do CLI.
  - **Lacunas da documentação resolvidas por medição:** o plano Free tem `entitlement: allowed`; a
    lista vazia aplicada recusou o endereço da sonda (`EADDRNOTALLOWED`; só um endereço testado); sem SSL, o pooler responde `ESSLREQUIRED` antes
    do endereço; depois de `--append` o status passa por `stored` antes de `applied`. O host direto
    só tem AAAA, por isso as sondas foram pelo pooler IPv4; a documentação confirma: conexão direta
    em IPv6 sem o add-on de IPv4, e o pooler compartilhado só em IPv4 em todos os planos
    ([connecting to Postgres](https://supabase.com/docs/guides/database/connecting-to-postgres)).
  - **O-1 no remoto:** a entrada do `postgres` em `public` é por schema, sem entrada global; o
    `revoke` da migration bastou, e nenhuma issue nova foi aberta.
  - **Terceira janela (02:08 a 02:16 UTC):** a primeira versão do registro deixou sem sonda a
    porta 6543, o host direto e a lista IPv6, com a justificativa de que a máquina não tinha IPv6.
    Era falso: o `curl -6` falhou porque `supabase.com` não tem AAAA, e quem não tem IPv6 é o
    container Docker. O projeto foi restaurado de novo, com aval do dono, só para as sondas: o par
    liberado/não liberado vem de liberar o `/32` e o `/128` de quem testa por alguns minutos e
    removê-los, nunca de reabrir o banco. Host direto pelo `Bun.SQL` do Windows
    ([Bun SQL](https://bun.com/docs/runtime/sql), `sslmode` na URL); endereço não liberado no host
    direto dá timeout, sem resposta. As restrições e o SSL sobreviveram à pausa.
  - **Sondas fora do CI:** são manuais e ficam no relatório, com o IP do operador ocultado; o CI
    não tem acesso ao projeto hospedado, e dar acesso a ele exigiria liberar o endereço do runner.
- **2026-11-30 ([#88]):** a skill `writing-audit-findings` (decisão de 2026-11-29, [#35]) **deixa
  de ser pessoal**: vem do plugin `supabase-audit` do marketplace `brunoccalmeida-plugins`
  ([automation-template#119](https://github.com/brunoccalmeida/automation-template/issues/119)),
  como `/supabase-audit:writing-audit-findings`, com o texto da v3 sem alteração (conferido byte a
  byte contra a cópia pessoal antes de apagá-la). Instalado com **escopo de projeto**, ligado em
  `enabledPlugins` no `.claude/settings.json`: a descrição de cada skill ligada entra em toda
  sessão e divide um orçamento de contexto, então ela só fica ligada onde há revisão de Supabase
  ([Skills](https://code.claude.com/docs/en/skills.md#skill-descriptions-are-cut-short),
  [Choose an install scope](https://code.claude.com/docs/en/discover-plugins.md#choose-an-install-scope)).
  A cópia em `~/.claude/skills/` foi apagada depois que uma sessão nova listou a do plugin:
  as duas carregariam juntas, porque a do plugin tem namespace
  ([Skills](https://code.claude.com/docs/en/skills.md)).
- **2026-11-30 ([#69]):** a regra "nunca como o estado deixado pelo gerador" (entrada de
  2026-11-28) **muda**: o que se leu no remoto depois da primeira restauração passa a ser
  **tomado como o estado do gerador**, com o rótulo de que nada foi lido antes dela. Motivo: a
  citação "a new instance… running the latest version of Supabase" é o passo 4 do *processo de
  upgrade* da página [upgrading](https://supabase.com/docs/guides/platform/upgrading), não da
  restauração (texto bruto do `.md`, conferido com `curl`); sobre a restauração a página diz só
  *"Free projects will move to the latest minor version when their paused project is restored"*,
  e a de pausa diz que as configurações voltam (seção "Restoring a paused project",
  [free project pausing](https://supabase.com/docs/guides/platform/free-project-pausing)). O
  Postgres ficou em `17.12.0.002` no backup anterior e depois das duas primeiras restaurações, e SSL e Network
  Restrictions sobreviveram a uma pausa (M5b-12). A regra da evidência de banco vinda das
  migrations da tag fica. Na mesma missão, os fatores do F-3 foram conferidos contra as opções
  do OWASP (fonte: `pages/OWASP_Risk_Rating_Methodology.md` de `OWASP/www-community`):
  oportunidade 2 não é opção (virou 4) e descoberta 3 não batia com a sonda de `psql` (virou 7);
  probabilidade 4,6, segue Medium. A detecção de intrusão 9, que um juiz cego da [#35] achou
  inflada, fica: a escuta no caminho de rede não deixa registro no servidor, e mesmo com 3 a nota
  seria Medium.
- **2026-11-30 (M3b, [#91]):** a matriz entre estúdios entra em pgTAP
  (`supabase/tests/database/cross_studio_isolation.test.sql`), **sem os helpers do basejump**.
  O usuário troca como no guia oficial
  [Test Row Level Security policies with pgTAP](https://supabase.com/docs/guides/database/postgres/testing-row-level-security)
  (texto bruto do `.md`): usuários inseridos em `auth.users`, `set local role authenticated` e
  `set local request.jwt.claim.sub`, tudo em `begin`/`rollback`. O `auth.uid()` do stack local
  lê `request.jwt.claim.sub` primeiro (definição lida no catálogo). O basejump só se instala
  pelo dbdev, que exige `http` e `pg_tle` e baixa o pacote de `api.database.dev` no teste
  ([Advanced pgTAP Testing](https://supabase.com/docs/guides/local-development/testing/pgtap-extended),
  seções "Setting up dbdev" e "Installing test helpers"); a versão é a 0.0.6, e o último commit
  do repositório é de 2024-04-13 (`gh api repos/usebasejump/supabase-test-helpers/commits`). Motivos:
  é o que o guia oficial mostra, evita rede e um pacote parado no CI, e o teste não precisa de
  mais que trocar papel e `sub` (YAGNI).
  - **Fixtures próprias, não o seed:** no `rls-gates` o `test:db` roda antes do `smoke`. O
    estúdio B é recriado (como `postgres`) antes de cada ator, para que um ataque que passou
    para um ator não reprove as conferências do seguinte (visto na sonda: sem isso, o insert
    do trainer A bateu na chave do que o owner A plantou e o arquivo parou no teste 31).
  - **Ataque recusado** por falta de grant ou por `WITH CHECK` levanta `42501`, que um helper
    engole; o filtro do `USING` não muda linha nenhuma e não levanta nada; qualquer outro erro
    reprova o arquivo. Quem julga é o estado que o `postgres` lê depois
    (invariante 4). Controles positivos por ator (owner A e trainer A leem o estúdio A; o
    anon roda como `anon`) provam que a troca de papel valeu.
  - **`studio_invitations` entra na matriz:** a tabela é da M5a-2, posterior à matriz do
    Vitest da M3a, que não a cobre.
  - **TODO do pgTAP não é estrito:** com o `supabase test db` do CLI 3.4.0, um arquivo com um
    `ok(true)` dentro de `todo_start`/`todo_end` deu `Result: PASS`, código 0, e só
    `TODO passed: 2` (o número do teste) no resumo (sonda local, apagada). Diferente do
    `test.fails` do Vitest, um KI corrigido em pgTAP não reprova o CI. Nenhum KI em pgTAP está
    aberto; o mecanismo estrito fica para quando o primeiro for preciso (YAGNI).
  - **Sondas:** locais, dentro do arquivo depois das fixtures, uma por tabela (RLS desligada; em
    `studio_invitations` também com grant a `anon` e `authenticated`, porque ali o grant é a
    primeira trava), policies abertas de `SELECT` e `DELETE` (um `DELETE` com `WHERE` também
    passa pelas policies de `SELECT`:
    [CREATE POLICY](https://www.postgresql.org/docs/17/sql-createpolicy.html)) e os controles
    sem a troca de usuário; cada uma das 69 asserções reprovou em alguma, e a lista está no PR.
    A sonda da issue (RLS desligada) roda também no CI, num commit revertido no PR.
  - **Membro adicionado é um usuário sem estúdio:** o owner A ou o trainer A entrando no estúdio
    B esbarra no `UNIQUE (user_id)` do gerador e dá `23505` com a RLS desligada, sem provar a
    policy. O mesmo valia para o teste do Vitest, corrigido na [#101] com um usuário sem estúdio
    que o `observer` cria e apaga.
- **2026-11-30 (M6, [#92]):** E2E das jornadas críticas com **Playwright** (`@playwright/test`
  1.65.1 e `@axe-core/playwright` 4.14.1, fixos), em `tests/e2e/`, `bun run test:e2e`, no job
  `rls-gates` depois do `test:isolation`. Fontes lidas no `.md` bruto da tag `v1.65.1` do
  repositório `microsoft/playwright`.
  - **Servidor do app pelo `globalSetup`, não pelo `webServer`:** o mesmo motivo da M3c (sem
    processo filho para matar no Windows). O arranque saiu do `app-server.ts` para
    `tests/support/dev-server.ts`, usado pelas duas suítes. O `globalSetup` do Playwright pode
    devolver a função de teardown ("let `globalSetup` return a function that will be used as a
    global teardown", `test-global-setup-teardown-js.md`). O `playwright.config.ts` é lido
    antes dele, então a `baseURL` é fixa (8080, `strictPort` do gerador), e o setup recusa outra.
  - **Runner no Node, não no Bun:** o Bun virou suportado na 1.65, mas "Our CI runs the test
    runner tests under Bun 1.4.3 on Linux" (`release-notes-js.md`); a nota só cita o Linux, e a máquina
    local é Windows (julgamento), além dos limites listados ali. No CI, o `ubuntu-latest` é o Ubuntu 26.04, que traz o Node 24.22.3 (README do
    `actions/runner-images` e o da imagem, versão 20261122.9.1), entre os suportados ("Node.js: latest 22.x, 24.x or 26.x", `intro-js.md`); sem
    `setup-node` (YAGNI).
  - **Dois projetos no Chromium:** `Desktop Chrome` e `Pixel 7` (`defaultBrowserType: chromium`
    em `packages/isomorphic/deviceDescriptorsSource.json`), e o CI instala só o Chromium.
    `locale: en-US` e `timezoneId: UTC` fixos: sem eles, o Chromium herdou o pt-BR da máquina.
  - **axe com `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`**, as tags que o guia de acessibilidade
    do Playwright usa para imitar o Accessibility Insights (`accessibility-testing-js.md`). Achou
    dois defeitos reais, corrigidos no PR por decisão do dono: o "Sign out" sem nome acessível
    abaixo de 640 px (`button-name`) e rótulos de botão que não contêm o texto visível
    (`label-content-name-mismatch`) nos dias do calendário mobile, no botão flutuante "Book" e
    nos dias da página pública. O primeiro também quebrava a jornada de cadastro no mobile.
  - **"Acesso por URL direta" é o que a URL alcança:** as rotas não levam ID de estúdio (o
    estúdio vem do vínculo do usuário), então a jornada cobre o visitante sem login nas páginas
    da equipe, o trainer nas páginas do dono e uma semana em que os dois estúdios têm
    agendamentos. Um passo com `?trainer=<id do estúdio B>` saiu: passou com o vazamento ligado
    na sonda, porque a ausência era conferida antes de o React desenhar.
  - **Hidratação:** em `/auth`, um clique antes da hidratação envia o formulário nativamente
    (visto: URL `/auth?`). O React não tem sinal público de "hidratado"; o teste espera a
    chave `__reactProps$` no formulário, nome interno que falha por timeout se mudar.
  - **Sondas:** locais, uma por jornada (cancelar sem gravar o status; entrada no estúdio no
    convite, o comportamento anterior ao F-5; redirecionamentos e o filtro `studio_id`
    retirados com a RLS de `clients` e `appointments` desligada; senha diferente no `signUp`);
    os comandos e os erros estão no PR.
  - **Jornada pública fora:** os quatro critérios da issue são jornadas da equipe; a `/book`
    entra só no scan axe do primeiro passo. Escolher horário, passar pelo Turnstile e ver o
    selo de ficha online no calendário ficam para a [#104] (P2).
  - **Fora daqui:** a `/book` formata datas pela localidade padrão de quem renderiza, e o
    servidor e o navegador discordam (erro de hidratação visto: "seg." contra "Mon"); fica numa
    issue própria, a [#103] (P2).
- **2026-11-30 (M7, [#93]):** README completo para o cliente.
  - **README só em inglês, não "EN + pt-BR"** (a nota da Missão 7): o `AGENTS.md` e a exceção
    ao núcleo no `CLAUDE.md` mandam o texto publicado em inglês, para o cliente que avalia o
    portfólio, e o público-alvo são vagas em inglês. Uma segunda versão dobraria o texto que
    precisa repetir cada ressalva do relatório (classe `missing-caveat`) e se desencontraria a
    cada correção. Julgamento do revisor; nenhuma fonte externa.
  - **"How this maps to a client brief":** as perguntas de um briefing como as vagas-alvo
    (isolamento entre empresas, papéis, policies e funções, Auth, chaves, endpoints públicos,
    plataforma, ordem das correções, regressão, scanner do gerador), cada uma apontando para a
    seção do relatório ou do README que a responde. Sem prazo nem preço: oferta é decisão
    comercial do dono, fora do repositório.
  - **"What this review does not cover" ampliado** a partir das Limitations do relatório; o que
    nem o escopo nem as Limitations diziam (XSS e outras falhas do front-end, dependências além
    do `bun audit`, operação) entrou também nas Limitations, para o README não afirmar o que o
    relatório não registra.
  - **Ressalvas conferidas linha a linha** contra o "Still open" de cada seção: faltavam no README
    as do F-5 (conta não confirmada criada pelo convite, convite sem prazo), do F-6 (o horário
    fica tomado antes da confirmação), do F-7 ([#48]) e do F-8 (muitos endereços, endereço
    compartilhado, `CF-Connecting-IP`).
- **2026-11-30 ([#94]):** conferência das regras `security-` da skill oficial
  `supabase-postgres-best-practices` (commit `c9be0e9` do `supabase/agent-skills`, lida da fonte,
  não instalada, como decidido na M2a) contra o relatório, na seção "Cross-check against
  Supabase's Postgres best practices". Nenhum achado novo.
  - **`EXECUTE` dos helpers mantido para o `authenticated`, contra o exemplo da skill**, que o
    revoga e depois chama a função numa policy. Sonda local, numa transação desfeita: sem o
    `EXECUTE`, o owner que lia o próprio estúdio passa a receber `permission denied for function
    is_studio_member`. Confirma a decisão da M5b-7 (policy roda com os direitos de quem consulta,
    <https://www.postgresql.org/docs/17/sql-createpolicy.html>); o guia de RLS do Supabase não
    revoga. Um exemplo de skill oficial não vale mais que a documentação e o teste.
  - **`FORCE ROW LEVEL SECURITY` não entra:** o app nunca se conecta como o dono das tabelas,
    `postgres` (só pelo Data API); no stack local o `postgres` ainda tem `BYPASSRLS`, que ignora a
    RLS mesmo com `FORCE` (<https://www.postgresql.org/docs/17/ddl-rowsecurity.html>). No
    hospedado, os atributos do papel não foram lidos.
  - **Performance da RLS fica fora do escopo** e entrou nas Limitations: 7 das 19 policies chamam
    `auth.uid()` sem `select`, o que o guia do Supabase recomenda envolver; não medido.
- **2026-12-05 ([#74]):** o job `rls-gates` **reserva as portas do stack** antes de qualquer
  outro passo (`sudo sysctl -w net.ipv4.ip_local_reserved_ports=54320-54329`). Motivo: as portas
  do `supabase/config.jsonc` (54320 a 54329) estão dentro da faixa efêmera padrão do Linux
  (32768 a 60999), e portas reservadas "will not be used by automatic port assignments"
  (<https://docs.kernel.org/networking/ip-sysctl.html>, `ip_local_reserved_ports`).
  - **Prova:** a sonda forçou a faixa efêmera a `54324 54324` e abriu uma conexão de saída. Sem a
    reserva, o `supabase start` falhou com o erro da issue (run 47568038749); com ela, a sonda
    recebeu `[Errno 99] Cannot assign requested address` e o stack subiu (job 145824987122).
    Isso prova que uma porta de origem efêmera **basta** para o erro, não que foi ela a causa das
    duas falhas reais (runs 46288124134 e 47564290625), que rodaram sem diagnóstico.
  - **Alternativa descartada: mudar as portas do stack para baixo de 32768.** Fecharia também a
    brecha que a reserva deixa (um socket aberto pelo runner antes do job), mas muda a URL do
    Mailpit e das demais portas no README, no relatório e no `.env.local` de quem já roda o
    projeto. Julgamento: o custo não se paga
    enquanto a brecha não for vista. Se for, o passo de diagnóstico mostra o socket, e a mudança
    de portas volta a ser a opção.
  - **Diagnóstico e cascata:** quando o `start` falha, um passo lista a faixa efêmera, as portas
    reservadas e todo socket TCP em 54320-54329, em qualquer estado (uma conexão de saída também
    barra o `bind`); os passos de banco só rodam se o `start` passou, para não somar
    `ECONNREFUSED` e variável ausente, que apontam para longe da causa.
- **2026-12-05 ([#121]):** SAST com **CodeQL, advanced setup**, em `.github/workflows/codeql.yml`
  próprio, em todo PR e push na `main`, sem filtro de path.
  - **Portão é o ruleset, não o `ci-passed`:** o `analyze` não tem input que reprove o job por
    alerta (`analyze/action.yml`, inputs `upload`, `wait-for-processing`); a regra
    `code_scanning` do "Protect main" barra o merge. Limiares: `security_alerts_threshold:
    high_or_higher`, `alerts_threshold: errors` (REST, "Repository rules"). Julgamento: barra o
    sério sem travar PR por falso positivo de severidade baixa. Funciona no plano Free com
    repositório público: aplicada com `/new-project` e lida de volta em `rules/branches/main`.
  - **`protect-main.json` é do template:** a regra entra mesmo assim, porque o arquivo é a fonte
    do ruleset e o `/new-project` manda reaplicar quando ele muda; um `copier update` que mexa no
    arquivo pode dar conflito ali.
  - **Sem filtro de path:** a regra exige resultado para o commit atualizado ("must ... have
    results for both the commit and the reference being updated", REST, "Repository rules").
    A falta de análise na `main` (antes do merge deste PR) não travou o #124: `CLEAN` com a regra
    ativa.
  - **Só `javascript-typescript`, `build-mode: none`, suite `security-extended`:** `actions`
    fica de fora porque o zizmor já cobre os workflows, provado com sonda (YAGNI); o
    `security-extended` traz mais regras, e os limiares decidem o que barra (julgamento, escolha
    do dono). O `build-mode: none` foi aceito pelo `init` no run 47557272907; nenhuma página lida
    o confirma para JS/TS. Sem `schedule` (julgamento): o push na `main` e os PRs do Dependabot
    que sobem a action já reanalisam o repositório inteiro.
  - **Permissões:** `contents: read` e `security-events: write` no job; `actions: read` só em
    repositório privado (starter workflow `code-scanning/codeql.yml`).
  - **Copilot Autofix:** "enabled by default for any repository that uses CodeQL" e só propõe
    mudanças, que "require explicit developer review and acceptance before being applied"
    (<https://docs.github.com/en/code-security/concepts/code-scanning/copilot-autofix-for-code-scanning>);
    sugestão aceita passa pelo ciclo de teste como qualquer correção.
  - **Resultado:** 0 alertas no código atual (run 47557272907); o log do run lista como extraídos
    todos os arquivos TypeScript versionados de `src/` (88), `scripts/` (8) e `tests/` (31). Sonda: `eval` de parâmetro da URL deu `js/code-injection` (critical), check run
    "CodeQL" em `failure`, `ci-passed` verde e PR de `CLEAN` para `BLOCKED` (run 47557741125);
    revertida no mesmo PR.
- **2026-12-05 ([#50]):** job `migration-order` no CI, no `needs` do `ci-passed`: reprova o PR que
  adiciona em `supabase/migrations/` um arquivo cujo timestamp não é posterior a todos os da
  `main`. Motivo: o CLI 3.4.0 recusa no `db push` um arquivo anterior à última migration aplicada
  e pede `--include-all`, que o aplica depois dela (`ERR_MISSING_REMOTE` e `includeAllPending` em
  `apps/cli/src/command-internal/migration-pending.ts`, tag `v3.4.0`); o `supabase db reset` do
  `rls-gates` parte de banco vazio e não percebe.
  - **Base é o `HEAD^1`:** o primeiro pai do merge commit de teste do PR é a ponta da `main`, e o
    do commit de squash na `main` é a ponta anterior; o job registra os pais no log, e a sonda
    conferiu. Não o `pull_request.base.sha` do evento, que pode estar atrás do merge commit.
    O ruleset exige branch atualizada, então o resultado que libera o merge é contra a `main` atual.
  - **Sem `bun install`:** o script só importa `node:child_process` e o próprio módulo.
  - **Nome fora do padrão reprova:** o CLI só lê arquivos que casam `^([0-9]+)_(.*)\.sql$`
    (`MIGRATE_FILE_PATTERN`) e pula os outros com um aviso "Skipping migration"
    (`apps/cli/src/command-internal/migration-list.ts`, tag `v3.4.0`); o portão é mais estrito de
    propósito (fail fast), porque um `.sql` ignorado é uma migration que nunca seria aplicada.
- **2026-11-30 ([#108]):** a classe `missing-caveat` (7 PRs) passa a ter **menos cópias, um teste
  e um passo de revisão**, as três coisas juntas, porque nenhuma basta sozinha.
  - **Menos cópias:** a seção do achado no relatório é a fonte; no README, só a linha de
    Before / After repete as ressalvas, e o mapeamento do brief e a tabela do scanner dizem o
    status e apontam para ela. Ficam repetindo só a O-7, que não tem linha em Before / After, e o
    F-9 na tabela do scanner, onde a ressalva (sem checagem de senha vazada) é a resposta.
    Princípio: DRY, uma fonte por fato; cada cópia a menos é um lugar a menos para esquecer. O
    custo é o cliente clicar uma vez para ver as ressalvas a partir do mapeamento.
  - **Teste** (`tests/config/finding-caveats.test.ts`, no `bun run test`): a linha de
    Before / After diz "Still open" se e só se a seção do relatório diz (nos dois sentidos, então
    ressalva que só existe no README também falha); outra linha de tabela do README que cita um
    achado aberto repete "Still open" ou aponta para `#before--after`; as tabelas de severidade e
    de achados citam cada achado uma vez e repetem a primeira palavra do status da seção. Só
    presença: não vê ressalva incompleta, que foi a maioria dos erros da #107.
  - **Julgamento:** a lista dos lugares onde um status vive e o passo "reler cada cópia item por
    item" ficam em `.claude/rules/finding-status.md`, com `paths:` no README, no relatório, no
    `docs/KNOWN_ISSUES.md` e no teste, e não no `AGENTS.md`, porque só valem ao editar esses
    arquivos (`.claude/rules/always-loaded.md`); o `REVIEW.md` manda o revisor fazer a mesma
    comparação. O `AGENTS.md` mantém a regra em uma linha, com "sem teste local" entre as
    ressalvas, e aponta para o arquivo.
  - **Lacunas achadas pelo teste na primeira execução:** o F-7 e a O-3 tinham a ressalva no
    README e não o rótulo "Still open" na seção; na tabela do scanner, as linhas do F-5, do F-6 e
    a "Not listed" (F-3, F-4, F-7, F-8) não tinham nem ressalva nem link, e no mapeamento, a da
    O-3.
  - **Lacunas achadas na leitura, que o teste não vê:** a seção do F-5 não trazia "o trainer não
    sai do estúdio", que só estava em "Builder's claims"; a linha do F-4 em Before / After não
    trazia "só um endereço de cada família testado", e a seção do F-4 não marcava como
    "Still open" a janela do deploy que o README já marcava; a linha do F-1 dizia "on every write
    path" com um teste que cobre só insert e update do owner pela Data API (o resto vem da
    documentação do PostgreSQL, como a seção já dizia).
  - **Ficam como estão, por julgamento:** a nota da O-5 no README não repete "o limite não cobre
    a taxa de devolução" (detalhe da configuração, na seção), e as linhas da O-7 dizem "every
    member" como o título da seção, que registra que só o owner e o próprio trainer foram
    observados (um trainer por estúdio no seed).
- **2026-12-08 ([#95]):** a revisão por agente (M8) roda **só com o MCP do stack local, somente
  leitura, contra as migrations da tag** `generated-baseline`, e vira uma seção do relatório
  ("Cross-check against an AI agent with the Supabase MCP server"), com os relatórios crus em
  `docs/agent-review/`.
  - **Servidor:** `http://127.0.0.1:54321/mcp?read_only=true&features=database,debugging`. O
    `tools/list` do servidor (`supabase` 0.17.0, CLI 3.4.0) mostrou `get_advisors`, o que fecha a
    dúvida da M8 no registro de 2026-11-28; com `read_only=true` o `apply_migration` some. O usuário do modo somente
    leitura, `supabase_read_only_user`, tem `BYPASSRLS` e `pg_read_all_data` (`pg_roles`), e não
    consegue `SET ROLE authenticated`: o agente lê as policies, não as executa.
  - **Agente isolado:** `claude -p` de uma pasta vazia, `--tools ""`, `--strict-mcp-config
    --mcp-config docs/agent-review/mcp.json`, `--allowedTools mcp__supabase`, `--setting-sources
    project`; sem acesso ao repositório nem ao código do app. Fora do `.mcp.json` versionado, para
    nenhuma sessão de trabalho ganhar o servidor sem pedir.
  - **Contra a tag, não a `main`:** a `main` já tem as correções, e o agente "perderia" achados que
    não existem mais no banco. Mesmo seed fictício da revisão manual.
  - **Três rodadas, conta por rodada:** a saída de um modelo varia; o relatório mostra "n/3" em vez
    de um sim ou não. Sem juiz cego: quem corrigiu as rodadas foi o revisor (limitação escrita).
  - **Injeção de prompt** (o risco que a doc do MCP aponta,
    <https://supabase.com/docs/guides/getting-started/mcp>): somente leitura, dados fictícios,
    nenhuma ferramenta além do banco, chamadas lidas depois de cada rodada.
- **2026-12-08 ([#99]):** **o stack local roda as versões de serviço padrão do CLI, as mesmas da
  CI, e não as do projeto vinculado.** Depois de todo `supabase link`, apagar
  `supabase/.temp/*-version` (o vínculo, `project-ref`, fica).
  - **Como o CLI 3.4.0 faz** (fonte lido na tag `v3.4.0`, <https://github.com/supabase/cli/tree/v3.4.0>):
    o `link` pergunta a versão de cada serviço ao projeto hospedado e grava `rest-`, `gotrue-` e
    `storage-version` ([`command-internal/link-services-core.ts`](https://github.com/supabase/cli/blob/v3.4.0/apps/cli/src/command-internal/link-services-core.ts#L78-L100),
    só com a service key); o PostgREST vem do `info.version` de `GET /rest/v1/`, com o prefixo
    `v` e sem conferir se a tag existe ([`command-internal/tenant-versions.ts`](https://github.com/supabase/cli/blob/v3.4.0/apps/cli/src/command-internal/tenant-versions.ts#L27-L40)).
    O `start` usa cada arquivo não vazio de `gotrue`, `rest`, `storage`, `realtime`, `studio`,
    `pgmeta`, `logflare` e `pooler` como tag da imagem ([`command-internal/service-version-overrides.ts`](https://github.com/supabase/cli/blob/v3.4.0/apps/cli/src/command-internal/service-version-overrides.ts#L28-L86)),
    e o `postgres-version` como tag do Postgres, que sem o arquivo volta ao padrão embutido
    ([`command-internal/db-image.ts`](https://github.com/supabase/cli/blob/v3.4.0/apps/cli/src/command-internal/db-image.ts#L91-L137),
    chamado em [`db-bootstrap/bootstrap-config.ts`](https://github.com/supabase/cli/blob/v3.4.0/apps/cli/src/command-internal/db-bootstrap/bootstrap-config.ts#L98-L113)).
    A mesma lógica aparece no binário instalado (`node_modules/@supabase/cli-windows-x64`).
  - **Saídas que o CLI oferece, descartadas:** não há flag nem chave de config para ignorar os
    arquivos. O modo `stack` (`SUPABASE_EXPERIMENTAL_STACK=1`) pula a leitura porque guarda o
    estado em `$SUPABASE_HOME` em vez de `supabase/.temp` ([`command-internal/stack-backend.ts`](https://github.com/supabase/cli/blob/v3.4.0/apps/cli/src/command-internal/stack-backend.ts#L26-L81)),
    mas troca o backend de `start`, `db`, `test` e outros comandos, e o guia de migração para a
    v3 o chama de experimental
    (<https://supabase.com/docs/guides/local-development/cli/migrating-to-v3>): trocar o backend
    do stack inteiro para não apagar arquivos é desproporcional. O `unlink` apaga a pasta
    `supabase/.temp` inteira, vínculo junto ([`commands/unlink/unlink.handler.ts`](https://github.com/supabase/cli/blob/v3.4.0/apps/cli/src/commands/unlink/unlink.handler.ts#L98),
    [`shared/config/legacy-project-state.layer.ts`](https://github.com/supabase/cli/blob/v3.4.0/apps/cli/src/shared/config/legacy-project-state.layer.ts#L70-L72)).
  - **Por que falhou:** o hospedado reporta o PostgREST `17.1`, e a série 17 só é publicada como
    `v17.1-middleware` e `v17.2-middleware` (Docker Hub e ghcr.io em 2026-12-08; `v17.1` dá 404).
    O `start` falhou com `ImagePrepullError` para `postgrest:v17.1` (reproduzido ao recriar o
    arquivo).
  - **Por que as versões padrão e não as do hospedado:** o portão é o `ci-passed`, e a CI não tem
    `supabase/.temp/`, então roda os padrões do CLI 3.4.0 (Auth v2.198.0, Storage v1.98.8,
    PostgREST v16.6, Postgres 17.12.0.002, lidos no log do `rls-gates`). Com os arquivos do `link`,
    o local rodava Auth v2.199.0 e Storage v1.100.0: um teste verde aqui não era o mesmo teste da
    CI. Para ver as do hospedado, leia os arquivos logo depois do `link`, antes de apagá-los (o
    `supabase services` com o projeto pausado mostrou só o Postgres na coluna `remote`). Custo aceito: o local deixa
    de rodar o Auth do hospedado; a leitura do fonte do Auth v2.199.0 do registro do F-6 continua
    sendo sobre o hospedado.
- **2026-12-08 ([#120]):** **os testes de achados já corrigidos ficam travados para o agente por
  managed settings (opção B da issue).** Lista explícita em `scripts/test-lock/locked-paths.ts`;
  o teste de um achado novo entra nela no PR da correção, e o dono reinstala com
  `bun scripts/test-lock/install.ts` num terminal de administrador.
  - **Por que managed settings:** no modo `auto`, escrita em `.claude/` vai ao classificador
    (<https://code.claude.com/docs/en/permission-modes.md>, "Protected paths"), então uma trava só no
    projeto o agente poderia remover; o `disableAllHooks` do projeto não desliga hook gerenciado e um
    `allow` do projeto não vence um `deny` gerenciado (<https://code.claude.com/docs/en/hooks.md>,
    <https://code.claude.com/docs/en/permissions.md>). Arquivo próprio em `managed-settings.d/`
    (<https://code.claude.com/docs/en/managed-settings.md>), para não sobrescrever outro.
  - **Camadas:** deny de `Edit` por caminho absoluto (`//c/...`; o que `/path` ancora nos managed
    settings não está documentado), hook `PreToolUse` em `Bash|PowerShell` com `onFailure: block`
    (cobertura do PowerShell pelo deny de `Edit` não documentada), aviso no `SessionStart` quando a
    instalação falta ou difere do repositório, e o job `test-lock` da CI, que lista no resumo os
    arquivos travados mudados e não reprova (o agente tem o `gh` do dono). Sandbox (WSL2) fora: no
    Windows nativo o shell roda sem sandbox, e a lacuna está no README.
  - **Desvio da decisão na issue:** ela previa uma cópia versionada dos managed settings conferida
    pela CI. Não há cópia: o `install.ts` gera o arquivo da lista na hora, e quem confere a cópia
    instalada contra o repositório é o aviso do `SessionStart`, porque a CI não lê
    `C:\Program Files`. O hook roda o Bun com `--config` apontando para um `bunfig.toml` vazio ao
    lado dele, porque o `preload` do `bunfig.toml` da pasta do projeto roda antes do script e pode
    encerrá-lo (sonda no PR); o resumo da CI lista também toda mudança em `scripts/test-lock/`,
    porque a lista é lida do próprio commit do PR.
  - **Custo aceito:** o hook procura o nome do arquivo no texto do comando, em qualquer repositório
    da máquina e também para leitura (`cat`, `git diff -- arquivo`); ler pelo Read e pelo Grep.
  - **Sondas (PR):** Edit, Write e caminho com outra caixa recusados pelo deny; redirecionamento no
    Bash e `Add-Content` no PowerShell recusados pelo hook; arquivo fora da lista editável; `bun -e`
    com o caminho montado em tempo de execução e apagar o arquivo gerenciado barrados só pelo
    classificador do modo `auto`; o arquivo gerenciado dá só `RX` ao grupo Usuários, e o agente roda
    sem elevação (o próprio `install.ts` sem elevação falhou com `EPERM`).
- **2026-12-10 ([#151]):** **`bunx`, `bun x`, `npx`, `npm exec` e `npm x` só rodam pacote já
  instalado no `node_modules`; um hook `PreToolUse` em `Bash|PowerShell` barra o resto.** Sem
  versão no spec, eles rodam o pacote local e, se não há, baixam do registro; com versão, o `bunx`
  ignora o local (<https://bun.com/docs/pm/bunx>), e o `npm exec` sem TTY assume `--yes`
  (<https://docs.npmjs.com/cli/v11/commands/npm-exec>). As duas guardas da cadeia de suprimento
  (`bun.lock` e `minimumReleaseAge`) ficam de fora nos dois casos.
  - **Regra:** a chamada passa só quando todo pacote que ela nomeia (posicional ou `-p`/`--package`)
    é um nome simples, sem versão nem tag, e existe em `node_modules/<nome>` ou `node_modules/.bin`
    do `cwd` do comando; flag desconhecida, spec que não é nome (git, URL, variável) ou launcher sem
    pacote barram (fail closed). O `--no-install` não basta: a documentação do Bun diz só "Skip
    installation if package is not already installed", sem garantir erro.
  - **Por que settings do projeto, e não managed como a [#120]:** o risco aqui é o agente esquecer
    uma regra escrita (o incidente da #122), não contorná-la de propósito; tirar o hook do
    `.claude/settings.json` passa pelo classificador do modo `auto`
    (<https://code.claude.com/docs/en/permission-modes.md>, "Protected paths") e aparece
    no diff do PR, e uma mudança no parser não exige reinstalação do dono como administrador.
  - **Custo aceito:** o hook lê texto, não executa o shell: o `echo` ou a mensagem de commit que cita
    uma chamada barrada também é barrada, um `cd` dentro do comando não muda a pasta onde ele procura
    o `node_modules`, e um script (`bun run`, arquivo `.sh`) que chama o launcher por dentro não é
    lido.
  - **Sondas (PR):** `echo` com `bun x wrangler@4.173.1` no Bash e com `npx wrangler` no PowerShell
    barrados pela sessão real; `bun x --no-install supabase --version` passou. Cada caso barrado
    afirma o motivo, e 14 mutações (uma por regra do `rules.ts`) reprovam cada uma ao menos uma
    asserção (lista no PR). Programa ou subcomando entre aspas (`& "C:/.../bun.exe" x`) e
    `npx.ps1` passavam (revisor); os testes novos reprovaram antes da correção. O ramo do
    `node_modules/.bin` do `hook.ts` foi visto falhando com um bin sem pacote de mesmo nome (`tsc`).
- **2026-12-10 ([#122]):** **o scan passivo do ZAP roda no `ci-passed` contra o build de produção
  servido por `wrangler dev --local` no runner, e reprova qualquer alerta acima de Info que não
  tenha sido triado.**
  - **Alvo:** o build é um Worker do Cloudflare (preset `cloudflare-module` do nitro); o servidor de
    dev serve módulos de fonte e não mostra os cabeçalhos de produção. O `wrangler` entra por
    `bun add -d` (4.172.1; a espera de 24 h pulou a 4.173.x) e roda com `--no-install`, só em
    `localhost`, sem telemetria. A borda da hospedagem do gerador fica de fora (terceiro).
  - **Ferramenta:** `zaproxy/action-af` com plano (`.github/zap/af-plan.yaml`), não a
    `action-baseline`: não pede token nem abre issue, e o plano comporta o scan autenticado depois.
    As duas rodam o container com `--network="host"` (código-fonte das actions), então `localhost`
    alcança o app. Imagem fixada em 2.17.1 por digest, porque a `stable` é refeita todo mês.
  - **Portão:** os alertas triados descem para Info por `alertFilter` e continuam no relatório; um
    passo lê o JSON e reprova o que sobrar acima de Info. O job `exitStatus` do ZAP conta alertas que
    um filtro rebaixou (bug aberto zaproxy/zaproxy#9021), por isso não é usado. Custo aceito: o filtro
    não é estrito como o `knownIssue` (a correção do F-10 não reprova sozinha a CI); o PR que
    corrige o F-10 remove os três filtros, e aí o portão passa a exigir os cabeçalhos.
  - **Triagem da 1ª rodada:** CSP, anti-clickjacking e `nosniff` viram o F-10 (Low, aberto); SRI no
    CSS do Google Fonts vira a O-8 (aceita: a folha muda por navegador, e o ASVS 5.0 3.6.1, nível 3,
    aceita decisão documentada); sessionStorage e "Modern Web Application" são só informativos.
- **2026-12-17 ([#154]):** **a CSP usa nonce por resposta, inclusive em estilos, e nasce no
  `src/server.ts`** (F-10).
  - **Onde:** o `server.ts` gera o nonce, entrega ao TanStack Start pelo `context` do segundo
    argumento de `handler.fetch` (<https://tanstack.com/start/latest/docs/framework/react/guide/server-entry-point>)
    e põe os cabeçalhos em toda resposta, inclusive a página de erro. Um middleware do Start não
    cobriria as respostas que o `server.ts` cria sozinho.
  - **Nonce, não lista de origens:** o ASVS 5.0 3.4.3 aceita a lista no nível 2, mas os scripts
    inline do TanStack Start exigiriam `'unsafe-inline'` sem nonce ou hash.
  - **Estilos sem `'unsafe-inline'`:** o ZAP (10055-6) dá risco médio a ele, e o portão reprovaria.
    Diálogos e selects recebem o nonce pelo `get-nonce` (já no `bun.lock`, agora dependência
    direta); a sonner não aceita nonce e entra por hash, que muda quando o CSS dela mudar.
  - **`frame-ancestors 'none'`, sem exceção para o editor do gerador:** a prévia dele mostra o app
    num frame e deve parar de funcionar (não testado). Liberar a origem dele deixaria um terceiro
    emoldurar o app em produção.
- **2026-12-22 ([#190]):** **a data de compatibilidade do Worker fica fixa no `wrangler.jsonc` da
  raiz, e o `dast` reprova o build que saia com outra.**
  - **Por quê:** sem data, o Nitro pede a de hoje; o mesmo commit gera um Worker diferente a cada
    dia, e o `workerd` do `bun.lock` não sobe quando a data passa da mais nova que ele aceita.
  - **Por que não o `compatibilityDate` do Nitro:** ele lê a data em UTC e a formata no fuso local,
    mais de uma vez (`formatDate`, `nitro/dist/_libs/compatx.mjs`, 3.0.260603-beta). Num build em
    `America/Sao_Paulo`, `2026-12-19` virou `2026-12-15`; na CI, em UTC, o erro não aparece. A data
    do `wrangler.jsonc` o Nitro copia sem converter, e o arquivo é o lugar que a Cloudflare documenta.
  - **Valor:** `2026-12-19`, a data com que o `dast` passou inteiro pela última vez antes da falha.
  - **Quando mudar:** sem prazo; o critério e as fontes estão no comentário do `wrangler.jsonc`.
- **2026-12-24 ([#156]):** **o `dast` reprova o build que escreva no stderr uma linha fora da lista
  de `scripts/build-warnings/triage.ts`.**
  - **Por que o stderr inteiro, e não a palavra "warn":** os avisos não têm formato comum; o do
    `vite-tsconfig-paths` não traz a palavra, e uma busca por ela no log da CI não o achou.
  - **Por que não uma opção do Vite:** o `customLogger` e o `onLog` só veem o que passa pelo Vite. O
    aviso do `inlineDynamicImports` sai do logger interno do Rolldown 1.2.1, e o pacote da Lovable
    chama `console.warn` direto; os dois vão para o stderr.
  - **Exceção que não casa mais também reprova:** a lista não guarda exceção vencida, e um stderr que
    deixe de ser capturado não passa em silêncio. Custo aceito: a atualização que corrigir um dos
    avisos (a do Nitro, provavelmente) reprova até alguém tirar a entrada.
  - **`pluginTimings` desligado no `vite.config.ts`:** o aviso depende da velocidade da máquina e
    deixaria o portão instável.
  - **Limite:** aviso que uma ferramenta escreva no stdout não é visto.
- **2026-12-24 ([#164]):** **o código lê cada variável `VITE_` com ponto (`import.meta.env.VITE_X`),
  e o `dast` faz o build com uma isca que ninguém lê e reprova se ela chegar ao navegador.**
  - **Por quê:** com colchetes, o Vite 8.4.0 troca o `import.meta.env` inteiro pelo objeto com todas
    as `VITE_` do ambiente do build; com ponto, só pelo valor lido. O [guia de variáveis](https://github.com/vitejs/vite/blob/v8.4.0/docs/guide/env-and-mode.md)
    não distingue as duas formas; a fonte é o código instalado (`node_modules/vite/dist/node/chunks/node.js`,
    linhas 18199 a 18256), e os dois builds do PR mostraram o mesmo.
  - **Por que não uma lista de nomes na CI:** o `src/vite-env.d.ts`, em modo estrito, já faz o `tsc`
    recusar nome não declarado. Os tipos aceitam colchetes num nome declarado; isso só a isca pega.
  - **Limite:** segredo posto numa das três variáveis que o app lê ainda vai para o navegador.
- **2026-12-24 ([#176]):** **as jornadas E2E que não tratam do anti-robô entram com o widget do
  Turnstile simulado** (`signInWithStubbedTurnstile`, `page.route`); o formulário e o Auth são os
  reais, e o Auth segue exigindo o token.
  - **Fontes:** o Playwright manda não testar servidores de terceiros e responder por eles com a
    Network API ("Avoid testing third-party dependencies", `best-practices-js.md`, tag `v1.65.1`).
    O tutorial da Cloudflare para E2E indica as chaves de teste, já em uso
    (<https://developers.cloudflare.com/turnstile/tutorials/excluding-turnstile-from-e2e-tests/>);
    com elas o widget ainda vem da Cloudflare, e foi ele que não respondeu no PR #169.
  - **Seguem no widget real:** cadastro/login, agendamento público, o axe das páginas públicas e o
    teste do F-10, que confere que a CSP deixa o widget rodar. Sem token, a falha cita o Turnstile.
  - **Custo aceito:** o Auth ainda consulta o Siteverify da Cloudflare, no servidor; uma queda dele
    reprova todo login. Nos logs do `rls-gates` desde a [#72], uma falha foi do widget e nenhuma
    do Siteverify.
  - **Recusado:** criar a sessão pela API de administrador (a rota `/verify` do Auth 2.198.0 não
    passa pelo `verifyCaptcha`, `internal/api/api.go`). Dispensaria a Cloudflare, mas prende o
    teste ao formato em que o supabase-js guarda a sessão, contra uma falha ainda não vista.


[#4]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/4
[#5]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/5
[#15]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/15
[#16]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/16
[#20]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/20
[#21]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/21
[#22]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/22
[#23]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/23
[#24]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/24
[#25]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/25
[#26]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/26
[#27]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/27
[#35]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/35
[#39]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/39
[#40]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/40
[#44]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/44
[#45]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/45
[#46]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/46
[#47]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/47
[#48]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/48
[#54]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/54
[#56]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/56
[#57]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/57
[#58]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/58
[#59]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/59
[#60]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/60
[#61]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/61
[#62]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/62
[#63]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/63
[#64]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/64
[#67]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/67
[#69]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/69
[#72]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/72
[#87]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/87
[#88]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/88
[#91]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/91
[#92]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/92
[#93]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/93
[#94]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/94
[#101]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/101
[#103]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/103
[#104]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/104
[#108]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/108
[#50]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/50
[#121]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/121
[#74]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/74
[#95]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/95
[#99]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/99
[#120]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/120
[#151]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/151
[#122]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/122
[#154]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/154
[#190]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/190
[#156]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/156
[#164]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/164
[#176]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/176
