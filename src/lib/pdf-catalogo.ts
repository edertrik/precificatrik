import { PDFDocument, StandardFonts, rgb, type PDFImage, type PDFFont, type PDFPage } from "pdf-lib";
import { produtosCatalogo, nomePdfCatalogo, type ItemCatalogo } from "@/lib/catalogo-comercial";
import { companyDetails } from "@/lib/company";
import { deliverFile } from "@/lib/download";
import { winAnsi } from "@/lib/pdf-orcamento";
import type { DB } from "@/lib/store";

const A4 = { w: 595.28, h: 841.89 };
const M = 42;
const CW = A4.w - M * 2;
const INK = rgb(0.11, 0.14, 0.18);
const MUTED = rgb(0.39, 0.43, 0.48);
const NAVY = rgb(0.075, 0.12, 0.19);
const ACCENT = rgb(0.08, 0.55, 0.82);
const LIGHT = rgb(0.91, 0.96, 0.98);
const WHITE = rgb(1, 1, 1);
const BORDER = rgb(0.82, 0.85, 0.88);

type Fonts = { r: PDFFont; b: PDFFont };
type Ctx = { doc: PDFDocument; page: PDFPage; y: number; f: Fonts; logo: PDFImage | null; empresa: ReturnType<typeof companyDetails> };

function wrap(texto: string, font: PDFFont, size: number, max: number): string[] {
  const out: string[] = [];
  let linha = "";
  for (const palavra of winAnsi(texto).split(/\s+/).filter(Boolean)) {
    const teste = linha ? `${linha} ${palavra}` : palavra;
    if (font.widthOfTextAtSize(teste, size) > max && linha) { out.push(linha); linha = palavra; }
    else linha = teste;
  }
  if (linha) out.push(linha);
  return out.length ? out : [""];
}

function limitar(linhas: string[], maximo: number, font: PDFFont, size: number, largura: number): string[] {
  if (linhas.length <= maximo) return linhas;
  const cortadas = linhas.slice(0, maximo);
  const ultima = cortadas.length - 1;
  let texto = `${cortadas[ultima] ?? ""}...`;
  while (texto.length > 4 && font.widthOfTextAtSize(texto, size) > largura) texto = `${texto.slice(0, -4)}...`;
  cortadas[ultima] = texto;
  return cortadas;
}

function caber(texto: string, font: PDFFont, size: number, max: number): string {
  const seguro = winAnsi(texto);
  if (font.widthOfTextAtSize(seguro, size) <= max) return seguro;
  let curto = seguro;
  while (curto.length > 1 && font.widthOfTextAtSize(`${curto}...`, size) > max) curto = curto.slice(0, -1);
  return `${curto.trimEnd()}...`;
}

async function imagemLogo(doc: PDFDocument, src: string): Promise<PDFImage | null> {
  if (!src) return null;
  try {
    let bytes: Uint8Array;
    if (src.startsWith("data:")) {
      const b64 = src.split(",")[1] ?? "";
      const bin = atob(b64);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } else {
      bytes = new Uint8Array(await (await fetch(src)).arrayBuffer());
    }
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return await doc.embedPng(bytes);
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return await doc.embedJpg(bytes);
  } catch {
    return null;
  }
  return null;
}

function rodape(ctx: Ctx) {
  const contato = ctx.empresa.contatos ? `Peça seu orçamento: ${ctx.empresa.contatos}` : "Peça seu orçamento personalizado.";
  ctx.page.drawLine({ start: { x: M, y: 48 }, end: { x: M + CW, y: 48 }, thickness: 0.6, color: BORDER });
  ctx.page.drawText(caber(contato, ctx.f.r, 8, CW), { x: M, y: 32, size: 8, font: ctx.f.r, color: MUTED });
}

function novaPagina(ctx: Ctx, primeira = false) {
  ctx.page = ctx.doc.addPage([A4.w, A4.h]);
  if (primeira) {
    ctx.page.drawRectangle({ x: 0, y: A4.h - 218, width: A4.w, height: 218, color: NAVY });
    ctx.page.drawRectangle({ x: 0, y: A4.h - 218, width: 8, height: 218, color: ACCENT });
    ctx.page.drawText(winAnsi(ctx.empresa.nomeFantasia || ctx.empresa.nome), { x: M, y: A4.h - 55, size: 12, font: ctx.f.b, color: WHITE });
    ctx.page.drawText("COMUNICAÇÃO VISUAL", { x: M, y: A4.h - 112, size: 27, font: ctx.f.b, color: WHITE });
    ctx.page.drawText("Soluções personalizadas para a sua marca aparecer.", { x: M, y: A4.h - 140, size: 11, font: ctx.f.r, color: rgb(0.82, 0.88, 0.93) });
    ctx.page.drawText("CATÁLOGO DE SERVIÇOS", { x: M, y: A4.h - 184, size: 9, font: ctx.f.b, color: rgb(0.35, 0.78, 0.95) });
    if (ctx.logo) {
      const box = { x: A4.w - M - 104, y: A4.h - 94, w: 104, h: 60 };
      ctx.page.drawRectangle({ x: box.x, y: box.y, width: box.w, height: box.h, color: WHITE });
      const escala = Math.min(92 / ctx.logo.width, 48 / ctx.logo.height);
      const w = ctx.logo.width * escala;
      const h = ctx.logo.height * escala;
      ctx.page.drawImage(ctx.logo, { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, width: w, height: h });
    }
    ctx.y = A4.h - 252;
  } else {
    ctx.page.drawRectangle({ x: 0, y: A4.h - 82, width: A4.w, height: 82, color: NAVY });
    ctx.page.drawRectangle({ x: 0, y: A4.h - 82, width: 7, height: 82, color: ACCENT });
    ctx.page.drawText(caber(ctx.empresa.nomeFantasia || ctx.empresa.nome, ctx.f.b, 12, 280), { x: M, y: A4.h - 49, size: 12, font: ctx.f.b, color: WHITE });
    const titulo = "COMUNICAÇÃO VISUAL";
    ctx.page.drawText(titulo, { x: A4.w - M - ctx.f.b.widthOfTextAtSize(titulo, 10), y: A4.h - 47, size: 10, font: ctx.f.b, color: rgb(0.35, 0.78, 0.95) });
    ctx.y = A4.h - 112;
  }
  rodape(ctx);
}

