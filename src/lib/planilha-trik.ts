import { uid, type DB, type Material } from "@/lib/store";

/** Dados extraídos da "Planilha de Precificação - TRIK Final" (aba Custos Fixos e Precificação, valor real de custo). */
export const DESPESAS_FIXAS_TRIK: [string, number][] = [
  ["Depreciação de equipamentos", 854.44], ["Aplicação 13º", 750], ["Água", 150], ["Energia", 700], ["Aluguel", 2000],
  ["Contabilidade", 350], ["Gasolina", 550], ["Taxa de cartão", 50], ["Telefone", 130], ["Pró-labore", 3000],
  ["Financiamentos", 2000], ["Taxas bancárias", 100], ["Salários/Folha", 6000], ["FGTS", 600], ["Simples Nacional", 600],
  ["Receita Federal", 600], ["Loja integrada (site)", 240], ["Bling", 60], ["BJ Control", 100], ["Marketing", 100],
  ["Celular (Claro)", 70], ["Celular (Vivo)", 120], ["Consórcio Trik", 750], ["Consórcio capital de giro", 750],
  ["Prestação carro", 1050], ["Segurança", 60],
];

export const MATERIAIS_TRIK: [string, number, Material["unidade"]][] = [
  ["ADS Branco", 13, "m2"], ["ADS Colorido", 35, "m2"], ["ADS Blackout", 13, "m2"], ["ADS Aço escovado", 45, "m2"],
  ["ADS Holográfico", 75, "m2"], ["ADS Refletivo", 40, "m2"], ["ADS Refletivo p/ impressão", 55, "m2"], ["ADS Jateado", 18, "m2"],
  ["ADS Transfer", 86, "m2"], ["ADS Perfurado", 17, "m2"], ["ADS Automotivo", 25, "m2"], ["ADS Casca de ovo", 100, "m2"],
  ["ADS Fibra de carbono 4D", 55, "m2"], ["ADS Dourado / Prata metalizado", 45, "m2"], ["ADS Fotoluminescente", 200, "m2"],
  ["Lona brilho 280g", 17, "m2"], ["Lona brilho 440g", 17, "m2"], ["Lona fosca 440g", 20, "m2"], ["Lona backlight", 20, "m2"],
  ["Canvas", 50, "m2"], ["Ímã neutro grosso 0,8", 66, "m2"], ["Ímã neutro grosso 0,4", 26, "m2"], ["Ímã grosso fundo branco", 138, "m2"],
  ["Ímã c/ dupla face geladeira", 43, "m2"], ["Papel fotográfico 120g", 10, "m2"], ["Papel fotográfico 180g", 20, "m2"],
  ["PS 0,5mm", 14, "m2"], ["PS 1mm", 19, "m2"], ["PS 2mm", 25, "m2"], ["PVC 2mm", 22, "m2"], ["PVC 3mm", 26, "m2"],
  ["PVC 5mm", 34, "m2"], ["PVC 10mm", 80, "m2"], ["Acetato", 40, "m2"], ["ACM 3mm", 62, "m2"], ["Lápide", 1000, "m2"],
  ["Polionda 3mm", 25, "m2"], ["Polionda 4mm", 28, "m2"], ["PETG", 43, "m2"], ["Tinta eco", 5, "m2"],
  ["Ponteira", 0.25, "un"], ["Ilhós", 0.15, "un"], ["Cola", 40, "un"], ["Bastão 1,04m", 2, "un"], ["Bastão 1,50m", 3, "un"],
  ["Fita dupla face", 0.2, "un"], ["Lâmina", 1, "un"], ["Máscara transfer (rolo)", 8, "un"], ["Máscara de papel", 6, "un"],
  ["Jacaré crachá", 0.5, "un"], ["Cordão 20mm (80cm)", 1.5, "un"], ["Trava plástica crachá", 0.5, "un"],
  ["Garra de cordão crachá", 0.15, "un"], ["Argola chaveiro", 0.3, "un"],
];

const norm = (s: string) => s.trim().toLowerCase();

/** Adiciona despesas fixas e materiais da planilha; itens com mesmo nome têm o valor atualizado, sem duplicar. */
export function importarPlanilhaTrik(d: DB, hoje = new Date()): DB {
  const venc = new Date(hoje.getFullYear(), hoje.getMonth(), 5).toISOString().slice(0, 10);
  const contas = [...d.contas];
  for (const [descricao, valor] of DESPESAS_FIXAS_TRIK) {
    const i = contas.findIndex((c) => norm(c.descricao) === norm(descricao));
    if (i >= 0) contas[i] = { ...contas[i]!, centro: "fixa", valorMensal: valor };
    else contas.push({ id: uid(), descricao, fornecedorId: "", centro: "fixa", valorMensal: valor, parcelas: [{ vencimento: venc, valor, paga: false }] });
  }
  const materiais = [...d.materiais];
  for (const [nome, preco, unidade] of MATERIAIS_TRIK) {
    const i = materiais.findIndex((m) => norm(m.nome) === norm(nome));
    if (i >= 0) materiais[i] = { ...materiais[i]!, preco, unidade };
    else materiais.push({ id: uid(), nome, quantidade: 0, preco, unidade, produtos: d.produtos.map((p) => p.id) });
  }
  return { ...d, contas, materiais, empresa: { ...d.empresa, custoFixoAutomatico: true, faturamentoPrevistoMensal: d.empresa.faturamentoPrevistoMensal || 53000 } };
}

/** Despesas variáveis da aba PRECIFICAÇÃO (% sobre a venda). Lucro, custo fixo e impostos (DAS) ficam de fora:
 * já estão na margem, no rateio e na lista de impostos. Materiais não entram: são cobrados em cada item. */
export const DESPESAS_VARIAVEIS_TRIK: [string, number][] = [
  ["Comissão", 1], ["Embalagem", 0.05], ["Inadimplência", 1], ["Verba de propaganda", 0], ["Despesas financeiras", 0],
];

export function importarVariaveisTrik(d: DB, mes: string): DB {
  const despesasVariaveis = DESPESAS_VARIAVEIS_TRIK.map(([nome, percentual]) => ({ nome, percentual }));
  const lista = d.custosMensais ?? [];
  const atual = lista.find((c) => c.mes === mes) ?? { mes, faturamento: 0, impostos: 0, itens: [] };
  const fora = new Set(DESPESAS_VARIAVEIS_TRIK.map(([n]) => norm(n)));
  const itens = [...atual.itens.filter((i) => !(i.centro === "variavel" && fora.has(norm(i.descricao)))),
    ...despesasVariaveis.map((v) => ({ id: uid(), descricao: v.nome, centro: "variavel" as const, percentual: v.percentual, valor: Math.round(atual.faturamento * v.percentual) / 100 }))];
  // comissão passa a ser despesa variável do preço; zera o campo separado para não descontar duas vezes no lucro estimado
  return { ...d, empresa: { ...d.empresa, despesasVariaveis, comissao: 0 }, custosMensais: [...lista.filter((c) => c.mes !== mes), { ...atual, itens }] };
}
