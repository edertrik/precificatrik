import type { DB } from "./store";

/** Remove acentos e caixa para comparar nomes do cadastro. */
const n = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// Grupos de materiais (por nome normalizado)
const LONA = /^lona/;
const VINIL_IMP = /^vinil (branco|transparente|blackout|cast|automotivo|jateado|eletrostatico|perfurado|refletivo)/;
const VINIL_COR = /^vinil (holografico|metalizado|dourado|prata|fluorescente|aco)|^adesivo colorido/;
const VINIL = new RegExp(`${VINIL_IMP.source}|${VINIL_COR.source}`);
const RIGIDO = /^(acetato|policarbonato|petg|pvc|ps \d|acm|acrilico|mdf|chapa)/;
const PAPEL_TEXTO = /^papel (sulfite|offset)/;
const PAPEL_NOBRE = /^papel (offset (180|240)|couche|cartao|duplex|triplex|kraft|fotografico)/;
const PAPEL = /^papel/;
const TECIDO = /^(tecido sublimatico|dtf tecido|transfer)$/;

/** Produto → materiais que podem compor o produto. */
const PRODUTO_MATERIAIS: [RegExp, RegExp[]][] = [
  [/^(banner|faixa)$/, [LONA]],
  [/^adesivo$/, [VINIL, /^papel adesivo/]],
  [/^placa$/, [RIGIDO, VINIL, LONA]],
  [/^(totem|display|cavalete)$/, [RIGIDO, VINIL, LONA]],
  [/^quadro$/, [RIGIDO, VINIL, LONA, /^tecido sublimatico/, /^papel fotografico/]],
  [/^ima de geladeira$/, [/^vinil branco/, /^papel (adesivo|fotografico)/]],
  [/^veiculos$/, [VINIL]],
  [/^manta mag/, [/^vinil (branco|automotivo|cast)/]],
  [/^(papelaria|copias|apostila|blocos|talao|receituario|papel timbrado)$/, [PAPEL_TEXTO]],
  [/^(convite|certificado|cardapio|botton)$/, [PAPEL_NOBRE, /^papel (offset 1[25]0|adesivo)/]],
  [/^(caneca)$/, [/^transfer$/, /^dtf rigido/]],
  [/^(camiseta|ecobag)$/, [TECIDO]],
  [/^mouse pad$/, [/^tecido sublimatico/, /^transfer$/]],
  [/^wind banner$/, [/wind banner/]],
  [/^(cracha|credencial)$/, [/^papel (fotografico|cartao|couche|adesivo)/, /^(pvc expandido 2|ps 1|acrilico 2)/]],
  [/^lapide/, [/^acm/, VINIL]],
  [/^(cartao|folder|envelope|tag|calendario|pastas|marcador de pagina)$/, [PAPEL]],
  [/^chaveiro$/, [/^(acrilico [23]|ps 2|mdf|dtf rigido)/]],
];

const LASER_JATO = /^impressao (laser|jato)/;
/** Material → processos possíveis. */
const MATERIAL_PROCESSOS: [RegExp, RegExp[]][] = [
  [LONA, [/eco-solvente/, /impressao uv/]],
  [VINIL_IMP, [/eco-solvente/, /impressao uv/, /^recorte eletronico/]],
  [VINIL_COR, [/^recorte eletronico/]],
  [RIGIDO, [/impressao uv/, /^terceiro/]],
  [PAPEL_TEXTO, [LASER_JATO, /^terceiro/]],
  [/^papel (couche|fotografico|adesivo)/, [/laser colorida/, /jato de tinta (corante|pigmentada)/, /^terceiro/]],
  [/^papel (kraft|cartao|duplex|triplex)/, [/^impressao laser/, /jato de tinta pigmentada/, /^terceiro/]],
  [/^(transfer|tecido sublimatico)$/, [/sublimatica/]],
  [/^dtf|wind banner/, [/^terceiro/]],
];

/** Acabamento → materiais em que pode ser aplicado. */
const ACABAMENTO_MATERIAIS: [RegExp, RegExp[]][] = [
  [/^(ilhos|tipo banner|dobra quente|furada \+ corda)/, [LONA]],
  [/^frente e verso/, [LONA, RIGIDO, PAPEL]],
  [/^mascara/, [VINIL]],
  [/^corte reto/, [LONA, VINIL, RIGIDO]],
  [/^corte na guilhotina/, [PAPEL, /^(pvc|ps \d)/]],
  [/^corte estilete/, [LONA, VINIL, /^(pvc|ps \d)/]],
  [/^(corte eletronico|recorte eletronico)/, [VINIL, /^papel adesivo/]],
  [/^laminacao/, [VINIL, PAPEL_NOBRE, /^papel adesivo/]],
  [/^furada/, [RIGIDO, PAPEL]],
  [/^canto redondo/, [PAPEL, /^(pvc|ps \d|acrilico)/]],
  [/^fita dupla face/, [RIGIDO]],
  [/^fundo branco/, [/^vinil (transparente|holografico|metalizado)/, /^(acrilico|acetato|policarbonato|petg)/]],
  [/^sem acabamento/, [/./]],
  [/^(bloco|encadernacao)/, [PAPEL_TEXTO]],
];

const casa = (nome: string, regras: [RegExp, RegExp[]][]) => regras.filter(([r]) => r.test(n(nome))).flatMap(([, alvos]) => alvos);
const ids = (lista: { id: string; nome: string }[], alvos: RegExp[]) => lista.filter((x) => alvos.some((a) => a.test(n(x.nome)))).map((x) => x.id);

/** Uma única vez: cria os vínculos Produto → Material → Processo → Acabamento pelo nome dos itens. */
export function aplicarVinculos(db: DB): DB {
  return vincularPorProduto(vincularV1(db));
}

/** Uma única vez: material, processo e acabamento passam a se ligar direto ao produto, herdando as ligações antigas. */
export function vincularPorProduto(db: DB): DB {
  if ((db.vinculosVersao ?? 0) >= 2) return db;
  const prodsDe = (matIds: string[]) => [...new Set(db.materiais.filter((m) => matIds.includes(m.id)).flatMap((m) => m.produtos))];
  const processos = db.processos.map((p) => {
    if (p.produtos?.length) return p;
    const herdado = prodsDe(db.materiais.filter((m) => m.processos?.includes(p.id)).map((m) => m.id));
    return { ...p, produtos: herdado };
  });
  const acabamentos = db.acabamentos.map((a) => (a.produtos?.length ? a : { ...a, produtos: prodsDe(a.materiais) }));
  return { ...db, processos, acabamentos, vinculosVersao: 2 };
}

function vincularV1(db: DB): DB {
  if ((db.vinculosVersao ?? 0) >= 1) return db;
  const materiais = db.materiais.map((m) => {
    const produtos = db.produtos.filter((p) => casa(p.nome, PRODUTO_MATERIAIS).some((a) => a.test(n(m.nome)))).map((p) => p.id);
    const processos = ids(db.processos, casa(m.nome, MATERIAL_PROCESSOS));
    return { ...m, produtos: produtos.length ? produtos : m.produtos, processos: processos.length ? processos : (m.processos ?? []) };
  });
  const acabamentos = db.acabamentos.map((a) => {
    const mats = ids(db.materiais, casa(a.nome, ACABAMENTO_MATERIAIS));
    return { ...a, materiais: mats.length ? mats : a.materiais };
  });
  return { ...db, materiais, acabamentos, vinculosVersao: 1 };
}
