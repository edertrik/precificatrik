import { describe, expect, it } from "vitest";
import { seed, custoLinha, precoBase, precoUnit, subtotal, ajustarSubtotal, congelarOrcamento, cobraPorM2, type LinhaOrc } from "@/lib/store";
import { inicializarListaAtualizada } from "@/lib/lista-atualizacao";

function exemplo() {
  const db = seed();
  db.empresa = { ...db.empresa, margem: 0, custoFixoMensal: 0, despesasVariaveis: [] };
  db.impostos = [];
  db.materiais = [{ id: "wind", nome: "Wind banner", quantidade: 0, preco: 100, unidade: "un", produtos: [] }];
  db.processos = [{ id: "impressao", nome: "Impressão", preco: 20, unidade: "m2" }];
  db.acabamentos = [{ id: "acab", nome: "Acabamento", quantidade: 0, preco: 10, modo: "m2", materiais: [] }];
  const linha: LinhaOrc = { id: "wind-linha", produtoId: "wind-banner", materialId: "wind", processoId: "impressao", acabamentoIds: ["acab"], quant: 1, altura: 3, largura: 2 };
  return { db, linha };
}

describe("cobrança por unidade", () => {
  it("medidas informativas não alteram custo nem preço sugerido do Wind banner unitário", () => {
    const { db, linha } = exemplo();
    expect(custoLinha(db, linha)).toBe(130);
    for (const medidas of [{ altura: 0, largura: 0 }, { altura: 10, largura: 5 }]) {
      expect(custoLinha(db, { ...linha, ...medidas })).toBe(130);
      expect(precoUnit(db, { ...linha, ...medidas })).toBe(precoUnit(db, linha));
    }
  });
  it("quantidade multiplica somente o valor unitário digitado", () => {
    const { db, linha } = exemplo();
    expect(subtotal(db, { ...linha, precoManual: 240 })).toBe(240);
    expect(subtotal(db, { ...linha, quant: 2, altura: 0, largura: 0, precoManual: 240 })).toBe(480);
  });
  it("subtotal editado se converte em valor unitário sem usar altura e largura", () => {
    const { db, linha } = exemplo();
    const editada = ajustarSubtotal(db, { ...linha, quant: 2, altura: 0, largura: 0 }, 480);
    expect(precoBase(db, editada)).toBe(240);
    expect(subtotal(db, editada)).toBe(480);
  });
  it("Papelaria com Papel fotográfico unitário ignora altura e largura", () => {
    const db = inicializarListaAtualizada(seed());
    const produto = db.produtos.find((p) => p.nome === "Papelaria");
    const papel = db.materiais.find((m) => m.nome === "Papel fotográfico");
    if (!produto || !papel) throw new Error("Papelaria ou Papel fotográfico ausente");
    expect(papel).toMatchObject({ preco: 8, unidade: "un" });
    const linha: LinhaOrc = { id: "papelaria", produtoId: produto.id, materialId: papel.id, processoId: "", acabamentoIds: [], quant: 3, altura: 10, largura: 20, precoManual: 40 };
    expect(cobraPorM2(db, linha)).toBe(false);
    expect(precoBase(db, linha)).toBe(40);
    expect(precoUnit(db, linha)).toBe(40);
    expect(subtotal(db, linha)).toBe(120);
    expect(subtotal(db, { ...linha, altura: 99, largura: 88 })).toBe(120);
  });
  it("itens por m² continuam multiplicando área e quantidade", () => {
    const { db, linha } = exemplo();
    db.materiais = db.materiais.map(m => ({ ...m, unidade: "m2" }));
    expect(subtotal(db, { ...linha, quant: 2, precoManual: 240 })).toBe(2880);
    expect(custoLinha(db, linha)).toBe(780);
  });
  it("aprovação mantém o preço unitário mesmo após alterar o catálogo", () => {
    const { db, linha } = exemplo();
    const orc = db.orcamentos[0];
    if (!orc) throw new Error("Orçamento ausente");
    const aprovado = congelarOrcamento(db, { ...orc, linhas: [{ ...linha, quant: 2, precoManual: 240 }] });
    const congelada = aprovado.linhas[0];
    if (!congelada) throw new Error("Linha ausente");
    db.materiais = db.materiais.map(m => ({ ...m, preco: 999, unidade: "m2" }));
    expect(subtotal(db, congelada)).toBe(480);
  });
});