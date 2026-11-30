---
paths:
  - "tests/e2e/**"
  - "playwright.config.ts"
---

<!-- LTeX: language=pt-BR -->

# Testes E2E

Convenções da suíte `tests/e2e/` (Playwright, `bun run test:e2e`); o porquê está no "Registro de decisões" do plano (M6).

- O navegador só tem a publishable key e a sessão de um usuário, como em produção. O `observer` de `db.ts` (secret key) só arranja e limpa fixtures e julga cada jornada pelo que está no banco, nunca pelo toast.
- Tudo o que um teste cria leva o nome do projeto (`testInfo.project.name`), porque `desktop` e `mobile` rodam a mesma jornada: e-mails em `E2E_DOMAIN`, agendamentos pela nota. Limpeza antes e depois, porque a suíte roda duas vezes seguidas sem reset.
- Formulário de página renderizada no servidor (`/auth`) só depois de `waitForHydratedForm`: um clique antes da hidratação envia o formulário nativamente e recarrega a página.
- Checagem de ausência só depois de um controle positivo na mesma página; `toHaveCount(0)` logo após o `goto` passa antes de os dados chegarem.
- Jornada que passa desde o início é vista falhando numa sonda local (código quebrado de propósito, ou RLS desligada no banco local), e o banco volta com `bun run smoke`.
