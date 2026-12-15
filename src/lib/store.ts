import { useSyncExternalStore } from "react";
import { normalizeTheme, type ThemeId } from "./themes";
import { importarCatalogo, somenteLista } from "./catalogo";
import { inicializarModeloDespesasFixas } from "./modelo-despesas-fixas";
import { inicializarDinheiroMensal } from "./dinheiro-mensal";
import { excluirForaDaLista, inicializarListaAtualizada } from "./lista-atualizacao";
import { aplicarVinculos } from "./vinculos";
import { consultarEmpresaCNPJ } from "./cnpj.functions";
import { validarCNPJ } from "./cnpj";
import type { FormatoCompra } from "./aproveitamento";

export type Unidade = "m2" | "un";
export const UNIDADES_MEDIDA = ["un", "m", "m²", "ml (metro linear)", "cm", "mm", "kg", "g", "L", "mL", "h", "min", "serviço", "pacote", "folha", "par", "kit"] as const;
/** Campos de cadastro opcionais; ativo ausente = ativo. medida é informativa e nunca convertida automaticamente. */
export type CadastroExtra = { ativo?: boolean; categoria?: string; descricao?: string; fornecedor?: string; medida?: string; dimensoes?: string; perda?: number; setor?: string; maquina?: string; funcionario?: string };
export const ativo = (x: { ativo?: boolean }) => x.ativo !== false;
export type Pessoa = {
  id: string;
  tipo: "cliente" | "fornecedor";
  pf: boolean;
  documento: string;
  nome: string;
  contato: string;
  telefone: string;
  telefoneFixo?: string;
  celular?: string;
  email: string;
  endereco: string;
  observacoes: string;
  nomeFantasia?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  cep?: string;
};

/** Campos usados nas buscas: razão social, fantasia, contato, documento, e-mail e os três telefones. */
export const camposBuscaPessoa = (p?: Pessoa): string[] =>
  p ? [p.nome, p.nomeFantasia ?? "", p.contato, p.documento, p.email, p.telefone, p.telefoneFixo ?? "", p.celular ?? ""] : [];

