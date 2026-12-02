import { describe, expect, it } from "vitest";
import { composicaoPreco, despesasFixasMensais, precoUnit, removerHoraFuncionario, type DB, type LinhaOrc } from "@/lib/store";

const base = (): DB => ({
  pessoas: [], orcamentos: [], funcionarios: [], impostos: [], leads: [],
  produtos: [{ id: "p", nome: "Banner", icone: "Package" }],
  materiais: [{ id: "m", nome: "Lona", quantidade: 0, preco: 10, unidade: "m2", produtos: [] }],
  processos: [], acabamentos: [],
  contas: [
    { id: "s", descricao: "Salários/Folha", fornecedorId: "", centro: "fixa", valorMensal: 6000, apropriada: true, parcelas: [] },
    { id: "a", descricao: "Aluguel", fornecedorId: "", centro: "fixa", valorMensal: 2000, parcelas: [] },
    { id: "i", descricao: "Simples Nacional", fornecedorId: "", centro: "fixa", valorMensal: 600, parcelas: [] },
  ],
  empresa: { nome: "", cnpj: "", telefone: "", email: "", endereco: "", logo: "", margem: 0, custoFixoMensal: 0 },
} as unknown as DB);
const linha = (o: Partial<LinhaOrc> = {}): LinhaOrc => ({ id: "l", quant: 1, produtoId: "p", materialId: "m", processoId: "", acabamentoIds: [], altura: 1, largura: 1, ...o });

describe("precificação sem hora de funcionário", () => {
  it("salários voltam ao custo fixo e impostos ficam fora", () => {
    const db = removerHoraFuncionario(base());
    expect(db.contas.some((c) => c.apropriada)).toBe(false);
    expect(despesasFixasMensais(db)).toBe(8000);
  });
  it("aplica valor mínimo por item", () => {
    const db = base(); db.empresa.precoMinimoItem = 30;
    expect(precoUnit(db, linha())).toBe(30);
    expect(precoUnit(db, linha({ quant: 3 }))).toBe(10);
  });
  it("aplica desconto por volume pela área total", () => {
    const db = base(); db.empresa.descontosVolume = [{ acimaM2: 10, percentual: 10 }];
    expect(precoUnit(db, linha({ altura: 2, largura: 5 }))).toBe(90);
    expect(composicaoPreco(db, linha({ altura: 1, largura: 5 })).pDesconto).toBe(0);
  });
});
