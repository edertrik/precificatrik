import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Pencil, Trash2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge, Modal, PageHeader, Search, match } from "@/components/kit";
import { camposBuscaPessoa, buscarCNPJ, enderecoPessoa, uid, update, useDB, type Pessoa } from "@/lib/store";
import { CamposPessoa, preencherReceita } from "@/components/cliente-form";
import { avisoContatoExistente, contatoPorDocumento, gravarContato } from "@/lib/contatos";
import { Button } from "@/components/ui/button";
import { preencherCEP } from "@/lib/cep";

export const Route = createFileRoute("/clientes")({
  staticData: { sitemap: false },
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

  const lista = db.pessoas.filter((p) => (filtro === "todos" || p.tipo === filtro) && match(q, ...camposBuscaPessoa(p)));

  const salvar = () => {
    if (!edit) return;
    if (verificarDocumento()) return;
    if (!edit.nome.trim()) { toast.error("Informe o nome"); return; }
    const p = { ...edit, id: edit.id || uid(), endereco: enderecoPessoa(edit) };
    const resultado = gravarContato(p);
    if (resultado.reutilizado) { setEdit(resultado.pessoa); toast.warning(avisoContatoExistente(resultado.pessoa)); return; }
    setEdit(null);
    toast.success("Cadastro salvo");
  };

  const verificarDocumento = () => {
    if (!edit) return false;
    const existente = contatoPorDocumento(db.pessoas, edit.documento, edit.id);
    if (!existente) return false;
    setEdit(existente);
    toast.warning(avisoContatoExistente(existente));
    return true;
  };

  const cnpj = async () => {
    if (!edit) return;
    if (verificarDocumento()) return;
    setBusy(true);
    try {
      const r = await buscarCNPJ(edit.documento);
      setEdit((atual) => atual && atual.documento === edit.documento && !atual.pf ? preencherReceita(atual, r) : atual);
      toast.success("Dados preenchidos pelo CNPJ");
    } catch (e) {
      toast.error((e as Error).message);
    } finally { setBusy(false); }
  };

  const set = (k: keyof Pessoa, v: string | boolean) => { if (edit) setEdit({ ...edit, [k]: v }); };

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
            <CamposPessoa p={edit} set={set} busy={busy} buscar={cnpj} tipoSelect verificarDocumento={verificarDocumento} aplicarCEP={(dados) => setEdit((atual) => atual ? preencherCEP(atual, dados) : atual)} />
            <div className="flex justify-end gap-2 sm:col-span-2">
              <button className="btn btn-ghost" onClick={() => setEdit(null)}>Cancelar</button>
              <Button onClick={salvar}>Salvar</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