/** Monta o endereço completo a partir dos campos separados (mantém o antigo se vazios). */
export function enderecoPessoa(p: Pessoa): string {
  const local = [p.cidade, p.uf].filter(Boolean).join("/");
  const s = [p.logradouro, p.numero, p.complemento, p.bairro, local, p.cep ? `CEP ${p.cep}` : ""].filter(Boolean).join(", ");
  return s || p.endereco;
}
export type Produto = { id: string; nome: string; icone: string; /** Preço praticado no mercado (por m² ou unidade), só para comparação. */ precoMercado?: number; /** Peso usado apenas na simulação de rateio por pontos; não altera o preço. */ pontosProducao?: number } & CadastroExtra;
export type Material = {
  /** Processos em que o material aparece; vazio = todos. */
  processos?: string[];
  id: string;
  nome: string;
  quantidade: number;
  preco: number;
  unidade: Unidade;
  produtos: string[];
  /** Bobina ou chapa em que o material é comprado; só para conferir consumo no orçamento. */
  formatoCompra?: FormatoCompra;
} & CadastroExtra;
export type Acabamento = {
  id: string;
  nome: string;
  quantidade: number;
  preco: number;
  modo: Unidade | "material";
  materiais: string[];
  /** Produtos em que o acabamento aparece. */
  produtos?: string[];
  /** Cobrado uma vez por pedido (valor do lote), não por peça. */
  porPedido?: boolean;
} & CadastroExtra;
export type Etapa = "corte" | "impressao" | "acabamento";
export const ETAPAS: { id: Etapa; nome: string }[] = [{ id: "corte", nome: "Corte" }, { id: "impressao", nome: "Impressão" }, { id: "acabamento", nome: "Acabamento" }];
/** tempos: minutos de mão de obra por unidade do processo (m² ou peça), por etapa. */
export type Processo = { id: string; nome: string; preco: number; unidade: Unidade; /** Produtos em que o processo aparece; vazio = todos. */ produtos?: string[]; /** Cobrado uma vez por pedido (valor do lote), não por peça. */ porPedido?: boolean; tempos?: Partial<Record<Etapa, number>> } & CadastroExtra;
export type LinhaOrc = {
  id: string;
  quant: number;
  produtoId: string;
  materialId: string;
  /** Materiais adicionais da mesma linha (ex.: chapa + adesivo); custos somados ao principal. */
  materiaisExtras?: string[];
  processoId: string;
  acabamentoIds: string[];
  altura: number;
  largura: number;
  layout?: string | undefined;
  /** Preço de venda digitado (por m² ou por unidade, conforme cobraPorM2); substitui o sugerido. */
  precoManual?: number | undefined;
  /** Snapshot imutável gravado na aprovação: mudanças de cadastro não alteram o preço. */
  congelado?: { custo: number; preco: number; subtotal?: number };
};
export type StatusOrc = "rascunho" | "enviado" | "aprovado" | "recusado";
export type Orcamento = {
  id: string;
  numero: number;
  clienteId: string;
  data: string;
  status: StatusOrc;
  linhas: LinhaOrc[];
  pago: boolean;
  dataPagamento?: string;
  /** Histórico de recebimentos; data nula identifica entrada antiga sem data registrada. */
  recebimentos?: RegistroRecebimento[];
  descricao?: string;
  linkToken?: string;
  /** Chave secreta que permite atualizar o link publicado. */
  linkChave?: string;
  pagamento?: { forma: FormaPagamento | ""; parcelas?: number; entrada: number };
  entrega?: { tipo: TipoEntrega | ""; valor: number };
  /** Desconto dado no recebimento (cliente pagou a menos); reduz o valor final da venda. */
  descontoRecebimento?: number;
  /** Valor cobrado pela criação de arte (layout). */
  criacao?: number;
  /** Data em que o cliente foi avisado pelo WhatsApp que o pedido está pronto (aguardando retirada). */
  avisadoEm?: string;
  /** Data em que o pedido entrou em produção. */
  producaoEm?: string;
  /** Data em que o pedido foi entregue/retirado. */
  entregueEm?: string;
  /** Última abertura da cobrança no WhatsApp; não confirma pagamento. */
  cobradoEm?: string;
  decisao?: { status: "aprovado" | "recusado"; em: string; nome: string; comentario?: string | undefined };
  /** Datas (ISO) em que o pedido aprovado foi alterado pelo botão Editar; a data original não muda. */
  alteracoes?: string[];
};
export const FORMAS_PAGAMENTO = ["Dinheiro", "Pix", "Cartão de crédito", "Cartão de débito", "Depósito", "Permuta", "Cheque", "Boleto à vista", "Boleto parcelado"] as const;
export type FormaPagamento = (typeof FORMAS_PAGAMENTO)[number];
export type RegistroRecebimento = { id: string; data: string | null; valor: number; forma: FormaPagamento | "" };
export const TIPOS_ENTREGA = ["Retirada balcão", "Entrega motoboy", "Correios", "Transportadora", "Instalação Trik"] as const;
export type TipoEntrega = (typeof TIPOS_ENTREGA)[number];
export type Parcela = { vencimento: string; valor: number; paga: boolean; dataPagamento?: string };
export type CentroDespesa = "fixa" | "variavel";
export type ItemCustoMensal = { id: string; descricao: string; centro: CentroDespesa; valor: number; pago?: boolean; /** Percentual sobre o faturamento quando importado da planilha. */ percentual?: number };
export type CustoMensal = { mes: string; faturamento: number; impostos: number; itens: ItemCustoMensal[]; /** Preço real praticado por linha de orçamento (id da linha), só para análise. */ precosReais?: Record<string, number>; /** Custo direto (materiais, processos, acabamentos) dos orçamentos aprovados do mês. */ custoDireto?: number };
export type ContaPagar = {
  id: string;
  descricao: string;
  fornecedorId: string;
  parcelas: Parcela[];
  centro?: CentroDespesa;
  valorMensal?: number;
  /** Recorrência explícita; faturas pagas são materializadas em parcelas sem alterar outros meses. */
  recorrencia?: { inicio: string; dia: number };
  /** Já cobrada pela mão de obra dos processos: fica fora do rateio fixo para não cobrar duas vezes. */
  apropriada?: boolean;
  /** Classificação escolhida no Financeiro (colunas e Painel); não muda a recorrência nem o rateio do preço. */
  tipo?: CentroDespesa;
};
export type Equipamento = { id: string; nome: string; valorCompra: number; vidaUtilMeses: number; residual: number };
export type Funcionario = { id: string; nome: string; custoHora: number };
export type Imposto = { id: string; nome: string; percentual: number };
export type Empresa = {
  nome: string;
  nomeFantasia?: string;
  inscricaoEstadual?: string;
  inscricaoMunicipal?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  cep?: string;
  site?: string;
  cnpj: string;
  telefone: string;
  email: string;
  endereco: string;
  logo: string;
  margem: number;
  custoFixoMensal: number;
  custoFixoAutomatico?: boolean;
  faturamentoPrevistoMensal?: number;
  /** Quando ativo, a margem é o lucro desejado sobre o preço de venda (não acréscimo sobre o custo). */
  margemSobreVenda?: boolean;
  /** Taxa (%) cobrada por forma de pagamento, ex.: maquininha de cartão. */
  taxasPagamento?: Partial<Record<FormaPagamento, number>>;
  /** Comissão de venda (%) sobre o total. */
  comissao?: number;
  /** Itens com processo "Terceiro": margem sobre o custo, nota fiscal e comissão (%); padrão 30, 10 e 2. */
  terceiroMargem?: number;
  terceiroNota?: number;
  terceiroComissao?: number;
  /** Valor da hora de mão de obra por etapa (planilha TRIK: R$ 15). */
  valorHora?: number;
  /** Despesas variáveis sobre a venda (% do preço), sem materiais — esses já entram no custo do item. */
  despesasVariaveis?: { nome: string; percentual: number }[];
  /** Equipamentos para depreciação mensal (entra no valor da hora). */
  equipamentos?: Equipamento[];
  /** Horas produtivas por mês; com valorHoraAutomatico, valor da hora = (despesas apropriadas + depreciação) / horas. */
  horasProdutivas?: number;
  valorHoraAutomatico?: boolean;
  /** Valor mínimo cobrado por linha do orçamento (R$). */
  precoMinimoItem?: number;
  /** Desconto progressivo pela área total da linha (m²). */
  descontosVolume?: { acimaM2: number; percentual: number }[];
  /** Arredondamento opcional do preço sugerido, em reais (0,10; 0,50; 1,00). Zero preserva os centavos. */
  arredondamentoComercial?: number;
};

export const ETAPAS_CRM = ["Contato", "Criação de Arte", "Aprovação", "Produção", "Pronto"] as const;
export type EtapaCrm = (typeof ETAPAS_CRM)[number];
export type Lead = { id: string; nome: string; telefone: string; descricao: string; etapa: EtapaCrm; criadoEm: string };

