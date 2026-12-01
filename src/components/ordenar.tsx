import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

export type Dir = "asc" | "desc";
export function useOrdem<K extends string>(inicial: K, dirInicial: Dir = "desc") {
  const [campo, setCampo] = useState<K>(inicial);
  const [dir, setDir] = useState<Dir>(dirInicial);
  const alternar = (k: K) => {
    if (k === campo) setDir(dir === "asc" ? "desc" : "asc");
    else { setCampo(k); setDir("asc"); }
  };
  const ordenar = <T,>(lista: T[], valor: (x: T, k: K) => string | number) =>
    [...lista].sort((a, b) => {
      const va = valor(a, campo), vb = valor(b, campo);
      const c = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), "pt-BR");
      return dir === "asc" ? c : -c;
    });
  return { campo, dir, alternar, ordenar };
}

export function Th<K extends string>({ k, o, children, right }: { k: K; o: { campo: K; dir: Dir; alternar: (k: K) => void }; children: React.ReactNode; right?: boolean }) {
  const Icone = o.campo !== k ? ArrowUpDown : o.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th className={right ? "text-right" : undefined} aria-sort={o.campo === k ? (o.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="inline-flex items-center gap-1 hover:text-primary" onClick={() => o.alternar(k)}>
        {children}<Icone size={12} className={o.campo === k ? "" : "opacity-40"} />
      </button>
    </th>
  );
}
