<!-- LTeX: language=pt-BR -->

# Instruções de revisão

Verificações específicas deste repositório para o `mission:reviewer`, somadas à lista dele. As regras gerais estão no [`.claude/rules/core.md`](.claude/rules/core.md), no [`CLAUDE.md`](CLAUDE.md) e no [`AGENTS.md`](AGENTS.md), cujas invariantes são as que este arquivo manda conferir no diff.

## Sempre verificar

- **Nenhuma falha plantada:** mudança no comportamento do app (`src/`, `supabase/migrations/`) só num PR de correção que cita o achado do relatório; nunca para criar ou piorar um achado (invariante 1).
- **Linha de base intacta:** nada reescreve o histórico até a tag `generated-baseline` nem move a tag; o relatório cita código do gerador pela tag ou por SHA anterior a ela, não pela `main`, que já foi reformatada (invariante 2).
- **Linguagem honesta:** texto publicado diz "security review of the Supabase configuration", nunca "penetration test" ou "pentest", e o que a revisão não cobre fica escrito (invariante 3).
- **Estado do banco:** todo teste de isolamento confere as linhas que ficaram no banco depois do update/delete, não só o status HTTP (invariante 4).
- **Falha conhecida afirma o correto:** defeito aberto é `knownIssue('KI-x', …)` de `tests/isolation/known-issue.ts`, sobre o `test.fails` estrito do Vitest (pgTAP: `todo_start`/`todo_end`, que não reprova quando o teste passa; ver o plano, M3b), e o KI existe em `docs/KNOWN_ISSUES.md`; nunca uma asserção que espera o defeito (invariante 5).
- **Nenhum atalho no banco:** nenhum teste ou migration desliga a RLS, dá `GRANT` a mais ou usa a `service_role` para um teste de isolamento passar.
- **Segredo fora do `.env`:** a `service_role`/secret key e senhas do banco só em `.env.local` ou secrets do GitHub; configuração de teste vem de variável de ambiente validada na inicialização.
- **Dados fictícios limpos:** nenhum empregador, nome real de empresa ou domínio financeiro, nem em seeds e fixtures (invariante 6).
- **Portão novo provado:** job novo no CI está no `needs` do `ci-passed`, e o corpo do PR diz como ele foi visto falhando.
- **Ressalva completa (classe `missing-caveat`):** para cada achado cujo status ou ressalva o diff muda, compare os itens "Still open" da seção do relatório, um a um, com cada cópia que o [`.claude/rules/finding-status.md`](.claude/rules/finding-status.md) lista; o `finding-caveats.test.ts` só confere que a ressalva ou o link existem.
- **Idioma:** código, commits, `README.md` e `docs/AUDIT_REPORT.md` em inglês; documentação interna em pt-BR, com o cabeçalho LTeX.

## Não reportar

- O que `tsc`, ESLint e Prettier já impõem (tipos, estilo, formatação), e os warnings `react-refresh/only-export-components` dos componentes shadcn em `src/components/ui/`.
- O que o `core-checks` já barra: encoding, segredos (gitleaks) e auditoria dos workflows (zizmor).
