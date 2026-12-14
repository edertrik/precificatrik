import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Field, Icone, ICONES, Modal, PageHeader, Search, match } from "@/components/kit";
import { importarPlanilhaTrik } from "@/lib/planilha-trik";
import { ABAS, aplicarImport, lerListaOriginal, linhasExport, type Linha } from "@/lib/itens-excel";
import { Button } from "@/components/ui/button";
import { ativo, brl, UNIDADES_MEDIDA, uid, type CadastroExtra, update, useDB, type Acabamento, type DB, type Material, type Processo, type Produto } from "@/lib/store";

export const Route = createFileRoute("/itens")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Itens — Gestão Gráfica" },
      { name: "description", content: "Produtos, materiais, acabamentos e processos da gráfica." },
      { property: "og:title", content: "Cadastro de itens — Gestão Gráfica" },
      { property: "og:description", content: "Produtos, materiais, acabamentos e processos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Itens,
});

type Aba = "produtos" | "materiais" | "acabamentos" | "processos";
const un = (u: string, pedido?: boolean) => (pedido ? "por pedido" : u === "m2" ? "por m²" : u === "un" ? "por peça" : "× preço do material");

function Checks({ opts, value, onChange }: { opts: { id: string; nome: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="grid max-h-40 grid-cols-2 gap-1 overflow-y-auto rounded-md border p-2 text-sm">
      {opts.map((o) => (
        <label key={o.id} className="flex items-center gap-2">
          <input type="checkbox" checked={value.includes(o.id)} onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((x) => x !== o.id))} />
          {o.nome}
        </label>
      ))}
    </div>
  );
}

function Extra<T extends CadastroExtra>({ v, set, campos }: { v: T; set: (v: T) => void; campos: (keyof CadastroExtra)[] }) {
  const rot: Record<string, string> = { categoria: "Categoria", descricao: "Descrição", fornecedor: "Fornecedor", dimensoes: "Dimensões", perda: "Perda (%)", setor: "Setor", maquina: "Máquina", funcionario: "Funcionário", medida: "Unidade de medida" };
  return <>{campos.map((c) => <Field key={c} label={rot[c]!} className={c === "descricao" ? "col-span-2" : ""}>
    {c === "medida" ? <select className="field" value={v.medida ?? ""} onChange={(e) => set({ ...v, medida: e.target.value })}><option value="">—</option>{UNIDADES_MEDIDA.map((u) => <option key={u}>{u}</option>)}</select>
      : c === "perda" ? <input className="field" type="number" min={0} step="0.1" value={v.perda ?? 0} onChange={(e) => set({ ...v, perda: Math.max(0, +e.target.value) })} />
      : <input className="field" value={(v[c] as string | undefined) ?? ""} onChange={(e) => set({ ...v, [c]: e.target.value })} />}
  </Field>)}
    <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={ativo(v)} onChange={(e) => set({ ...v, ativo: e.target.checked })} />Ativo (aparece no orçamento)</label></>;
}

/** Formato de compra (bobina ou chapa) usado apenas para conferir o consumo nos orçamentos. */
function FormatoCompraCampos({ mat, set }: { mat: Material; set: (m: Material) => void }) {
  const f = mat.formatoCompra;
  const semFormato = () => { const { formatoCompra: _f, ...rest } = mat; set(rest); };
  const num = (v: string) => Math.max(0, +v.replace(",", ".") || 0);
  return <>
    <Field label="Formato de compra" className="col-span-2">
      <select aria-label="Formato de compra" className="field" value={f?.tipo ?? ""} onChange={(e) => e.target.value === "bobina" ? set({ ...mat, formatoCompra: { tipo: "bobina", largura: 0 } }) : e.target.value === "chapa" ? set({ ...mat, formatoCompra: { tipo: "chapa", largura: 0, altura: 0 } }) : semFormato()}>
        <option value="">Não conferir consumo</option><option value="bobina">Bobina (rolo)</option><option value="chapa">Chapa</option>
      </select>
    </Field>
    {f?.tipo === "bobina" && <Field label="Largura da bobina (m)" className="col-span-2">
      <input aria-label="Largura da bobina" className="field" type="number" min={0} step="0.01" value={f.largura || ""} onChange={(e) => set({ ...mat, formatoCompra: { tipo: "bobina", largura: num(e.target.value) } })} />
    </Field>}
    {f?.tipo === "chapa" && <>
      <Field label="Largura da chapa (m)"><input aria-label="Largura da chapa" className="field" type="number" min={0} step="0.01" value={f.largura || ""} onChange={(e) => set({ ...mat, formatoCompra: { ...f, largura: num(e.target.value) } })} /></Field>
      <Field label="Altura da chapa (m)"><input aria-label="Altura da chapa" className="field" type="number" min={0} step="0.01" value={f.altura || ""} onChange={(e) => set({ ...mat, formatoCompra: { ...f, altura: num(e.target.value) } })} /></Field>
    </>}
    {f && <p className="col-span-2 -mt-2 text-xs text-muted-foreground">Usado só para mostrar no orçamento quanto material o pedido realmente gasta. Não muda nenhum preço.</p>}
  </>;
}

