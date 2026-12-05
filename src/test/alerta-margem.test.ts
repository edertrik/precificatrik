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
});
