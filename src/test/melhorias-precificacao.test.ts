import { describe, expect, it } from "vitest";
import { composicaoPreco, confirmarPrecificacao, precoUnit, seed, type DB, type LinhaOrc } from "@/lib/store";

function base(): DB {
  const d = seed("2026-12-01");
  return {
    ...d,
    produtos: [{ id: "p", nome: "Produto", icone: "Package" }],
    materiais: [{ id: "m", nome: "Material", quantidade: 1, preco: 100, unidade: "un", produtos: ["p"], perda: 0 }],
    processos: [], acabamentos: [], contas: [], impostos: [],
    empresa: { ...d.empresa, margem: 20, margemSobreVenda: false, custoFixoMensal: 2000, custoFixoAutomatico: false,
      faturamentoPrevistoMensal: 10000, despesasVariaveis: [], comissao: 0, arredondamentoComercial: 0 },
  };
}
const linha: LinhaOrc = { id: "l", quant: 1, produtoId: "p", materialId: "m", processoId: "", acabamentoIds: [], altura: 1, largura: 1 };

describe("confirmação da precificação", () => {
  it("aplica Simples de 8,5% e comissão de 2% para próprios e terceiros uma única vez", () => {
    const d = base();
    d.impostos = [{ id: "s", nome: "Simples Nacional", percentual: 6 }, { id: "i", nome: "ISS", percentual: 20 }];
    d.empresa.comissao = 3;
    d.empresa.despesasVariaveis = [{ nome: "Comissão", percentual: 1 }, { nome: "Embalagem", percentual: 0.05 }];
    const migrado = confirmarPrecificacao(d);
    expect(migrado.impostos.find((i) => i.id === "s")?.percentual).toBe(8.5);
    expect(migrado.impostos.find((i) => i.id === "i")?.percentual).toBe(20);
    expect(migrado.empresa.comissao).toBe(2);
    expect(migrado.empresa.terceiroComissao).toBe(2);
    expect(migrado.empresa.despesasVariaveis).toEqual([{ nome: "Embalagem", percentual: 0.05 }]);
    const imposto = migrado.impostos[0];
    if (!imposto) throw new Error("Imposto ausente");
    imposto.percentual = 9;
    expect(confirmarPrecificacao(migrado).impostos[0]?.percentual).toBe(9);
  });
  it("atualiza dados antigos sem sobrescrever impostos ou pedidos aprovados", () => {
    const d = { ...base(), precificacaoVersao: 1 };
    d.impostos = [{ id: "s", nome: "Simples Nacional", percentual: 9 }];
    const migrado = confirmarPrecificacao(d);
    expect(migrado.impostos[0]?.percentual).toBe(9);
    expect(migrado.empresa.comissao).toBe(2);
    expect(migrado.empresa.terceiroComissao).toBe(2);
    expect(migrado.orcamentos).toBe(d.orcamentos);
    expect(confirmarPrecificacao(migrado)).toBe(migrado);
  });

  it("mostra custo fixo de R$ 30 em um item vendido a R$ 150", () => {
    const c = composicaoPreco(base(), linha);
    expect(c.precoUnit).toBe(150);
    expect(c.custoFixoValor).toBe(30);
    expect(c.inviavel).toBe(false);
  });

  it("marca como inviável quando custo fixo, imposto e margem não cabem na venda", () => {
    const d = base();
    d.empresa = { ...d.empresa, margem: 30, margemSobreVenda: true, custoFixoMensal: 3000, faturamentoPrevistoMensal: 3000 };
    d.impostos = [{ id: "s", nome: "Simples Nacional", percentual: 8.5 }];
    expect(composicaoPreco(d, linha).inviavel).toBe(true);
  });

  it("arredonda R$ 155,56 para R$ 155,50 e preserva o valor original", () => {
    const d = base();
    d.empresa = { ...d.empresa, margem: 40, custoFixoMensal: 0, arredondamentoComercial: 0.5 };
    d.impostos = [{ id: "s", nome: "Simples Nacional", percentual: 10 }];
    const c = composicaoPreco(d, linha);
    expect(c.precoOriginal).toBe(155.56);
    expect(c.precoUnit).toBe(155.5);
    expect(c.arredondamentoAplicado).toBe(true);
  });

  it("não arredonda preço de orçamento já aprovado e congelado", () => {
    const d = base();
    d.empresa.arredondamentoComercial = 1;
    expect(precoUnit(d, { ...linha, congelado: { custo: 100, preco: 149.43, subtotal: 149.43 } })).toBe(149.43);
  });
});
