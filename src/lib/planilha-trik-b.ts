import { uid, type DB, type Equipamento } from "@/lib/store";

/** Dados da planilha "PRECIFICAÇÃO TRIK-B", aba Cálculo Valor Hora. */
export const DESPESAS_TRIK_B: [string, number][] = [
  ["Advogado", 0], ["Água", 300], ["Aluguel", 2000], ["Brindes, Cortesias e Doações", 250], ["Combustíveis", 500],
  ["Contador", 650], ["Despesas Bancárias", 50], ["Energia (Luz)", 740], ["IPTU/IPVA", 240], ["Manutenções Carro", 500],
  ["Manutenções Equipamentos", 400], ["Manutenções Prédio", 500], ["Marketing", 500], ["Material de Escritório", 100],
  ["Material de Limpeza", 80], ["Perdas e Retrabalhos", 1500], ["Pró-labore", 4500], ["Seguro Saúde", 120],
  ["Seguro Vida", 900], ["Telefone/Celular/Internet", 380], ["Vale Alimentação", 1500], ["Vale Transporte", 600], ["Viagens", 0],
];
export const ENCARGOS = 1.45;
/** [nome, salário, é produção] — produção entra no valor da hora; os demais ficam no rateio fixo. */
export const SALARIOS_TRIK_B: [string, number, boolean][] = [["Funcionário 1 (produção)", 2500, true], ["Funcionário 2 (produção)", 2500, true], ["Funcionário 3 (financeiro/vendas)", 1500, false]];
export const EQUIPAMENTOS_TRIK_B: [string, number, number, number][] = [
  ["Impressora", 60000, 60, 15000], ["Computadores", 10000, 60, 5000], ["Carro", 20000, 60, 8000], ["Notebook", 6000, 60, 1000],
  ["Plotter de recorte", 15000, 60, 7000], ["Servidor", 3000, 60, 1000], ["Solda Banner", 3000, 60, 1500],
];
/** 147 h/mês por funcionário de produção. */
export const HORAS_POR_FUNCIONARIO = 147;

const norm = (s: string) => s.trim().toLowerCase();

export function importarTrikB(d: DB, hoje = new Date()): DB {
  const venc = new Date(hoje.getFullYear(), hoje.getMonth(), 5).toISOString().slice(0, 10);
  const contas = [...d.contas];
  const put = (descricao: string, valor: number, apropriada: boolean) => {
    const i = contas.findIndex((c) => norm(c.descricao) === norm(descricao));
    if (i >= 0) contas[i] = { ...contas[i]!, centro: "fixa", valorMensal: valor, apropriada };
    else contas.push({ id: uid(), descricao, fornecedorId: "", centro: "fixa", valorMensal: valor, apropriada, parcelas: valor > 0 ? [{ vencimento: venc, valor, paga: false }] : [] });
  };
  for (const [n, v] of DESPESAS_TRIK_B) put(n, v, false);
  for (const [n, s, prod] of SALARIOS_TRIK_B) put(`Salário + encargos — ${n}`, Math.round(s * ENCARGOS * 100) / 100, prod);
  // depreciação passa a vir do cadastro de equipamentos; uma conta fixa antiga contaria duas vezes
  for (let i = 0; i < contas.length; i++) if (/deprecia/i.test(contas[i]!.descricao)) contas[i] = { ...contas[i]!, apropriada: true, valorMensal: 0 };
  const equipamentos: Equipamento[] = [...(d.empresa.equipamentos ?? [])];
  for (const [nome, valorCompra, vidaUtilMeses, residual] of EQUIPAMENTOS_TRIK_B) {
    const i = equipamentos.findIndex((e) => norm(e.nome) === norm(nome));
    const e = { id: equipamentos[i]?.id ?? uid(), nome, valorCompra, vidaUtilMeses, residual };
    if (i >= 0) equipamentos[i] = e; else equipamentos.push(e);
  }
  const horasProdutivas = SALARIOS_TRIK_B.filter(([, , p]) => p).length * HORAS_POR_FUNCIONARIO;
  return { ...d, contas, empresa: { ...d.empresa, equipamentos, horasProdutivas, valorHoraAutomatico: true, custoFixoAutomatico: true } };
}