export type DB = {
  /** Extratos e dinheiro do fluxo de caixa; não alimentam custos nem preços. */
  lancamentosCaixa?: import("./fluxo-caixa").LancamentoCaixa[];
  ajustesCaixa?: Record<string, { categoria?: string; forma?: string }>;
  /** Totais mensais de dinheiro informados, separados dos recebimentos com data. */
  totaisDinheiro?: Record<string, number>;
  dinheiroMensalVersao?: number;
  leads?: Lead[];
  pessoas: Pessoa[];
  produtos: Produto[];
  materiais: Material[];
  acabamentos: Acabamento[];
  processos: Processo[];
  orcamentos: Orcamento[];
  contas: ContaPagar[];
  funcionarios: Funcionario[];
  impostos: Imposto[];
  empresa: Empresa;
  tema?: ThemeId;
  custosMensais?: CustoMensal[];
  /** Versão da lista oficial já aplicada (remoção única dos itens fora dela). */
  listaVersao?: number;
  /** Limpeza única da lista de produtos, independente dos demais cadastros. */
  produtosListaVersao?: number;
  custosSimplificadosVersao?: number;
  /** Remoção única da hora de funcionário: salários voltam ao custo fixo. */
  semHoraVersao?: number;
  modeloDespesasFixasVersao?: number;
  listaPlanilhaVersao?: number;
  listaExclusaoVersao?: number;
  vinculosVersao?: number;
  /** Numeração única dos orçamentos antigos a partir de 2601. */
  numeracaoOrcamentosVersao?: number;
  /** Versões da confirmação de alíquota e da comissão sobre vendas. */
  precificacaoVersao?: number;
};

export const uid = () => Math.random().toString(36).slice(2, 10);
const hoje = () => new Date().toISOString().slice(0, 10);
const addDias = (d: number) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);

export function seed(dataBase: string = hoje()): DB {
  const P = (id: string, nome: string, icone: string): Produto => ({ id, nome, icone });
  const produtos = [
    P("adesivo", "Adesivo", "Sticker"),
    P("banner", "Banner", "Flag"),
    P("etiqueta", "Etiqueta", "Tag"),
    P("placa", "Placa", "RectangleHorizontal"),
    P("cavalete", "Cavalete", "Triangle"),
    P("wind", "Wind Banner", "Wind"),
    P("quadro", "Quadro", "Frame"),
  ];
  const vin = ["adesivo", "etiqueta", "placa", "quadro"];
  const M = (id: string, nome: string, preco: number, produtos: string[], unidade: Unidade = "m2"): Material => ({
    id, nome, quantidade: 50, preco, unidade, produtos,
  });
  const materiais = [
    M("vbb", "Vinil branco brilho", 35, vin),
    M("vf", "Vinil fosco", 38, vin),
    M("vp", "Vinil preto", 40, vin),
    M("vh", "Vinil holográfico", 70, vin),
    M("vae", "Vinil aço escovado", 75, vin),
    M("vm", "Vinil metalizado", 65, vin),
    M("lona", "Lona 440 brilho", 30, ["banner", "wind", "cavalete"]),
  ];
  const vinIds = materiais.filter((m) => m.id !== "lona").map((m) => m.id);
  const A = (id: string, nome: string, preco: number, modo: Acabamento["modo"], materiais: string[]): Acabamento => ({
    id, nome, quantidade: 100, preco, modo, materiais,
  });
  const acabamentos = [
    A("mascara", "Máscara de papel", 8, "m2", vinIds),
    A("estilete", "Corte estilete", 5, "m2", vinIds),
    A("cplotter", "Corte plotter", 10, "m2", vinIds),
    A("lamb", "Laminação brilho", 18, "m2", vinIds),
    A("lamf", "Laminação fosca", 18, "m2", vinIds),
    A("fita", "Fita dupla face", 4, "un", vinIds),
    A("canto", "Canto redondo", 2, "un", vinIds),
    A("madeira", "Madeira", 6, "un", ["lona"]),
    A("ponteira", "Ponteira", 2, "un", ["lona"]),
    A("corda", "Corda", 2, "un", ["lona"]),
    A("refile", "Refile (preço do material)", 0.1, "material", vinIds.concat("lona")),
  ];
  const Pr = (id: string, nome: string, preco: number): Processo => ({ id, nome, preco, unidade: "m2" });
  const processos = [
    Pr("eco", "Impressão Eco Solvente", 25),
    Pr("plotter", "Plotter de Recorte", 15),
    Pr("jato", "Jato de Tinta", 20),
    Pr("laserpb", "Laser PB", 5),
    Pr("lasercor", "Laser Colorida", 12),
    Pr("dobra", "Dobra quente", 10),
    Pr("digital", "Impressão Digital", 25),
    Pr("terc", "Terceirização gráfica", 0),
    Pr("remocao", "Remoção", 20),
    Pr("instal", "Instalação", 30),
  ];
  const pessoas: Pessoa[] = [
    { id: "c1", tipo: "cliente", pf: false, documento: "12.345.678/0001-90", nome: "Padaria Pão Dourado", contato: "Marcos", telefone: "(11) 98888-1111", email: "contato@paodourado.com", endereco: "Rua das Flores, 120 - São Paulo/SP", observacoes: "Cliente pelo WhatsApp" },
    { id: "c2", tipo: "cliente", pf: true, documento: "123.456.789-00", nome: "Ana Souza", contato: "Ana", telefone: "(11) 97777-2222", email: "ana@email.com", endereco: "Av. Brasil, 900 - São Paulo/SP", observacoes: "" },
    { id: "f1", tipo: "fornecedor", pf: false, documento: "98.765.432/0001-10", nome: "Distribuidora Vinil Sul", contato: "Carla", telefone: "(11) 3333-4444", email: "vendas@vinilsul.com", endereco: "Rua Industrial, 50 - Guarulhos/SP", observacoes: "Entrega em 2 dias" },
  ];
  const orcamentos: Orcamento[] = [
    { id: "o1", numero: 1, clienteId: "c1", data: addDias(-6), status: "aprovado", pago: true, dataPagamento: addDias(-2), linhas: [
      { id: uid(), quant: 1, produtoId: "adesivo", materialId: "vp", processoId: "plotter", acabamentoIds: ["mascara"], altura: 1, largura: 1 },
      { id: uid(), quant: 1, produtoId: "banner", materialId: "lona", processoId: "digital", acabamentoIds: ["madeira", "ponteira", "corda"], altura: 1, largura: 1 },
    ] },
    { id: "o2", numero: 2, clienteId: "c2", data: addDias(-3), status: "aprovado", pago: false, linhas: [
      { id: uid(), quant: 100, produtoId: "etiqueta", materialId: "vbb", processoId: "eco", acabamentoIds: ["cplotter"], altura: 0.05, largura: 0.05 },
    ] },
    { id: "o3", numero: 3, clienteId: "c1", data: dataBase, status: "enviado", pago: false, linhas: [
      { id: uid(), quant: 2, produtoId: "placa", materialId: "vf", processoId: "eco", acabamentoIds: ["lamf"], altura: 0.6, largura: 0.9 },
    ] },
  ];
  const contas: ContaPagar[] = [
    { id: "cp1", descricao: "Bobina de vinil", fornecedorId: "f1", parcelas: [
      { vencimento: addDias(-10), valor: 450, paga: true },
      { vencimento: addDias(20), valor: 450, paga: false },
      { vencimento: addDias(50), valor: 450, paga: false },
    ] },
    { id: "cp2", descricao: "Aluguel", fornecedorId: "", parcelas: [{ vencimento: addDias(5), valor: 2200, paga: false }] },
  ];
  return {
    tema: "azul",
    pessoas, produtos, materiais, acabamentos, processos, orcamentos, contas,
    funcionarios: [{ id: "fu1", nome: "João (produção)", custoHora: 18 }],
    impostos: [{ id: "i1", nome: "Simples Nacional", percentual: 8.5 }],
    empresa: {
      nome: "Minha Gráfica Rápida", cnpj: "00.000.000/0001-00", telefone: "(11) 99999-0000",
      email: "contato@minhagrafica.com", endereco: "Rua Exemplo, 100 - São Paulo/SP", logo: "", margem: 40, custoFixoMensal: 6000,
    },
  };
}

