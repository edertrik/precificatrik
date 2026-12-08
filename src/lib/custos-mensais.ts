import { faturasDoMes, receitasDoMes, tipoConta } from "./financeiro";
import { despesaDeImposto } from "./diagnostico-markup";
import { rentabilidadeOrc } from "./rentabilidade";
import { custoLinha, precoUnit, round2, totalOrc, type CentroDespesa, type CustoMensal, type DB, type ItemCustoMensal, type Orcamento, percentualImposto } from "./store";

export function novoCustoMensal(db: DB, mes: string): CustoMensal {
  return { mes, faturamento: 0, impostos: 0, itens: db.contas.map((c) => ({ id: c.id, descricao: c.descricao, centro: tipoConta(c), valor: tipoConta(c) === "fixa" ? c.valorMensal ?? 0 : 0 })) };
}

/** Números do mês calculados a partir do que já está lançado: pedidos aprovados, contas do Financeiro e impostos das Configurações. Nada é digitado à mão. */
export function custosDoMes(db: DB, mes: string): CustoMensal {
  const aprovados = receitasDoMes(db.orcamentos, mes);
  const faturamento = round2(aprovados.reduce((s, o) => s + totalOrc(db, o), 0));
  const custoDireto = round2(aprovados.reduce((s, o) => s + o.linhas.reduce((t, l) => t + custoLinha(db, l) * (l.quant || 0), 0), 0));
  const pctImp = percentualImposto(db);
  // Todas as contas do mês (pagas e em aberto), separadas pela classificação fixa/variável do Financeiro.
  const contas: ItemCustoMensal[] = faturasDoMes(db.contas, mes)
    .filter((f) => !despesaDeImposto(f.conta.descricao))
    .map((f) => ({ id: `${f.conta.id}-${f.parcela.vencimento}-${f.indice}`, descricao: f.conta.descricao, centro: tipoConta(f.conta), valor: Math.max(0, f.parcela.valor), pago: f.parcela.paga }));
  const variaveis: ItemCustoMensal[] = (db.empresa.despesasVariaveis ?? [])
    .filter((d) => Math.max(0, d.percentual) > 0)
    .map((d) => ({ id: `var-${d.nome}`, descricao: `${d.nome} (${d.percentual.toLocaleString("pt-BR")}%)`, centro: "variavel" as CentroDespesa, valor: round2(faturamento * Math.max(0, d.percentual) / 100) }));
  const comissao = round2(aprovados.reduce((s, o) => s + rentabilidadeOrc(db, o).comissao, 0));
  const comissoes: ItemCustoMensal[] = comissao > 0 ? [{ id: "comissao-vendas", descricao: "Comissão sobre vendas", centro: "variavel", valor: comissao }] : [];
  return { mes, faturamento, impostos: round2(faturamento * pctImp), itens: [...contas, ...variaveis, ...comissoes], custoDireto };
}

export function resultadoMensal(custo: CustoMensal) {
  const fixos = round2(custo.itens.filter((i) => i.centro === "fixa").reduce((s, i) => s + i.valor, 0));
  const variaveis = round2(custo.itens.filter((i) => i.centro === "variavel").reduce((s, i) => s + i.valor, 0));
  const total = round2(fixos + variaveis + custo.impostos);
  const lucro = round2(custo.faturamento - total);
  return { fixos, variaveis, total, lucro, margem: custo.faturamento > 0 ? round2(lucro / custo.faturamento * 100) : null };
}

export function salvarCustoMensal(db: DB, custo: CustoMensal): DB {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(custo.mes)) throw new Error("Mês inválido");
  if ([custo.faturamento, custo.impostos, ...custo.itens.map((i) => i.valor)].some((v) => !Number.isFinite(v) || v < 0)) throw new Error("Informe valores válidos");
  return { ...db, custosMensais: [...(db.custosMensais ?? []).filter((c) => c.mes !== custo.mes), custo] };
}

export function impactoMensal(custo: CustoMensal, preco: number) {
  if (custo.faturamento <= 0) return null;
  const resultado = resultadoMensal(custo);
  const despesas = round2(preco * (resultado.fixos + resultado.variaveis) / custo.faturamento);
  const impostos = round2(preco * custo.impostos / custo.faturamento);
  return { despesas, impostos, restante: round2(preco - despesas - impostos) };
}
/** Ponto de equilíbrio: faturamento que cobre os fixos, usando a margem de contribuição real dos orçamentos aprovados do mês
 * (faturamento − custo direto dos itens − variáveis − impostos). */
export function pontoEquilibrio(custo: CustoMensal): number | null {
  if (custo.faturamento <= 0) return null;
  const r = resultadoMensal(custo);
  const contribuicao = 1 - ((custo.custoDireto ?? 0) + r.variaveis + custo.impostos) / custo.faturamento;
  return contribuicao > 0 ? round2(r.fixos / contribuicao) : null;
}

export type AlertaMensal = { tipo: "fixas" | "equilibrio" | "margem"; mensagem: string };

