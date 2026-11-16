import type { DB } from "@/lib/store";

export type Linha = Record<string, string | number | boolean | null | undefined>;
type Aba = "produtos" | "materiais" | "acabamentos" | "processos";

export const ABAS: { aba: Aba; nome: string; colunas: string[] }[] = [
  { aba: "produtos", nome: "Produtos", colunas: ["id", "nome", "categoria", "ativo"] },
  { aba: "materiais", nome: "Materiais", colunas: ["id", "nome", "categoria", "preco", "unidade", "medida", "fornecedor", "quantidade", "ativo"] },
  { aba: "acabamentos", nome: "Acabamentos", colunas: ["id", "nome", "categoria", "preco", "modo", "medida", "quantidade", "ativo"] },
  { aba: "processos", nome: "Processos", colunas: ["id", "nome", "setor", "preco", "unidade", "ativo"] },
];

export function linhasExport(db: DB, aba: Aba): Linha[] {
  const cols = ABAS.find((a) => a.aba === aba)!.colunas;
  return (db[aba] as unknown as Linha[]).map((x) => Object.fromEntries(cols.map((c) => [c, c === "ativo" ? (x["ativo"] === false ? "não" : "sim") : (x[c] ?? "")])));
}

const num = (v: unknown) => { const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/\s|R\$/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const txt = (v: unknown) => (v == null ? "" : String(v).trim());
const sim = (v: unknown) => !/^(n|não|nao|false|0)$/i.test(txt(v));

/** Atualiza itens pelo id (ou nome se sem id); linhas sem correspondência viram itens novos. Nada é excluído. */
export function aplicarImport(db: DB, dados: Partial<Record<Aba, Linha[]>>, novoId: () => string): { db: DB; atualizados: number; novos: number } {
  let atualizados = 0, novos = 0;
  const out = { ...db } as DB;
  for (const { aba, colunas } of ABAS) {
    const linhas = dados[aba]; if (!linhas) continue;
    const arr = [...(db[aba] as unknown as Linha[])];
    for (const l of linhas) {
      const nome = txt(l["nome"]); if (!nome) continue;
      const id = txt(l["id"]);
      let i = id ? arr.findIndex((x) => x["id"] === id) : -1;
      if (i < 0 && !id) i = arr.findIndex((x) => txt(x["nome"]).toLowerCase() === nome.toLowerCase() && txt(x["categoria"]) === txt(l["categoria"]));
      const patch: Linha = {};
      for (const c of colunas) {
        if (c === "id" || !(c in l)) continue;
        if (c === "preco" || c === "quantidade") patch[c] = num(l[c]);
        else if (c === "ativo") patch["ativo"] = sim(l[c]);
        else if (c === "unidade") patch["unidade"] = txt(l[c]) === "un" ? "un" : "m2";
        else if (c === "modo") patch["modo"] = ["un", "material"].includes(txt(l[c])) ? txt(l[c]) : "m2";
        else patch[c] = txt(l[c]);
      }
      if (i >= 0) { arr[i] = { ...arr[i], ...patch }; atualizados++; }
      else {
        const base: Record<string, unknown> = aba === "produtos" ? { icone: "Package" } : aba === "materiais" ? { quantidade: 0, preco: 0, unidade: "m2", produtos: [] } : aba === "acabamentos" ? { quantidade: 0, preco: 0, modo: "m2", materiais: [] } : { preco: 0, unidade: "m2" };
        arr.push({ ...base, ...patch, id: id || novoId() }); novos++;
      }
    }
    (out as unknown as Record<string, unknown>)[aba] = arr;
  }
  return { db: out, atualizados, novos };
}
