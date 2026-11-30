---
paths:
  - "tests/isolation/**"
---

<!-- LTeX: language=pt-BR -->

# Testes de isolamento

Convenções da suíte `tests/isolation/` (Vitest, projeto `isolation`, `bun run test:isolation`); o porquê está no "Registro de decisões" do plano (M3a).

- Ataque só com `anonClient()` ou `signedIn(user)` de `clients.ts`: publishable key e sessão de um usuário do seed. O `observer` (secret key) só arranja fixtures e lê o estado do banco; nunca é o atacante.
- Toda escrita é julgada pelo que o `observer` lê depois (`rowsIn`), nunca pelo status ou pelo retorno do atacante. Update e delete conferem antes que a linha existe, para um teste não passar porque a linha já tinha sumido.
- Delete mira linha que só a RLS protege: fixture criada pelo `observer`, não linha do seed que uma FK `RESTRICT`, um `UNIQUE` ou uma cascata já protege. O delete do estúdio vai por último no arquivo.
- Insert também só esbarra na RLS: a linha plantada não pode violar um `UNIQUE`, uma FK ou um `CHECK` (membro novo de um estúdio é um usuário sem estúdio, por causa do `UNIQUE (user_id)` de `studio_members`; #101). A sonda de RLS desligada mostra a linha gravada, não um `23505`.
- IDs fixos para o que o teste insere, e limpeza pelo `observer` antes e depois (`beforeEach`/`afterEach` ou `beforeAll`/`afterAll`): a suíte roda duas vezes seguidas sem reset, e uma linha deixada por uma execução interrompida não faz um `knownIssue` falhar com o defeito já corrigido.
- Defeito aberto: `knownIssue("KI-x", …)` de `known-issue.ts`, com a entrada em `docs/KNOWN_ISSUES.md`. Antes de marcar, rodar como `test` comum e ver a falha pelo motivo do defeito. Setup (login, fixtures) fica em hook, porque falha de hook reprova o arquivo em vez de virar `expected fail`.
- Server function: `callServerFn` de `server-fn.ts`, contra o servidor de dev que o `globalSetup` (`app-server.ts`) sobe na 8080. No corpo de um `knownIssue` a chamada nunca lança nem confere o status: chamada quebrada não grava nada e reprova pelo `test.fails` estrito, desde que "nada gravado" faça a asserção passar; quando também a reprova (por exemplo, "exatamente um"), a chamada vai para o hook, que confere que ela gravou. `resultOf` (que lança) só em hook. Arquivo novo de server function entra na lista de `tests/support/dev-server.ts`.
- Linha criada pelo servidor não tem ID fixo: o teste a marca (e-mail em `TEST_DOMAIN`, nota "Booked online" de `createBooking`) e limpa por essa marca, como `removeOnlineBookings`.
- Teste que passa desde o início é visto falhando numa sonda local (por exemplo, RLS desligada) num banco recém-semeado, e o banco volta com `bun run smoke`.
- Agendamento público: cada visitante com o próprio `newVisitorIp()` de `public-booking.ts`, porque o limite por visitante (IPv4 ou /64 do IPv6) do `createBooking` (F-8) dura uma hora e passaria de um teste e de uma execução para a outra. A suíte exige `TURNSTILE_SECRET_KEY` igual à chave de teste que sempre aprova, e ela aceita qualquer token: token rejeitado só nos testes unitários de `booking-guard.server.ts`. A verificação ainda chama a Siteverify real, e o `createBooking` recusa quando ela não responde: a suíte precisa de internet.