export function alertasMensais(custo: CustoMensal): AlertaMensal[] {
  const r = resultadoMensal(custo);
  const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const out: AlertaMensal[] = [];
  if (r.fixos > 0 && r.fixos > custo.faturamento) out.push({ tipo: "fixas", mensagem: `Despesas fixas (${brl(r.fixos)}) acima do faturamento (${brl(custo.faturamento)}).` });
  const pe = pontoEquilibrio(custo);
  if (custo.faturamento > 0 && (pe === null ? r.total > 0 : custo.faturamento < pe))
    out.push({ tipo: "equilibrio", mensagem: pe === null ? "Variáveis e impostos consomem todo o faturamento: não há ponto de equilíbrio possível neste mês." : `Faturamento abaixo do ponto de equilíbrio (${brl(pe)}). Faltam ${brl(round2(pe - custo.faturamento))} em vendas.` });
  const lucroReal = round2(r.lucro - (custo.custoDireto ?? 0));
  const margemReal = custo.faturamento > 0 ? round2(lucroReal / custo.faturamento * 100) : null;
  if (lucroReal < 0) out.push({ tipo: "margem", mensagem: `Margem negativa: prejuízo de ${brl(-lucroReal)}${margemReal !== null ? ` (${margemReal.toLocaleString("pt-BR")}%)` : ""}.` });
  return out;
}

/** Margem real (%) de um preço praticado: desconta o custo direto do item (materiais, processos, acabamentos)
 * e a fatia proporcional de custos fixos e impostos do mês. Variáveis não entram de novo para não duplicar materiais. */
export function margemReal(custo: CustoMensal, preco: number, custoDireto: number): number | null {
  if (custo.faturamento <= 0 || preco <= 0) return null;
  const r = resultadoMensal(custo);
  const restante = preco - custoDireto - preco * (r.fixos + custo.impostos) / custo.faturamento;
  return round2(restante / preco * 100);
}

/** Preço real e margem real de cada linha do orçamento, pelo mês da data do orçamento. Uso interno. */
export function linhasReais(db: DB, orc: Orcamento) {
  const mes = orc.data.slice(0, 7);
  const custo = custosDoMes(db, mes);
  const overrides = db.custosMensais?.find((c) => c.mes === mes)?.precosReais;
  return orc.linhas.map((l) => {
    const fixo = precoUnit(db, l, orc.pagamento?.forma);
    const preco = overrides?.[l.id] ?? fixo;
    return { id: l.id, fixo, preco, total: round2(preco * l.quant), margem: margemReal(custo, preco, custoLinha(db, l)) };
  });
}

export type FaixaTermometro = "sem-vendas" | "prejuizo" | "atencao" | "lucro";

/** Cores e posição do termômetro: vermelho no prejuízo, amarelo entre 0 e 1%, verde a partir de 1%. */
export function termometroMargem(margem: number | null) {
  const faixa: FaixaTermometro = margem === null ? "sem-vendas" : margem < 0 ? "prejuizo" : margem < 1 ? "atencao" : "lucro";
  const limitada = margem === null ? -20 : Math.min(40, Math.max(-20, margem));
  const posicao = round2((limitada + 20) / 60 * 100);
  const titulo = faixa === "sem-vendas" ? "Sem vendas no mês" : faixa === "prejuizo" ? "Vermelho: a empresa está no prejuízo" : faixa === "atencao" ? "Amarelo: ainda abaixo de 1% de lucro" : "Verde: a empresa está lucrando";
  return { faixa, posicao, titulo };
}

/** Resumo de saúde financeira de um mês lançado. */
export function saudeFinanceira(custo: CustoMensal) {
  const r = resultadoMensal(custo);
  const pe = pontoEquilibrio(custo);
  const lucro = round2(r.lucro - (custo.custoDireto ?? 0));
  const margem = custo.faturamento > 0 ? round2(lucro / custo.faturamento * 100) : null;
  const contas = custo.itens.filter((i) => i.pago !== undefined);
  const pagas = round2(contas.filter((i) => i.pago).reduce((t, i) => t + i.valor, 0));
  return { mes: custo.mes, faturamento: custo.faturamento, custoDireto: custo.custoDireto ?? 0, fixos: r.fixos, variaveis: r.variaveis, impostos: custo.impostos,
    /** Só despesas (fixas + variáveis); custo dos itens e impostos aparecem à parte. */
    despesasTotais: round2(r.fixos + r.variaveis), contasPagas: pagas, contasAbertas: round2(contas.reduce((t, i) => t + i.valor, 0) - pagas), lucro, margem, pontoEquilibrio: pe, falta: pe === null ? null : round2(pe - custo.faturamento) };
}

/** Pedidos aprovados do mês cujo custo dos itens passa do preço de venda: indica custo congelado ou cadastro a revisar. */
export function pedidosCustoAcimaDoPreco(db: DB, mes: string) {
  return receitasDoMes(db.orcamentos, mes).map((o) => ({ id: o.id, numero: o.numero, total: totalOrc(db, o),
    custo: round2(o.linhas.reduce((t, l) => t + custoLinha(db, l) * (l.quant || 0), 0)) })).filter((p) => p.custo > p.total);
}

/** Custo dos itens por pedido aprovado do mês (maior primeiro), com o custo guardado e o custo pelos cadastros atuais. */
export function custoPorPedido(db: DB, mes: string) {
  return receitasDoMes(db.orcamentos, mes).map((o) => {
    const linhas = o.linhas.map((l) => {
      const { congelado: _c, ...livre } = l;
      return { id: l.id, nome: db.produtos.find((p) => p.id === l.produtoId)?.nome ?? "Item", quant: l.quant || 0,
        custo: round2(custoLinha(db, l) * (l.quant || 0)), custoAtual: round2(custoLinha(db, livre) * (l.quant || 0)) };
    }).sort((a, b) => b.custo - a.custo);
    const custo = round2(linhas.reduce((s, l) => s + l.custo, 0));
    return { id: o.id, numero: o.numero, total: totalOrc(db, o), custo, custoAtual: round2(linhas.reduce((s, l) => s + l.custoAtual, 0)), linhas };
  }).sort((a, b) => b.custo - a.custo);
}
