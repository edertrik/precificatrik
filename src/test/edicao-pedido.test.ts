import { describe, it, expect } from "vitest";
import { congelarOrcamento, liberarEdicaoPedido, salvarAlteracaoPedido, subtotal, totalOrc, seed, type DB } from "@/lib/store";

const aprovado = () => {
  const db: DB = seed();
  const o = congelarOrcamento(db, { ...db.orcamentos.find((x) => x.linhas.length > 0)!, status: "aprovado" });
  return { db, o };
};
const EM = "2026-12-14T15:00:00.000Z";

describe("editar pedido aprovado", () => {
  it("abrir para edição não muda o valor aprovado", () => {
    const { db, o } = aprovado();
    const caro: DB = { ...db, materiais: db.materiais.map((m) => ({ ...m, preco: m.preco * 3 })) };
    expect(totalOrc(caro, liberarEdicaoPedido(caro, o))).toBeCloseTo(totalOrc(db, o), 2);
  });
  it("salvar sem mudanças não registra data de alteração", () => {
    const { db, o } = aprovado();
    expect(salvarAlteracaoPedido(db, o, liberarEdicaoPedido(db, o), EM)).toBe(o);
  });
  it("alterar a quantidade salva aprovado, recalcula a linha e registra a data, mantendo a data original", () => {
    const { db, o } = aprovado();
    const ed = liberarEdicaoPedido(db, o);
    const l = ed.linhas[0]!;
    const novo = salvarAlteracaoPedido(db, o, { ...ed, linhas: [{ ...l, quant: l.quant * 2 }, ...ed.linhas.slice(1)] }, EM);
    expect(novo.status).toBe("aprovado");
    expect(novo.data).toBe(o.data);
    expect(novo.alteracoes).toEqual([EM]);
    expect(novo.linhas[0]!.congelado).toBeDefined();
    expect(subtotal(db, novo.linhas[0]!)).toBeCloseTo(subtotal(db, o.linhas[0]!) * 2, 1);
  });
  it("linhas não mexidas mantêm o custo e o preço aprovados mesmo com o cadastro mudado", () => {
    const { db, o } = aprovado();
    const caro: DB = { ...db, materiais: db.materiais.map((m) => ({ ...m, preco: m.preco * 3 })) };
    const ed = liberarEdicaoPedido(caro, o);
    const novo = salvarAlteracaoPedido(caro, o, { ...ed, criacao: (o.criacao ?? 0) + 50 }, EM);
    expect(novo.linhas).toEqual(o.linhas);
    expect(novo.alteracoes).toEqual([EM]);
  });
  it("uma segunda alteração acrescenta outra data", () => {
    const { db, o } = aprovado();
    const um = salvarAlteracaoPedido(db, o, { ...liberarEdicaoPedido(db, o), criacao: 10 }, EM);
    const dois = salvarAlteracaoPedido(db, um, { ...liberarEdicaoPedido(db, um), criacao: 20 }, "2026-12-16T10:00:00.000Z");
    expect(dois.alteracoes).toEqual([EM, "2026-12-16T10:00:00.000Z"]);
  });
});
