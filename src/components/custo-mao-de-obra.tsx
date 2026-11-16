import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/kit";
import { importarTrikB } from "@/lib/planilha-trik-b";
import { brl, depreciacaoEquip, depreciacaoMensal, despesasApropriadas, despesasFixasMensais, uid, update, useDB, valorHoraCalculado, type Equipamento } from "@/lib/store";

const FOLHA = /sal[aá]rio|folha|fgts|13/i;

/** Mão de obra e equipamentos: mora na aba Processos de Itens, junto do preço de cada processo. */
export function CustoMaoDeObra() {
  const db = useDB();
  const hora = db.empresa.valorHora ?? 15;
  const fixas = db.contas.filter((c) => c.centro === "fixa");
  const calc = valorHoraCalculado(db);
  const equip = db.empresa.equipamentos ?? [];
  const setEmp = (p: Partial<typeof db.empresa>) => update((d) => ({ ...d, empresa: { ...d.empresa, ...p } }));
  const setEquip = (equipamentos: Equipamento[]) => setEmp({ equipamentos });
  const setEq = (id: string, p: Partial<Equipamento>) => update((d) => ({ ...d, empresa: { ...d.empresa, equipamentos: (d.empresa.equipamentos ?? []).map((x) => x.id === id ? { ...x, ...p } : x) } }));

  return <section className="card-glow mt-6 p-4">
    <div className="mb-3 flex flex-wrap items-end gap-4">
      <h2 className="mr-auto font-semibold">Mão de obra e equipamentos</h2>
      <Button variant="outline" onClick={() => { if (!confirm("Cadastrar despesas, salários e equipamentos da planilha TRIK-B? Itens com o mesmo nome terão o valor atualizado.")) return; update(importarTrikB); toast.success("Planilha TRIK-B importada"); }}>Importar planilha TRIK-B</Button>
      <Field label="Valor da hora (R$)"><input className="field" type="number" min={0} step="0.01" disabled={!!db.empresa.valorHoraAutomatico} value={hora} onChange={(e) => update((d) => ({ ...d, empresa: { ...d.empresa, valorHora: Math.max(0, +e.target.value) } }))} /></Field>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!db.empresa.valorHoraAutomatico} onChange={(e) => setEmp({ valorHoraAutomatico: e.target.checked })} />Calcular automaticamente</label>
      <Field label="Horas produtivas/mês"><input className="field w-28" type="number" min={0} value={db.empresa.horasProdutivas ?? 0} onChange={(e) => setEmp({ horasProdutivas: Math.max(0, +e.target.value) })} /></Field>
    </div>
    <p className="mb-3 text-sm text-muted-foreground">Mão de obra (despesas marcadas abaixo) {brl(despesasApropriadas(db))} + depreciação {brl(depreciacaoMensal(db))} ÷ {db.empresa.horasProdutivas ?? 0} h = <strong>{calc === null ? "informe as horas" : `${brl(calc)}/h`}</strong></p>
    <div className="overflow-x-auto">
      <table className="tbl"><thead><tr><th>Equipamento</th><th>Valor de compra</th><th>Vida útil (meses)</th><th>Valor residual</th><th>Depreciação/mês</th><th /></tr></thead><tbody>
        {equip.map((e) => <tr key={e.id}><td><input aria-label="Equipamento" className="field" value={e.nome} onChange={(x) => setEq(e.id, { nome: x.target.value })} /></td>
          {(["valorCompra", "vidaUtilMeses", "residual"] as const).map((k) => <td key={k}><input aria-label={k} className="field w-28" type="number" min={0} value={e[k]} onChange={(x) => setEq(e.id, { [k]: Math.max(0, +x.target.value) })} /></td>)}
          <td className="font-semibold">{brl(depreciacaoEquip(e))}</td>
          <td><button className="btn btn-danger px-2" aria-label="Excluir" onClick={() => setEquip(equip.filter((x) => x.id !== e.id))}><Trash2 size={14} /></button></td></tr>)}
      </tbody></table>
    </div>
    <Button variant="outline" className="mt-3" onClick={() => setEquip([...equip, { id: uid(), nome: "", valorCompra: 0, vidaUtilMeses: 60, residual: 0 }])}><Plus size={16} />Equipamento</Button>
    <div className="mt-6">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Evitar cobrança dupla</h3>
        <Button variant="outline" onClick={() => { update((d) => ({ ...d, contas: d.contas.map((c) => c.centro === "fixa" && FOLHA.test(c.descricao) ? { ...c, apropriada: true } : c) })); toast.success("Folha retirada do rateio fixo"); }}>Marcar folha de pagamento</Button></div>
      <p className="mb-3 text-sm text-muted-foreground">Marque as despesas fixas já cobradas pela mão de obra acima. Elas saem do rateio fixo. Rateio fixo atual: <strong>{brl(despesasFixasMensais(db))}</strong>/mês.</p>
      {!fixas.length && <p className="text-sm text-muted-foreground">Nenhuma despesa fixa cadastrada.</p>}
      <div className="grid gap-1 sm:grid-cols-2">{fixas.map((c) => <label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!c.apropriada} onChange={(e) => update((d) => ({ ...d, contas: d.contas.map((x) => x.id === c.id ? { ...x, apropriada: e.target.checked } : x) }))} />{c.descricao} · {brl(c.valorMensal ?? 0)}</label>)}</div>
    </div>
  </section>;
}
