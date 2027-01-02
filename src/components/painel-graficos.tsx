import { Bar, BarChart, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { brl } from "@/lib/store";
import type { PontoEvolucao, PontoTicketMedio } from "@/lib/painel";

const valorCompacto = (valor: number) => valor >= 1000
  ? `R$ ${(valor / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`
  : `R$ ${valor.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`;

export function EvolucaoFinanceira({ dados }: { dados: PontoEvolucao[] }) {
  return (
    <div className="h-72 w-full" aria-label="Gráfico de evolução de faturamento, recebimentos e pagamentos">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={dados} margin={{ top: 12, right: 8, left: -8, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="rotulo" axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} dy={8} />
          <YAxis axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickFormatter={valorCompacto} width={74} />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.45 }}
            contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", color: "var(--popover-foreground)", boxShadow: "var(--glow)" }}
            labelStyle={{ color: "var(--popover-foreground)", fontWeight: 700, marginBottom: 6 }}
            formatter={(value, nome) => [brl(Number(value)), nome]}
          />
          <Bar name="Recebido" dataKey="recebido" fill="var(--success)" radius={[4, 4, 0, 0]} maxBarSize={24} />
          <Bar name="Pago" dataKey="pago" fill="var(--warning)" radius={[4, 4, 0, 0]} maxBarSize={24} />
          <Line name="Faturamento" type="monotone" dataKey="faturamento" stroke="var(--primary)" strokeWidth={2.5} dot={{ fill: "var(--primary)", strokeWidth: 0, r: 3 }} activeDot={{ r: 5 }} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}


export function TicketMedioMensal({ dados, personalizado = false }: { dados: PontoTicketMedio[]; personalizado?: boolean }) {
  return (
    <div className="h-72 w-full min-w-[680px]" role="img" aria-label={personalizado ? "Gráfico do ticket médio no período selecionado" : "Gráfico do ticket médio de janeiro a dezembro"}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dados} margin={{ top: 12, right: 8, left: -8, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="rotulo" axisLine={false} tickLine={false} interval={0} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} dy={8} />
          <YAxis axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickFormatter={valorCompacto} width={74} />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.45 }}
            content={({ active, payload }) => {
              const ponto = payload?.[0]?.payload as PontoTicketMedio | undefined;
              if (!active || !ponto) return null;
              return (
                <div className="rounded-lg border bg-popover px-3 py-2 text-popover-foreground shadow-lg">
                  <p className="text-xs font-bold">{ponto.nome}</p>
                  <p className="mt-1 text-sm font-semibold">Ticket médio: {brl(ponto.ticketMedio)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{ponto.pedidos} {ponto.pedidos === 1 ? "pedido aprovado" : "pedidos aprovados"} · {brl(ponto.faturamento)}</p>
                </div>
              );
            }}
          />
          <Bar name="Ticket médio" dataKey="ticketMedio" fill="var(--primary)" radius={[5, 5, 0, 0]} maxBarSize={44} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
