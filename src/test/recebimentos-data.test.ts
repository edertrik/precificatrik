import { describe, expect, it } from "vitest";
import { receberPedido, recebimentosNoPeriodo } from "@/lib/financeiro";
import { evolucaoPainel, resumoPainel } from "@/lib/painel";
import { recebimentosOrc, revisarOrcamento, saldoOrc, seed, totalOrc, valorRecebidoOrc, type DB, type Orcamento } from "@/lib/store";

const exemplo = (): DB => ({ ...seed(), contas: [], orcamentos: [{ id: "teste", numero: 2601, clienteId: "c1", data: "2026-11-10", status: "aprovado", linhas: [], criacao: 100, pago: false }] });
const pedido = (db: DB): Orcamento => {
  const o = db.orcamentos[0];
  if (!o) throw new Error("Pedido ausente");
  return o;
};
const caixa = (db: DB, mes: string) => recebimentosNoPeriodo(db, `${mes}-01`, `${mes}-31`).reduce((s, r) => s + r.valor, 0);

describe("recebimentos por data", () => {
  it("conta a entrada de novembro e a quitação de dezembro uma única vez em cada mês", () => {
    const original = exemplo();
    const parcial = receberPedido(original, "teste", "2026-11-11", { entrada: 0, recebido: 30, forma: "Pix", restanteDesconto: false });
    expect(saldoOrc(parcial, pedido(parcial))).toBe(70);
    expect(caixa(parcial, "2026-11")).toBe(30);
    const quitado = receberPedido(parcial, "teste", "2026-12-02", { entrada: 30, recebido: 70, forma: "Dinheiro", restanteDesconto: false });
    expect(caixa(quitado, "2026-11")).toBe(30);
    expect(caixa(quitado, "2026-12")).toBe(70);
    expect(saldoOrc(quitado, pedido(quitado))).toBe(0);
    expect(totalOrc(quitado, pedido(quitado))).toBe(100);
    expect(recebimentosOrc(quitado, pedido(quitado)).map((r) => r.forma)).toEqual(["Pix", "Dinheiro"]);
    expect(pedido(original).recebimentos).toBeUndefined();
  });

  it("Painel, gráfico e Calendário usam o mesmo caixa, incluindo pagamento parcial de pedido antigo", () => {
    const db = receberPedido(exemplo(), "teste", "2026-12-11", { entrada: 0, recebido: 30, forma: "Pix", restanteDesconto: false });
    expect(resumoPainel(db, "mes", "2026-12-11").recebido).toBe(30);
    expect(resumoPainel(db, "mes", "2026-12-11").faturamento).toBe(0);
    expect(evolucaoPainel(db, "mes", "2026-12-11").reduce((s, p) => s + p.recebido, 0)).toBe(caixa(db, "2026-12"));
    expect(recebimentosNoPeriodo(db, "2026-12-11", "2026-12-11")).toHaveLength(1);
  });

  it("preserva entrada antiga sem data e não a inventa no mês da quitação", () => {
    const db = exemplo();
    pedido(db).pagamento = { entrada: 20, forma: "Pix" };
    const quitado = receberPedido(db, "teste", "2026-12-02");
    expect(recebimentosOrc(quitado, pedido(quitado)).map((r) => [r.data, r.valor])).toEqual([[null, 20], ["2026-12-02", 80]]);
    expect(caixa(quitado, "2026-11")).toBe(0);
    expect(caixa(quitado, "2026-12")).toBe(80);
    expect(valorRecebidoOrc(quitado, pedido(quitado))).toBe(100);
  });

  it("mantém pedido antigo pago na data de baixa ou, sem data, na data do pedido", () => {
    const db = exemplo();
    pedido(db).pago = true;
    expect(caixa(db, "2026-11")).toBe(100);
    pedido(db).dataPagamento = "2026-12-02";
    expect(caixa(db, "2026-11")).toBe(0);
    expect(caixa(db, "2026-12")).toBe(100);
  });

  it("desconto quita sem virar dinheiro recebido nem apagar a entrada anterior", () => {
    const parcial = receberPedido(exemplo(), "teste", "2026-11-11", { entrada: 0, recebido: 30, restanteDesconto: false });
    const quitado = receberPedido(parcial, "teste", "2026-12-02", { entrada: 30, recebido: 50, restanteDesconto: true });
    expect(pedido(quitado).descontoRecebimento).toBe(20);
    expect(totalOrc(quitado, pedido(quitado))).toBe(80);
    expect(caixa(quitado, "2026-12")).toBe(50);
    expect(saldoOrc(quitado, pedido(quitado))).toBe(0);
  });

  it("rejeita excesso, valores inválidos e alteração do histórico; repetir quitação não duplica", () => {
    const db = exemplo();
    for (const recebido of [101, -1, NaN, Infinity, 0]) {
      expect(() => receberPedido(db, "teste", "2026-12-02", { entrada: 0, recebido, restanteDesconto: false })).toThrow();
    }
    const parcial = receberPedido(db, "teste", "2026-11-11", { entrada: 0, recebido: 30, restanteDesconto: false });
    expect(() => receberPedido(parcial, "teste", "2026-12-02", { entrada: 0, recebido: 70, restanteDesconto: false })).toThrow();
    const quitado = receberPedido(parcial, "teste", "2026-12-02");
    expect(receberPedido(quitado, "teste", "2026-12-02")).toEqual(quitado);
    expect(() => receberPedido(db, "teste", "2026-02-30")).toThrow();
  });

  it("nova revisão não copia recebimento, desconto nem entrega da venda original", () => {
    const db = receberPedido(exemplo(), "teste", "2026-12-02", { entrada: 0, recebido: 80, restanteDesconto: true });
    const original = pedido(db);
    original.entregueEm = "2026-12-02";
    const revisao = revisarOrcamento(db, original);
    expect(revisao.recebimentos).toBeUndefined();
    expect(revisao.descontoRecebimento).toBeUndefined();
    expect(revisao.entregueEm).toBeUndefined();
    expect(revisao.pagamento?.entrada).toBe(0);
    expect(totalOrc(db, revisao)).toBe(100);
    expect(saldoOrc(db, revisao)).toBe(100);
    expect(valorRecebidoOrc(db, original)).toBe(80);
  });
});