import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QuotePrint } from "@/components/quote-print";
import { rentabilidadeOrc } from "@/lib/rentabilidade";
import { saldoOrc, totalOrc, type DB, type Orcamento } from "@/lib/store";

const db = (): DB => ({
  pessoas: [], produtos: [], acabamentos: [], contas: [], funcionarios: [], orcamentos: [],
  materiais: [{ id: "m", nome: "M", quantidade: 1, preco: 100, unidade: "un", produtos: [] }],
  processos: [], impostos: [],
  empresa: { nome: "Trik", cnpj: "", telefone: "", email: "", endereco: "", logo: "", margem: 40, custoFixoMensal: 0 },
});
const linha = { id: "l", quant: 1, produtoId: "", materialId: "m", processoId: "", acabamentoIds: [], altura: 1, largura: 1 };
const orc = (extra: Partial<Orcamento> = {}): Orcamento => ({
  id: "o", numero: 1, clienteId: "", data: "2026-11-16", status: "rascunho", pago: false, linhas: [linha], ...extra,
});

describe("criação de arte no orçamento", () => {
  it("cobra a instalação selecionada uma única vez junto com itens e criação", () => {
    const o = orc({ entrega: { tipo: "Instalação Trik", valor: 200 }, criacao: 120, pagamento: { forma: "Pix", entrada: 100 } });
    expect(totalOrc(db(), o)).toBe(460);
    expect(saldoOrc(db(), o)).toBe(360);
  });
  it("soma no total junto com a entrega", () => {
    expect(totalOrc(db(), orc({ entrega: { tipo: "Entrega motoboy", valor: 30 }, criacao: 120 }))).toBe(290);
    expect(totalOrc(db(), orc({ entrega: { tipo: "Entrega motoboy", valor: 30 } }))).toBe(170);
  });

  it("entra no saldo depois da entrada", () => {
    expect(saldoOrc(db(), orc({ criacao: 120, pagamento: { forma: "Pix", entrada: 100 } }))).toBe(160);
  });

  it("é descontada do lucro estimado", () => {
    const r = rentabilidadeOrc(db(), orc({ entrega: { tipo: "Entrega motoboy", valor: 30 }, criacao: 120 }));
    expect(r.criacao).toBe(120);
    expect(r.lucro).toBe(40);
  });

  it("aparece no PDF do cliente", () => {
    render(<QuotePrint db={db()} orc={orc({ criacao: 120 })} />);
    expect(screen.getByText("Criação de arte: R$ 120,00")).toBeTruthy();
  });
});
