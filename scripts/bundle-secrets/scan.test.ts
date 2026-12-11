import { describe, expect, it } from "vitest";
import { findSecrets } from "./scan";

// Keys are built at run time so the secret scan of the repository has nothing to flag here.
function jwt(payload: object): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${part({ alg: "HS256", typ: "JWT" })}.${part(payload)}.${"s".repeat(43)}`;
}
const secretKey = `sb_secret_${"Ab3-_x".repeat(5)}Z`;
const serviceRoleKey = jwt({ iss: "supabase-demo", role: "service_role", exp: 1983812996 });
const anonKey = jwt({ iss: "supabase-demo", role: "anon", exp: 1983812996 });

describe("findSecrets", () => {
  it("finds a secret key", () => {
    expect(findSecrets(`const k="${secretKey}";`)).toEqual(["secret key (sb_secret_…)"]);
  });

  it("finds a service_role JWT", () => {
    expect(findSecrets(`const k="${serviceRoleKey}";`)).toEqual(["service_role JWT"]);
  });

  it("finds each key once per occurrence", () => {
    expect(findSecrets(`${secretKey} ${serviceRoleKey} ${secretKey}`)).toEqual([
      "secret key (sb_secret_…)",
      "secret key (sb_secret_…)",
      "service_role JWT",
    ]);
  });

  it("accepts the sb_secret_ prefix check that supabase-js ships", () => {
    expect(
      findSecrets("e=>e.startsWith(`sb_publishable_`)||e.startsWith(`sb_secret_`),$i=`sb_temp_`"),
    ).toEqual([]);
  });

  it("accepts the publishable key and an anon JWT", () => {
    expect(findSecrets(`"sb_publishable_${"a".repeat(31)}" "${anonKey}"`)).toEqual([]);
  });

  it("accepts a JWT-shaped string whose payload is not JSON", () => {
    expect(findSecrets(`eyJhbGciOiJIUzI1NiJ9.eyJub3QganNvbg.${"s".repeat(43)}`)).toEqual([]);
  });
});
