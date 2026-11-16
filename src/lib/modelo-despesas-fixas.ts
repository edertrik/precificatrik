import type { DB } from "./store";

/** Modelo recorrente informado pela empresa; não cria vencimentos fictícios. */
export const MODELO_DESPESAS_FIXAS: readonly (readonly [string, number])[] = [
  ["Depreciação", 854.44], ["Aplicação 13º", 750], ["Água", 150], ["Energia", 700],
  ["Aluguel", 2000], ["Contabilidade", 350], ["Gasolina", 550], ["Taxa de cartão", 50],
  ["Telefone", 130], ["Pró-labore", 3000], ["Financiamentos", 2000], ["Taxas Bancárias", 100],
  ["Salários/Folha", 6000], ["FGTS", 600], ["Simples Nacional", 600], ["Receita Federal", 600],
  ["Loja integrada (site)", 240], ["Bling", 60], ["BJ Control", 100], ["Marketing", 100],
  ["Celular (claro)", 70], ["Celular (vivo)", 120], ["Consorcio trik", 750],
  ["Consorcio capital de giro", 750], ["Prestação Carro", 1050], ["Segurança", 60],
];

const normalizar = (nome: string) => nome.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const identidade = (nome: string) => normalizar(nome) === "depreciacao de equipamentos" ? "depreciacao" : normalizar(nome);

export function aplicarModeloDespesasFixas(db: DB): DB {
  const contas = [...db.contas];
  MODELO_DESPESAS_FIXAS.forEach(([descricao, valorMensal], indice) => {
    const existente = contas.find((c) => identidade(c.descricao) === identidade(descricao));
    if (existente) {
      const pos = contas.indexOf(existente);
      contas[pos] = { ...existente, descricao, centro: "fixa", valorMensal };
    } else {
      contas.push({ id: `modelo-fixa-${indice}`, descricao, centro: "fixa", valorMensal, fornecedorId: "", parcelas: [] });
    }
  });
  return { ...db, contas, modeloDespesasFixasVersao: 1, empresa: { ...db.empresa, custoFixoAutomatico: true } };
}

/** Aplicação única: mudanças posteriores e exclusões feitas pelo usuário ficam intactas. */
export const inicializarModeloDespesasFixas = (db: DB): DB => db.modeloDespesasFixasVersao === 1 ? db : aplicarModeloDespesasFixas(db);