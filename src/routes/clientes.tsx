import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Pencil, Trash2, Plus, Search as SearchIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge, Field, Modal, PageHeader, Search, match } from "@/components/kit";
import { buscarCNPJ, uid, update, useDB, type Pessoa } from "@/lib/store";

export const Route = createFileRoute("/clientes")({
  head: () => ({
    meta: [
      { title: "Clientes e fornecedores — Gestão Gráfica" },
      { name: "description", content: "Cadastro de clientes e fornecedores com busca automática por CNPJ." },
      { property: "og:title", content: "Clientes e fornecedores — Gestão Gráfica" },
      { property: "og:description", content: "Cadastro com preenchimento automático por CNPJ." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Clientes,
});

const vazio = (): Pessoa => ({ id: "", tipo: "cliente", pf: false, documento: "", nome: "", contato: "", telefone: "", email: "", endereco: "", observacoes: "" });

function Clientes() {
  const db = useDB();
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState<"todos" | "cliente" | "fornecedor">("todos");
  const [edit, setEdit] = useState<Pessoa | null>(null);
  const [busy, setBusy] = useState(false);

  const lista = db.pessoas.filter((p) => (filtro === "todos" || p.tipo === filtro) && match(q, p.nome, p.documento, p.telefone, p.email, p.contato));

  const salvar = () => {
    if (!edit || !edit.nome.trim()) { toast.error("Informe o nome"); return; }
    const p = { ...edit, id: edit.id || uid() };
    update((d) => ({ ...d, pessoas: edit.id ? d.pessoas.map((x) => (x.id === p.id ? p : x)) : [...d.pessoas, p] }));
    setEdit(null);
    toast.success("Cadastro salvo");
  };

  const cnpj = async () => {
    if (!edit) return;
    setBusy(true);
    try {
      const r = await buscarCNPJ(edit.documento);
      setEdit({ ...edit, ...r, contato: edit.contato || r.contato });
      toast.success("Dados preenchidos pelo CNPJ");
    } catch (e) {
      toast.error((e as Error).message);
    } finally { setBusy(false); }
  };

  const set = (k: keyof Pessoa, v: string | boolean) => edit && setEdit({ ...edit, [k]: v });

  return (
    <div>
      <PageHeader title="Clientes e fornecedores" sub={`${db.pessoas.length} cadastros`}>
        <button className="btn btn-primary" onClick={() => setEdit(vazio())}><Plus size={16} />Novo cadastro</button>
      </PageHeader>
      <div className="card-glow p-4">
        <div className="mb-3 flex flex-wrap gap-2">
          <Search value={q} onChange={setQ} placeholder="Buscar nome, CNPJ, telefone..." />
          <select className="field w-auto" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)}>
            <option value="todos">Todos</option><option value="cliente">Clientes</option><option value="fornecedor">Fornecedores</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Nome</th><th>Tipo</th><th>CPF/CNPJ</th><th>Contato</th><th>Telefone</th><th>E-mail</th><th /></tr></thead>
            <tbody>
              {lista.map((p) => (
                <tr key={p.id}>
                  <td className="font-semibold">{p.nome}</td>
                  <td><Badge tone={p.tipo === "cliente" ? "primary" : "warning"}>{p.tipo}</Badge></td>
                  <td>{p.documento}</td><td>{p.contato}</td><td>{p.telefone}</td><td>{p.email}</td>
                  <td className="whitespace-nowrap text-right">
                    <button className="btn btn-ghost px-2" aria-label="Editar" onClick={() => setEdit(p)}><Pencil size={14} /></button>
                    <button className="btn btn-danger px-2" aria-label="Excluir" onClick={() => confirm("Excluir cadastro?") && update((d) => ({ ...d, pessoas: d.pessoas.filter((x) => x.id !== p.id) }))}><Trash2 size={14} /></button>
                  </td>
                </tr>
              ))}
              {!lista.length && <tr><td colSpan={7} className="text-center text-muted-foreground">Nada encontrado.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Editar cadastro" : "Novo cadastro"} wide>
        {edit && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Tipo">
              <select className="field" value={edit.tipo} onChange={(e) => set("tipo", e.target.value)}>
                <option value="cliente">Cliente</option><option value="fornecedor">Fornecedor</option>
              </select>
            </Field>
            <Field label="Pessoa">
              <select className="field" value={edit.pf ? "pf" : "pj"} onChange={(e) => set("pf", e.target.value === "pf")}>
                <option value="pj">Jurídica (CNPJ)</option><option value="pf">Física (CPF)</option>
              </select>
            </Field>
            <Field label={edit.pf ? "CPF" : "CNPJ"} className="sm:col-span-2">
              <div className="flex gap-2">
                <input className="field" value={edit.documento} onChange={(e) => set("documento", e.target.value)} />
                {!edit.pf && <button className="btn btn-ghost whitespace-nowrap" disabled={busy} onClick={cnpj}><SearchIcon size={14} />{busy ? "Buscando..." : "Buscar CNPJ"}</button>}
              </div>
            </Field>
            <Field label="Nome / Razão social" className="sm:col-span-2"><input className="field" value={edit.nome} onChange={(e) => set("nome", e.target.value)} /></Field>
            <Field label="Contato"><input className="field" value={edit.contato} onChange={(e) => set("contato", e.target.value)} /></Field>
            <Field label="Telefone / WhatsApp"><input className="field" value={edit.telefone} onChange={(e) => set("telefone", e.target.value)} /></Field>
            <Field label="E-mail" className="sm:col-span-2"><input className="field" type="email" value={edit.email} onChange={(e) => set("email", e.target.value)} /></Field>
            <Field label="Endereço" className="sm:col-span-2"><input className="field" value={edit.endereco} onChange={(e) => set("endereco", e.target.value)} /></Field>
            <Field label="Observações" className="sm:col-span-2"><textarea className="field" rows={3} value={edit.observacoes} onChange={(e) => set("observacoes", e.target.value)} /></Field>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <button className="btn btn-ghost" onClick={() => setEdit(null)}>Cancelar</button>
              <button className="btn btn-primary" onClick={salvar}>Salvar</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
