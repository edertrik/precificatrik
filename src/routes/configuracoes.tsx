import { createFileRoute } from "@tanstack/react-router";
import { Check, Trash2, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { themes, normalizeTheme } from "@/lib/themes";
import { Field, PageHeader } from "@/components/kit";
import { DiagnosticoMarkup } from "@/components/diagnostico-markup";
import { ComparativoRateio } from "@/components/comparativo-rateio";
import { buscarCNPJ, percentualCustoFixo, resetDemo, uid, update, useDB, type Empresa } from "@/lib/store";
import { preencherEmpresaCNPJ } from "@/lib/company";

export const Route = createFileRoute("/configuracoes")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Configurações — Gestão Gráfica" },
      { name: "description", content: "Dados da empresa, funcionários, impostos e margem de lucro." },
      { property: "og:title", content: "Configurações — Gestão Gráfica" },
      { property: "og:description", content: "Empresa, funcionários, impostos e margem." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Config,
});

function Config() {
  const db = useDB();
  const e = db.empresa;
  const [busy, setBusy] = useState(false);
  const buscar = async () => {
    setBusy(true);
    try {
      const dados = await buscarCNPJ(e.cnpj);
      update((d) => d.empresa.cnpj === e.cnpj ? { ...d, empresa: preencherEmpresaCNPJ(d.empresa, dados) } : d);
      toast.success("Dados preenchidos pelo CNPJ");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível consultar o CNPJ.");
    } finally { setBusy(false); }
  };
  const custoPercentual = percentualCustoFixo(db);
  const simples = db.impostos.find((i) => i.nome.trim().toLocaleLowerCase("pt-BR") === "simples nacional");
  const setE = (k: keyof Empresa, v: string | number) => update((d) => ({ ...d, empresa: { ...d.empresa, [k]: v } }));
  return (
    <div>
      <PageHeader title="Configurações" sub="Alterações são salvas automaticamente">
        <Button className="btn btn-ghost" onClick={() => confirm("Restaurar dados de demonstração? Isso apaga seus dados.") && (resetDemo(), toast.success("Dados restaurados"))}>Restaurar demonstração</Button>
      </PageHeader>
      <section className="mb-8 border-b pb-6">
        <h2 className="mb-3 font-semibold">Cores do ambiente</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {themes.map((t) => <Button key={t.id} variant="outline" aria-pressed={normalizeTheme(db.tema) === t.id} onClick={() => update((d) => ({ ...d, tema: t.id }))} className={`theme-option theme-swatch-${t.id} h-auto min-w-0 flex-col items-stretch gap-2 p-3 text-left whitespace-normal`}>
            <span className="theme-preview" aria-hidden="true"><span /><span /><span /></span>
            <span className="flex items-center justify-between gap-1"><span>{t.name}</span>{normalizeTheme(db.tema) === t.id && <Check size={14} />}</span>
            <span className="text-xs font-normal text-muted-foreground">{t.description}</span>
          </Button>)}
        </div>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="grid grid-cols-1 content-start gap-3 sm:grid-cols-2">
          <h2 className="font-semibold sm:col-span-2">Empresa</h2>
          <Field label="Razão social" className="sm:col-span-2"><input className="field" value={e.nome} onChange={(x) => setE("nome", x.target.value)} /></Field>
          <Field label="Nome fantasia" className="sm:col-span-2"><input className="field" value={e.nomeFantasia ?? ""} onChange={(x) => setE("nomeFantasia", x.target.value)} /></Field>
          <Field label="CNPJ" className="sm:col-span-2"><div className="flex flex-wrap gap-2"><input aria-label="CNPJ" className="field min-w-0 flex-1" value={e.cnpj} onChange={(x) => setE("cnpj", x.target.value)} /><Button className="btn btn-ghost" disabled={busy} onClick={buscar}><Search size={14} />{busy ? "Buscando..." : "Buscar CNPJ"}</Button></div></Field>
          <Field label="Inscrição estadual"><input className="field" value={e.inscricaoEstadual ?? ""} onChange={(x) => setE("inscricaoEstadual", x.target.value)} /></Field>
          <Field label="Inscrição municipal"><input className="field" value={e.inscricaoMunicipal ?? ""} onChange={(x) => setE("inscricaoMunicipal", x.target.value)} /></Field>
          <Field label="Telefone"><input className="field" type="tel" value={e.telefone} onChange={(x) => setE("telefone", x.target.value)} /></Field>
          <Field label="E-mail"><input className="field" type="email" value={e.email} onChange={(x) => setE("email", x.target.value)} /></Field>
          <Field label="Site"><input className="field" value={e.site ?? ""} onChange={(x) => setE("site", x.target.value)} /></Field>
          <h3 className="mt-3 font-semibold sm:col-span-2">Endereço</h3>
          <Field label="CEP"><input className="field" value={e.cep ?? ""} onChange={(x) => setE("cep", x.target.value)} /></Field>
          <Field label="Logradouro"><input className="field" value={e.logradouro ?? ""} onChange={(x) => setE("logradouro", x.target.value)} /></Field>
          <Field label="Número"><input className="field" value={e.numero ?? ""} onChange={(x) => setE("numero", x.target.value)} /></Field>
          <Field label="Complemento"><input className="field" value={e.complemento ?? ""} onChange={(x) => setE("complemento", x.target.value)} /></Field>
          <Field label="Bairro"><input className="field" value={e.bairro ?? ""} onChange={(x) => setE("bairro", x.target.value)} /></Field>
          <Field label="Cidade"><input className="field" value={e.cidade ?? ""} onChange={(x) => setE("cidade", x.target.value)} /></Field>
          <Field label="UF"><select className="field" value={e.uf ?? ""} onChange={(x) => setE("uf", x.target.value)}><option value="">Selecione...</option>{["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"].map((uf) => <option key={uf}>{uf}</option>)}</select></Field>
          <Field label="Endereço anterior" className="sm:col-span-2"><input className="field" value={e.endereco} onChange={(x) => setE("endereco", x.target.value)} /></Field>
          <Field label="Logo da empresa" className="sm:col-span-2">
            <div className="flex flex-wrap items-center gap-3">
              {e.logo && <img src={e.logo} alt="Logo da empresa" className="h-20 w-32 rounded border bg-card object-contain" />}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="min-w-0 max-w-full text-sm" onChange={(x) => {
                const f = x.target.files?.[0]; if (!f) return;
                if (!["image/png", "image/jpeg", "image/webp"].includes(f.type)) { toast.error("Escolha uma imagem PNG, JPG ou WebP"); return; }
                const r = new FileReader();
                r.onerror = () => toast.error("Não foi possível ler a imagem");
                r.onload = () => {
                  const image = new Image();
                  image.onerror = () => toast.error("Imagem inválida");
                  image.onload = () => {
                    const scale = Math.min(1, 800 / Math.max(image.width, image.height));
                    const canvas = document.createElement("canvas");
                    canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
                    const ctx = canvas.getContext("2d"); if (!ctx) return;
                    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
                    try { setE("logo", canvas.toDataURL("image/png")); } catch { toast.error("Não há espaço para salvar a logo neste navegador"); }
                  };
                  image.src = String(r.result);
                }; r.readAsDataURL(f);
              }} />
              {e.logo && <Button variant="ghost" size="icon" aria-label="Remover logo" onClick={() => setE("logo", "")}><Trash2 /></Button>}
            </div>
          </Field>
        </section>
        <div className="space-y-4">
          <div className="card-glow grid grid-cols-2 gap-3 p-5">
            <h2 className="col-span-2 font-semibold">Precificação</h2>
            <Field label="Margem de lucro (%)"><input className="field" type="number" value={e.margem} onChange={(x) => setE("margem", +x.target.value)} /></Field>
            <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={e.margemSobreVenda ?? false} onChange={(x) => update((d) => ({ ...d, empresa: { ...d.empresa, margemSobreVenda: x.target.checked } }))} />Margem como lucro sobre o preço de venda</label>
            <p className="col-span-2 -mt-2 text-xs text-muted-foreground">{e.margemSobreVenda ? `Ex.: custo R$ 100 com ${e.margem}% → lucro de ${e.margem}% do preço final.` : "Hoje a margem é um acréscimo sobre o custo. Ative para que ela seja o lucro real sobre a venda."}</p>
            <Field label="Comissão dos produtos próprios (%)" className="col-span-2"><input aria-label="Comissão produtos próprios" className="field" type="number" min={0} step="0.1" value={e.comissao ?? 2} onChange={(x) => setE("comissao", Math.max(0, +x.target.value))} /></Field>
            <h3 className="col-span-2 mt-2 text-sm font-semibold">Taxas e impostos (%)</h3>
            {(["Cartão de crédito", "Pix"] as const).map((f) => <Field key={f} label={`Taxa ${f} (%)`}><input aria-label={`Taxa ${f}`} className="field" type="number" min={0} step="0.01" value={e.taxasPagamento?.[f] ?? 0} onChange={(x) => update((d) => ({ ...d, empresa: { ...d.empresa, taxasPagamento: { ...d.empresa.taxasPagamento, [f]: Math.max(0, +x.target.value) } } }))} /></Field>)}
            <Field label="Simples Nacional (%)" className="col-span-2"><input aria-label="Simples Nacional (%)" className="field" type="number" min={0} step="0.01" value={simples?.percentual ?? 0} onChange={(x) => {
              const percentual = Math.max(0, +x.target.value);
              update((d) => ({ ...d, impostos: simples ? d.impostos.map((i) => i.id === simples.id ? { ...i, percentual } : i) : [...d.impostos, { id: uid(), nome: "Simples Nacional", percentual }] }));
            }} /></Field>
            <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={e.custoFixoAutomatico ?? false} onChange={(x) => update((d) => ({ ...d, empresa: { ...d.empresa, custoFixoAutomatico: x.target.checked } }))} />Somar despesas fixas do Financeiro</label>
            <Field label="Custo fixo mensal (R$)"><input className="field" type="number" min={0} step="0.01" readOnly={e.custoFixoAutomatico} value={e.custoFixoMensal} onChange={(x) => setE("custoFixoMensal", Math.max(0, +x.target.value))} /></Field>
            <Field label="Faturamento previsto mensal (R$)"><input className="field" type="number" min={0} step="0.01" value={e.faturamentoPrevistoMensal ?? 0} onChange={(x) => setE("faturamentoPrevistoMensal", Math.max(0, +x.target.value))} /></Field>
            <Field label="Arredondamento do preço sugerido"><select aria-label="Arredondamento do preço sugerido" className="field" value={e.arredondamentoComercial ?? 0} onChange={(x) => setE("arredondamentoComercial", +x.target.value)}><option value={0}>Não arredondar</option><option value={0.1}>Para os 10 centavos mais próximos</option><option value={0.5}>Para os 50 centavos mais próximos</option><option value={1}>Para o real mais próximo</option></select></Field>
            <div className="col-span-2 text-sm text-muted-foreground">Custo fixo sobre as vendas: {(custoPercentual * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%</div>
            {e.custoFixoMensal > 0 && custoPercentual === 0 && <p role="alert" className="col-span-2 text-sm text-destructive">A configuração atual não deixa espaço para custo fixo, impostos, despesas e margem. O detalhamento do item mostrará um alerta e o valor não garantirá a margem.</p>}
            <h3 className="col-span-2 mt-2 text-sm font-semibold">Itens terceirizados (processo Terceiro)</h3>
            <Field label="Margem sobre o custo do terceiro (%)"><input aria-label="Margem terceirizado" className="field" type="number" min={0} step="0.1" value={e.terceiroMargem ?? 30} onChange={(x) => setE("terceiroMargem", Math.max(0, +x.target.value))} /></Field>
            <Field label="Nota fiscal (%)"><input aria-label="Nota fiscal terceirizado" className="field" type="number" min={0} step="0.1" value={e.terceiroNota ?? 10} onChange={(x) => setE("terceiroNota", Math.max(0, +x.target.value))} /></Field>
            <Field label="Comissão (%)"><input aria-label="Comissão terceirizado" className="field" type="number" min={0} step="0.1" value={e.terceiroComissao ?? 2} onChange={(x) => setE("terceiroComissao", Math.max(0, +x.target.value))} /></Field>
            <h3 className="col-span-2 mt-2 text-sm font-semibold">Proteções do preço</h3>
            <Field label="Valor mínimo por item (R$)"><input aria-label="Valor mínimo por item" className="field" type="number" min={0} step="0.01" value={e.precoMinimoItem ?? 0} onChange={(x) => setE("precoMinimoItem", Math.max(0, +x.target.value))} /></Field>
            <div />
            <p className="col-span-2 -mt-2 text-xs text-muted-foreground">Desconto por volume (itens por m²): a partir da área total do item.</p>
            {[0, 1, 2].map((i) => { const f = e.descontosVolume?.[i] ?? { acimaM2: 0, percentual: 0 };
              const set = (k: "acimaM2" | "percentual", v: number) => update((d) => { const l = [...(d.empresa.descontosVolume ?? [])]; while (l.length <= i) l.push({ acimaM2: 0, percentual: 0 }); l[i] = { ...(l[i] ?? f), [k]: Math.max(0, v) }; return { ...d, empresa: { ...d.empresa, descontosVolume: l } }; });
              return <div key={i} className="col-span-2 grid grid-cols-2 gap-3">
                <Field label={`Faixa ${i + 1}: a partir de (m²)`}><input className="field" type="number" min={0} step="0.1" value={f.acimaM2} onChange={(x) => set("acimaM2", +x.target.value)} /></Field>
                <Field label="Desconto (%)"><input className="field" type="number" min={0} max={90} step="0.5" value={f.percentual} onChange={(x) => set("percentual", +x.target.value)} /></Field>
              </div>; })}
            <p className="col-span-2 text-xs text-muted-foreground">Salários, encargos e pró-labore entram no custo fixo do Financeiro; não há cobrança por hora de funcionário.</p>
            <div className="col-span-2"><DiagnosticoMarkup /></div>
            <div className="col-span-2"><ComparativoRateio /></div>
          </div>
        </div>
      </div>
    </div>
  );
}

