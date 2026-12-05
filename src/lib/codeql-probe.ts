// Probe for #121: user input from the URL into eval (CodeQL js/code-injection).
// Reverted in the same PR.
export function runFromQuery(): unknown {
  return eval(new URLSearchParams(window.location.search).get("code") ?? "");
}