function salvarItem<K extends Aba>(aba: K, item: DB[K][number]) {
  const it = { ...item, id: item.id || uid() };
  update((d) => {
    const arr = d[aba] as { id: string }[];
    const novo = item.id ? arr.map((x) => (x.id === it.id ? it : x)) : [...arr, it];
    return { ...d, [aba]: novo };
  });
  toast.success("Item salvo");
}

async function exportar(d: DB) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  for (const { aba, nome, colunas } of ABAS) {
    const ws = wb.addWorksheet(nome);
    ws.columns = colunas.map((c) => ({ header: c, key: c, width: c === "nome" ? 34 : c === "id" ? 14 : 14 }));
    ws.getRow(1).font = { bold: true, name: "Arial" };
    ws.views = [{ state: "frozen", ySplit: 1 }];
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: colunas.length } };
    linhasExport(d, aba).forEach((l) => ws.addRow(l));
  }
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a"); a.href = url; a.download = "itens.xlsx"; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function importar(f: File) {
  try {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await f.arrayBuffer());
    const dados: Record<string, Linha[]> = {};
    for (const { aba, nome } of ABAS) {
      const ws = wb.getWorksheet(nome); if (!ws) continue;
      const cab = (ws.getRow(1).values as unknown[]).map((v) => String(v ?? "").trim().toLowerCase());
      const linhas: Linha[] = [];
      ws.eachRow((r, n) => { if (n === 1) return; const l: Linha = {}; (r.values as unknown[]).forEach((v, i) => { const coluna = cab[i]; if (coluna) l[coluna] = (v && typeof v === "object" && "result" in v ? (v as { result: never }).result : v) as never; }); linhas.push(l); });
      dados[aba] = linhas;
    }
    if (!Object.keys(dados).length) {
      for (const ws of wb.worksheets) {
        const rows: unknown[][] = [];
        for (let n = 1; n <= ws.rowCount; n++) rows.push(Array.from({ length: 12 }, (_, c) => { const v = ws.getRow(n).getCell(c + 1).value; return v && typeof v === "object" && "result" in v ? v.result : v; }));
        Object.assign(dados, lerListaOriginal(rows));
      }
    }
    if (!Object.keys(dados).length) throw new Error("Formato não reconhecido. Use a lista original ou o Excel exportado em Itens.");
    let r = { atualizados: 0, novos: 0 };
    update((d) => { const x = aplicarImport(d, dados, uid); r = x; return x.db; });
    toast.success(`Importado: ${r.atualizados} itens atualizados, ${r.novos} novos`);
  } catch (e) { toast.error(e instanceof Error ? e.message : "Não consegui ler a planilha."); }
}