const KEY = "grafica-db-v1";
let state: DB | null = null;
const listeners = new Set<() => void>();
// Fixed date: server workers report 1970 at module load, which broke hydration and the buttons.
const serverSnap = seed("2026-01-01");

function inicializarDados(parsed: DB): DB {
  const catalogo = parsed.listaPlanilhaVersao === 1 ? parsed : somenteLista(importarCatalogo(parsed));
  const migrado = inicializarNumeracaoOrcamentos(aplicarVinculos(excluirForaDaLista(inicializarListaAtualizada(removerHoraFuncionario(inicializarModeloDespesasFixas(aplicarCustosSimplificados({ ...catalogo, tema: normalizeTheme(parsed.tema) })))))));
  return sincronizarCustos(confirmarPrecificacao(inicializarDinheiroMensal(migrado)));
}

function load(): DB {
  if (state) return state;
  try {
    const raw = localStorage.getItem(KEY);
    state = inicializarDados(raw ? (JSON.parse(raw) as DB) : seed());
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    state = seed();
  }
  return state;
}

export function update(fn: (d: DB) => DB) {
  const next = sincronizarCustos(aplicarCustosSimplificados(fn(load())));
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch (e) {
    // Espaço do navegador cheio (normalmente imagens de layout antigas e pesadas): não perde a alteração na tela.
    state = next;
    listeners.forEach((l) => l());
    throw new Error("ARMAZENAMENTO_CHEIO", { cause: e });
  }
  state = next;
  listeners.forEach((l) => l());
}

export function useDB(): DB {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    load,
    () => serverSnap,
  );
}

export function resetDemo() {
  update(() => inicializarDados(seed()));
}

/* ---------- Regras de preço ---------- */
export function aplicarCustosSimplificados(db: DB): DB {
  if (db.custosSimplificadosVersao === 1) return db;
  return { ...db, custosSimplificadosVersao: 1,
    processos: db.processos.map((p) => ({ ...p, preco: 20 })),
    materiais: db.materiais.map((m) => ({ ...m, perda: 3 })),
  };
}
/** Imposto sobre a venda: somente o campo "Simples Nacional (%)" das Configurações. */
export const percentualImposto = (db: DB) => Math.max(0, db.impostos.find((i) => i.nome.trim().toLocaleLowerCase("pt-BR") === "simples nacional")?.percentual ?? 0) / 100;
export const taxaCredito = (db: DB, forma?: FormaPagamento | "") => forma === "Cartão de crédito" ? Math.max(0, db.empresa.taxasPagamento?.[forma] ?? 0) : 0;
const normTxt = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Despesa fixa que é imposto ou taxa de cartão: já cobrada como percentual da venda, fica fora do rateio. */
export const despesaDeImposto = (descricao: string) => /simples|receita federal|imposto|\bdas\b|taxa de cartao|maquininha/.test(normTxt(descricao));
/** Todas as despesas fixas (salários incluídos), exceto impostos e taxa de cartão já cobrados em percentual. */
export const despesasFixasMensais = (db: DB) => round2(db.contas.reduce((s, c) =>
  s + ((c.tipo ?? c.centro) === "fixa" && !despesaDeImposto(c.descricao) ? Math.max(0, c.valorMensal || 0) : 0), 0));

