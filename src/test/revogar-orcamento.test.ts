import { beforeEach, describe, expect, it, vi } from "vitest";
const db = vi.hoisted(() => ({ row: null as { edit_key_hash: string | null } | null, error: null as unknown, deleteError: null as unknown, filters: [] as [string, string][], removed: false }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({
  inputValidator: (validate: (x: unknown) => unknown) => ({ handler: (handler: (x: { data: unknown }) => unknown) => (x: { data: unknown }) => handler({ data: validate(x.data) }) }),
}) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => ({
  select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: db.row, error: db.error }) }) }),
  delete: () => { db.removed = true; const chain = { eq: (k: string, v: string) => { db.filters.push([k, v]); return chain; }, then: (resolve: (x: unknown) => unknown) => resolve({ error: db.deleteError }) }; return chain; },
}) } }));
import { revogarOrcamento } from "@/lib/orcamento-online.functions";
const token = "a".repeat(64), chave = "b".repeat(64);
const hash = async () => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(chave))), (b) => b.toString(16).padStart(2, "0")).join("");
beforeEach(() => { db.row = null; db.error = null; db.deleteError = null; db.filters = []; db.removed = false; });
describe("revogação do link de orçamento", () => {
  it("só exclui com a chave do publicador e limita a exclusão ao token e hash verificados", async () => {
    const h = await hash(); db.row = { edit_key_hash: h };
    await expect(revogarOrcamento({ data: { token, chave } })).resolves.toEqual({ ok: true });
    expect(db.removed).toBe(true); expect(db.filters).toEqual([["token", token], ["edit_key_hash", h]]);
  });
  it("o token público não basta para revogar", async () => {
    db.row = { edit_key_hash: await hash() };
    await expect(revogarOrcamento({ data: { token, chave: "c".repeat(64) } })).rejects.toThrow("autorizar");
    expect(db.removed).toBe(false);
  });
  it("rejeita registros antigos sem chave", async () => {
    db.row = { edit_key_hash: null };
    await expect(revogarOrcamento({ data: { token, chave } })).rejects.toThrow("autorizar"); expect(db.removed).toBe(false);
  });
  it("permite repetir quando o link já foi removido", async () => {
    await expect(revogarOrcamento({ data: { token, chave } })).resolves.toEqual({ ok: true }); expect(db.removed).toBe(false);
  });
  it("falha de leitura não é confundida com link removido", async () => {
    db.error = new Error("offline");
    await expect(revogarOrcamento({ data: { token, chave } })).rejects.toThrow("Tente novamente"); expect(db.removed).toBe(false);
  });
  it("não confirma revogação quando a exclusão falha", async () => {
    db.row = { edit_key_hash: await hash() }; db.deleteError = new Error("offline");
    await expect(revogarOrcamento({ data: { token, chave } })).rejects.toThrow("Tente novamente");
  });
});
