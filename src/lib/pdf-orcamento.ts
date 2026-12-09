import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { PDFFont, PDFPage } from "pdf-lib";
import { deliverFile } from "./download";
import { companyDetails } from "./company";
import { linhasReais } from "./custos-mensais";
import { brl, dataBR, materiaisLinha, precoUnit, saldoOrc, subtotal, totalOrc, type DB, type Orcamento } from "./store";

const A4 = { w: 595.28, h: 841.89 };
const M = 40;
const CW = A4.w - M * 2;

const INK = rgb(0.11, 0.11, 0.13);
const MUTED = rgb(0.45, 0.45, 0.5);
const LINE = rgb(0.72, 0.72, 0.76);
const FILL = rgb(0.93, 0.93, 0.95);

/** Copia os bytes do PDF para um buffer novo: o Blob do navegador exige um ArrayBuffer comum. */
function pdfBlob(bytes: Uint8Array): Blob {
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  return new Blob([buf], { type: "application/pdf" });
}

/** O PDF só aceita os caracteres da fonte padrão; trocamos travessões, aspas curvas e reticências por equivalentes seguros. */
export function winAnsi(texto: string): string {
  const mapa: Record<string, string> = {
    "\u2013": "-", "\u2014": "-", "\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"',
    "\u2026": "...", "\u2022": "-", "\u2192": "->", "\u2190": "<-", "\u00a0": " ",
  };
  return texto.replace(/[\u2000-\u206f\u00a0]/g, (c) => mapa[c] ?? "-").replace(/[^\u0000-\u00ff]/g, "");
}

function wrap(texto: string, font: PDFFont, size: number, max: number): string[] {
  const out: string[] = [];
  for (const par of texto.split("\n")) {
    let linha = "";
    for (const palavra of par.split(/\s+/).filter(Boolean)) {
      const teste = linha ? `${linha} ${palavra}` : palavra;
      if (font.widthOfTextAtSize(teste, size) > max && linha) { out.push(linha); linha = palavra; }
      else linha = teste;
    }
    out.push(linha);
  }
  return out.length ? out : [""];
}

/** Quebra respeitando um primeiro mais curto (o espaço que o rótulo em negrito já ocupou). */
function wrapMixed(texto: string, firstMax: number, restMax: number, font: PDFFont, size: number): string[] {
  const out: string[] = [];
  let linha = "";
  let max = firstMax;
  for (const palavra of texto.split(/\s+/).filter(Boolean)) {
    const teste = linha ? `${linha} ${palavra}` : palavra;
    if (font.widthOfTextAtSize(teste, size) > max && linha) { out.push(linha); linha = palavra; max = restMax; }
    else linha = teste;
  }
  if (linha) out.push(linha);
  return out.length ? out : [""];
}

type Fonts = { r: PDFFont; b: PDFFont; i: PDFFont };
type Ctx = { doc: PDFDocument; page: PDFPage; y: number; f: Fonts; numero: string };

function novoCabecalho(ctx: Ctx) {
  ctx.page = ctx.doc.addPage([A4.w, A4.h]);
  ctx.y = A4.h - M;
  ctx.page.drawText(winAnsi(`Orçamento #${ctx.numero}`), { x: M, y: A4.h - M + 8, size: 8, font: ctx.f.i, color: MUTED });
}

function precisa(ctx: Ctx, h: number) {
  if (ctx.y - h < M) novoCabecalho(ctx);
}

function linha(ctx: Ctx, texto: string, o: { size?: number; bold?: boolean; italic?: boolean; color?: ReturnType<typeof rgb>; x?: number; right?: number; max?: number; gap?: number } = {}) {
  const size = o.size ?? 9;
  const font = o.bold ? ctx.f.b : o.italic ? ctx.f.i : ctx.f.r;
  const t = winAnsi(texto);
  ctx.y -= o.gap ?? size * 1.35;
  if (!t) return;
  const x = o.right !== undefined ? o.right - font.widthOfTextAtSize(t, size) : (o.x ?? M);
  ctx.page.drawText(t, { x, y: ctx.y, size, font, color: o.color ?? INK });
}

type CellLine = { text: string; bold?: boolean; size?: number; color?: ReturnType<typeof rgb> };
type Cell = { align?: "right"; lines: CellLine[] };
type Col = { title: string; w: number; align?: "right" };

function alturaCelula(celula: Cell): number {
  return celula.lines.reduce((s, l) => s + (l.size ?? 9) * 1.25, 0) + 8;
}