/** Remove a hora de funcionário uma única vez: despesas marcadas como mão de obra voltam ao custo fixo. */
export function removerHoraFuncionario(db: DB): DB {
  if (db.semHoraVersao === 1) return db;
  const dep = depreciacaoMensal(db);
  const contas = db.contas.map((c) => {
    if (!c.apropriada) return c;
    const { apropriada: _a, ...rest } = c;
    return /deprecia/i.test(c.descricao) && !(c.valorMensal || 0) && dep > 0 ? { ...rest, valorMensal: dep } : rest;
  });
  return { ...db, semHoraVersao: 1, contas, empresa: { ...db.empresa, valorHoraAutomatico: false, custoFixoAutomatico: true } };
}

export const depreciacaoEquip = (e: Equipamento) => e.vidaUtilMeses > 0 ? Math.max(0, e.valorCompra - e.residual) / e.vidaUtilMeses : 0;
export const depreciacaoMensal = (db: DB) => round2((db.empresa.equipamentos ?? []).reduce((s, e) => s + depreciacaoEquip(e), 0));
export const despesasApropriadas = (db: DB) => round2(db.contas.reduce((s, c) => s + ((c.tipo ?? c.centro) === "fixa" && c.apropriada ? Math.max(0, c.valorMensal || 0) : 0), 0));
/** Valor da hora: despesas já marcadas como mão de obra + depreciação, divididas pelas horas produtivas. Fora do rateio fixo, sem cobrança dupla. */
export function valorHoraCalculado(db: DB): number | null {
  const h = db.empresa.horasProdutivas || 0;
  return h > 0 ? round2((despesasApropriadas(db) + depreciacaoMensal(db)) / h) : null;
}

function sincronizarCustos(db: DB): DB {
  const empresa = db.empresa.custoFixoAutomatico ? { ...db.empresa, custoFixoMensal: despesasFixasMensais(db) } : db.empresa;
  return empresa === db.empresa ? db : { ...db, empresa };
}

/** Percentual bruto do custo fixo; a composição o mostra mesmo quando a configuração é inviável. */
export function percentualCustoFixoBruto(db: DB): number {
  const previsto = db.empresa.faturamentoPrevistoMensal || 0;
  return previsto > 0 ? Math.max(0, db.empresa.custoFixoMensal || 0) / previsto : 0;
}

export function percentualCustoFixo(db: DB): number {
  const percentual = percentualCustoFixoBruto(db);
  const impostos = percentualImposto(db) + percentualVariaveis(db) + Math.max(0, db.empresa.comissao ?? 0) / 100;
  return percentual + impostos < 1 ? percentual : 0;
}

/** Migração versionada: preserva a alíquota já confirmada e aplica comissão de 2% uma vez. */
export function confirmarPrecificacao(db: DB): DB {
  if ((db.precificacaoVersao ?? 0) >= 2) return db;
  const temSimples = db.impostos.some((i) => i.nome.trim().toLocaleLowerCase("pt-BR") === "simples nacional");
  const impostos = temSimples
    ? db.impostos.map((i) => i.nome.trim().toLocaleLowerCase("pt-BR") === "simples nacional" ? { ...i, percentual: 8.5 } : i)
    : [...db.impostos, { id: uid(), nome: "Simples Nacional", percentual: 8.5 }];
  const despesasVariaveis = (db.empresa.despesasVariaveis ?? []).filter((d) => !/comiss/i.test(d.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()));
  return { ...db, precificacaoVersao: 2, impostos: db.precificacaoVersao === 1 ? db.impostos : impostos,
    empresa: { ...db.empresa, comissao: 2, terceiroComissao: 2, despesasVariaveis } };
}

export const materiaisLinha = (l: LinhaOrc) => [l.materialId, ...(l.materiaisExtras ?? [])].filter((x, i, a) => x && a.indexOf(x) === i);

/** Linha feita fora: o processo escolhido é "Terceiro". */
export function ehTerceiro(db: DB, l: LinhaOrc): boolean {
  const proc = db.processos.find((p) => p.id === l.processoId);
  return !!proc && /^terceir/.test(normTxt(proc.nome.trim()));
}
export const regraTerceiro = (db: DB) => ({
  margem: Math.max(0, db.empresa.terceiroMargem ?? 30) / 100,
  nota: Math.max(0, db.empresa.terceiroNota ?? 10) / 100,
  comissao: Math.max(0, db.empresa.terceiroComissao ?? 2) / 100,
});

export function custoLinha(db: DB, l: LinhaOrc): number {
  if (l.congelado) return l.congelado.custo;
  const terceiro = ehTerceiro(db, l);
  // Em itens unitários, as medidas descrevem o layout, não multiplicam os custos.
  const area = cobraPorM2(db, l) ? areaLinha(l) : 1;
  const proc = db.processos.find((p) => p.id === l.processoId);
  let precoMat = 0;
  for (const id of materiaisLinha(l)) {
    const mat = db.materiais.find((m) => m.id === id);
    if (mat) precoMat += (mat.unidade === "m2" ? mat.preco * area : mat.preco) * (terceiro ? 1 : 1 + Math.max(0, mat.perda ?? 0) / 100);
  }
  // O terceiro entrega pronto: nenhum processo ou acabamento interno entra no custo.
  if (terceiro) return precoMat;
  const precoProc = precoProcesso(proc, area, l);
  let acab = 0;
  for (const id of l.acabamentoIds) {
    const a = db.acabamentos.find((x) => x.id === id);
    if (!a) continue;
    if (a.porPedido) acab += a.preco / Math.max(1, l.quant || 0);
    else if (a.modo === "m2") acab += a.preco * area;
    else if (a.modo === "un") acab += a.preco;
    else acab += a.preco * precoMat; // percentual (fator) do preço do material
  }
  return precoMat + precoProc + acab;
}
/** Custo do processo por peça; "por pedido" divide o valor do lote pela quantidade. */
function precoProcesso(proc: Processo | undefined, area: number, l: LinhaOrc): number {
  if (!proc) return 0;
  if (proc.porPedido) return proc.preco / Math.max(1, l.quant || 0);
  return proc.unidade === "m2" ? proc.preco * area : proc.preco;
}

