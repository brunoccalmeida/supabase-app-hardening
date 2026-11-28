<!-- LTeX: language=pt-BR -->

# supabase-app-hardening - Regras do projeto

Regras que valem em todo chat e todo agente (o `CLAUDE.md` importa este arquivo). Plano, missões e decisões: [docs/PLANO_INICIAL.md](docs/PLANO_INICIAL.md). Estado entre chats: `docs/PROJECT_SESSION_SUMMARY.md`.

## O que é este projeto

Portfólio público que simula um serviço real: revisar a configuração de segurança de um app gerado por IA (Lovable + Supabase) antes do lançamento, achar falhas de segurança e de isolamento entre empresas, documentar com evidência, travar com testes e CI, e corrigir. O cliente que olha o repositório por ~2 minutos precisa ver **problema → prova → correção**.

Invariantes (valem em todo PR):

1. **Nunca plantar falhas.** Se o app vier com poucos achados, o relatório diz isso.
2. **O histórico até a tag `generated-baseline` é o app exatamente como saiu do gerador:** nunca alterar nem reescrever esse histórico, nem mover a tag. Como foi gerado: `docs/GENERATION.md`. O gerador escreveu o próprio `AGENTS.md` (`git show generated-baseline:AGENTS.md`), que este arquivo substitui: as "Project rules" dele são alegações do gerador a conferir na revisão, não regras deste projeto.
3. **Linguagem honesta:** "security review of the Supabase configuration (RLS, auth, keys)", nunca "penetration test"; o que a revisão não cobre fica escrito.
4. **Estado do banco, não status HTTP:** update/delete barrado por RLS pode responder 200 com 0 linhas; todo teste de isolamento confere o que ficou no banco.
5. **Falha conhecida afirma o comportamento correto:** `test.fail()` + `knownIssue('KI-x')` (pgTAP: `todo_start`/`todo_end`), nunca um teste que afirma o defeito.
6. **Nenhuma menção a empregador, nomes reais de empresas ou domínio financeiro**, nem nos dados fictícios.

## Regra de ouro: todo teste foi visto falhando

1. **Teste antes:** escreva o teste, rode e veja FALHAR pelo motivo esperado; implemente o mínimo; refatore com tudo verde.
2. **Mutação:** se o teste nasce verde, quebre de propósito o que ele protege (ex.: desligar a RLS de uma tabela) e veja-o falhar com mensagem útil; desfaça.

Registre no PR como o RED foi visto (comando e erro). Portões (advisor, CI, secret-scan) seguem a mesma regra: prove com uma sonda que reprovam o que devem.

## Melhores práticas sempre

- Havendo mais de um caminho, recomende o indicado pelas melhores práticas e cite o princípio (YAGNI, fail fast, least privilege, defense in depth...).
- Em dúvida, **consulte a documentação oficial na versão usada no projeto** antes de sugerir ou perguntar, sem citar de memória (skills `supabase-docs` e `github-docs`). A sugestão traz fontes, recomendação e o que é julgamento próprio.
- Sem atalhos por conveniência (`skip` para silenciar falha, desligar RLS para o teste passar, `any`). Desvio só com justificativa no PR ou na documentação.
- Cada dependência entra na missão que a usa (YAGNI).
- Regra deste arquivo que não siga as melhores práticas é substituída, não contornada.

## Ciclo de missão (uma missão por chat)

Contexto longo degrada a qualidade; cada chat cuida de **uma missão** e **o estado mora no repositório, não na conversa**.

**Início de cada chat** (automático, e quando o usuário disser "próxima missão"):

1. Ler o resumo de sessão.
2. Listar issues e PRs abertos (`gh issue list`, `gh pr list`).
3. Propor a missão de maior prioridade e confirmar com o usuário. Prioridade: bloqueio → segurança → visibilidade → dívida técnica (labels `priority: P0/P1/P2`). No empate, a de menor número.