function tabela(ctx: Ctx, cols: Col[], rows: Cell[][]) {
  const cabecalho = () => {
    const h = 15;
    precisa(ctx, h + 24);
    ctx.page.drawRectangle({ x: M, y: ctx.y - h, width: CW, height: h, color: FILL });
    let x = M;
    for (const c of cols) {
      const t = winAnsi(c.title);
      const bx = c.align === "right" ? x + c.w - 5 - ctx.f.b.widthOfTextAtSize(t, 8) : x + 5;
      ctx.page.drawText(t, { x: bx, y: ctx.y - h + 5, size: 8, font: ctx.f.b, color: INK });
      x += c.w;
    }
    ctx.y -= h;
  };
  cabecalho();
  for (const linha of rows) {
    const h = Math.max(...linha.map(alturaCelula));
    if (ctx.y - h < M) { novoCabecalho(ctx); cabecalho(); }
    let x = M;
    linha.forEach((celula, i) => {
      const c = cols[i] ?? { title: "", w: 0 };
      let ty = ctx.y - 6;
      for (const l of celula.lines) {
        const size = l.size ?? 9;
        const font = l.bold ? ctx.f.b : ctx.f.r;
        const t = winAnsi(l.text);
        if (t) {
          const bx = celula.align === "right" || c.align === "right" ? x + c.w - 5 - font.widthOfTextAtSize(t, size) : x + 5;
          ctx.page.drawText(t, { x: bx, y: ty - size * 0.8, size, font, color: l.color ?? INK });
        }
        ty -= size * 1.25;
      }
      x += c.w;
    });
    ctx.y -= h;
    ctx.page.drawLine({ start: { x: M, y: ctx.y }, end: { x: M + CW, y: ctx.y }, thickness: 0.5, color: LINE });
  }
}

function textoCelula(texto: string, font: PDFFont, size: number, max: number, bold = false): CellLine[] {
  return wrap(texto, font, size, max).map((t) => ({ text: t, bold, size }));
}

/** Cartão com dois campos por linha, rótulo em negrito e valor ao lado. */
function cartao(ctx: Ctx, esquerda: { label: string; valor: string }[], direita: { label: string; valor: string }[]) {
  const colW = CW / 2 - 14;
  const medir = (itens: { label: string; valor: string }[]) =>
    itens.reduce((s, it) => s + wrapMixed(winAnsi(it.valor), colW - ctx.f.b.widthOfTextAtSize(winAnsi(it.label) + " ", 9), colW, ctx.f.r, 9).length, 0);
  const linhas = Math.max(medir(esquerda), medir(direita));
  const h = linhas * 11.7 + 16;
  precisa(ctx, h + 10);
  const topo = ctx.y;
  ctx.page.drawRectangle({ x: M, y: topo - h, width: CW, height: h, color: FILL });
  const desenhar = (itens: { label: string; valor: string }[], x: number) => {
    let y = topo - 14;
    for (const it of itens) {
      const label = winAnsi(it.label);
      const lw = ctx.f.b.widthOfTextAtSize(`${label} `, 9);
      const partes = wrapMixed(winAnsi(it.valor), colW - lw, colW, ctx.f.r, 9);
      partes.forEach((p, i) => {
        if (i === 0 && label) ctx.page.drawText(label, { x, y, size: 9, font: ctx.f.b, color: INK });
        if (p) ctx.page.drawText(p, { x: i === 0 ? x + lw : x, y, size: 9, font: ctx.f.r, color: INK });
        y -= 11.7;
      });
    }
  };
  desenhar(esquerda, M + 10);
  desenhar(direita, M + CW / 2 + 4);
  ctx.y = topo - h - 12;
}

async function imagemDoDoc(doc: PDFDocument, src?: string) {
  if (!src) return null;
  try {
    if (src.startsWith("data:")) {
      const [meta, b64] = src.split(",");
      const bin = atob(b64 ?? "");
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      if (/png/i.test(meta ?? "")) return await doc.embedPng(bytes);
      if (/jpe?g/i.test(meta ?? "")) return await doc.embedJpg(bytes);
      return await pngDeCanvas(src, doc);
    }
    const buf = new Uint8Array(await (await fetch(src)).arrayBuffer());
    if (buf[0] === 0x89 && buf[1] === 0x50) return await doc.embedPng(buf);
    if (buf[0] === 0xff && buf[1] === 0xd8) return await doc.embedJpg(buf);
    return await pngDeCanvas(src, doc);
  } catch {
    return null;
  }
}