/** Custo de mão de obra por etapa de uma linha: minutos × valor da hora, por m² ou peça conforme o processo. */
export function maoDeObraEtapas(db: DB, l: LinhaOrc): Record<Etapa, number> {
  if (ehTerceiro(db, l)) return { corte: 0, impressao: 0, acabamento: 0 };
  const proc = db.processos.find((p) => p.id === l.processoId);
  const fator = proc?.unidade === "m2" ? (l.altura || 0) * (l.largura || 0) : 1;
  const hora = Math.max(0, db.empresa.valorHora ?? 15);
  const r = { corte: 0, impressao: 0, acabamento: 0 };
  for (const e of ETAPAS) r[e.id] = Math.max(0, proc?.tempos?.[e.id] ?? 0) / 60 * hora * fator;
  return r;
}
export const maoDeObraLinha = (db: DB, l: LinhaOrc) => { const r = maoDeObraEtapas(db, l); return r.corte + r.impressao + r.acabamento; };

/** A linha é cobrada por m² quando o material (ou, sem material, o processo) é por m². */
export function cobraPorM2(db: DB, l: LinhaOrc): boolean {
  const mat = db.materiais.find((m) => m.id === l.materialId);
  if (mat) return mat.unidade === "m2";
  return db.processos.find((p) => p.id === l.processoId)?.unidade === "m2";
}
const areaLinha = (l: LinhaOrc) => (l.altura || 0) * (l.largura || 0);
/** Valor por m² (ou por unidade) mostrado no orçamento: o digitado ou o sugerido. */
export function precoBase(db: DB, l: LinhaOrc, forma?: FormaPagamento | ""): number {
  if (l.precoManual !== undefined && !l.congelado) return l.precoManual;
  const u = precoUnit(db, l, forma);
  if (!cobraPorM2(db, l)) return u;
  const a = areaLinha(l);
  return a > 0 ? round2(u / a) : 0;
}

export function precoUnit(db: DB, l: LinhaOrc, forma?: FormaPagamento | ""): number {
  if (l.congelado) return l.congelado.preco;
  if (l.precoManual !== undefined) return round2(l.precoManual * (cobraPorM2(db, l) ? areaLinha(l) : 1));
  return composicaoPreco(db, l, forma).precoUnit;
}

/** Desconto progressivo (fração) pela área total da linha; só em itens por m². */
export function descontoVolume(db: DB, l: LinhaOrc): number {
  if (!cobraPorM2(db, l)) return 0;
  const total = areaLinha(l) * (l.quant || 0);
  const faixa = (db.empresa.descontosVolume ?? []).filter((f) => f.acimaM2 > 0 && total >= f.acimaM2).sort((a, b) => b.acimaM2 - a.acimaM2)[0];
  return faixa ? Math.min(0.9, Math.max(0, faixa.percentual) / 100) : 0;
}

/** Arredonda para o múltiplo comercial mais próximo; zero mantém o valor original. */
export function arredondarPreco(db: DB, valor: number): number {
  const passo = Math.max(0, db.empresa.arredondamentoComercial ?? 0);
  return passo > 0 ? round2(Math.round(valor / passo) * passo) : round2(valor);
}

/** Composição do preço sugerido de uma linha, para conferência na tela. */
export function composicaoPreco(db: DB, l: LinhaOrc, forma?: FormaPagamento | "") {
  const area = cobraPorM2(db, l) ? areaLinha(l) : 1;
  const terceiro = ehTerceiro(db, l);
  let material = 0;
  for (const id of materiaisLinha(l)) {
    const mat = db.materiais.find((m) => m.id === id);
    if (mat) material += (mat.unidade === "m2" ? mat.preco * area : mat.preco) * (terceiro ? 1 : 1 + Math.max(0, mat.perda ?? 0) / 100);
  }
  const custo = custoLinha(db, l);
  if (terceiro) {
    // Preço = custo do terceiro + margem, com a nota fiscal e a comissão descontadas do preço de venda.
    const t = regraTerceiro(db);
    const ded = t.nota + t.comissao;
    const original = round2(custo * (1 + t.margem) / (ded < 1 ? 1 - ded : 1));
    const preco = arredondarPreco(db, original);
    return { terceiro: true, material: round2(material), processo: 0, acabamento: round2(custo - material), custo: round2(custo),
      pImposto: 0, pFixo: 0, pVariaveis: 0, pCartao: 0, pNota: t.nota, pComissao: t.comissao, margem: round2(t.margem * 100), margemSobreVenda: false,
      inviavel: ded >= 1, custoFixoValor: 0, precoCalculado: original, precoOriginal: original, pDesconto: 0, minimoAplicado: false,
      arredondamentoAplicado: preco !== original, precoUnit: preco };
  }
  const proc = db.processos.find((p) => p.id === l.processoId);
  const processo = precoProcesso(proc, area, l);
  const pImposto = percentualImposto(db), pFixo = percentualCustoFixoBruto(db), pVariaveis = percentualVariaveis(db), pCartao = taxaCredito(db, forma) / 100;
  const pComissao = Math.max(0, db.empresa.comissao ?? 0) / 100;
  const deducoes = pImposto + pFixo + pVariaveis + pCartao + pComissao;
  const inviavel = db.empresa.margemSobreVenda ? deducoes + Math.max(0, db.empresa.margem) / 100 >= 1 : deducoes >= 1;
  const precoCalc = precoCalculado(db, custo, deducoes);
  const pDesconto = descontoVolume(db, l);
  const comDesconto = round2(precoCalc * (1 - pDesconto));
  const minimo = Math.max(0, db.empresa.precoMinimoItem || 0);
  const minimoUnit = minimo > 0 && l.quant > 0 ? round2(minimo / l.quant) : 0;
  const minimoAplicado = custo > 0 && minimoUnit > comDesconto;
  const original = minimoAplicado ? minimoUnit : comDesconto;
  const precoFinal = arredondarPreco(db, original);
  return { terceiro: false, material: round2(material), processo: round2(processo), acabamento: round2(custo - material - processo), custo: round2(custo),
    pImposto, pFixo, pVariaveis, pCartao, pNota: 0, pComissao, margem: db.empresa.margem, margemSobreVenda: !!db.empresa.margemSobreVenda,
    inviavel, custoFixoValor: round2(precoCalc * pFixo), precoCalculado: precoCalc, precoOriginal: original, pDesconto, minimoAplicado,
    arredondamentoAplicado: precoFinal !== original, precoUnit: precoFinal };
}

