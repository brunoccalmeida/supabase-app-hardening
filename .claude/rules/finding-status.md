---
paths:
  - "README.md"
  - "docs/AUDIT_REPORT.md"
  - "tests/config/finding-caveats.test.ts"
---

<!-- LTeX: language=pt-BR -->

# Status e ressalvas de achado (classe `missing-caveat`)

- **Fonte:** a seção do achado no `docs/AUDIT_REPORT.md`, com a linha `**Status:**` e os itens marcados "Still open". Ressalva que só aparece num resumo vai também para a seção.
- **Uma cópia das ressalvas no README:** a linha de Before / After. As outras tabelas do README dizem o status e apontam para ela (`#before--after`); só repete o "Still open" o achado que não tem linha ali (aberto, como a O-7) ou a linha em que a ressalva é a própria resposta (o F-9 na tabela do scanner).
- **O teste não basta:** o `tests/config/finding-caveats.test.ts` confere presença ("Still open" ou o link) e que as tabelas de severidade e de achados repetem o status da seção, não se a ressalva está completa.
- **Quem muda um status ou uma ressalva relê, item por item, cada cópia:**
  - no relatório: a seção, a tabela de severidade do resumo executivo, a tabela de achados, "Auth settings", "Builder's claims" e "Cross-check against Supabase's Postgres best practices";
  - no README: a linha de Before / After, a nota da O-5 abaixo dela, o mapeamento do brief e a tabela do scanner.
- **Prova:** a prova citada num resumo é a que o relatório cita.
