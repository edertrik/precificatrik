import { describe, expect, it } from "vitest";
import { dinheiroInformadoNoAno, dinheiroInformadoNoMes, inicializarDinheiroMensal, TOTAIS_DINHEIRO_2026 } from "@/lib/dinheiro-mensal";
import { lancarDinheiro, movimentosCaixa, resumoCaixa, resumoCaixaPeriodo } from "@/lib/fluxo-caixa";
import { seed, type DB, type Orcamento } from "@/lib/store";

const base = (): DB => ({ ...seed(), contas: [], orcamentos: [] });
const pedido = (recebimentos: NonNullable<Orcamento["recebimentos"]>): Orcamento => ({
  id: "pedido", numero: 2601, clienteId: "c1", data: "2026-12-01", status: "aprovado", pago: false,
  linhas: [], criacao: 1000, recebimentos,
});

describe("totais mensais recebidos em dinheiro", () => {
  it("carrega uma única vez os onze valores informados, totalizando R$ 40.750,00, sem fixar dezembro", () => {
    const db = inicializarDinheiroMensal(base());
    expect(TOTAIS_DINHEIRO_2026).toEqual({
      "2026-01": 5600, "2026-02": 7100, "2026-03": 3100, "2026-04": 5200,
      "2026-05": 2700, "2026-06": 3500, "2026-07": 2250, "2026-08": 5600,
      "2026-09": 1150, "2026-10": 3150, "2026-11": 1400,
    });
    expect(dinheiroInformadoNoAno(db, "2026")).toBe(40750);
    expect(db.totaisDinheiro?.["2026-12"]).toBeUndefined();
    expect(inicializarDinheiroMensal(db)).toBe(db);
  });

  it("preserva um total já existente e completa somente os meses ausentes", () => {
    const db = inicializarDinheiroMensal({ ...base(), totaisDinheiro: { "2026-01": 1234.56 } });
    expect(dinheiroInformadoNoMes(db, "2026-01")).toBe(1234.56);
    expect(dinheiroInformadoNoMes(db, "2026-02")).toBe(7100);
  });

  it("calcula dezembro pelos recebimentos parciais em dinheiro com data, sem Pix nem entrada antiga sem data", () => {
    const db = inicializarDinheiroMensal(base());
    db.orcamentos = [pedido([
      { id: "r1", data: "2026-12-02", valor: 100.1, forma: "Dinheiro" },
      { id: "r2", data: "2026-12-10", valor: 50.2, forma: "Dinheiro" },
      { id: "r3", data: "2026-12-10", valor: 999, forma: "Pix" },
      { id: "r4", data: null, valor: 500, forma: "Dinheiro" },
    ])];
    const movimentos = movimentosCaixa(db, "2026");
    const dinheiroDezembro = movimentos.filter((l) => l.data.startsWith("2026-12") && l.forma === "Dinheiro");
    expect(resumoCaixa(dinheiroDezembro).recebido).toBe(150.3);
    expect(resumoCaixaPeriodo(db, movimentos.filter((l) => l.data.startsWith("2026-12")), "2026-12").recebido).toBe(1149.3);
  });

  it("usa o total informado sem somar novamente os recebimentos em dinheiro datados do mesmo mês", () => {
    let db = inicializarDinheiroMensal(base());
    db.orcamentos = [pedido([
      { id: "r1", data: "2026-01-02", valor: 100, forma: "Dinheiro" },
      { id: "r2", data: "2026-01-03", valor: 50, forma: "Pix" },
    ])];
    db = lancarDinheiro(db, { data: "2026-01-04", descricao: "Recebimento antigo", categoria: "Dinheiro em caixa", valor: 25 });
    const movimentos = movimentosCaixa(db, "2026");
    expect(movimentos.filter((l) => l.cobertoPeloTotalMensal)).toHaveLength(2);
    expect(resumoCaixaPeriodo(db, movimentos, "2026-01").recebido).toBe(5650);
    expect(movimentos).toHaveLength(3);
  });
});