function texto(ctx: Ctx, valor: string, x: number, y: number, size: number, bold = false, color = INK) {
  ctx.page.drawText(winAnsi(valor), { x, y, size, font: bold ? ctx.f.b : ctx.f.r, color });
}

function layoutItem(ctx: Ctx, item: ItemCatalogo) {
  const largura = (CW - 14) / 2;
  const titulo = limitar(wrap(item.nome, ctx.f.b, 13, largura - 58), 2, ctx.f.b, 13, largura - 58);
  const descricao = limitar(wrap(item.descricao, ctx.f.r, 9, largura - 28), 4, ctx.f.r, 9, largura - 28);
  const h = Math.max(100, 38 + titulo.length * 15 + descricao.length * 12 + 20);
  return { titulo, descricao, h, largura };
}

function desenharItem(ctx: Ctx, item: ItemCatalogo, indice: number, coluna: number, topo: number, layout: ReturnType<typeof layoutItem>) {
  const x = M + coluna * (layout.largura + 14);
  ctx.page.drawRectangle({ x, y: topo - layout.h, width: layout.largura, height: layout.h, color: WHITE, borderColor: BORDER, borderWidth: 0.8 });
  ctx.page.drawRectangle({ x, y: topo - 4, width: layout.largura, height: 4, color: ACCENT });
  texto(ctx, String(indice + 1).padStart(2, "0"), x + 14, topo - 26, 8, true, ACCENT);
  layout.titulo.forEach((linha, i) => texto(ctx, linha, x + 42, topo - 27 - i * 15, 13, true));
  const inicioDescricao = topo - 30 - layout.titulo.length * 15;
  layout.descricao.forEach((linha, i) => texto(ctx, linha, x + 14, inicioDescricao - i * 12, 9, false, MUTED));
  texto(ctx, "Orçamento personalizado", x + 14, topo - layout.h + 14, 8, true, ACCENT);
}

/** Catálogo público: somente nomes, ícones e descrições; nenhum custo, margem ou preço interno. */
export async function gerarPdfCatalogo(db: DB): Promise<Blob> {
  const itens = produtosCatalogo(db);
  const doc = await PDFDocument.create();
  doc.setTitle("Catálogo de comunicação visual");
  doc.setAuthor(db.empresa.nomeFantasia || db.empresa.nome);
  doc.setSubject("Produtos e serviços de comunicação visual");
  const f = { r: await doc.embedFont(StandardFonts.Helvetica), b: await doc.embedFont(StandardFonts.HelveticaBold) };
  const logo = await imagemLogo(doc, db.empresa.logo);
  const ctx: Ctx = { doc, page: doc.addPage([A4.w, A4.h]), y: A4.h, f, logo, empresa: companyDetails(db.empresa) };
  doc.removePage(0);
  novaPagina(ctx, true);

  texto(ctx, "Produtos para divulgar, identificar e destacar o seu negócio.", M, ctx.y, 16, true);
  ctx.y -= 25;
  const introducao = wrap("Escolha o produto e peça um orçamento. Informe as medidas, a quantidade e a sua ideia para receber uma proposta personalizada.", f.r, 10, CW);
  introducao.forEach((linha, i) => texto(ctx, linha, M, ctx.y - i * 14, 10, false, MUTED));
  ctx.y -= introducao.length * 14 + 20;

  let indice = 0;
  while (indice < itens.length) {
    const primeiro = itens[indice];
    if (!primeiro) break;
    const layoutA = layoutItem(ctx, primeiro);
    const segundo = itens[indice + 1];
    const layoutB = segundo ? layoutItem(ctx, segundo) : null;
    const alturaLinha = Math.max(layoutA.h, layoutB?.h ?? 0);
    if (ctx.y - alturaLinha < 66) novaPagina(ctx);
    const topo = ctx.y;
    desenharItem(ctx, primeiro, indice, 0, topo, { ...layoutA, h: alturaLinha });
    if (segundo && layoutB) desenharItem(ctx, segundo, indice + 1, 1, topo, { ...layoutB, h: alturaLinha });
    indice += segundo ? 2 : 1;
    ctx.y -= alturaLinha + 10;
  }

  // Não cria uma página só para o chamado final: o rodapé já mantém o contato visível.
  if (ctx.y >= 158) {
    ctx.y -= 8;
    const topo = ctx.y;
    ctx.page.drawRectangle({ x: M, y: topo - 78, width: CW, height: 78, color: LIGHT });
    texto(ctx, "Peça seu orçamento", M + 16, topo - 27, 14, true, NAVY);
    texto(ctx, "Informe o produto, as medidas e a quantidade desejada.", M + 16, topo - 47, 9, false, MUTED);
    if (ctx.empresa.endereco) texto(ctx, caber(ctx.empresa.endereco, f.r, 8, CW - 32), M + 16, topo - 64, 8, false, MUTED);
  }

  const bytes = await doc.save();
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  return new Blob([buf], { type: "application/pdf" });
}

export async function baixarPdfCatalogo(db: DB) {
  const blob = await gerarPdfCatalogo(db);
  await deliverFile(blob, nomePdfCatalogo(db));
}
