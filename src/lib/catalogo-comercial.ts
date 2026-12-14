import { ativo, type DB, type Produto } from "@/lib/store";

export type ItemCatalogo = {
  id: string;
  nome: string;
  icone: string;
  descricao: string;
};

const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("pt-BR");

const DESCRICOES: Record<string, string> = {
  banner: "Impressão em lona para divulgar promoções, eventos e a sua marca.",
  faixa: "Comunicação de grande impacto para destacar a sua mensagem.",
  adesivo: "Personalização de vitrines, paredes e diferentes superfícies.",
  placa: "Sinalização personalizada para identificar, divulgar e orientar.",
  totem: "Estrutura vertical para dar visibilidade à sua comunicação.",
  display: "Peça de apoio para apresentar produtos, serviços e informações.",
  cavalete: "Divulgação no ponto de venda, na calçada ou em eventos.",
  "wind banner": "Bandeira vertical para destacar a sua marca em áreas externas.",
  quadro: "Quadros personalizados para decoração e comunicação.",
  veiculos: "Adesivação para levar a identidade da sua empresa pelas ruas.",
};

/** Texto público do produto: usa a descrição cadastrada e nunca expõe custos ou preços internos. */
export function descricaoCatalogo(produto: Produto): string {
  return produto.descricao?.trim() || DESCRICOES[normalizar(produto.nome)] || `${produto.nome} personalizado para a comunicação da sua marca.`;
}

/** Somente produtos ativos da categoria de comunicação visual entram no material do cliente. */
export function produtosCatalogo(db: DB): ItemCatalogo[] {
  return db.produtos
    .filter((produto) => ativo(produto) && normalizar(produto.categoria ?? "") === "comunicacao visual")
    .map((produto) => ({ id: produto.id, nome: produto.nome, icone: produto.icone, descricao: descricaoCatalogo(produto) }));
}

export function nomePdfCatalogo(db: DB): string {
  const empresa = (db.empresa.nomeFantasia || db.empresa.nome || "Empresa")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `Catalogo-Comunicacao-Visual-${empresa || "Empresa"}.pdf`;
}
