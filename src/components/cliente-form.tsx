import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Search as SearchIcon } from "lucide-react";
import { toast } from "sonner";
import { Field, Modal } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { buscarCNPJ, enderecoPessoa, uid, useDB, type Pessoa } from "@/lib/store";
import { avisoContatoExistente, campoMaiusculo, contatoPorDocumento, gravarContato } from "@/lib/contatos";
import { preencherCEP, validarCEP, type DadosCEP } from "@/lib/cep";
import { consultarEnderecoCEP } from "@/lib/cep.functions";

const vazio = (): Pessoa => ({
  id: "", tipo: "cliente", pf: false, documento: "", nome: "", contato: "", telefone: "", email: "", endereco: "", observacoes: "",
});

type DadosReceita = Awaited<ReturnType<typeof buscarCNPJ>>;

/** Preenche todos os campos com o cadastro da Receita, mantendo o que a Receita não informar. */
export function preencherReceita(atual: Pessoa, r: DadosReceita): Pessoa {
  const v = (novo: string, velho: string | undefined) => novo || velho || "";
  return {
    ...atual,
    nome: v(r.nome, atual.nome), nomeFantasia: v(r.nomeFantasia, atual.nomeFantasia),
    contato: v(atual.contato, r.contato), telefone: v(r.telefone, atual.telefone), email: v(r.email, atual.email),
    logradouro: v(r.logradouro, atual.logradouro), numero: v(r.numero, atual.numero), complemento: v(r.complemento, atual.complemento),
    bairro: v(r.bairro, atual.bairro), cidade: v(r.cidade, atual.cidade), uf: v(r.uf, atual.uf), cep: v(r.cep, atual.cep),
    endereco: r.endereco || atual.endereco,
  };
}

