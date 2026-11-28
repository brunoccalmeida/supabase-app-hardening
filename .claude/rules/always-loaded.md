---
paths:
  - "CLAUDE.md"
  - "AGENTS.md"
---

<!-- LTeX: language=pt-BR -->

# Regras sempre carregadas

O `CLAUDE.md` e o `AGENTS.md` são lidos em toda sessão e por todo agente; só entra neles o que vale em qualquer missão e não expira com ela.

- Fica de fora o que tem prazo de validade curto: estado, datas, versões, pendências, achados e o que só vale "até a missão X". Vai para o `session-summary`.
- Fica de fora o que só serve a uma missão ou a uma parte do código: decisão e contexto de missão vão para o "Registro de decisões" do plano; regra de uma área, para `.claude/rules/` com `paths:`; procedimento, para uma skill.
- Exceção ao núcleo que depende de um estado temporário fica no `CLAUDE.md`, porque o `core.md` exige, e diz qual mudança a apaga.
- Ao editar um dos dois arquivos, revise o arquivo inteiro contra esta regra, não só o trecho mudado.
