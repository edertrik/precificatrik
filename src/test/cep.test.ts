import { afterEach, describe, expect, it, vi } from "vitest";
import { consultarCEP, preencherCEP, validarCEP } from "@/lib/cep";
import type { Pessoa } from "@/lib/store";

afterEach(() => vi.restoreAllMocks());
const response = (data: unknown) => new Response(JSON.stringify(data));
const registro = { cep: "89201-000", logradouro: "Rua do Príncipe", bairro: "Centro", localidade: "Joinville", uf: "SC" };

describe("consulta por CEP", () => {
  it("aceita CEP com ou sem hífen e rejeita entradas inválidas antes da consulta", async () => {
    expect(validarCEP("89201-000")).toBe("89201000");
    expect(validarCEP("89201000")).toBe("89201000");
    const fetch = vi.spyOn(globalThis, "fetch");
    await expect(consultarCEP("123")).rejects.toThrow("8 dígitos");
    expect(fetch).not.toHaveBeenCalled();
  });
  for (const tipo of ["cliente", "fornecedor"] as const) {
    it(`preenche endereço do ${tipo} preservando número, complemento e contato`, async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(response(registro));
      const dados = await consultarCEP("89201000");
      const pessoa: Pessoa = { id: "p", tipo, pf: true, documento: "12345678900", nome: "Ana", contato: "Ana", telefone: "47999999999", email: "ana@example.com", endereco: "", observacoes: "Manter", cep: "89201000", numero: "42", complemento: "Sala 3" };
      expect(preencherCEP(pessoa, dados)).toMatchObject({ tipo, logradouro: "Rua do Príncipe", bairro: "Centro", cidade: "Joinville", uf: "SC", cep: "89201-000", numero: "42", complemento: "Sala 3", telefone: "47999999999", email: "ana@example.com" });
      expect(preencherCEP({ ...pessoa, cep: "01001000" }, dados)).toEqual({ ...pessoa, cep: "01001000" });
    });
  }
  it("consulta serviço alternativo e mantém campos ausentes em CEP genérico", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("Rede")).mockResolvedValueOnce(response({ city: "Joinville", state: "SC", street: "", neighborhood: "" }));
    const dados = await consultarCEP("89201000");
    const p = { cep: "89201000", logradouro: "Rua informada", bairro: "Bairro informado" } as Pessoa;
    expect(preencherCEP(p, dados)).toMatchObject({ logradouro: "Rua informada", bairro: "Bairro informado", cidade: "Joinville", uf: "SC" });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("informa CEP inexistente", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(response({ erro: true }));
    await expect(consultarCEP("00000000")).rejects.toThrow("não encontrado");
  });
  it("informa indisponibilidade sem alterar cadastro", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Rede"));
    await expect(consultarCEP("89201000")).rejects.toThrow("indisponível");
  });
});