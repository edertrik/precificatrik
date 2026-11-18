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