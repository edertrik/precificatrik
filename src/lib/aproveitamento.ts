import { cobraPorM2, ehTerceiro, materiaisLinha, round2, type DB, type LinhaOrc, type Material } from "./store";

/** Formato em que o material é comprado; só serve para conferir consumo, nunca altera preços. */
export type FormatoCompra = { tipo: "bobina"; largura: number } | { tipo: "chapa"; largura: number; altura: number };

const EPS = 1e-9;
const cabe = (total: number, peca: number) => (peca > 0 ? Math.floor(total / peca + EPS) : 0);

export type ConsumoBobina = { tipo: "bobina"; largura: number; metrosLineares: number; areaConsumida: number; porFileira: number; emenda: boolean };

/** Metros de bobina para q peças a × b (m), testando as duas orientações, sem espaço entre peças. */
export function consumoBobina(largura: number, a: number, b: number, q: number): ConsumoBobina | null {
  if (largura <= 0 || a <= 0 || b <= 0 || q <= 0) return null;
  let melhor: ConsumoBobina | null = null;
  for (const [atravessa, comprimento] of [[a, b], [b, a]] as const) {
    let metros: number, porFileira: number, emenda = false;
    if (atravessa <= largura + EPS) {
      porFileira = cabe(largura, atravessa);
      metros = Math.ceil(q / porFileira) * comprimento;
    } else {
      // Peça mais larga que a bobina: cada peça vira faixas emendadas.
      emenda = true; porFileira = 1;
      metros = Math.ceil(atravessa / largura - EPS) * comprimento * q;
    }
    const r = { tipo: "bobina" as const, largura, metrosLineares: round2(metros), areaConsumida: round2(metros * largura), porFileira, emenda };
    if (!melhor || r.areaConsumida < melhor.areaConsumida - EPS || (melhor.emenda && !r.emenda && r.areaConsumida <= melhor.areaConsumida + EPS)) melhor = r;
  }
  return melhor;
}

export type ConsumoChapa = { tipo: "chapa"; largura: number; altura: number; porChapa: number; chapas: number; areaConsumida: number; naoCabe: boolean };

/** Chapas inteiras para q peças a × b (m), no melhor alinhamento das duas orientações. */
export function consumoChapa(largura: number, altura: number, a: number, b: number, q: number): ConsumoChapa | null {
  if (largura <= 0 || altura <= 0 || a <= 0 || b <= 0 || q <= 0) return null;
  const porChapa = Math.max(cabe(largura, a) * cabe(altura, b), cabe(largura, b) * cabe(altura, a));
  if (porChapa === 0) return { tipo: "chapa", largura, altura, porChapa: 0, chapas: 0, areaConsumida: 0, naoCabe: true };
  const chapas = Math.ceil(q / porChapa);
  return { tipo: "chapa", largura, altura, porChapa, chapas, areaConsumida: round2(chapas * largura * altura), naoCabe: false };
}

export type ConsumoMaterialLinha = {
  material: Material;
  /** Área das peças vendidas. */
  areaPecas: number;
  /** Área que entra no custo hoje: peças + perda cadastrada. */
  areaCobrada: number;
  consumo: ConsumoBobina | ConsumoChapa;
  sobra: number;
  /** Fração da área consumida que não vira peça. */
  sobraPct: number;
  /** O consumo real passa da área já cobrada (peças + perda). */
  acimaDoCobrado: boolean;
};

/** Conferência de consumo dos materiais da linha com formato informado; só para a tela. */
export function consumoLinha(db: DB, l: LinhaOrc): ConsumoMaterialLinha[] {
  if (ehTerceiro(db, l) || !cobraPorM2(db, l)) return [];
  const a = l.altura || 0, b = l.largura || 0, q = l.quant || 0;
  const areaPecas = round2(a * b * q);
  if (areaPecas <= 0) return [];
  const out: ConsumoMaterialLinha[] = [];
  for (const id of materiaisLinha(l)) {
    const material = db.materiais.find((m) => m.id === id);
    const f = material?.formatoCompra;
    if (!material || material.unidade !== "m2" || !f) continue;
    const consumo = f.tipo === "bobina" ? consumoBobina(f.largura, a, b, q) : consumoChapa(f.largura, f.altura, a, b, q);
    if (!consumo) continue;
    const areaCobrada = round2(areaPecas * (1 + Math.max(0, material.perda ?? 0) / 100));
    const naoCabe = consumo.tipo === "chapa" && consumo.naoCabe;
    const sobra = naoCabe ? 0 : round2(Math.max(0, consumo.areaConsumida - areaPecas));
    out.push({ material, areaPecas, areaCobrada, consumo, sobra, sobraPct: !naoCabe && consumo.areaConsumida > 0 ? sobra / consumo.areaConsumida : 0,
      acimaDoCobrado: naoCabe || consumo.areaConsumida > areaCobrada + 0.005 });
  }
  return out;
}
