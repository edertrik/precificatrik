import type { DB } from "./store";

/** Totais recebidos em dinheiro informados pela empresa, sem inventar datas de pagamento. */
export const TOTAIS_DINHEIRO_2026: Readonly<Record<string, number>> = {
  "2026-01": 5600,
  "2026-02": 7100,
  "2026-03": 3100,
  "2026-04": 5200,
  "2026-05": 2700,
  "2026-06": 3500,
  "2026-07": 2250,
  "2026-08": 5600,
  "2026-09": 1150,
  "2026-10": 3150,
  "2026-11": 1400,
};

/** Carga única: valores já existentes no navegador sempre têm prioridade. */
export function inicializarDinheiroMensal(db: DB): DB {
  if ((db.dinheiroMensalVersao ?? 0) >= 1) return db;
  return {
    ...db,
    totaisDinheiro: { ...TOTAIS_DINHEIRO_2026, ...db.totaisDinheiro },
    dinheiroMensalVersao: 1,
  };
}

export function dinheiroInformadoNoMes(db: DB, mes: string): number {
  const valor = db.totaisDinheiro?.[mes];
  return typeof valor === "number" && Number.isFinite(valor) && valor >= 0 ? valor : 0;
}

export function dinheiroInformadoNoAno(db: DB, ano: string): number {
  return Math.round(Object.entries(db.totaisDinheiro ?? {}).reduce((total, [mes, valor]) =>
    mes.startsWith(`${ano}-`) && Number.isFinite(valor) && valor >= 0 ? total + Math.round(valor * 100) : total, 0)) / 100;
}
