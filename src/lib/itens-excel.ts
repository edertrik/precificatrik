import type { DB } from "@/lib/store";

export type Linha = Record<string, string | number | boolean | null | undefined>;
export type Aba = "produtos" | "materiais" | "acabamentos" | "processos";

export const ABAS: { aba: Aba; nome: string; colunas: string[] }[] = [
  { aba: "produtos", nome: "Produtos", colunas: ["id", "nome", "categoria", "ativo"] },
  { aba: "materiais", nome: "Materiais", colunas: ["id", "nome", "categoria", "preco", "unidade", "medida", "fornecedor", "quantidade", "ativo"] },
  { aba: "acabamentos", nome: "Acabamentos", colunas: ["id", "nome", "categoria", "preco", "modo", "medida", "quantidade", "ativo"] },
  { aba: "processos", nome: "Processos", colunas: ["id", "nome", "categoria", "setor", "preco", "unidade", "ativo"] },
];

export function linhasExport(db: DB, aba: Aba): Linha[] {
  const cols = ABAS.find((a) => a.aba === aba)?.colunas ?? [];
  return (db[aba] as unknown as Linha[]).map((x) => Object.fromEntries(cols.map((c) => [c, c === "ativo" ? (x["ativo"] === false ? "não" : "sim") : (x[c] ?? "")])));
}

const num = (v: unknown) => { const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/\s|R\$/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const txt = (v: unknown) => (v == null ? "" : String(v).trim());
const sim = (v: unknown) => !/^(n|não|nao|false|0)$/i.test(txt(v));
const norm = (v: unknown) => txt(v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Layout original: colunas independentes, não relações entre os itens da mesma linha. */
export function lerListaOriginal(rows: unknown[][]): Partial<Record<Aba, Linha[]>> {
  const dados: Partial<Record<Aba, Linha[]>> = {};
  if (!rows.some((r) => norm(r[1]) === "produtos" && norm(r[3]) === "processos" && norm(r[5]) === "materiais")) return dados;
  let categoria = "Comunicação visual";
  for (const r of rows) {
    if (txt(r[0])) categoria = txt(r[0]);
    for (const [aba, index, header] of [["produtos", 1, "produtos"], ["processos", 3, "processos"], ["materiais", 5, "materiais"], ["acabamentos", 9, "acabamento"]] as const) {
      const nome = txt(r[index]);
      if (!nome || norm(nome) === header) continue;
      const linha: Linha = { nome, categoria };
      if (aba === "processos") linha["setor"] = categoria;
      if (aba === "materiais" || aba === "acabamentos") {
        const m2 = r[aba === "materiais" ? 6 : 10];
        const un = r[aba === "materiais" ? 7 : 11];
        if (txt(m2) && txt(un)) throw new Error(`${nome}: preencha apenas um tipo de preço (m² ou unidade).`);
        const unidade = txt(un) ? "un" : "m2";
        linha[aba === "materiais" ? "unidade" : "modo"] = unidade;
        linha["medida"] = unidade === "m2" ? "m²" : "un";
        if (txt(m2) || txt(un)) linha["preco"] = txt(un) ? un as number : m2 as number;
        else if (norm(nome) === "sem acabamento") linha["preco"] = 0;
      }
      (dados[aba] ??= []).push(linha);
    }
  }
  return dados;
}

/** Atualiza itens pelo id (ou nome se sem id); linhas sem correspondência viram itens novos. Nada é excluído. */
export function aplicarImport(db: DB, dados: Partial<Record<Aba, Linha[]>>, novoId: () => string): { db: DB; atualizados: number; novos: number } {
  let atualizados = 0, novos = 0;
  const out = { ...db } as DB;
  for (const { aba, colunas } of ABAS) {
    const linhas = dados[aba]; if (!linhas) continue;
    const arr = [...(db[aba] as unknown as Linha[])];
    const ordem: string[] = [];
    for (const l of linhas) {
      const nome = txt(l["nome"]); if (!nome) continue;
      const id = txt(l["id"]);
      let i = id ? arr.findIndex((x) => x["id"] === id) : -1;
      if (i < 0 && !id) {
        const candidatos = arr.map((x, index) => ({ x, index })).filter(({ x }) => norm(x["nome"]) === norm(nome));
        i = candidatos.find(({ x }) => norm(x["categoria"]) === norm(l["categoria"]))?.index ?? (candidatos.length === 1 ? candidatos[0]?.index ?? -1 : -1);
      }
      const patch: Linha = {};
      for (const c of colunas) {
        if (c === "id" || !(c in l)) continue;
        if (c === "preco" || c === "quantidade") {
          if (!txt(l[c])) continue;
          const valor = num(l[c]);
          const original = txt(l[c]).replace(/\s|R\$/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
          if (!Number.isFinite(Number(original)) || valor < 0) throw new Error(`${nome}: ${c} inválido.`);
          patch[c] = valor;
        }
        else if (c === "ativo") patch["ativo"] = sim(l[c]);
        else if (c === "unidade") patch["unidade"] = txt(l[c]) === "un" ? "un" : "m2";
        else if (c === "modo") patch["modo"] = ["un", "material"].includes(txt(l[c])) ? txt(l[c]) : "m2";
        else patch[c] = txt(l[c]);
      }
      if (i >= 0) { arr[i] = { ...arr[i], ...patch }; atualizados++; }
      else {
        const base: Record<string, unknown> = aba === "produtos" ? { icone: "Package" } : aba === "materiais" ? { quantidade: 0, preco: 0, perda: 3, unidade: "m2", produtos: [] } : aba === "acabamentos" ? { quantidade: 0, preco: 0, modo: "m2", materiais: [] } : { preco: 20, unidade: norm(l["categoria"]).includes("visual") ? "m2" : "un" };
        arr.push({ ...base, ...patch, id: id || novoId() }); novos++;
      }
      const item = i >= 0 ? arr[i] : arr[arr.length - 1];
      if (item) ordem.push(txt(item["id"]));
    }
    const ids = [...new Set(ordem)];
    (out as unknown as Record<string, unknown>)[aba] = [...ids.flatMap((id) => arr.filter((x) => x["id"] === id)), ...arr.filter((x) => !ids.includes(txt(x["id"])))];
  }
  return { db: out, atualizados, novos };
}
