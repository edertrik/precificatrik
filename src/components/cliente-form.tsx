import { useEffect, useState } from "react";
import { Search as SearchIcon } from "lucide-react";
import { toast } from "sonner";
import { Field, Modal } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { buscarCNPJ, uid, update, type Pessoa } from "@/lib/store";

const vazio = (): Pessoa => ({
  id: "", tipo: "cliente", pf: false, documento: "", nome: "", contato: "", telefone: "", email: "", endereco: "", observacoes: "",
});

export function NovoClienteModal({
  open,
  onClose,
  onSalvo,
  nomeInicial = "",
  tipo = "cliente",
}: {
  open: boolean;
  onClose: () => void;
  onSalvo: (p: Pessoa) => void;
  nomeInicial?: string;
  tipo?: Pessoa["tipo"];
}) {
  const [p, setP] = useState<Pessoa>(vazio);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setP({ ...vazio(), nome: nomeInicial, tipo });
  }, [open, nomeInicial, tipo]);

  const set = (k: keyof Pessoa, v: string | boolean) => setP((atual) => ({ ...atual, [k]: v }));

  const buscar = async () => {
    setBusy(true);
    try {
      const r = await buscarCNPJ(p.documento);
      setP((atual) => ({
        ...atual,
        nome: atual.nome || r.nome,
        telefone: atual.telefone || r.telefone,
        email: atual.email || r.email,
        endereco: atual.endereco || r.endereco,
        contato: atual.contato || r.contato,
      }));
      toast.success("Dados preenchidos pelo CNPJ");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const salvar = () => {
    if (!p.nome.trim()) {
      toast.error(`Informe o nome do ${tipo}`);
      return;
    }
    const novo: Pessoa = { ...p, id: uid(), tipo, nome: p.nome.trim() };
    update((d) => ({ ...d, pessoas: [...d.pessoas, novo] }));
    toast.success(tipo === "fornecedor" ? "Fornecedor cadastrado" : "Cliente cadastrado");
    onSalvo(novo);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={`Cadastrar novo ${tipo}`} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Pessoa">
          <select className="field" value={p.pf ? "pf" : "pj"} onChange={(e) => set("pf", e.target.value === "pf")}>
            <option value="pj">Jurídica (CNPJ)</option>
            <option value="pf">Física (CPF)</option>
          </select>
        </Field>
        <Field label={p.pf ? "CPF" : "CNPJ"}>
          <div className="flex gap-2">
            <input className="field" value={p.documento} onChange={(e) => set("documento", e.target.value)} />
            {!p.pf && (
              <Button className="btn btn-ghost whitespace-nowrap" disabled={busy} onClick={buscar}>
                <SearchIcon size={14} />
                {busy ? "Buscando..." : "Buscar CNPJ"}
              </Button>
            )}
          </div>
        </Field>
        <Field label="Nome / Razão social" className="sm:col-span-2">
          <input className="field" value={p.nome} onChange={(e) => set("nome", e.target.value)} />
        </Field>
        <Field label="Contato"><input className="field" value={p.contato} onChange={(e) => set("contato", e.target.value)} /></Field>
        <Field label="Telefone / WhatsApp"><input className="field" value={p.telefone} onChange={(e) => set("telefone", e.target.value)} /></Field>
        <Field label="E-mail" className="sm:col-span-2"><input className="field" type="email" value={p.email} onChange={(e) => set("email", e.target.value)} /></Field>
        <Field label="Endereço" className="sm:col-span-2"><input className="field" value={p.endereco} onChange={(e) => set("endereco", e.target.value)} /></Field>
        <Field label="Observações" className="sm:col-span-2"><textarea className="field" rows={3} value={p.observacoes} onChange={(e) => set("observacoes", e.target.value)} /></Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button className="btn btn-ghost" onClick={onClose}>Cancelar</Button>
          <Button className="btn btn-primary" onClick={salvar}>Salvar {tipo}</Button>
        </div>
      </div>
    </Modal>
  );
}
