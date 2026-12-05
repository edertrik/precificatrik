import { describe, expect, it } from "vitest";
import { alertasMensais, saudeFinanceira, termometroMargem } from "@/lib/custos-mensais";

describe("termômetro da saúde financeira", () => {
  it("prejuízo fica vermelho", () => expect(termometroMargem(-0.01).faixa).toBe("prejuizo"));
  it("equilíbrio e margem abaixo de 1% ficam amarelos", () => {
    expect(termometroMargem(0).faixa).toBe("atencao");
    expect(termometroMargem(0.99).faixa).toBe("atencao");
  });
  it("margem de 1% ou mais fica verde", () => {
    expect(termometroMargem(1).faixa).toBe("lucro");
    expect(termometroMargem(30).faixa).toBe("lucro");
  });
  it("sem vendas não inventa margem zero", () => expect(termometroMargem(null).faixa).toBe("sem-vendas"));

  it("vendas de R$ 3.000 e despesas de R$ 2.300 resultam em R$ 700 e 23,33%", () => {
    const s = saudeFinanceira({ mes: "2026-12", faturamento: 3000, impostos: 150, custoDireto: 1000, itens: [
      { id: "f", descricao: "Fixos", centro: "fixa", valor: 1000 },
      { id: "v", descricao: "Variáveis", centro: "variavel", valor: 150 },
    ] });
    expect(s.lucro).toBe(700);
    expect(s.despesasTotais).toBe(2300);
    expect(s.margem).toBe(23.33);
  });

  it("avisa prejuízo quando o custo real dos itens supera a sobra após as despesas", () => {
    const alertas = alertasMensais({ mes: "2026-12", faturamento: 1000, impostos: 85, custoDireto: 900, itens: [
      { id: "f", descricao: "Fixos", centro: "fixa", valor: 100 },
    ] });
    expect(alertas.find((a) => a.tipo === "margem")?.mensagem).toMatch(/R\$\s*85,00/);
    expect(alertas.find((a) => a.tipo === "margem")?.mensagem).toContain("-8,5%");
  });
});
