import { afterEach, describe, expect, it, vi } from "vitest";
import { consultarCNPJ } from "@/lib/cnpj";
import { preencherEmpresaCNPJ } from "@/lib/company";
import { preencherReceita } from "@/components/cliente-form";
import type { Empresa, Pessoa } from "@/lib/store";

afterEach(() => vi.restoreAllMocks());
const registro = { razao_social: "EMPRESA TESTE LTDA", nome_fantasia: "Teste", descricao_tipo_de_logradouro: "RUA", logradouro: "Flores", numero: "10", complemento: "Sala 2", bairro: "Centro", municipio: "Joinville", uf: "SC", cep: "89201000", ddd_telefone_1: "", ddd_telefone_2: "47999990000", email: "empresa@example.com" };
const resposta = (dados: unknown) => new Response(JSON.stringify(dados), { status: 200 });

describe("consulta CNPJ em todos os cadastros", () => {
  it("preenche cada campo da empresa, cliente e fornecedor sem apagar registros ausentes", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(resposta(registro));
    const dados = await consultarCNPJ("12.345.678/0001-90");
    const empresa: Empresa = { nome: "Antes", cnpj: "12345678000190", logo: "logo", telefone: "", email: "", endereco: "", margem: 30, custoFixoMensal: 0, inscricaoEstadual: "123", inscricaoMunicipal: "456" };
    const preenchida = preencherEmpresaCNPJ(empresa, dados);
    expect(preenchida).toMatchObject({ nome: "EMPRESA TESTE LTDA", nomeFantasia: "Teste", telefone: "47999990000", email: "empresa@example.com", logradouro: "RUA Flores", numero: "10", complemento: "Sala 2", bairro: "Centro", cidade: "Joinville", uf: "SC", cep: "89201000", inscricaoEstadual: "123", inscricaoMunicipal: "456", logo: "logo" });
    for (const tipo of ["cliente", "fornecedor"] as const) {
      const p: Pessoa = { id: "p", tipo, pf: false, documento: "12345678000190", nome: "", contato: "Ana", telefone: "", email: "", endereco: "", observacoes: "Manter" };
      expect(preencherReceita(p, dados)).toMatchObject({ tipo, contato: "Ana", nome: "EMPRESA TESTE LTDA", telefone: "47999990000", logradouro: "RUA Flores", numero: "10", complemento: "Sala 2", bairro: "Centro", cidade: "Joinville", uf: "SC", cep: "89201000", email: "empresa@example.com", observacoes: "Manter" });
    }
  });
  it("consulta alternativa quando o serviço principal falha", async () => {
    const mock = vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce(resposta({ nome: "EMPRESA ALTERNATIVA", fantasia: "Alternativa", telefone: "4733334444", municipio: "Blumenau", uf: "SC" }));
    expect(await consultarCNPJ("12345678000190")).toMatchObject({ nome: "EMPRESA ALTERNATIVA", nomeFantasia: "Alternativa", telefone: "4733334444", cidade: "Blumenau", uf: "SC" });
    expect(mock).toHaveBeenCalledTimes(2);
  });
  it("diferencia indisponibilidade de um CNPJ inexistente", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 429 }));
    await expect(consultarCNPJ("12345678000190")).rejects.toThrow("indisponível");
  });
  it("não apaga telefone e email já preenchidos quando o cadastro público não os fornece", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(resposta({ razao_social: "Empresa" }));
    const dados = await consultarCNPJ("12345678000190");
    const e: Empresa = { nome: "Antes", cnpj: "12345678000190", logo: "", telefone: "47988880000", email: "manter@example.com", endereco: "Rua antiga", margem: 30, custoFixoMensal: 0 };
    expect(preencherEmpresaCNPJ(e, dados)).toMatchObject({ nome: "Empresa", telefone: "47988880000", email: "manter@example.com", endereco: "Rua antiga" });
  });
});