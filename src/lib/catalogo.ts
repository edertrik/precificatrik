import { uid, type DB, type Unidade } from "@/lib/store";
import { CATALOGO_ACABAMENTOS, CATALOGO_MATERIAIS, CATALOGO_PROCESSOS, CATALOGO_PRODUTOS } from "@/lib/catalogo-dados";

const norm = (s: string) => s.trim().toLowerCase();
const M2 = ["Adesivos", "Lonas", "Chapas e placas", "Têxteis e tecidos"];

/** Adiciona o catálogo inicial desativado, sem duplicar nomes nem alterar itens existentes. */
export function importarCatalogo(db: DB): DB {
  const novos = <T extends { nome: string }>(arr: T[], lista: [string, string][], make: (nome: string, cat: string) => T) => {
    const vistos = new Set(arr.map((x) => norm(x.nome)));
    const add: T[] = [];
    for (const [nome, cat] of lista) { if (vistos.has(norm(nome))) continue; vistos.add(norm(nome)); add.push(make(nome, cat)); }
    return [...arr, ...add];
  };
  return {
    ...db,
    produtos: novos(db.produtos, CATALOGO_PRODUTOS, (nome, categoria) => ({ id: uid(), nome, icone: "Package", categoria, ativo: false })),
    materiais: novos(db.materiais, CATALOGO_MATERIAIS, (nome, categoria) => { const unidade: Unidade = M2.includes(categoria) ? "m2" : "un"; return { id: uid(), nome, quantidade: 0, preco: 0, unidade, medida: unidade === "m2" ? "m²" : "un", produtos: [], categoria, ativo: false }; }),
    acabamentos: novos(db.acabamentos, CATALOGO_ACABAMENTOS, (nome, categoria) => ({ id: uid(), nome, quantidade: 0, preco: 0, modo: "un" as const, medida: "un", materiais: [], categoria, ativo: false })),
    processos: novos(db.processos, CATALOGO_PROCESSOS, (nome, categoria) => ({ id: uid(), nome, preco: 0, unidade: (categoria === "Impressão digital" ? "m2" : "un") as Unidade, setor: categoria, categoria, ativo: false })),
  };
}
