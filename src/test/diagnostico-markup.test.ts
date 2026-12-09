import { describe, expect, it } from "vitest";
import { diagnosticoMarkup } from "@/lib/diagnostico-markup";
import type { DB } from "@/lib/store";

const db = (fixo: number, fat: number, margem: number, imp = 10, contas: DB["contas"] = []): DB => ({
  pessoas: [], produtos: [], materiais: [], acabamentos: [], processos: [], orcamentos: [], funcionarios: [], contas,
  impostos: [{ id: "i", nome: "Simples Nacional", percentual: imp }],
  empresa: { nome: "", cnpj: "", telefone: "", email: "", endereco: "", logo: "", margem, margemSobreVenda: true, custoFixoMensal: fixo, faturamentoPrevistoMensal: fat, despesasVariaveis: [{ nome: "Comissão", percentual: 3 }] },
});

describe("diagnóstico do markup", () => {
  it("faturamento previsto zerado fica a confirmar, sem multiplicador nem preenchimento automático", () => {
    const dados = db(20510, 0, 40, 8.5);
    const d = diagnosticoMarkup(dados);
    expect(d.status).toBe("A confirmar");
    expect(d.multiplicador).toBeNull();
    expect(dados.empresa.faturamentoPrevistoMensal).toBe(0);
  });
  it("inclui comissão própria de 2% uma vez nas deduções", () => {
    const dados = db(0, 10000, 40, 8.5);
    dados.empresa = { ...dados.empresa, despesasVariaveis: [], comissao: 2 };
    expect(diagnosticoMarkup(dados).pVar).toBe(0.02);
    expect(diagnosticoMarkup(dados).sobra).toBeCloseTo(0.495);
  });
  it("20 mil fixo / 30 mil faturamento com 50% é impossível", () => expect(diagnosticoMarkup(db(20000, 30000, 50)).status).toBe("Impossível"));
  it("faturamento mínimo = 20000 / 0,37", () => expect(diagnosticoMarkup(db(20000, 30000, 50)).faturamentoMinimo).toBe(54054.05));
  it("sobra 25% ou mais é saudável", () => expect(diagnosticoMarkup(db(10000, 100000, 30)).status).toBe("Saudável"));
  it("sobra entre 15% e 25% é apertado", () => expect(diagnosticoMarkup(db(20000, 100000, 50)).status).toBe("Apertado"));
  it("avisa Simples lançado como despesa fixa", () => {
    const d = diagnosticoMarkup(db(0, 1, 10, 6, [{ id: "s", descricao: "Simples Nacional", fornecedorId: "", parcelas: [], centro: "fixa", valorMensal: 600 }, { id: "a", descricao: "Aluguel", fornecedorId: "", parcelas: [], centro: "fixa", valorMensal: 2000 }]));
    expect(d.duplicadas.map((c) => c.id)).toEqual(["s"]);
  });
});
