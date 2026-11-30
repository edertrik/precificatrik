import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetDemo, totalOrc, update, type DB, type Orcamento, type Pessoa } from "@/lib/store";
import { consultarCNPJ as buscarCNPJ } from "@/lib/cnpj";

const snapshot = (): DB => {
  let db!: DB;
  update((d) => (db = d));
  return db;
};
const saved = () => JSON.parse(localStorage.getItem("grafica-db-v1")!) as DB;

beforeEach(() => {
  localStorage.clear();
  resetDemo();
});
afterEach(() => vi.restoreAllMocks());

describe("salvar cliente", () => {
  it("adiciona o cliente e grava no navegador", () => {
    const p: Pessoa = {
      id: "novo1", tipo: "cliente", pf: false, documento: "12.345.678/0001-90", nome: "Padaria Teste",
      contato: "Ana", telefone: "(11) 1234-5678", email: "ana@padaria.com", endereco: "Rua A, 1", observacoes: "",
    };
    const antes = snapshot().pessoas.length;
    update((d) => ({ ...d, pessoas: [...d.pessoas, p] }));
    expect(snapshot().pessoas).toHaveLength(antes + 1);
    expect(saved().pessoas.find((x) => x.id === "novo1")?.nome).toBe("Padaria Teste");
  });
});

describe("salvar orçamento", () => {
  it("grava o orçamento com suas linhas e total maior que zero", () => {
    const db = snapshot();
    const o: Orcamento = {
      id: "orcT", numero: 99, clienteId: db.pessoas[0]!.id, data: "2026-11-09", status: "rascunho", pago: false,
      linhas: [{ id: "l1", quant: 2, produtoId: db.produtos[0]!.id, materialId: db.materiais[0]!.id, processoId: db.processos[0]!.id, acabamentoIds: [], altura: 1, largura: 1 }],
    };
    update((d) => ({ ...d, orcamentos: [...d.orcamentos, o] }));
    const gravado = saved().orcamentos.find((x) => x.id === "orcT")!;
    expect(gravado.linhas).toHaveLength(1);
    expect(gravado.clienteId).toBe(db.pessoas[0]!.id);
    expect(totalOrc(snapshot(), gravado)).toBeGreaterThan(0);
  });
});

describe("consultar CNPJ", () => {
  it("preenche os dados a partir da resposta", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({
        razao_social: "EMPRESA X LTDA", nome_fantasia: "X", ddd_telefone_1: "1133334444", email: "x@x.com",
        logradouro: "Rua B", numero: "10", bairro: "Centro", municipio: "São Paulo", uf: "SP", cep: "01000000",
      }), { status: 200 }),
    );
    const r = await buscarCNPJ("12.345.678/0001-90");
    expect(fetchMock).toHaveBeenCalledWith("https://brasilapi.com.br/api/cnpj/v1/12345678000190", expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(r.nome).toBe("EMPRESA X LTDA");
    expect(r.endereco).toBe("Rua B, 10, Centro, São Paulo/SP, 01000000");
  });

  it("recusa CNPJ sem 14 dígitos sem consultar", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    await expect(buscarCNPJ("123")).rejects.toThrow("CNPJ deve ter 14 dígitos");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("avisa quando o CNPJ não existe", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 404 }));
    await expect(buscarCNPJ("00000000000000")).rejects.toThrow("CNPJ não encontrado");
  });
});

import { totalOrc as _t, saldoOrc as _s, type DB as _DB, type Orcamento as _O } from "@/lib/store";
describe("entrega e entrada", () => {
  const db = { materiais: [], processos: [], acabamentos: [], impostos: [], empresa: { margem: 0 } } as unknown as _DB;
  const o = { linhas: [], entrega: { tipo: "Entrega motoboy", valor: 25 }, pagamento: { forma: "Pix", entrada: 10 } } as unknown as _O;
  it("soma o valor da entrega ao total", () => expect(_t(db, o)).toBe(25));
  it("desconta a entrada do total no saldo", () => expect(_s(db, o)).toBe(15));
});

import { custoLinha as _custo, seed as _seed } from "@/lib/store";
describe("vários materiais na mesma linha", () => {
  it("soma o custo de todos os materiais", () => {
    const db = _seed();
    const base = { id: "x", quant: 1, produtoId: "placa", materialId: "vf", processoId: "", acabamentoIds: [], altura: 1, largura: 1 };
    expect(_custo(db, { ...base, materiaisExtras: ["vbb"] })).toBeCloseTo(_custo(db, base) + _custo(db, { ...base, materialId: "vbb" }));
  });
});

import { preencherReceita } from "@/components/cliente-form";
describe("CNPJ em campos separados", () => {
  it("preenche rua, número, bairro, cidade, UF e CEP separados", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({
      razao_social: "EMPRESA X LTDA", nome_fantasia: "X", ddd_telefone_1: "1133334444", email: "x@x.com",
      descricao_tipo_de_logradouro: "RUA", logradouro: "B", numero: "10", complemento: "SALA 2", bairro: "Centro", municipio: "São Paulo", uf: "SP", cep: "01000000",
    }), { status: 200 }));
    const base: Pessoa = { id: "", tipo: "cliente", pf: false, documento: "", nome: "", contato: "", telefone: "", email: "", endereco: "", observacoes: "" };
    const p = preencherReceita(base, await buscarCNPJ("12.345.678/0001-90"));
    expect([p.logradouro, p.numero, p.complemento, p.bairro, p.cidade, p.uf, p.cep, p.email, p.telefone]).toEqual(["RUA B", "10", "SALA 2", "Centro", "São Paulo", "SP", "01000000", "x@x.com", "1133334444"]);
  });
});
