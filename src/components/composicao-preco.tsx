import { AlertTriangle, Info } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { brl, cobraPorM2, composicaoPreco, precoUnit, useDB, type FormaPagamento, type LinhaOrc } from "@/lib/store";

const pct = (n: number) => `${(n * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

/** Mostra de onde vem o preço sugerido da linha e compara com o preço de mercado do produto. */
export function ComposicaoPreco({ linha, forma }: { linha: LinhaOrc; forma?: FormaPagamento | "" }) {
  const db = useDB();
  if (linha.congelado || !linha.produtoId) return null;
  const c = composicaoPreco(db, linha, forma);
  const m2 = cobraPorM2(db, linha);
  const area = m2 ? (linha.altura || 0) * (linha.largura || 0) : 1;
  const mercado = db.produtos.find((p) => p.id === linha.produtoId)?.precoMercado ?? 0;
  const atual = precoUnit(db, linha, forma);
  const mercadoUnit = mercado * area;
  const dif = mercadoUnit > 0 ? atual / mercadoUnit - 1 : null;
  const laminacoes = c.terceiro ? [] : db.acabamentos.filter((a) => linha.acabamentoIds.includes(a.id) && /lamina/i.test(a.nome));
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-primary underline">
          <Info size={12} />Como chegou no preço
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 text-sm" collisionPadding={12}>
        <h4 className="mb-2 font-semibold">Composição (por unidade)</h4>
        {c.inviavel && <p role="alert" className="mb-3 flex gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-2 text-xs text-destructive"><AlertTriangle size={15} className="mt-0.5 shrink-0" />A soma de custo fixo, impostos, despesas e margem não cabe na venda. O valor abaixo é só uma referência e não garante a margem; ajuste as Configurações.</p>}
        <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
          {!c.terceiro && <><dt>Material (com perda)</dt><dd className="text-right">{brl(c.material)}</dd></>}
          {c.terceiro ? <><dt>Serviço contratado do terceiro</dt><dd className="text-right">{brl(c.material)}</dd></> : <></>}
          {!c.terceiro && <><dt>Processo</dt><dd className="text-right">{brl(c.processo)}</dd></>}
          {!c.terceiro && <><dt>Acabamentos</dt><dd className="text-right">{brl(c.acabamento)}</dd></>}
          <dt className="font-semibold">Custo direto</dt><dd className="text-right font-semibold">{brl(c.custo)}</dd>
          {c.terceiro ? <>
            <dt>Nota fiscal (terceirizado)</dt><dd className="text-right">{pct(c.pNota)}</dd>
          </> : <>
            <dt>Custo fixo (salários incluídos)</dt><dd className="text-right">{pct(c.pFixo)} · {brl(c.custoFixoValor)}</dd>
            <dt>Simples Nacional</dt><dd className="text-right">{pct(c.pImposto)}</dd>
          </>}
          {c.pComissao > 0 && <><dt>Comissão</dt><dd className="text-right">{pct(c.pComissao)}</dd></>}
          {c.pVariaveis > 0 && <><dt>Despesas variáveis</dt><dd className="text-right">{pct(c.pVariaveis)}</dd></>}
          {c.pCartao > 0 && <><dt>Taxa do cartão de crédito</dt><dd className="text-right">{pct(c.pCartao)}</dd></>}
          <dt>Margem {c.margemSobreVenda ? "sobre a venda" : "sobre o custo"}</dt><dd className="text-right">{c.margem}%</dd>
          <dt className="font-semibold">Preço calculado</dt><dd className="text-right font-semibold">{brl(c.precoCalculado)}</dd>
          {c.pDesconto > 0 && <><dt>Desconto por volume</dt><dd className="text-right">−{pct(c.pDesconto)}</dd></>}
          {c.minimoAplicado && <><dt>Valor mínimo do item aplicado</dt><dd className="text-right">{brl(c.precoOriginal)}</dd></>}
          {c.arredondamentoAplicado && <><dt>Antes do arredondamento</dt><dd className="text-right">{brl(c.precoOriginal)}</dd></>}
          <dt className="font-semibold">Preço sugerido{c.arredondamentoAplicado ? " arredondado" : ""}</dt><dd className="text-right font-semibold">{brl(c.precoUnit)}</dd>
        </dl>
        {laminacoes.map((a) => <p key={a.id} className="mt-2 text-xs text-muted-foreground">
          {a.nome}: {a.porPedido ? `${brl(a.preco)} por pedido` : a.modo === "m2" ? `${area.toLocaleString("pt-BR", { maximumFractionDigits: 6 })} m² × ${brl(a.preco)}/m² = ${brl(area * a.preco)} por peça` : a.modo === "un" ? `${brl(a.preco)} por peça. Confira a cobrança em Itens: para acompanhar o tamanho da placa, a laminação deve estar cadastrada por m².` : "cobrança percentual sobre o material."}
        </p>)}
        {dif !== null ? (
          <p className="mt-2 rounded-md bg-secondary p-2 text-xs">
            Mercado: {brl(mercado)}{m2 ? "/m²" : "/un."} → {brl(mercadoUnit)}. Seu preço está <b>{pct(Math.abs(dif))} {dif >= 0 ? "acima" : "abaixo"}</b> do mercado.
          </p>
        ) : <p className="mt-2 text-xs text-muted-foreground">Cadastre o preço de mercado no produto (Itens) para comparar.</p>}
      </PopoverContent>
    </Popover>
  );
}
