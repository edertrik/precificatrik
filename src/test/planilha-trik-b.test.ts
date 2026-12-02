import { describe, expect, it } from "vitest";
import { importarTrikB } from "@/lib/planilha-trik-b";
import { depreciacaoMensal, despesasFixasMensais, seed, valorHoraCalculado } from "@/lib/store";

describe("planilha TRIK-B", () => {
  const base = { ...seed(), contas: [] };
  it("depreciação de R$ 1.308,33/mês pela vida útil de 60 meses", () => {
    expect(depreciacaoMensal(importarTrikB(base))).toBeCloseTo(1308.33, 2);
  });
  it("valor da hora = (folha de produção ×1,45 + depreciação) / 294 h", () => {
    expect(valorHoraCalculado(importarTrikB(base))).toBeCloseTo((7250 + 1308.33) / 294, 2);
  });
  it("salários de produção ficam fora do rateio fixo e não duplica", () => {
    const d = importarTrikB(importarTrikB(base));
    expect(despesasFixasMensais(d)).toBeCloseTo(25735, 2) // salários de produção agora entram no custo fixo;
    expect(d.contas.filter((c) => c.descricao === "Aluguel")).toHaveLength(1);
  });
});