**Fechamento** (automático): skill `/mission:close-mission` (plugin `mission`); o registro da missão vai no corpo do PR, e o resumo de sessão guarda só o estado e a próxima missão. Decisão duradoura vai para o "Registro de decisões" do plano.

**Contratos** do plugin `mission` ([formato](https://github.com/brunoccalmeida/automation-template/blob/main/plugins/mission/README.md)); contrato ausente faz a skill parar e perguntar.

| Contrato          | Valor                             |
| ----------------- | --------------------------------- |
| `main-branch`     | `main`                            |
| `gate`            | `ci-passed`                       |
| `session-summary` | `docs/PROJECT_SESSION_SUMMARY.md` |

## Gasto de tokens (contexto)

- Filtre saídas na origem (`grep`, `head`, `--jq`, `gh run view --log-failed`); nunca despeje log inteiro.
- Documentação web por seção ou página `.md`, nunca a página HTML inteira nem os `llms-full.txt`.
- Subagente só com motivo: trabalho paralelo independente, saída volumosa ou revisor independente.
- Modelo e esforço fixos durante o chat (trocar invalida o cache).
- Markdown em português começa com `<!-- LTeX: language=pt-BR -->` (depois do frontmatter, se houver).

## Espere o estado ficar pronto antes de agir

- **"Ainda não sei" não é "sim":** pendente, `UNKNOWN` ou resposta vazia significam esperar.
- **Espere por condição, nunca por tempo** (ex.: `supabase status` saudável, não `sleep`).
- **Checks de CI:** logo após um push, os checks verdes ainda são do commit anterior; consulte pelo SHA da head atual, e check ausente é pendente.

## Diagnóstico de erros

Nunca "chute" soluções: **observe** (mensagem completa, log do Postgres/Auth), **contextualize**, **investigue** o mesmo padrão em outros lugares (outras tabelas, outras operações), ache a **causa raiz**, **corrija** em todos os locais afetados e **valide** sem regressão.

Ao reportar: **erro observado**, **causa raiz**, **análise**, **solução proposta** com justificativa e **prevenção**.

## Comunicação

- O critério é **quem lê**. Tudo o que se dirige ao usuário sai em **português (Brasil)**, inclusive caixas de pergunta; a documentação interna (regras, plano, resumo de sessão) também.
- Em **inglês**, só o que é publicado com o código: código, commits, issues, PRs, README e `docs/AUDIT_REPORT.md`.
- Explicar o **porquê**; opiniões fundamentadas, não só concordância.

## Segurança

- Nunca commitar credenciais. A chave `service_role` (ou secret key) e senhas do banco só em `.env.local` (ignorado pelo `*.local` do `.gitignore`; o Vite o carrega sempre: <https://vite.dev/guide/env-and-mode>) ou em secrets do GitHub. **Nunca no `.env`:** o gerador o versionou, com a URL e a publishable key. A anon/publishable key é pública por desenho, e a proteção vem da RLS.
- Configuração dos testes vem de variáveis de ambiente validadas na inicialização; nunca no código.
- Ataques dos testes só contra o Supabase **local** ou o projeto próprio deste repositório, nunca contra terceiros.
- Não contorne as travas do agente nem a proteção da `main`.

## Git e Pull Requests

- **Conventional Commits** (`feat`, `fix`, `refactor`, `test`, `docs`, `style`, `perf`, `build`, `ci`, `chore`; escopo opcional), commits atômicos.
- Antes de commitar: `check` verde.
- **Nada vai direto para a `main`:** branch própria e PR.
- **Um PR aberto por vez**; trabalho pronto espera em commit local até a fila esvaziar.
- **Merge só pelo usuário** (skill `/mission:ship-pr`). Nunca `--admin`.
- Ruleset, visibilidade do repositório e demais configurações públicas: confirmar com o usuário antes.
- Não mexer em outros repositórios em paralelo, exceto Dependabot.

## Princípios

Explícito é melhor que implícito; simples é melhor que complexo; legibilidade conta; erros nunca passam em silêncio; diante da ambiguidade, recuse a tentação de adivinhar.
