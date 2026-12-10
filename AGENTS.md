<!-- LTeX: language=pt-BR -->

# supabase-app-hardening - Regras do projeto

Regras só deste repositório; as gerais (teste visto falhando, fontes antes de propor, ciclo de missão, tokens, espera por condição, diagnóstico, Git) estão no [`.claude/rules/core.md`](.claude/rules/core.md), e os contratos, o idioma e as exceções ao núcleo, no [`CLAUDE.md`](CLAUDE.md). Plano, missões e decisões: [docs/PLANO_INICIAL.md](docs/PLANO_INICIAL.md).

## O que é este projeto

Portfólio público que simula um serviço real: revisar a configuração de segurança de um app gerado por IA (Lovable + Supabase) antes do lançamento, achar falhas de segurança e de isolamento entre empresas, documentar com evidência, travar com testes e CI, e corrigir. O cliente que olha o repositório por ~2 minutos precisa ver **problema → prova → correção**.

Invariantes (valem em todo PR):

1. **Nunca plantar falhas.** Se o app vier com poucos achados, o relatório diz isso.
2. **O histórico até a tag `generated-baseline` é o app exatamente como saiu do gerador:** nunca alterar nem reescrever esse histórico, nem mover a tag.
3. **Linguagem honesta:** "security review of the Supabase configuration (RLS, auth, keys)", nunca "penetration test"; o que a revisão não cobre fica escrito.
4. **Estado do banco, não status HTTP:** update/delete barrado por RLS pode responder 200 com 0 linhas; todo teste de isolamento confere o que ficou no banco.
5. **Falha conhecida afirma o comportamento correto:** `knownIssue('KI-x', …)`, que usa o `test.fails` estrito do Vitest (pgTAP: `todo_start`/`todo_end`, que não reprova quando o teste passa; ver o plano, M3b), nunca um teste que afirma o defeito.
6. **Nenhuma menção a empregador, nomes reais de empresas ou domínio financeiro**, nem nos dados fictícios.

## Testes e portões

- Portões deste projeto (Security Advisor, CI, secret-scan) também são provados com uma sonda que reprovam o que devem.
- Atalho proibido também vale para o banco: nunca desligar a RLS ou dar `GRANT` a mais para um teste passar.
- **Trava dos testes de aceitação** ([#120](https://github.com/brunoccalmeida/supabase-app-hardening/issues/120), opção B): os arquivos de `scripts/test-lock/locked-paths.ts` ficam travados para o agente por managed settings (deny de `Edit` e hook em `Bash`/`PowerShell`). Teste de achado novo entra na lista no PR da correção. Só o dono destrava, num terminal de administrador, de um destes dois modos: (a) para um arquivo, tira-o da lista e roda, na raiz do repositório, `bun scripts/test-lock/install.ts`; (b) para tudo, apaga `C:\Program Files\ClaudeCode\managed-settings.d\supabase-app-hardening-test-lock.json` e não roda o instalador. O `install.ts` também reinstala depois que a lista muda. Bloqueado pela trava: pare e peça ao dono, nunca contorne.

## Documentação e dependências

- Dúvida sobre Supabase ou GitHub: skills `supabase-docs` e `github-docs`, na versão usada no projeto.
- Cada dependência entra na missão que a usa (YAGNI).
- Ferramenta de linha de comando entra por `bun add -d <pacote>` (passa pelo `bun.lock`, pela espera de 24 h do `bunfig.toml` e pelo diff do PR) e roda com `bun x --no-install <bin>`. Nunca `bun x <pacote>@<versão>`, nem `bunx`/`npx`/`npm exec` de pacote fora do `node_modules`: o hook de [#151](https://github.com/brunoccalmeida/supabase-app-hardening/issues/151) (`scripts/package-download/`) barra.
- Texto público que resume um achado repete a ressalva que o relatório registra ("Still open", sem teste local) e cita a prova que o relatório cita (classe `missing-caveat`); a fonte, a única cópia das ressalvas no README e a lista dos lugares onde um status vive estão em [`.claude/rules/finding-status.md`](.claude/rules/finding-status.md).
- Markdown em português começa com `<!-- LTeX: language=pt-BR -->` (depois do frontmatter, se houver).

## Missões

- Prioridade pelas labels `priority: P0/P1/P2`; no empate, a issue de menor número. "Próxima missão" dispara o início de ciclo.
- Decisão duradoura vai para o "Registro de decisões" do plano; o resumo de sessão guarda só o estado e a próxima missão.

## Comunicação

Tudo o que se dirige ao usuário sai em português (Brasil), inclusive caixas de pergunta; o que vai em inglês e o porquê estão no `CLAUDE.md`, "Exceções ao núcleo".

## Segurança

- A chave `service_role` (ou secret key) e senhas do banco só em `.env.local` (ignorado pelo `*.local` do `.gitignore`; o Vite o carrega sempre: <https://vite.dev/guide/env-and-mode>) ou em secrets do GitHub. A anon/publishable key é pública por desenho, e a proteção vem da RLS.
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
