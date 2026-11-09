import { beforeEach, describe, expect, it } from "vitest";
import { companyDetails } from "@/lib/company";
import { themes, normalizeTheme } from "@/lib/themes";
import { resetDemo, update, type Empresa, type DB } from "@/lib/store";

const company: Empresa = {
  nome: "Gráfica Teste Ltda", nomeFantasia: "Teste Print", cnpj: "12.345.678/0001-90",
  inscricaoEstadual: "123456789", inscricaoMunicipal: "987654", logo: "data:image/png;base64,test",
  telefone: "47984041001", email: "teste@example.com", site: "example.com",
  endereco: "Endereço antigo", logradouro: "Rua das Flores", numero: "21", complemento: "Sala 2",
  bairro: "Centro", cidade: "Joinville", uf: "SC", cep: "89201-000", margem: 40, custoFixoMensal: 6000,
};
const saved = () => {
  const raw = localStorage.getItem("grafica-db-v1");
  if (!raw) throw new Error("Dados não salvos");
  return JSON.parse(raw) as DB;
};
beforeEach(() => { localStorage.clear(); resetDemo(); });

describe("configurações da empresa", () => {
  it("persiste logo, identidade fiscal e endereço completo", () => {
    update((d) => ({ ...d, empresa: company }));
    expect(saved().empresa).toEqual(company);
  });
  it("leva CNPJ e as duas inscrições ao documento do orçamento", () => {
    expect(companyDetails(company).registros).toEqual(["CNPJ: 12.345.678/0001-90", "Inscrição estadual: 123456789", "Inscrição municipal: 987654"]);
  });
  it("leva a logo e o endereço completo ao orçamento", () => {
    const details = companyDetails(company);
    expect(details.logo).toBe(company.logo);
    expect(details.endereco).toBe("Rua das Flores, 21, Sala 2, Centro, Joinville/SC, CEP 89201-000");
    expect(details.contatos).toBe("47984041001 · teste@example.com · example.com");
  });
  it("omite inscrições que a empresa não tem e mantém o endereço antigo", () => {
    const old: Empresa = { nome: "Empresa", cnpj: "123", logo: "", telefone: "", email: "", endereco: "Rua original, 10", margem: 40, custoFixoMensal: 0 };
    expect(companyDetails(old).registros).toEqual(["CNPJ: 123"]);
    expect(companyDetails(old).endereco).toBe("Rua original, 10");
  });
});
describe("cores do ambiente", () => {
  it("oferece oito temas distintos incluindo noturno", () => {
    expect(new Set(themes.map((t) => t.id)).size).toBe(8);
    expect(themes.map((t) => t.id)).toContain("noturno");
  });
  it.each(themes)("persiste a escolha $id", ({ id }) => {
    update((d) => ({ ...d, tema: id }));
    expect(saved().tema).toBe(id);
    expect(normalizeTheme(saved().tema)).toBe(id);
  });
  it("mantém azul quando não existe preferência", () => {
    expect(normalizeTheme(undefined)).toBe("azul");
    expect(normalizeTheme("inexistente")).toBe("azul");
  });
});