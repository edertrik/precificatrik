import { dataValida, pagamentosDoMes, recebimentosNoPeriodo, tipoConta } from "./financeiro";
import { dinheiroInformadoNoAno, dinheiroInformadoNoMes } from "./dinheiro-mensal";
import { round2, uid, type DB } from "./store";

export const CATEGORIAS_CAIXA = ["Pix de clientes", "Cobrança (boleto)", "TED", "Cartão InfinitePay", "Dinheiro em caixa", "Vendas", "Fornecedores (gráfica/insumos)", "Folha / Funcionários", "Aluguel", "Terceirizados", "Fatura do cartão", "Empréstimo (parcela)", "Empréstimo recebido", "Contas fixas", "Impostos e taxas", "Publicidade", "Tarifas bancárias", "Retiradas do titular", "Outras despesas", "Transferência interna"] as const;
export const FORMAS_CAIXA = ["Pix", "Depósito / TED", "Boleto", "Débito", "Crédito", "Cartão InfinitePay", "Dinheiro", "Cheque", "Permuta", "Não informada"] as const;
export type LancamentoCaixa = { id: string; data: string; descricao: string; valor: number; origem: "banco" | "infinitepay" | "dinheiro"; categoria: string; forma: string; documento?: string; vinculo?: string; pendente?: boolean; confirmado?: boolean };
export type MovimentoCaixa = Omit<LancamentoCaixa, "origem"> & { origem: LancamentoCaixa["origem"] | "pedido" | "conta"; /** O total mensal informado já substitui esta entrada nas somas. */ cobertoPeloTotalMensal?: boolean };
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
// O documento bancário/horário diferencia cobranças legítimas com data e valor iguais.
export const chaveCaixa = (l: LancamentoCaixa) => JSON.stringify([l.origem, l.data, norm(l.descricao), Math.round(l.valor * 100), l.documento?.trim() ?? ""]);

/** CSV com aspas escapadas, vírgulas em descrições e quebras de linha dentro de campos. */
function linhasCSV(texto: string, separador: string): string[][] {
  const linhas: string[][] = []; let linha: string[] = []; let campo = ""; let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (c === '"') {
      if (aspas && texto[i + 1] === '"') { campo += '"'; i++; } else aspas = !aspas;
    } else if (!aspas && (c === separador || c === "\n" || c === "\r")) {
      linha.push(campo); campo = "";
      if (c !== separador) { if (linha.some((v) => v.trim())) linhas.push(linha); linha = []; if (c === "\r" && texto[i + 1] === "\n") i++; }
    } else campo += c;
  }
  if (aspas) throw new Error("CSV com aspas incompletas. Exporte novamente o arquivo.");
  linha.push(campo); if (linha.some((v) => v.trim())) linhas.push(linha);
  return linhas;
}
function valorBR(s: string): number {
  const limpo = s.replace(/R\$/gi, "").replace(/\s/g, "");
  if (!/^[+-]?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/.test(limpo)) return NaN;
  return round2(Number(limpo.replace(/\./g, "").replace(",", ".")));
}
function classificar(descricao: string, valor: number, origem: LancamentoCaixa["origem"]) {
  const n = norm(descricao);
  const forma = origem === "infinitepay" && n.includes("DEPOSITO DE VENDAS") ? "Cartão InfinitePay" : n.includes("PIX") ? "Pix" : n.includes("TED") || n.includes("DEPOSITO") ? "Depósito / TED" : n.includes("DEBITO") && n.includes("CARTAO") || n.includes("STONE (DEB)") ? "Débito" : n.includes("CREDITO") && n.includes("CARTAO") ? "Crédito" : n.includes("BOLETO") || n.includes("COBR") || n.includes("PG.P/INTERNET") ? "Boleto" : "Não informada";
  let categoria: string = valor > 0 ? forma === "Cartão InfinitePay" ? forma : forma === "Pix" ? "Pix de clientes" : forma === "Boleto" ? "Cobrança (boleto)" : forma === "Depósito / TED" ? "TED" : "Vendas" : "Outras despesas";
  if (n.includes("PIX") && (n.includes("TRIK IMPRESSAO DIGITAL LTDA") || n.includes("TRIK IMPRESSOS"))) categoria = "Transferência interna";
  else if (valor > 0 && n.includes("EDERSON LUIZ DE ANDRADE LOPES") && origem === "banco") categoria = "Transferência interna";
  else if (valor < 0) {
    if (origem === "infinitepay" && n.includes("EDERSON LUIZ DE ANDRADE LOPES")) categoria = "Retiradas do titular";
    else if (n.includes("FRANCIELE SILVA DE LIMA") || n.includes("RAISSA REIS DA SILVA")) categoria = "Folha / Funcionários";
    else if (n.includes("GILBERTO FOPPA")) categoria = "Aluguel";
    else if (n.includes("ALYSSON NEVES CARVALHO")) categoria = "Terceirizados";
    else if (n.includes("FATURA CARTAO")) categoria = "Fatura do cartão";
    else if (n.includes("TARIFA") || n.includes("LIQ.COB")) categoria = "Tarifas bancárias";
    else if (n.includes("CELESC") || n.includes("INTERNET") && !n.includes("PG.P/INTERNET")) categoria = "Contas fixas";
  }
  return { forma, categoria };
}
export function lerExtratoCSV(texto: string, origem: "banco" | "infinitepay"): LancamentoCaixa[] {
  const linhas = linhasCSV(texto.replace(/^\uFEFF/, ""), origem === "banco" ? ";" : ",");
  const cabecalho = linhas[0] ?? [];
  const inicio = origem === "infinitepay" || (origem === "banco" && cabecalho[0] === "1" && cabecalho[1] === "1") ? 1 : 0;
  if (origem === "infinitepay" && norm(cabecalho.join("|")) !== "DATA|HORA|TIPO DE TRANSACAO|NOME|DETALHE|VALOR") throw new Error("Use o CSV de movimentações da conta InfinitePay (Data, Hora, Tipo de transação, Nome, Detalhe, Valor).");
  const resultado = linhas.slice(inicio).map((campos, i) => {
    const rawData = campos[0]?.trim() ?? "";
    const data = origem === "banco" ? rawData.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$2-$1") : rawData;
    const descricao = origem === "banco" ? campos[1]?.trim() ?? "" : campos.slice(2, 5).map((s) => s.trim()).filter(Boolean).join(" · ");
    const valor = origem === "banco" ? valorBR(campos[3] ?? "") * (campos[4]?.trim() === "D" ? -1 : 1) : valorBR(campos[5] ?? "");
    if (!dataValida(data) || !descricao || !Number.isFinite(valor) || valor === 0 || campos.length !== (origem === "banco" ? 5 : 6) || origem === "banco" && !["C", "D"].includes(campos[4]?.trim() ?? "")) throw new Error(`Linha ${i + inicio + 1} inválida. Nenhuma linha foi importada; confira data, descrição e valor.`);
    return { id: "", data, descricao, valor, origem, documento: campos[origem === "banco" ? 2 : 1]?.trim() ?? "", ...classificar(descricao, valor, origem) };
  });
  if (!resultado.length) throw new Error("O arquivo não contém movimentações.");
  return resultado;
}

