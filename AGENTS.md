<!-- LTeX: language=pt-BR -->

# supabase-app-hardening - Regras do projeto

Regras só deste repositório; as gerais (teste visto falhando, fontes antes de propor, ciclo de missão, tokens, espera por condição, diagnóstico, Git) estão no [`.claude/rules/core.md`](.claude/rules/core.md), e os contratos, o idioma e as exceções ao núcleo, no [`CLAUDE.md`](CLAUDE.md). Plano, missões e decisões: [docs/PLANO_INICIAL.md](docs/PLANO_INICIAL.md).

## O que é este projeto

Portfólio público que simula um serviço real: revisar a configuração de segurança de um app gerado por IA (Lovable + Supabase) antes do lançamento, achar falhas de segurança e de isolamento entre empresas, documentar com evidência, travar com testes e CI, e corrigir. O cliente que olha o repositório por ~2 minutos precisa ver **problema → prova → correção**.

Invariantes (valem em todo PR):

1. **Nunca plantar falhas.** Se o app vier com poucos achados, o relatório diz isso.
2. **O histórico até a tag `generated-baseline` é o app exatamente como saiu do gerador:** nunca alterar nem reescrever esse histórico, nem mover a tag. Como foi gerado: `docs/GENERATION.md`. O gerador escreveu o próprio `AGENTS.md` (`git show generated-baseline:AGENTS.md`), que este arquivo substitui: as "Project rules" dele são alegações do gerador a conferir na revisão, não regras deste projeto.
3. **Linguagem honesta:** "security review of the Supabase configuration (RLS, auth, keys)", nunca "penetration test"; o que a revisão não cobre fica escrito.
4. **Estado do banco, não status HTTP:** update/delete barrado por RLS pode responder 200 com 0 linhas; todo teste de isolamento confere o que ficou no banco.
5. **Falha conhecida afirma o comportamento correto:** `test.fail()` + `knownIssue('KI-x')` (pgTAP: `todo_start`/`todo_end`), nunca um teste que afirma o defeito.
6. **Nenhuma menção a empregador, nomes reais de empresas ou domínio financeiro**, nem nos dados fictícios.

## Testes e portões

- Registre no PR como o RED foi visto (comando e erro); o registro da missão mora no corpo do PR.
- Portões deste projeto (Security Advisor, CI, secret-scan) também são provados com uma sonda que reprovam o que devem.
- Atalho proibido também vale para o banco: nunca desligar a RLS ou dar `GRANT` a mais para um teste passar.

## Documentação e dependências

- Dúvida sobre Supabase ou GitHub: skills `supabase-docs` e `github-docs`, na versão usada no projeto.
- Cada dependência entra na missão que a usa (YAGNI).
- Markdown em português começa com `<!-- LTeX: language=pt-BR -->` (depois do frontmatter, se houver).

## Missões

- Prioridade pelas labels `priority: P0/P1/P2`; no empate, a issue de menor número. "Próxima missão" dispara o início de ciclo.
- Decisão duradoura vai para o "Registro de decisões" do plano; o resumo de sessão guarda só o estado e a próxima missão.

## Comunicação

Tudo o que se dirige ao usuário sai em português (Brasil), inclusive caixas de pergunta; o que vai em inglês e o porquê estão no `CLAUDE.md`, "Exceções ao núcleo".

## Segurança

- A chave `service_role` (ou secret key) e senhas do banco só em `.env.local` (ignorado pelo `*.local` do `.gitignore`; o Vite o carrega sempre: <https://vite.dev/guide/env-and-mode>) ou em secrets do GitHub. **Nunca no `.env`:** o gerador o versionou, com a URL e a publishable key. A anon/publishable key é pública por desenho, e a proteção vem da RLS.
- Configuração dos testes vem de variáveis de ambiente validadas na inicialização; nunca no código.
- Ataques dos testes só contra o Supabase **local** ou o projeto próprio deste repositório, nunca contra terceiros.
- Não contorne as travas do agente nem a proteção da `main`.

## Git e GitHub

- Antes de commitar: `check` verde.
- **Nada vai direto para a `main`:** branch própria e PR.
- Ruleset, visibilidade do repositório e demais configurações públicas: confirmar com o usuário antes.
- Não mexer em outros repositórios em paralelo, exceto Dependabot.

## Princípios

Explícito é melhor que implícito; simples é melhor que complexo; legibilidade conta; erros nunca passam em silêncio; diante da ambiguidade, recuse a tentação de adivinhar.
