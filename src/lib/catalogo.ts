import { uid, type DB, type Unidade } from "@/lib/store";
import { CATALOGO_ACABAMENTOS, CATALOGO_MATERIAIS, CATALOGO_PROCESSOS, CATALOGO_PRODUTOS, ICONES_PRODUTOS } from "@/lib/catalogo-dados";

const norm = (s: string) => s.trim().toLowerCase();
const M2 = ["Adesivos", "Lonas", "Chapas e placas", "Têxteis e tecidos"];

/** Completa o catálogo por nome + categoria, preservando custos, IDs e ativação existentes. */
export function importarCatalogo(db: DB): DB {
  const novos = <T extends { nome: string; categoria?: string }>(arr: T[], lista: [string, string][], make: (nome: string, cat: string) => T) => {
    const resultado = [...arr];
    for (const [nome, cat] of lista) {
      if (resultado.some((x) => norm(x.nome) === norm(nome) && norm(x.categoria ?? "") === norm(cat))) continue;
      const legado = resultado.findIndex((x) => norm(x.nome) === norm(nome) && !x.categoria?.trim());
      const existente = resultado[legado];
      if (existente) resultado[legado] = { ...existente, categoria: cat };
      else resultado.push(make(nome, cat));
    }
    return resultado;
  };
  return {
    ...db,
    produtos: novos(db.produtos, CATALOGO_PRODUTOS, (nome, categoria) => ({ id: uid(), nome, icone: ICONES_PRODUTOS[nome] ?? "Package", categoria, ativo: false })),
    materiais: novos(db.materiais, CATALOGO_MATERIAIS, (nome, categoria) => { const unidade: Unidade = M2.includes(categoria) ? "m2" : "un"; return { id: uid(), nome, quantidade: 0, preco: 0, unidade, medida: unidade === "m2" ? "m²" : "un", produtos: [], categoria, ativo: false }; }),
    acabamentos: novos(db.acabamentos, CATALOGO_ACABAMENTOS, (nome, categoria) => ({ id: uid(), nome, quantidade: 0, preco: 0, modo: "un" as const, medida: "un", materiais: [], categoria, ativo: false })),
    processos: novos(db.processos, CATALOGO_PROCESSOS, (nome, categoria) => ({ id: uid(), nome, preco: 0, unidade: (categoria === "Impressão digital" ? "m2" : "un") as Unidade, setor: categoria, categoria, ativo: false })),
  };
}

export const LISTA_VERSAO = 1;
const chave = (x: { nome: string; categoria?: string }) => `${norm(x.nome)}|${norm(x.categoria ?? "")}`;

/** Remove, uma única vez, itens fora da lista oficial; cadastros criados depois são preservados. */
export function somenteLista(db: DB): DB {
  if ((db.produtosListaVersao ?? 0) < 1) {
    db = {
      ...db,
      produtosListaVersao: 1,
      produtos: CATALOGO_PRODUTOS.map(([nome, categoria]) => {
        const existente = db.produtos.find((p) => norm(p.nome) === norm(nome));
        return { ...(existente ?? { ativo: false }), id: existente?.id ?? uid(), nome, categoria, icone: ICONES_PRODUTOS[nome] ?? "Package" };
      }),
    };
  }
  if ((db.listaVersao ?? 0) >= LISTA_VERSAO) return db;
  const em = (lista: [string, string][]) => { const s = new Set(lista.map(([nome, categoria]) => chave({ nome, categoria }))); return <T extends { nome: string; categoria?: string }>(x: T) => s.has(chave(x)); };
  return {
    ...db,
    listaVersao: LISTA_VERSAO,
    materiais: db.materiais.filter(em(CATALOGO_MATERIAIS)),
    acabamentos: db.acabamentos.filter(em(CATALOGO_ACABAMENTOS)),
    processos: db.processos.filter(em(CATALOGO_PROCESSOS)),
  };
}