export function CamposPessoa({ p, set, busy, buscar, tipoSelect, verificarDocumento, aplicarCEP }: {
  p: Pessoa; set: (k: keyof Pessoa, v: string | boolean) => void; busy: boolean; buscar: () => void; tipoSelect?: boolean; verificarDocumento?: () => void; aplicarCEP: (dados: DadosCEP) => void;
}) {
  const [cepBusy, setCepBusy] = useState(false);
  const consultar = useServerFn(consultarEnderecoCEP);
  const consultaAtual = useRef(0);
  useEffect(() => { consultaAtual.current += 1; setCepBusy(false); return () => { consultaAtual.current += 1; }; }, [p.id, p.documento, p.cep]);
  const buscarCEP = async () => {
    const tentativa = ++consultaAtual.current;
    try {
      const cep = validarCEP(p.cep ?? "");
      setCepBusy(true);
      const resultado = await consultar({ data: { cep } });
      if (tentativa !== consultaAtual.current) return;
      if (!resultado.dados) throw new Error(resultado.erro ?? "Não foi possível consultar o CEP.");
      aplicarCEP(resultado.dados);
      toast.success("Endereço preenchido pelo CEP");
    } catch (e) {
      if (tentativa === consultaAtual.current) toast.error(e instanceof Error ? e.message : "Não foi possível consultar o CEP.");
    } finally { if (tentativa === consultaAtual.current) setCepBusy(false); }
  };
  const txt = (k: keyof Pessoa, label: string, className?: string, type = "text") => (
    <Field label={label} {...(className ? { className } : {})}>
      <input className="field" type={type} value={campoMaiusculo(k, (p[k] as string | undefined) ?? "")} onChange={(e) => set(k, e.target.value)} />
    </Field>
  );
  const semPartes = !p.logradouro && !p.cidade && !p.bairro && !p.numero;
  return (
    <>
      {tipoSelect && (
        <Field label="Tipo">
          <select className="field" value={p.tipo} onChange={(e) => set("tipo", e.target.value)}>
            <option value="cliente">Cliente</option><option value="fornecedor">Fornecedor</option>
          </select>
        </Field>
      )}
      <Field label="Pessoa">
        <select className="field" value={p.pf ? "pf" : "pj"} onChange={(e) => set("pf", e.target.value === "pf")}>
          <option value="pj">Jurídica (CNPJ)</option>
          <option value="pf">Física (CPF)</option>
        </select>
      </Field>
      <Field label={p.pf ? "CPF" : "CNPJ"} {...(tipoSelect ? { className: "sm:col-span-2" } : {})}>
        <div className="flex gap-2">
          <input aria-label={p.pf ? "CPF" : "CNPJ"} className="field min-w-0" value={p.documento} onChange={(e) => set("documento", e.target.value)} onBlur={verificarDocumento} />
          {!p.pf && (
              <Button className="btn btn-ghost whitespace-nowrap" disabled={busy || cepBusy} onClick={buscar}>
              <SearchIcon size={14} />
              {busy ? "Buscando..." : "Buscar CNPJ"}
            </Button>
          )}
        </div>
      </Field>
      {txt("nome", "Nome / Razão social", "sm:col-span-2")}
      {!p.pf && txt("nomeFantasia", "Nome fantasia", "sm:col-span-2")}
      {txt("contato", "Contato")}
      {txt("telefone", "Telefone / WhatsApp")}
      {txt("telefoneFixo", "Telefone fixo", undefined, "tel")}
      {txt("celular", "Celular", undefined, "tel")}
      {txt("email", "E-mail", "sm:col-span-2", "email")}
      <Field label="CEP" className="sm:col-span-2">
        <div className="flex gap-2">
          <input aria-label="CEP" className="field min-w-0" inputMode="numeric" autoComplete="postal-code" maxLength={9} value={p.cep ?? ""} onChange={(e) => set("cep", e.target.value)} />
          <Button type="button" variant="outline" className="shrink-0" disabled={cepBusy || busy} onClick={buscarCEP}>
            <SearchIcon size={14} />{cepBusy ? "Consultando..." : "Consultar CEP"}
          </Button>
        </div>
      </Field>
      {txt("logradouro", "Rua")}
      {txt("numero", "Número")}
      {txt("complemento", "Complemento")}
      {txt("bairro", "Bairro")}
      {txt("cidade", "Cidade")}
      {txt("uf", "UF")}
      {semPartes && p.endereco ? txt("endereco", "Endereço anterior", "sm:col-span-2") : null}
      <Field label="Observações" className="sm:col-span-2"><textarea className="field" rows={3} value={campoMaiusculo("observacoes", p.observacoes)} onChange={(e) => set("observacoes", e.target.value)} /></Field>
    </>
  );
}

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
  const db = useDB();

  useEffect(() => {
    if (open) setP({ ...vazio(), nome: nomeInicial, tipo });
  }, [open, nomeInicial, tipo]);

  const set = (k: keyof Pessoa, v: string | boolean) => setP((atual) => ({ ...atual, [k]: v, ...(k === "documento" ? { id: "" } : {}) }));

  const verificarDocumento = () => {
    const existente = contatoPorDocumento(db.pessoas, p.documento);
    if (!existente) return false;
    if (p.id !== existente.id) toast.warning(avisoContatoExistente(existente));
    setP(existente);
    return true;
  };

  const buscar = async () => {
    if (verificarDocumento()) return;
    setBusy(true);
    try {
      const r = await buscarCNPJ(p.documento);
      setP((atual) => atual.documento === p.documento && !atual.pf ? preencherReceita(atual, r) : atual);
      toast.success("Dados preenchidos pelo CNPJ");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const salvar = () => {
    const existente = contatoPorDocumento(db.pessoas, p.documento);
    if (existente) {
      toast.warning(avisoContatoExistente(existente));
      onSalvo(existente);
      onClose();
      return;
    }
    if (!p.nome.trim()) {
      toast.error(`Informe o nome do ${tipo}`);
      return;
    }
    const novo: Pessoa = { ...p, id: uid(), tipo, nome: p.nome.trim(), endereco: enderecoPessoa(p) };
    const resultado = gravarContato(novo, true);
    if (resultado.reutilizado) toast.warning(avisoContatoExistente(resultado.pessoa));
    else toast.success(tipo === "fornecedor" ? "Fornecedor cadastrado" : "Cliente cadastrado");
    onSalvo(resultado.pessoa);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={`Cadastrar novo ${tipo}`} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <CamposPessoa p={p} set={set} busy={busy} buscar={buscar} verificarDocumento={verificarDocumento} aplicarCEP={(dados) => setP((atual) => preencherCEP(atual, dados))} />
        {p.id && <p className="text-sm text-warning sm:col-span-2">{avisoContatoExistente(p)}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button className="btn btn-ghost" onClick={onClose}>Cancelar</Button>
          <Button className="btn btn-primary" onClick={salvar}>{p.id ? "Usar cadastro existente" : `Salvar ${tipo}`}</Button>
        </div>
      </div>
    </Modal>
  );
}
