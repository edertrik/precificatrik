<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Financeiro shares payment-date totals (legacy: due/order date); due dates track unpaid bills to avoid cross-month omissions.
- Contact forms use contatos.ts normalized document/save guards to reuse records across types without duplication.
- Bill edits use editarConta in financeiro.ts; paid installments stay immutable and only unpaid balances/recurrences change, to preserve payment history.
- All CNPJ forms use the same server-side public lookup with bounded requests and a fallback provider; preserve fields absent from registry data because browser restrictions and service outages must not erase saved contact details.
- Editable quote subtotals convert to the existing manual base price using quantity and area; round manual totals only after multiplication to avoid losing cents.
- Quote multi-select lists use portalled Popover content with viewport collision handling; why: table overflow must never clip material or finish options.
- Inline supplier creation reuses the contact form with an explicit person type; hide the bill modal without resetting its state and select the returned supplier ID to preserve the unfinished bill.
- App data lives in a browser-local store (src/lib/store.ts) for v1; why: no login requested yet, move to Lovable Cloud when multi-device/users are needed.
- Company identity and theme preferences use the existing local store with optional additive fields; why: preserve existing browser data without introducing account requirements.
- Budget PDFs render through a dedicated print-only document and shared company-details formatter; why: editable controls and interface themes must not clip or obscure printed business details.
- Theme palettes are semantic CSS token overrides applied after hydration; why: keep every screen consistent without server/browser markup mismatches.
- Online quote approval publishes a price snapshot to the backend under an unguessable token (/aprovar/$token); why: quotes stay browser-local but customers need a shared, tamper-free view and one-time decision.
- Sale-based variable expenses (empresa.despesasVariaveis, never materials) are a price deduction alongside taxes and fixed-cost allocation.
- Fixed-expense totals are derived in the local store when automatic costing is enabled, independently of bill installments and payment status; pricing allocates this total as a revenue percentage using the monthly sales forecast, preserving legacy manual costing until enabled.
- Monthly profit figures are derived (custosDoMes) from approved quotes, Financeiro bills and configured taxes, never typed; why: one source of truth, no duplicate entry screen.
- Quote profitability (src/lib/rentabilidade.ts) is screen-only and never changes prices or the PDF; sale-based margin is an opt-in empresa flag so existing prices stay unchanged.
- Approved quote lines store an immutable cost/price snapshot (LinhaOrc.congelado); changes go through a new revision copy; why: catalog cost updates must never reprice approved quotes.
- Internal PDF/WhatsApp (real price + real margin) are separate from the customer PDF/WhatsApp; why: margin must never reach the customer.
- "Terceiro" lines: material-only cost, regraTerceiro price, no fixed/Simples allocation; why: made outside.
- Process price is the sole direct process cost; stored stage times and hourly rates never enter custoLinha; why: avoid charging labour twice.
- Initialize catalog updates once before hydration completes; after the spreadsheet migration, never refill the old starter catalog. Excel imports preserve IDs, blank prices and unmatched items and use row order; why: price edits and future additions must survive reloads.
- Version product-list cleanup independently of other catalog migrations; why: replacing products must preserve material, finish and process records and retained product IDs.
- No hourly labour: salaries sit in fixed-cost allocation (semHoraVersao migration); tax/card-fee fixed expenses are excluded; why: avoid double/under-counting.
- Process prices live in Itens > Processos; fixed-cost allocation is derived only from Financeiro fixed expenses; why: one source of truth avoids duplicated cost entry.
- Installation selected as delivery uses the existing entrega.valor charge with an installation-specific input label; why: preserve saved quotes and include the service once in totals and customer documents.

- Apply bulk process/material initialization through a versioned local migration, leaving subsequent edits intact; why: existing browser records need the requested baseline without overwriting future adjustments.
- Pass quote payment method into shared price helpers, print, snapshots and freezing; why: credit pricing must agree across customer and internal views.
- Fixed-expense template: init once on hydration, explicit reapply in Financeiro by normalized name, preserving installments/flags/ledgers; why: no invented debts or overwritten edits.
- Financeiro projects recurring fixed invoices for the selected month and persists each paid occurrence with its payment date in the existing installments; existing invoices take priority, undated templates require explicit scheduling, and payment never changes pricing costs. Keep cash-flow tabs separate from the derived monthly profit view to avoid duplicate entry screens.
- Quote options link to products only: materials, processes and finishes each filter by their own `produtos` list (category fallback when empty); why: chained material→process→finish links were confusing to maintain.
- CRM leads live in the local store (DB.leads) with fixed stages ETAPAS_CRM; why: same browser-local v1 as the rest of the app.
- Order progress (rascunho→enviado→aprovado→produção→pronto→entregue→finalizado) is derived from status, producaoEm, avisadoEm, entregueEm and pago in src/components/etapas-pedido.tsx; why: one shared stepper for Orçamentos and Pedidos, payment stays its own column.

- Pronto notices: src/lib/aviso-pronto.ts.
- Painel break-even subtracts approved quotes' direct cost; why: real margins.
- Bill fixed/variable = ContaPagar.tipo ?? centro everywhere; centro only shapes recurrence; why: reclassify without rebuilding installments.
- Quote line margin dots (analiseLinha in rentabilidade.ts) are screen-only warnings comparing estimated line margin with the configured target; why: flag wrong costs without changing prices.