function precoCalculado(db: DB, custo: number, deducoes: number): number {
  if (db.empresa.margemSobreVenda) {
    const total = deducoes + db.empresa.margem / 100;
    if (total < 1) return round2(custo / (1 - total));
  }
  const comMargem = custo * (1 + db.empresa.margem / 100);
  return round2(deducoes < 1 ? comMargem / (1 - deducoes) : comMargem);
}

/** Converte o total da linha em preço manual por m² ou unidade, sem perder precisão. */
export function ajustarSubtotal(db: DB, l: LinhaOrc, valor: number): LinhaOrc {
  const fator = l.quant * (cobraPorM2(db, l) ? areaLinha(l) : 1);
  if (l.congelado || !Number.isFinite(valor) || valor < 0 || !Number.isFinite(fator) || fator <= 0) return l;
  return { ...l, precoManual: round2(valor) / fator };
}

export const subtotal = (db: DB, l: LinhaOrc, forma?: FormaPagamento | "") => l.congelado?.subtotal !== undefined ? l.congelado.subtotal : round2(
  !l.congelado && l.precoManual !== undefined
    ? l.precoManual * (cobraPorM2(db, l) ? areaLinha(l) : 1) * (l.quant || 0)
    : precoUnit(db, l, forma) * (l.quant || 0));
export const totalItens = (db: DB, o: Orcamento) => round2(o.linhas.reduce((s, l) => s + subtotal(db, l, o.pagamento?.forma), 0));
/** Total do orçamento = itens + valor da entrega + criação de arte. */
export const totalOrc = (db: DB, o: Orcamento) => round2(totalItens(db, o) + (o.entrega?.valor || 0) + (o.criacao || 0) - (o.descontoRecebimento || 0));
/** Compatibilidade: pedidos quitados antigos usam a baixa; entradas antigas não ganham data inventada. */
export function recebimentosOrc(db: DB, o: Orcamento): RegistroRecebimento[] {
  if (o.recebimentos) return o.recebimentos;
  const valor = o.pago ? totalOrc(db, o) : o.pagamento?.entrada || 0;
  return valor > 0 ? [{ id: `antigo-${o.id}`, data: o.pago ? o.dataPagamento || o.data : null, valor, forma: o.pagamento?.forma || "" }] : [];
}
export const valorRecebidoOrc = (db: DB, o: Orcamento) => round2(recebimentosOrc(db, o).reduce((s, r) => s + r.valor, 0));
/** Saldo considera o histórico quando presente, preservando o formato antigo. */
export const saldoOrc = (db: DB, o: Orcamento) => o.pago ? 0 : round2(Math.max(0, totalOrc(db, o) - valorRecebidoOrc(db, o)));
export const round2 = (n: number) => Math.round(n * 100) / 100;
export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const dataBR = (s?: string) => (s ? s.split("-").reverse().join("/") : "");

export function gerarParcelasEmDatas(total: number, vencimentos: string[]): Parcela[] {
  const base = Math.floor((total / vencimentos.length) * 100) / 100;
  return vencimentos.map((vencimento, i) => ({
    vencimento,
    valor: i === vencimentos.length - 1 ? round2(total - base * (vencimentos.length - 1)) : base,
    paga: false,
  }));
}

export function gerarParcelas(total: number, n: number, primeiro: string, intervaloDias = 30): Parcela[] {
  const d0 = new Date(primeiro + "T12:00:00");
  const vencimentos = Array.from({ length: n }, (_, i) => new Date(d0.getTime() + i * intervaloDias * 864e5).toISOString().slice(0, 10));
  return gerarParcelasEmDatas(total, vencimentos);
}

export async function buscarCNPJ(cnpj: string) {
  const result = await consultarEmpresaCNPJ({ data: { cnpj: validarCNPJ(cnpj) } });
  if (!result.dados) throw new Error(result.erro || "Não foi possível consultar o CNPJ.");
  return result.dados;
}

/** Grava custo e preço atuais em cada linha ainda não congelada. */
export function congelarOrcamento(db: DB, o: Orcamento): Orcamento {
  return { ...o, linhas: o.linhas.map((l) => l.congelado ? l : { ...l, congelado: { custo: custoLinha(db, l), preco: precoUnit(db, l, o.pagamento?.forma), subtotal: subtotal(db, l, o.pagamento?.forma) } }) };
}

