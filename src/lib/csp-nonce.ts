import { createIsomorphicFn, getGlobalStartContext } from "@tanstack/react-start";
import { setNonce } from "get-nonce";

// The nonce of the response's Content-Security-Policy (src/server.ts). The browser reads it from
// the meta tag the router renders, and hands it to the dialogs and selects, which add a <style>
// when they open and take its nonce from get-nonce.
export const getCspNonce = createIsomorphicFn()
  .server((): string | undefined => getGlobalStartContext()?.cspNonce)
  .client((): string | undefined => {
    const nonce = document.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]')?.content;
    if (nonce) setNonce(nonce);
    return nonce;
  });
