import { describe, expect, it } from "vitest";
import type { DB } from "@/lib/store";
import { analiseLinha } from "@/lib/rentabilidade";

const db: DB = {
  pessoas: [], produtos: [], acabamentos: [], contas: [], funcionarios: [], orcamentos: [],
  materiais: [{ id: "m", nome: "M", quantidade: 1, preco: 100, unidade: "un", produtos: [] }],
  processos: [], impostos: [],
  empresa: { nome: "", cnpj: "", telefone: "", email: "", endereco: "", logo: "", margem: 40, custoFixoMensal: 0, margemSobreVenda: true },
};
const l = { id: "l", quant: 1, produtoId: "", materialId: "m", processoId: "", acabamentoIds: [], altura: 1, largura: 1 };

describe("aviso de margem no orçamento", () => {
  it("preço sugerido fica sem aviso", () => expect(analiseLinha(db, l).alerta).toBe("ok"));
  it("preço abaixo da margem pretendida fica amarelo", () => expect(analiseLinha(db, { ...l, precoManual: 120 }).alerta).toBe("baixa"));
  it("venda menor que o custo fica vermelho", () => expect(analiseLinha(db, { ...l, precoManual: 90 }).alerta).toBe("prejuizo"));
  it("40% sobre custo com Simples 8,5% e comissão 2% compara com margem líquida de 25,57%", () => {
    const dados = { ...db, impostos: [{ id: "s", nome: "Simples Nacional", percentual: 8.5 }], empresa: { ...db.empresa, margemSobreVenda: false, comissao: 2 } };
    const a = analiseLinha(dados, l, "Pix");
    expect(a.venda).toBe(156.42);
    expect(a.referencia).toBe(25.57);
    expect(a.margem).toBe(25.57);
    expect(a.alerta).toBe("ok");
  });
  it("crédito usa sua taxa também na referência da margem sobre custo", () => {
    const dados = { ...db, empresa: { ...db.empresa, margemSobreVenda: false, taxasPagamento: { "Cartão de crédito": 5 } } };
    expect(analiseLinha(dados, l, "Cartão de crédito").referencia).toBe(27.14);
    expect(analiseLinha(dados, l, "Cartão de crédito").alerta).toBe("ok");
  });
});
