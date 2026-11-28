<!-- LTeX: language=pt-BR -->

# CLAUDE.md

Regras gerais de todo projeto: [`.claude/rules/core.md`](.claude/rules/core.md), que vem do [automation-template](https://github.com/brunoccalmeida/automation-template) e não é editado aqui. Regras deste projeto: [`AGENTS.md`](AGENTS.md) (formato aberto de instruções para agentes), importado abaixo porque o Claude Code só lê o `AGENTS.md` sozinho quando não existe `CLAUDE.md` ([memory](https://code.claude.com/docs/en/memory.md)). Por que as regras sempre carregadas ficam curtas: [`docs/ai-workflow/`](docs/ai-workflow/README.md).

@AGENTS.md

## Contratos

Valores que o `core.md` e o plugin `mission` usam neste repositório.

| Contrato          | Valor                                       |
| ----------------- | ------------------------------------------- |
| `check`           | `bun run check`                             |
| `test`            | `bun run test`                              |
| `smoke`           | `bun run smoke`, depois de `bun run db:start` |
| `main-branch`     | `main`                                      |
| `gate`            | `ci-passed`                                 |
| `session-summary` | `docs/PROJECT_SESSION_SUMMARY.md`           |

## Idioma

Documentation language: Portuguese (Brazil), para a documentação interna; o que é publicado com o código fica em inglês (ver a exceção abaixo).

## Exceções ao núcleo

- **"Engineering defaults", idioma da documentação.** O `core.md` prevê um único idioma de documentação. Aqui há dois, porque há dois públicos: a documentação interna (regras, plano, resumo de sessão) fica em português, a língua do dono, que a lê em todo chat; o que é publicado com o código (código, commits, issues, PRs, `README.md`, `docs/AUDIT_REPORT.md`) fica em inglês, para o cliente que avalia o portfólio.
- **"Git and pull requests", `.env` fora do Git.** O gerador versionou o `.env` (URL e publishable key, públicas por desenho), e o histórico até `generated-baseline` não é reescrito (`AGENTS.md`, invariante 2). Tirá-lo do Git é recomendação da revisão (observação O-3 do `docs/AUDIT_REPORT.md`); o PR dessa correção apaga esta exceção.
- **"Every test was seen failing", registro no commit.** Aqui o RED (comando e erro) vai no corpo do PR, que é o registro da missão e que o squash grava na `main` (plugin `mission`, `close-mission`). Motivo: sondas de portão são commits revertidos no mesmo PR, e o registro junto fica legível num lugar só.
