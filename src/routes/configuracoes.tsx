import { createFileRoute } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Field, PageHeader } from "@/components/kit";
import { resetDemo, uid, update, useDB, type Empresa } from "@/lib/store";

export const Route = createFileRoute("/configuracoes")({
  head: () => ({
    meta: [
      { title: "Configurações — Gestão Gráfica" },
      { name: "description", content: "Dados da empresa, funcionários, impostos e margem de lucro." },
      { property: "og:title", content: "Configurações" },
      { property: "og:description", content: "Empresa, funcionários, impostos e margem." },
    ],
  }),
  component: Config,
});

function Config() {
  const db = useDB();
  const e = db.empresa;
  const setE = (k: keyof Empresa, v: string | number) => update((d) => ({ ...d, empresa: { ...d.empresa, [k]: v } }));
  return (
    <div>
      <PageHeader title="Configurações" sub="Alterações são salvas automaticamente">
        <button className="btn btn-ghost" onClick={() => confirm("Restaurar dados de demonstração? Isso apaga seus dados.") && (resetDemo(), toast.success("Dados restaurados"))}>Restaurar demonstração</button>
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card-glow grid grid-cols-2 gap-3 p-5">
          <h2 className="col-span-2 font-semibold">Empresa</h2>
          <Field label="Nome" className="col-span-2"><input className="field" value={e.nome} onChange={(x) => setE("nome", x.target.value)} /></Field>
          <Field label="CNPJ"><input className="field" value={e.cnpj} onChange={(x) => setE("cnpj", x.target.value)} /></Field>
          <Field label="Telefone"><input className="field" value={e.telefone} onChange={(x) => setE("telefone", x.target.value)} /></Field>
          <Field label="E-mail" className="col-span-2"><input className="field" value={e.email} onChange={(x) => setE("email", x.target.value)} /></Field>
          <Field label="Endereço" className="col-span-2"><input className="field" value={e.endereco} onChange={(x) => setE("endereco", x.target.value)} /></Field>
          <Field label="Logo (usada no topo dos PDFs)" className="col-span-2">
            <div className="flex items-center gap-3">
              {e.logo && <img src={e.logo} alt="Logo" className="h-12 rounded border object-contain" />}
              <input type="file" accept="image/*" className="text-sm" onChange={(x) => {
                const f = x.target.files?.[0]; if (!f) return;
                const r = new FileReader(); r.onload = () => setE("logo", String(r.result)); r.readAsDataURL(f);
              }} />
            </div>
          </Field>
        </div>
        <div className="space-y-4">
          <div className="card-glow grid grid-cols-2 gap-3 p-5">
            <h2 className="col-span-2 font-semibold">Precificação</h2>
            <Field label="Margem de lucro (%)"><input className="field" type="number" value={e.margem} onChange={(x) => setE("margem", +x.target.value)} /></Field>
            <Field label="Custo fixo mensal (R$)"><input className="field" type="number" value={e.custoFixoMensal} onChange={(x) => setE("custoFixoMensal", +x.target.value)} /></Field>
          </div>
          <Lista titulo="Impostos" campo="percentual" rotulo="%" itens={db.impostos.map((i) => ({ id: i.id, nome: i.nome, valor: i.percentual }))}
            onAdd={() => update((d) => ({ ...d, impostos: [...d.impostos, { id: uid(), nome: "Novo imposto", percentual: 0 }] }))}
            onChange={(id, nome, valor) => update((d) => ({ ...d, impostos: d.impostos.map((i) => (i.id === id ? { ...i, nome, percentual: valor } : i)) }))}
            onDel={(id) => update((d) => ({ ...d, impostos: d.impostos.filter((i) => i.id !== id) }))} />
          <Lista titulo="Funcionários" campo="custoHora" rotulo="R$/hora" itens={db.funcionarios.map((i) => ({ id: i.id, nome: i.nome, valor: i.custoHora }))}
            onAdd={() => update((d) => ({ ...d, funcionarios: [...d.funcionarios, { id: uid(), nome: "Novo funcionário", custoHora: 0 }] }))}
            onChange={(id, nome, valor) => update((d) => ({ ...d, funcionarios: d.funcionarios.map((i) => (i.id === id ? { ...i, nome, custoHora: valor } : i)) }))}
            onDel={(id) => update((d) => ({ ...d, funcionarios: d.funcionarios.filter((i) => i.id !== id) }))} />
        </div>
      </div>
    </div>
  );
}

function Lista({ titulo, rotulo, itens, onAdd, onChange, onDel }: {
  titulo: string; campo: string; rotulo: string; itens: { id: string; nome: string; valor: number }[];
  onAdd: () => void; onChange: (id: string, nome: string, valor: number) => void; onDel: (id: string) => void;
}) {
  return (
    <div className="card-glow p-5">
      <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">{titulo}</h2>
        <button className="btn btn-ghost py-1 text-xs" onClick={onAdd}><Plus size={14} />Adicionar</button></div>
      {itens.map((i) => (
        <div key={i.id} className="mb-2 flex items-center gap-2">
          <input className="field" value={i.nome} onChange={(x) => onChange(i.id, x.target.value, i.valor)} />
          <input className="field w-28" type="number" value={i.valor} onChange={(x) => onChange(i.id, i.nome, +x.target.value)} />
          <span className="w-16 text-xs text-muted-foreground">{rotulo}</span>
          <button className="btn btn-danger px-2" aria-label="Excluir" onClick={() => onDel(i.id)}><Trash2 size={14} /></button>
        </div>
      ))}
    </div>
  );
}