export function Itens() {
  const db = useDB();
  const [aba, setAba] = useState<Aba>("produtos");
  const [q, setQ] = useState("");
  const [ver, setVer] = useState<"ativos" | "inativos" | "todos">("todos");
  const vis = (x: { nome: string; categoria?: string; ativo?: boolean }) => match(q, `${x.nome} ${x.categoria ?? ""}`) && (ver === "todos" || (ver === "ativos") === ativo(x));
  const alternar = (id: string) => update((d) => ({ ...d, [aba]: (d[aba] as { id: string; ativo?: boolean }[]).map((x) => (x.id === id ? { ...x, ativo: !ativo(x) } : x)) }));
  const chave = (x: { id: string; ativo?: boolean }) => <label className="flex items-center gap-1 text-xs"><input type="checkbox" aria-label="Ativo" checked={ativo(x)} onChange={() => alternar(x.id)} />Ativo</label>;
  const [prod, setProd] = useState<Produto | null>(null);
  const [mat, setMat] = useState<Material | null>(null);
  const [acab, setAcab] = useState<Acabamento | null>(null);
  const [proc, setProc] = useState<Processo | null>(null);

  const novo = () => {
    if (aba === "produtos") setProd({ id: "", nome: "", icone: "Package" });
    if (aba === "materiais") setMat({ id: "", nome: "", quantidade: 0, preco: 0, perda: 3, unidade: "m2", produtos: [] });
    if (aba === "acabamentos") setAcab({ id: "", nome: "", quantidade: 0, preco: 0, modo: "m2", materiais: [], produtos: [] });
    if (aba === "processos") setProc({ id: "", nome: "", preco: 20, unidade: "m2", produtos: [] });
  };
  const del = (id: string) => confirm("Excluir item?") && update((d) => ({ ...d, [aba]: (d[aba] as { id: string }[]).filter((x) => x.id !== id) }));
  const nomes = (ids: string[], arr: { id: string; nome: string }[]) => arr.filter((a) => ids.includes(a.id)).map((a) => a.nome).join(", ");
  const acts = (onEdit: () => void, id: string) => (
    <td className="whitespace-nowrap text-right">
      <button className="btn btn-ghost px-2" aria-label="Editar" onClick={onEdit}><Pencil size={14} /></button>
      <button className="btn btn-danger px-2" aria-label="Excluir" onClick={() => del(id)}><Trash2 size={14} /></button>
    </td>
  );

  return (
    <div>
      <PageHeader title="Itens" sub="Produtos, materiais, processos e acabamentos">
        <Button variant="outline" onClick={() => exportar(db)}>Exportar Excel</Button>
        <label className="btn btn-ghost cursor-pointer">Importar Excel<input type="file" accept=".xlsx" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) importar(f); }} /></label>
        <button className="btn btn-ghost" onClick={() => { if (!confirm("Cadastrar as despesas fixas e os valores de materiais da planilha TRIK? Itens com o mesmo nome terão o valor atualizado.")) return; update(importarPlanilhaTrik); toast.success("Planilha TRIK importada: 26 despesas fixas e 54 materiais"); }}>Importar planilha TRIK</button>
        <button className="btn btn-primary" onClick={novo}><Plus size={16} />Novo</button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        {(["produtos", "materiais", "processos", "acabamentos"] as Aba[]).map((a) => (
          <Button key={a} onClick={() => setAba(a)} variant={aba === a ? "default" : "outline"} className="capitalize">{a} ({db[a].length})</Button>
        ))}
        <select aria-label="Mostrar" className="field ml-auto w-auto" value={ver} onChange={(e) => setVer(e.target.value as typeof ver)}><option value="ativos">Ativos</option><option value="inativos">Desativados</option><option value="todos">Todos</option></select>
        <div><Search value={q} onChange={setQ} /></div>
      </div>
      <div className="card-glow overflow-x-auto p-4">
        {aba === "produtos" && (
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {db.produtos.filter(vis).map((p) => (
              <div key={p.id} className="flex items-center gap-3 rounded-lg border p-3">
                <div className="grid size-10 place-items-center rounded-lg bg-secondary text-primary"><Icone name={p.icone} /></div>
                <span className="flex-1"><span className="block font-semibold">{p.nome}</span><span className="text-xs text-muted-foreground">{p.categoria}</span>{chave(p)}</span>
                <table><tbody><tr>{acts(() => setProd(p), p.id)}</tr></tbody></table>
              </div>
            ))}
          </div>
        )}
        {aba === "materiais" && (
          <table className="tbl"><thead><tr><th>Material</th><th>Cobrança</th><th>Custo</th><th>Ativo</th><th /></tr></thead><tbody>
            {db.materiais.filter(vis).map((m) => (
              <tr key={m.id}><td className="font-semibold">{m.nome}</td><td className="text-xs">{un(m.unidade)}</td><td>{brl(m.preco)}</td><td>{chave(m)}</td>{acts(() => setMat(m), m.id)}</tr>
            ))}
          </tbody></table>
        )}
        {aba === "acabamentos" && (
          <table className="tbl"><thead><tr><th>Acabamento</th><th>Cobrança</th><th>Custo</th><th>Ativo</th><th /></tr></thead><tbody>
            {db.acabamentos.filter(vis).map((a) => (
              <tr key={a.id}><td className="font-semibold">{a.nome}</td><td className="text-xs">{un(a.modo, a.porPedido)}</td>
                <td>{a.modo === "material" ? `${a.preco}` : brl(a.preco)}</td><td>{chave(a)}</td>{acts(() => setAcab(a), a.id)}</tr>
            ))}
          </tbody></table>
        )}
        {aba === "processos" && (
          <table className="tbl"><thead><tr><th>Processo</th><th>Cobrança</th><th>Custo</th><th>Ativo</th><th /></tr></thead><tbody>
            {db.processos.filter(vis).map((p) => <tr key={p.id}><td className="font-semibold">{p.nome}</td><td className="text-xs">{un(p.unidade, p.porPedido)}</td><td>{brl(p.preco)}</td><td>{chave(p)}</td>{acts(() => setProc(p), p.id)}</tr>)}
          </tbody></table>
        )}
      </div>

      <Modal open={!!prod} onClose={() => setProd(null)} title="Produto">
        {prod && (<div className="space-y-3">
          <Field label="Nome"><input className="field" value={prod.nome} onChange={(e) => setProd({ ...prod, nome: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3"><Extra v={prod} set={setProd} campos={["categoria", "descricao"]} /></div>
          <Field label="Preço de mercado na sua cidade (R$ por m² ou unidade)"><input aria-label="Preço de mercado" className="field" type="number" min={0} step="0.01" value={prod.precoMercado ?? ""} onChange={(e) => { const { precoMercado: _p, ...rest } = prod; setProd(e.target.value === "" ? rest : { ...rest, precoMercado: Math.max(0, +e.target.value) }); }} /></Field>
          <Field label="Pontos de produção (só para simular rateio)"><input aria-label="Pontos de produção" className="field" type="number" min={0.1} step="0.1" value={prod.pontosProducao ?? 1} onChange={(e) => setProd({ ...prod, pontosProducao: Math.max(0.1, +e.target.value) })} /></Field>
          <p className="-mt-2 text-xs text-muted-foreground">Use um número maior para produtos que ocupam mais a estrutura. Isso não muda nenhum preço.</p>
          <Field label="Ícone"><div className="grid grid-cols-8 gap-2">{ICONES.map((i) => (
            <button key={i} type="button" onClick={() => setProd({ ...prod, icone: i })} className={`grid size-10 place-items-center rounded-lg border ${prod.icone === i ? "border-primary bg-secondary text-primary" : ""}`}><Icone name={i} /></button>
          ))}</div></Field>
          <Save onSave={() => { if (!prod.nome) return; salvarItem("produtos", prod); setProd(null); }} />
        </div>)}
      </Modal>

      <Modal open={!!mat} onClose={() => setMat(null)} title="Material">
        {mat && (<div className="grid grid-cols-2 gap-3">
          <Field label="Nome" className="col-span-2"><input className="field" value={mat.nome} onChange={(e) => setMat({ ...mat, nome: e.target.value })} /></Field>
          <Field label="Preço (R$)"><input className="field" type="number" step="0.01" value={mat.preco} onChange={(e) => setMat({ ...mat, preco: +e.target.value })} /></Field>
          <Field label="Cobrança" className="col-span-2"><select className="field" value={mat.unidade} onChange={(e) => setMat({ ...mat, unidade: e.target.value as Material["unidade"] })}><option value="m2">Por m²</option><option value="un">Unitário</option></select></Field>
          <Extra v={mat} set={setMat} campos={["categoria", "fornecedor", "dimensoes", "perda"]} />
          {mat.unidade === "m2" && <FormatoCompraCampos mat={mat} set={setMat} />}
          <Field label="Aparece nos produtos" className="col-span-2"><Checks opts={db.produtos} value={mat.produtos} onChange={(v) => setMat({ ...mat, produtos: v })} /></Field>
          <div className="col-span-2"><Save onSave={() => { if (!mat.nome) return; salvarItem("materiais", mat); setMat(null); }} /></div>
        </div>)}
      </Modal>

      <Modal open={!!acab} onClose={() => setAcab(null)} title="Acabamento">
        {acab && (<div className="grid grid-cols-2 gap-3">
          <Field label="Nome" className="col-span-2"><input className="field" value={acab.nome} onChange={(e) => setAcab({ ...acab, nome: e.target.value })} /></Field>
          <Field label={acab.modo === "material" ? "Fator (ex.: 0.1 = 10%)" : "Preço (R$)"}><input className="field" type="number" step="0.01" value={acab.preco} onChange={(e) => setAcab({ ...acab, preco: +e.target.value })} /></Field>
          <Field label="Cobrança" className="col-span-2"><select className="field" value={acab.porPedido ? "pedido" : acab.modo} onChange={(e) => setAcab(e.target.value === "pedido" ? { ...acab, modo: "un", porPedido: true } : { ...acab, modo: e.target.value as Acabamento["modo"], porPedido: false })}>
            <option value="m2">Por m²</option><option value="un">Unitário</option><option value="pedido">Por pedido (valor do lote)</option><option value="material">Vinculado ao preço do material</option></select></Field>
          <Extra v={acab} set={setAcab} campos={["categoria", "dimensoes"]} />
          <Field label="Aparece nos produtos" className="col-span-2"><Checks opts={db.produtos} value={acab.produtos ?? []} onChange={(v) => setAcab({ ...acab, produtos: v })} /></Field>
          <div className="col-span-2"><Save onSave={() => { if (!acab.nome) return; salvarItem("acabamentos", acab); setAcab(null); }} /></div>
        </div>)}
      </Modal>

      <Modal open={!!proc} onClose={() => setProc(null)} title="Processo">
        {proc && (<div className="grid grid-cols-2 gap-3">
          <Field label="Nome" className="col-span-2"><input className="field" value={proc.nome} onChange={(e) => setProc({ ...proc, nome: e.target.value })} /></Field>
          <Field label="Preço (R$)"><input className="field" type="number" step="0.01" value={proc.preco} onChange={(e) => setProc({ ...proc, preco: +e.target.value })} /></Field>
          <Field label="Cobrança"><select className="field" value={proc.porPedido ? "pedido" : proc.unidade} onChange={(e) => setProc(e.target.value === "pedido" ? { ...proc, unidade: "un", porPedido: true } : { ...proc, unidade: e.target.value as Processo["unidade"], porPedido: false })}><option value="m2">Por m²</option><option value="un">Unitário</option><option value="pedido">Por pedido (valor do lote)</option></select></Field>
          <Extra v={proc} set={setProc} campos={["setor", "maquina", "funcionario", "categoria"]} />
          <Field label="Aparece nos produtos" className="col-span-2"><Checks opts={db.produtos} value={proc.produtos ?? []} onChange={(v) => setProc({ ...proc, produtos: v })} /></Field>
          <div className="col-span-2"><Save onSave={() => { if (!proc.nome) return; salvarItem("processos", proc); setProc(null); }} /></div>
        </div>)}
      </Modal>
    </div>
  );
}

function Save({ onSave }: { onSave: () => void }) {
  return <div className="flex justify-end"><button className="btn btn-primary" onClick={onSave}>Salvar</button></div>;
}
