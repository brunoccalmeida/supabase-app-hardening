<!-- LTeX: language=pt-BR -->

# CLAUDE.md

Regras gerais de todo projeto: [`.claude/rules/core.md`](.claude/rules/core.md), que vem do [automation-template](https://github.com/brunoccalmeida/automation-template) e não é editado aqui. Regras deste projeto: [`AGENTS.md`](AGENTS.md) (formato aberto de instruções para agentes), importado abaixo porque o Claude Code só lê o `AGENTS.md` sozinho quando não existe `CLAUDE.md` ([memory](https://code.claude.com/docs/en/memory.md)). Por que as regras sempre carregadas ficam curtas: [`docs/ai-workflow/`](docs/ai-workflow/README.md).

@AGENTS.md

## Contratos

Valores que o `core.md` e o plugin `mission` usam neste repositório.

| Contrato          | Valor                                       |
| ----------------- | ------------------------------------------- |
| `check`           | Não definido: vem na M0c-b ([#5][m0cb])     |
| `test`            | Não definido: vem na M0c-b ([#5][m0cb])     |
| `smoke`           | Não definido                                |
| `main-branch`     | `main`                                      |
| `gate`            | `ci-passed`                                 |
| `session-summary` | `docs/PROJECT_SESSION_SUMMARY.md`           |

[m0cb]: https://github.com/brunoccalmeida/supabase-app-hardening/issues/5

## Idioma

Documentation language: Portuguese (Brazil), para a documentação interna; o que é publicado com o código fica em inglês (ver a exceção abaixo).

## Exceções ao núcleo

- **"Engineering defaults", idioma da documentação.** O `core.md` prevê um único idioma de documentação. Aqui há dois, porque há dois públicos: a documentação interna (regras, plano, resumo de sessão) fica em português, a língua do dono, que a lê em todo chat; o que é publicado com o código (código, commits, issues, PRs, `README.md`, `docs/AUDIT_REPORT.md`) fica em inglês, para o cliente que avalia o portfólio.
- **"Git and pull requests", `.env` fora do Git.** O gerador versionou o `.env` (URL e publishable key, públicas por desenho), e o histórico até `generated-baseline` não é reescrito (`AGENTS.md`, invariante 2). Tirar o `.env` do rastreamento é achado da auditoria (M2), não desta configuração; até lá, segredo só em `.env.local`, e o secret-scan reprova qualquer outra chave que caia no `.env`.
- **`.claude/settings.json`, regras de deny a mais.** O arquivo é do template, mas aqui ele também nega push direto para a `main` e `Edit` do `.env`, como defesa em profundidade: o `.env` versionado é o ponto onde um segredo escaparia. O `copier update` faz merge de três vias e preserva as linhas a mais enquanto o template não mudar as mesmas linhas.
