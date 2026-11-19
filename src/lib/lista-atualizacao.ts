import rows from "./lista-materiais-atualizacao.json";
import { aplicarImport, lerListaOriginal } from "./itens-excel";
import type { DB } from "./store";

export function inicializarListaAtualizada(db: DB): DB {
  if (db.listaPlanilhaVersao === 1) return db;
  let n = 0;
  const resultado = aplicarImport(db, lerListaOriginal(rows), () => {
    let id: string;
    do { id = `lista-nov26-${++n}`; } while ([...db.produtos, ...db.materiais, ...db.acabamentos, ...db.processos].some((x) => x.id === id));
    return id;
  });
  return { ...resultado.db, listaPlanilhaVersao: 1 };
}
const normNome = (v: unknown) => String(v ?? "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Uma única vez: remove produtos, materiais, acabamentos e processos que não constam na planilha enviada. */
export function excluirForaDaLista(db: DB): DB {
  if (db.listaExclusaoVersao === 1) return db;
  const dados = lerListaOriginal(rows);
  const out = { ...db, listaExclusaoVersao: 1 } as DB;
  for (const aba of ["produtos", "materiais", "acabamentos", "processos"] as const) {
    const nomes = new Set((dados[aba] ?? []).map((l) => normNome(l["nome"])));
    (out as unknown as Record<string, { nome: string }[]>)[aba] = (db[aba] as { nome: string }[]).filter((x) => nomes.has(normNome(x.nome)));
  }
  return out;
}
