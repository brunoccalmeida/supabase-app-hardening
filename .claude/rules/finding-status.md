---
paths:
  - "README.md"
  - "docs/AUDIT_REPORT.md"
  - "docs/KNOWN_ISSUES.md"
  - "docs/THREAT_MODEL.md"
  - "tests/config/finding-caveats.test.ts"
---

<!-- LTeX: language=pt-BR -->

# Status e ressalvas de achado (classe `missing-caveat`)

- **Fonte:** a seção do achado no `docs/AUDIT_REPORT.md`, com a linha `**Status:**` e os itens marcados "Still open". Ressalva que só aparece num resumo vai também para a seção.
- **Que ressalvas contam:** cada item "Still open" e o que a seção diz que não foi testado, rodado ou observado ("Not tested", "not run", "No local test", "Not covered"): prova que é só a leitura de um arquivo de configuração, uma sonda no projeto hospedado, a leitura de código-fonte ou a documentação. O resumo não afirma como testado o que a seção diz que veio de outra fonte.
- **Uma cópia das ressalvas no README:** a linha de Before / After. As outras tabelas do README dizem o status e apontam para ela (`#before--after`); só repete o "Still open" o achado que não tem linha ali (um achado aberto) ou a linha em que a ressalva é a própria resposta (o F-9 na tabela do scanner). Numa linha que cita vários achados, diga para qual deles o link leva às ressalvas. O `docs/THREAT_MODEL.md` segue a mesma regra: cada linha que cita um achado diz o status e aponta para `../README.md#before--after`.
- **Achado aberto, sem linha no Before / After:** cada cópia que o cita (README, modelo de ameaças) repete todas as ressalvas da seção, uma a uma, inclusive os itens "Not verified" e "Not covered"; o "Still open" sozinho não basta.
- **O teste não basta:** o `tests/config/finding-caveats.test.ts` confere presença ("Still open" ou o link, no README e no modelo de ameaças), que o modelo cita cada achado e observação que o README cita e que as tabelas de severidade e de achados repetem o status da seção. Não vê ressalva incompleta, e numa linha que cita vários achados abertos o "Still open" de um satisfaz os outros.
- **Quem muda um status ou uma ressalva relê, item por item, cada cópia:**
  - no relatório: a seção, o "Bottom line" e a tabela de severidade do resumo executivo, "Hosted project state", "Auth settings", a tabela de achados, "Builder's claims" e "Cross-check against Supabase's Postgres best practices";
  - no README: a linha de Before / After, a nota da O-5 abaixo dela, o mapeamento do brief e a tabela do scanner;
  - no `docs/KNOWN_ISSUES.md`: o KI do achado, se houver;
  - no `docs/THREAT_MODEL.md`: cada linha que cita o achado;
  - o que a lista acima não prevê: `git grep -n -w "<ID>" -- README.md docs/` e leia cada linha, porque outras seções citam o achado (o F-8 e a O-4 dependem da O-5; o F-6, do F-8), assim como "Limitations" e, no README, "What this review does not cover" e "Run locally".
- **Prova:** a prova citada num resumo é a que o relatório cita.
