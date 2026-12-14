import { Ruler } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { consumoLinha } from "@/lib/aproveitamento";
import type { DB, LinhaOrc } from "@/lib/store";

const m2 = (n: number) => `${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m²`;
const m = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} m`;
const pct = (n: number) => `${(n * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

/** Conferência do material realmente gasto na bobina ou chapa; nunca altera o preço. */
export function ConsumoMaterial({ db, l }: { db: DB; l: LinhaOrc }) {
  const itens = consumoLinha(db, l);
  if (!itens.length) return null;
  const alerta = itens.some((i) => i.acimaDoCobrado);
  const principal = itens[0];
  if (!principal) return null;
  const resumo = principal.consumo.tipo === "chapa" && principal.consumo.naoCabe ? "Não cabe na chapa" : `Gasta ${m2(principal.consumo.areaConsumida)}`;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label={`Consumo de material: ${resumo}`} className={`mt-0.5 inline-flex items-center gap-1 text-[11px] underline ${alerta ? "text-destructive font-semibold" : "text-primary"}`}>
          <Ruler size={12} />{resumo}{itens.length > 1 && ` +${itens.length - 1}`}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 text-sm" collisionPadding={12}>
        <h4 className="mb-2 font-semibold">Consumo real de material</h4>
        <div className="space-y-3">
          {itens.map((i) => {
            const c = i.consumo;
            return (
              <div key={i.material.id} className="space-y-1">
                <p className="font-medium">{i.material.nome}</p>
                <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-xs">
                  <dt className="text-muted-foreground">{c.tipo === "bobina" ? `Bobina de ${m(c.largura)}` : `Chapa ${m(c.largura)} × ${m(c.altura)}`}</dt>
                  <dd className="text-right">{c.tipo === "bobina" ? `${m(c.metrosLineares)} de rolo${c.emenda ? " · com emenda" : ""}` : c.naoCabe ? "peça maior que a chapa" : `${c.chapas} chapa${c.chapas > 1 ? "s" : ""} · ${c.porChapa} por chapa`}</dd>
                  <dt className="text-muted-foreground">Área das peças</dt><dd className="text-right">{m2(i.areaPecas)}</dd>
                  <dt className="text-muted-foreground">No custo hoje (com perda de {(i.material.perda ?? 0).toLocaleString("pt-BR")}%)</dt><dd className="text-right">{m2(i.areaCobrada)}</dd>
                  {!(c.tipo === "chapa" && c.naoCabe) && <><dt className="text-muted-foreground">Consumo real</dt><dd className="text-right font-semibold">{m2(c.areaConsumida)}</dd>
                  <dt className="text-muted-foreground">{c.tipo === "chapa" ? "Retalho" : "Sobra"}</dt><dd className="text-right">{m2(i.sobra)} ({pct(i.sobraPct)})</dd></>}
                </dl>
                {i.acimaDoCobrado && <p role="alert" className="rounded-md border border-warning/50 bg-warning/10 p-1.5 text-xs">{c.tipo === "chapa" && c.naoCabe ? "A peça não cabe na chapa cadastrada; confira as medidas." : "O consumo real passa do que está no custo. Confira o preço desta linha."}</p>}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Calculado sem espaço entre as peças, testando as duas posições. Só para conferência: o preço não muda.{itens.some((i) => i.consumo.tipo === "chapa") && " O retalho da chapa pode ser reaproveitado."}</p>
      </PopoverContent>
    </Popover>
  );
}