/** Destrava uma linha aprovada mantendo o mesmo subtotal como preço digitado. */
function liberarLinha(db: DB, l: LinhaOrc): LinhaOrc {
  if (!l.congelado) return l;
  const { congelado, ...livre } = l;
  const valor = congelado.subtotal ?? round2(congelado.preco * (l.quant || 0));
  return ajustarSubtotal(db, livre, valor);
}

/** Abre um pedido aprovado para edição sem mudar nenhum valor aprovado. */
export function liberarEdicaoPedido(db: DB, o: Orcamento): Orcamento {
  return { ...o, linhas: o.linhas.map((l) => liberarLinha(db, l)) };
}

const semLayout = ({ layout: _l, ...l }: LinhaOrc) => JSON.stringify(l);
/** Salva a edição de um pedido aprovado: linhas não mexidas mantêm o valor e o custo aprovados, as alteradas são congeladas de novo e a data da alteração é registrada. Sem mudanças, devolve o original. */
export function salvarAlteracaoPedido(db: DB, original: Orcamento, editado: Orcamento, em: string): Orcamento {
  const aberto = liberarEdicaoPedido(db, original);
  const linhas = editado.linhas.map((l) => {
    const antes = original.linhas.find((x) => x.id === l.id);
    const livre = aberto.linhas.find((x) => x.id === l.id);
    return antes && livre && semLayout(livre) === semLayout(l) ? { ...antes, layout: l.layout } : l;
  });
  const { alteracoes: _a, ...resto } = { ...editado, status: "aprovado" as const, linhas };
  const { alteracoes: _b, ...base } = original;
  if (JSON.stringify(resto) === JSON.stringify(base)) return original;
  return congelarOrcamento(db, { ...resto, alteracoes: [...(original.alteracoes ?? []), em] });
}

/** Refaz só o custo guardado de um pedido aprovado com os cadastros atuais; preço e subtotal aprovados não mudam. */
export function recalcularCustoPedido(db: DB, id: string): DB {
  return { ...db, orcamentos: db.orcamentos.map((o) => o.id !== id ? o : { ...o, linhas: o.linhas.map((l) => {
    if (!l.congelado) return l;
    const { congelado, ...livre } = l;
    return { ...l, congelado: { ...congelado, custo: custoLinha(db, livre) } };
  }) }) };
}

export const NUMERO_INICIAL_ORCAMENTO = 2601;

/** Renumera uma única vez os orçamentos existentes, mantendo sua ordem e todos os demais dados. */
export function inicializarNumeracaoOrcamentos(db: DB): DB {
  if (db.numeracaoOrcamentosVersao === 1) return db;
  return {
    ...db,
    numeracaoOrcamentosVersao: 1,
    orcamentos: db.orcamentos.map((o, i) => ({ ...o, numero: NUMERO_INICIAL_ORCAMENTO + i })),
  };
}

/** Próximo número sequencial, sem alterar os orçamentos já existentes. */
export function proximoNumeroOrcamento(db: DB): number {
  return Math.max(NUMERO_INICIAL_ORCAMENTO - 1, ...db.orcamentos.map((o) => o.numero)) + 1;
}

/** Nova revisão editável: preserva o orçamento original e recalcula pelos cadastros atuais. */
export function revisarOrcamento(db: DB, o: Orcamento): Orcamento {
  const { decisao: _d, linkToken: _t, linkChave: _ch, recebimentos: _r, dataPagamento: _dp, descontoRecebimento: _dr, producaoEm: _p, avisadoEm: _a, entregueEm: _e, cobradoEm: _co, ...base } = o;
  return { ...base, id: uid(), numero: proximoNumeroOrcamento(db), status: "rascunho", pago: false,
    ...(o.pagamento ? { pagamento: { ...o.pagamento, entrada: 0 } } : {}),
    linhas: o.linhas.map(({ congelado: _c, ...l }) => ({ ...l, id: uid() })) };
}

/** Soma das despesas variáveis sobre a venda, como fração (0,02 = 2%). */
export function percentualVariaveis(db: DB): number {
  return (db.empresa.despesasVariaveis ?? []).reduce((s, d) => s + Math.max(0, d.percentual), 0) / 100;
}

/** Reduz imagens de layout antigas (salvas antes da compressão) para liberar espaço no navegador. */
export async function compactarLayouts(max = 480, qualidade = 0.6, limite = 120_000): Promise<number> {
  if (typeof document === "undefined") return 0;
  const db = load();
  const grandes = new Map<string, string>();
  for (const o of db.orcamentos) for (const l of o.linhas) if (l.layout && l.layout.length > limite) grandes.set(l.layout, "");
  if (!grandes.size) return 0;
  for (const src of grandes.keys()) {
    try {
      const img = new Image();
      await new Promise<void>((ok, err) => { img.onload = () => ok(); img.onerror = () => err(new Error("img")); img.src = src; });
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      const ctx = c.getContext("2d"); if (!ctx) continue;
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
      const out = c.toDataURL("image/jpeg", qualidade);
      if (out.length < src.length) grandes.set(src, out);
    } catch { /* mantém a original */ }
  }
  const trocar = (v?: string) => (v && grandes.get(v)) || v;
  try {
    update((d) => ({ ...d, orcamentos: d.orcamentos.map((o) => ({ ...o, linhas: o.linhas.map((l) => (l.layout ? { ...l, layout: trocar(l.layout) } : l)) })) }));
  } catch { /* continua cheio; o aviso aparece ao salvar */ }
  return [...grandes.values()].filter(Boolean).length;
}