/** Preserva a data legada das contas; pedidos usam a fonte única de recebimentos. */
export function movimentosSistema(db: DB, ano: string): MovimentoCaixa[] {
  const entradas = recebimentosNoPeriodo(db, `${ano}-01-01`, `${ano}-12-31`).map((r) => ({ id: `pedido:${r.pedido.id}:${r.id}`, data: r.data, descricao: `Pedido #${r.pedido.numero} · ${db.pessoas.find((p) => p.id === r.pedido.clienteId)?.nome ?? ""}`, valor: r.valor, origem: "pedido" as const, categoria: "Vendas", forma: r.forma === "Cartão de crédito" ? "Crédito" : r.forma === "Cartão de débito" ? "Débito" : r.forma === "Depósito" ? "Depósito / TED" : r.forma.startsWith("Boleto") ? "Boleto" : r.forma || "Não informada" }));
  const saidas = Array.from({ length: 12 }, (_, i) => pagamentosDoMes(db.contas, `${ano}-${String(i + 1).padStart(2, "0")}`)).flat().map((f) => ({ id: `conta:${f.conta.id}:${f.indice}`, data: f.parcela.dataPagamento || f.parcela.vencimento, descricao: f.conta.descricao, valor: -f.parcela.valor, origem: "conta" as const, categoria: tipoConta(f.conta) === "fixa" ? "Contas fixas" : "Outras despesas", forma: "Não informada" }));
  return [...entradas, ...saidas].map((l) => ({ ...l, ...(db.ajustesCaixa?.[l.id] ?? {}) }));
}
export const candidatosCaixa = (l: LancamentoCaixa, sistema: MovimentoCaixa[]) => sistema.filter((s) => s.data === l.data && Math.round(s.valor * 100) === Math.round(l.valor * 100));
export function prepararImportacao(db: DB, linhas: LancamentoCaixa[]) {
  const chaves = new Set((db.lancamentosCaixa ?? []).map(chaveCaixa));
  const novos: LancamentoCaixa[] = []; let duplicados = 0;
  const sistemas = new Map<string, MovimentoCaixa[]>();
  for (const l of linhas) {
    if (!dataValida(l.data) || !l.descricao.trim() || !Number.isFinite(l.valor) || l.valor === 0) throw new Error("Movimentação inválida");
    const chave = chaveCaixa(l);
    if (chaves.has(chave)) { duplicados++; continue; }
    chaves.add(chave);
    const ano = l.data.slice(0, 4);
    if (!sistemas.has(ano)) sistemas.set(ano, movimentosSistema(db, ano));
    novos.push({ ...l, id: uid(), pendente: candidatosCaixa(l, sistemas.get(ano) ?? []).length > 0 });
  }
  return { novos, duplicados };
}
export function importarCaixa(db: DB, linhas: LancamentoCaixa[]): DB {
  return { ...db, lancamentosCaixa: [...(db.lancamentosCaixa ?? []), ...prepararImportacao(db, linhas).novos] };
}
export function lancarDinheiro(db: DB, dados: { data: string; descricao: string; valor: number; categoria: string }): DB {
  if (!dataValida(dados.data) || !dados.descricao.trim() || !Number.isFinite(dados.valor) || round2(dados.valor) === 0) throw new Error("Informe data, descrição e valor maior que zero.");
  return { ...db, lancamentosCaixa: [...(db.lancamentosCaixa ?? []), { ...dados, descricao: dados.descricao.trim(), valor: round2(dados.valor), id: uid(), origem: "dinheiro", forma: "Dinheiro" }] };
}
export function conciliarCaixa(db: DB, id: string, vinculo: string): DB {
  const l = db.lancamentosCaixa?.find((r) => r.id === id);
  if (!l) throw new Error("Movimentação não encontrada");
  if (vinculo && (!candidatosCaixa(l, movimentosSistema(db, l.data.slice(0, 4))).some((s) => s.id === vinculo) || db.lancamentosCaixa?.some((s) => s.id !== id && s.vinculo === vinculo))) throw new Error("Vínculo inválido ou já utilizado por outro lançamento.");
  return { ...db, lancamentosCaixa: db.lancamentosCaixa?.map((s) => s.id === id ? { ...s, vinculo, pendente: false, confirmado: true } : s) ?? [] };
}
export function movimentosCaixa(db: DB, ano: string): MovimentoCaixa[] {
  const importados = (db.lancamentosCaixa ?? []).filter((l) => l.data.startsWith(`${ano}-`));
  const sistema = movimentosSistema(db, ano);
  // Um vínculo só substitui o original enquanto data e valor continuarem iguais.
  const validos = new Set(importados.filter((l) => l.vinculo && candidatosCaixa(l, sistema).some((s) => s.id === l.vinculo)).map((l) => l.vinculo));
  return [...sistema.filter((s) => !validos.has(s.id)), ...importados.map((l) => ({ ...l, pendente: l.pendente || !!l.vinculo && !validos.has(l.vinculo) || l.origem !== "dinheiro" && !l.confirmado && !l.vinculo && candidatosCaixa(l, sistema).length > 0 }))]
    .map((l) => ({ ...l, cobertoPeloTotalMensal: dinheiroInformadoNoMes(db, l.data.slice(0, 7)) > 0 && l.valor > 0 && l.forma === "Dinheiro" && (l.origem === "pedido" || l.origem === "dinheiro") }))
    .sort((a, b) => b.data.localeCompare(a.data));
}
export function resumoCaixa(lista: MovimentoCaixa[], dinheiroInformado = 0) {
  const somar = (linhas: MovimentoCaixa[]) => linhas.reduce((s, l) => s + Math.round(Math.abs(l.valor) * 100), 0) / 100;
  const efetivos = lista.filter((l) => !l.pendente && !l.cobertoPeloTotalMensal && l.categoria !== "Transferência interna");
  const recebido = round2(somar(efetivos.filter((l) => l.valor > 0)) + dinheiroInformado); const pago = somar(efetivos.filter((l) => l.valor < 0));
  return { recebido, pago, liquido: round2(recebido - pago), transferencias: lista.filter((l) => l.categoria === "Transferência interna").length, pendentes: lista.filter((l) => l.pendente).length };
}
/** O total informado entra uma única vez; dezembro e meses sem total usam só os recebimentos datados. */
export function resumoCaixaPeriodo(db: DB, lista: MovimentoCaixa[], periodo: string) {
  return resumoCaixa(lista, periodo.length === 7 ? dinheiroInformadoNoMes(db, periodo) : dinheiroInformadoNoAno(db, periodo));
}