async function pngDeCanvas(src: string, doc: PDFDocument) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = src;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.naturalWidth || 320;
  c.height = img.naturalHeight || 160;
  const g = c.getContext("2d");
  if (!g) return null;
  g.drawImage(img, 0, 0);
  const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b ?? new Blob()), "image/png"));
  return await doc.embedPng(new Uint8Array(await blob.arrayBuffer()));
}

export function nomePdfOrcamento(orc: Orcamento, cliente?: string): string {
  const base = `Orcamento-${orc.numero}${cliente ? `-${cliente}` : ""}`;
  return `${base.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "")}.pdf`;
}

/** Monta o PDF do orçamento. Com `interno`, traz preço fixo, preço real e margem real — nunca enviar ao cliente. */
export async function gerarPdfOrcamento(db: DB, orc: Orcamento, opts: { interno?: boolean } = {}): Promise<Blob> {
  const doc = await PDFDocument.create();
  const f: Fonts = {
    r: await doc.embedFont(StandardFonts.Helvetica),
    b: await doc.embedFont(StandardFonts.HelveticaBold),
    i: await doc.embedFont(StandardFonts.HelveticaOblique),
  };
  const ctx: Ctx = { doc, page: doc.addPage([A4.w, A4.h]), y: A4.h - M, f, numero: String(orc.numero) };
  const e = companyDetails(db.empresa);
  const cliente = db.pessoas.find((p) => p.id === orc.clienteId);
  const nome = (rows: { id: string; nome: string }[], id: string) => rows.find((r) => r.id === id)?.nome ?? "—";

  if (opts.interno) {
    const reais = linhasReais(db, orc);
    const total = reais.reduce((s, r) => s + r.total, 0);
    linha(ctx, "Uso interno — não enviar ao cliente", { size: 14, bold: true });
    linha(ctx, db.empresa.nome, { size: 10, color: MUTED });
    linha(ctx, `Orçamento #${orc.numero} · ${dataBR(orc.data)} · ${cliente?.nome ?? "Sem cliente"}`, { size: 9, color: MUTED });
    ctx.y -= 6;
    ctx.page.drawLine({ start: { x: M, y: ctx.y }, end: { x: M + CW, y: ctx.y }, thickness: 1, color: INK });
    ctx.y -= 10;
    const wDesc = 233;
    tabela(ctx, [
      { title: "Item", w: 26 }, { title: "Qtd.", w: 34 }, { title: "Descrição", w: wDesc },
      { title: "Preço fixo", w: 72, align: "right" }, { title: "Preço real", w: 72, align: "right" }, { title: "Margem real", w: 78, align: "right" },
    ], orc.linhas.map((l, i) => {
      const r = reais[i] ?? { fixo: 0, preco: 0, total: 0, margem: null };
      const desc = [nome(db.produtos, l.produtoId), materiaisLinha(l).map((m) => nome(db.materiais, m)).join(" + ")].filter((t) => t.trim() && t !== "—").join(" · ");
      return [
        { lines: [{ text: String(i + 1) }] },
        { lines: [{ text: String(l.quant) }] },
        { lines: textoCelula(desc, f.r, 9, wDesc - 10) },
        { lines: [{ text: brl(r.fixo) }] },
        { lines: [{ text: brl(r.preco) }] },
        { lines: [{ text: r.margem === null ? "-" : `${r.margem.toLocaleString("pt-BR")}%` }] },
      ];
    }));
    ctx.y -= 6;
    linha(ctx, `Total pelos preços reais (sem entrega): ${brl(total)}`, { size: 11, bold: true });
    linha(ctx, `Margem real calculada com os custos lançados em Custos mensais para ${orc.data.slice(5, 7)}/${orc.data.slice(0, 4)}. "-" significa mês sem faturamento lançado.`, { size: 8, italic: true, color: MUTED });
    return pdfBlob(await doc.save());
  }

  // ---- Cabeçalho com logo e dados da empresa ----
  const topo = ctx.y;
  const logo = await imagemDoDoc(doc, e.logo);
  let xTexto = M;
  if (logo) {
    const escala = Math.min(110 / logo.width, 78 / logo.height, 1);
    const lw = logo.width * escala;
    const lh = logo.height * escala;
    ctx.page.drawImage(logo, { x: M, y: topo - lh, width: lw, height: lh });
    xTexto = M + lw + 14;
  }
  const larguraTexto = A4.w - M - xTexto - 120;
  let y = topo;
  const cab = (t: string, bold = false, size = 9, color = INK) => {
    const partes = wrap(t, bold ? f.b : f.r, size, larguraTexto);
    for (const p of partes) {
      y -= size * 1.3;
      if (p) ctx.page.drawText(winAnsi(p), { x: xTexto, y, size, font: bold ? f.b : f.r, color });
    }
  };
  cab(e.nome, true, 12);
  if (e.nomeFantasia) cab(e.nomeFantasia, false, 9, MUTED);
  const empresa = db.empresa;
  const endereco = [empresa.logradouro, empresa.numero, empresa.complemento, empresa.bairro].filter(Boolean).join(", ");
  const cidade = [empresa.cidade, empresa.uf].filter(Boolean).join(" - ");
  if (endereco) cab(endereco);
  if (empresa.cep || cidade) cab([empresa.cep ? `CEP ${empresa.cep}` : "", cidade].filter(Boolean).join(" "));
  const registros = e.registros.map((r) => r.replace("Inscrição estadual:", "IE:").replace("Inscrição municipal:", "IM:")).join(" · ");
  if (registros) cab(registros);
  if (empresa.telefone) cab(`Fone: ${empresa.telefone}`);
  if (empresa.site || empresa.email) cab([empresa.site, empresa.email].filter(Boolean).join("  "));
  ctx.page.drawText(winAnsi(`Orçamento #${orc.numero}`), { x: A4.w - M - f.b.widthOfTextAtSize(winAnsi(`Orçamento #${orc.numero}`), 12), y: topo - 12, size: 12, font: f.b, color: INK });
  ctx.page.drawText(winAnsi(dataBR(orc.data)), { x: A4.w - M - f.r.widthOfTextAtSize(winAnsi(dataBR(orc.data)), 9), y: topo - 26, size: 9, font: f.r, color: MUTED });
  ctx.y = Math.min(y, topo - 40) - 10;
  ctx.page.drawLine({ start: { x: M, y: ctx.y }, end: { x: M + CW, y: ctx.y }, thickness: 1.2, color: INK });
  ctx.y -= 14;

  // ---- Cliente ----
  if (cliente) {
    const endCliente = [cliente.logradouro, cliente.numero, cliente.complemento].filter(Boolean).join(", ");
    const cidadeCliente = [cliente.cidade, cliente.uf].filter(Boolean).join(" - ");
    cartao(ctx, [
      { label: cliente.pf ? "Nome:" : "Razão Social:", valor: cliente.nome },
      ...(cliente.documento ? [{ label: cliente.pf ? "CPF:" : "CNPJ:", valor: cliente.documento }] : []),
      { label: "End:", valor: endCliente || cliente.endereco || "—" },
      ...(cliente.cep ? [{ label: "CEP:", valor: cliente.cep }] : []),
      ...(cliente.telefone ? [{ label: "Telefone:", valor: cliente.telefone }] : []),
      ...(cliente.email ? [{ label: "E-mail:", valor: cliente.email }] : []),
    ], [
      ...(cliente.nomeFantasia ? [{ label: "Nome Fantasia:", valor: cliente.nomeFantasia }] : []),
      ...(cliente.bairro ? [{ label: "Bairro:", valor: cliente.bairro }] : []),
      ...(cidadeCliente ? [{ label: "Cidade:", valor: cidadeCliente }] : []),
      ...(cliente.contato ? [{ label: "Contato:", valor: cliente.contato }] : []),
    ]);
  }

  // ---- Descrição do serviço ----
  if (orc.descricao) {
    precisa(ctx, 40);
    linha(ctx, "Descrição do serviço", { size: 10, bold: true });
    ctx.y -= 2;
    for (const p of wrap(orc.descricao, f.r, 9, CW)) linha(ctx, p, { size: 9, gap: 11.7 });
    ctx.y -= 8;
  }

  // ---- Itens ----
  const wDesc = 233;
  const cols: Col[] = [
    { title: "Item", w: 26 }, { title: "Qtd.", w: 34 }, { title: "Descrição", w: wDesc },
    { title: "Dimensões (m)", w: 70 }, { title: "Unitário", w: 72, align: "right" }, { title: "Subtotal", w: 80, align: "right" },
  ];
  const forma = orc.pagamento?.forma;
  tabela(ctx, cols, orc.linhas.map((l, i) => {
    const partes = [
      { t: nome(db.produtos, l.produtoId), bold: true },
      { t: materiaisLinha(l).map((m) => nome(db.materiais, m)).join(" + ") },
      { t: nome(db.processos, l.processoId) },
      { t: l.acabamentoIds.map((a) => nome(db.acabamentos, a)).join(", ") },
    ].filter((x) => x.t.trim() && x.t !== "—");
    const desc: CellLine[] = partes.flatMap((x) => textoCelula(x.t, x.bold ? f.b : f.r, 9, wDesc - 10, !!x.bold));
    return [
      { lines: [{ text: String(i + 1) }] },
      { lines: [{ text: String(l.quant) }] },
      { lines: desc },
      { lines: [{ text: `${l.altura} × ${l.largura}` }] },
      { lines: [{ text: brl(precoUnit(db, l, forma)) }] },
      { lines: [{ text: brl(subtotal(db, l, forma)) }] },
    ];
  }));

  // ---- Extras e total ----
  ctx.y -= 10;
  const pag = orc.pagamento;
  if (orc.criacao) linha(ctx, `Criação de arte: ${brl(orc.criacao)}`, { size: 9 });
  if (orc.entrega?.tipo) linha(ctx, `Entrega: ${orc.entrega.tipo}${orc.entrega.valor ? ` - ${brl(orc.entrega.valor)}` : ""}`, { size: 9 });
  if (pag?.forma) linha(ctx, `Forma de pagamento: ${pag.forma}${pag.forma === "Boleto parcelado" && pag.parcelas ? ` em ${pag.parcelas}x` : ""}`, { size: 9 });
  ctx.y -= 6;
  precisa(ctx, 26);
  linha(ctx, `Total: ${brl(totalOrc(db, orc))}`, { size: 13, bold: true, right: A4.w - M, gap: 18 });
  if (pag?.entrada) linha(ctx, `Entrada: ${brl(pag.entrada)} · Saldo a pagar: ${brl(saldoOrc(db, orc))}`, { size: 9, right: A4.w - M });

  // ---- Assinatura ----
  ctx.y -= 26;
  precisa(ctx, 60);
  linha(ctx, "Aprovação do orçamento", { size: 9, bold: true });
  ctx.y -= 24;
  ctx.page.drawLine({ start: { x: M, y: ctx.y }, end: { x: M + CW, y: ctx.y }, thickness: 0.6, color: LINE });
  ctx.y -= 10;
  linha(ctx, "Nome e assinatura do responsável · Data: ____/____/________", { size: 8, italic: true, color: MUTED });

  // ---- Layouts anexados aos itens (somente no documento do cliente) ----
  const layouts = orc.linhas.map((l, i) => ({ l, item: i + 1 })).filter(({ l }) => !!l.layout);
  if (layouts.length) {
    novoCabecalho(ctx);
    linha(ctx, "Layouts dos itens", { size: 14, bold: true });
    linha(ctx, "Imagens de referência para visualização e aprovação.", { size: 9, color: MUTED });
    ctx.y -= 10;
    for (const { l, item } of layouts) {
      const imagem = await imagemDoDoc(doc, l.layout);
      const produto = nome(db.produtos, l.produtoId);
      if (!imagem) {
        precisa(ctx, 24);
        linha(ctx, `Item ${item} · ${produto}: imagem não disponível`, { size: 9, color: MUTED });
        ctx.y -= 10;
        continue;
      }
      const escala = Math.min(CW / imagem.width, 320 / imagem.height);
      const largura = imagem.width * escala;
      const altura = imagem.height * escala;
      precisa(ctx, altura + 46);
      linha(ctx, `Item ${item} · ${produto}`, { size: 10, bold: true, gap: 14 });
      ctx.y -= 4;
      ctx.page.drawImage(imagem, { x: M + (CW - largura) / 2, y: ctx.y - altura, width: largura, height: altura });
      ctx.y -= altura + 22;
    }
  }

  return pdfBlob(await doc.save());
}

/** Gera o PDF e entrega no aparelho do usuário (download no computador, compartilhamento no celular). */
export async function baixarPdfOrcamento(db: DB, orc: Orcamento, opts: { interno?: boolean } = {}) {
  const blob = await gerarPdfOrcamento(db, orc, opts);
  await deliverFile(blob, nomePdfOrcamento(orc, db.pessoas.find((p) => p.id === orc.clienteId)?.nome));
}
