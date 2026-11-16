import type { DB } from "@/lib/store";

/**
 * Custos de compra ESTIMADOS (R$, fornecedores de comunicação visual no Sul/SC, 2026).
 * Não são pesquisa oficial: servem de ponto de partida e devem ser conferidos com os fornecedores.
 * Formato: nome -> [preço, medida exibida]. Chapas, lonas, adesivos e tecidos por m².
 */
export const PRECOS_REFERENCIA_SC: Record<string, [number, string]> = {
  "Vinil branco brilho": [9, "m²"], "Vinil branco fosco": [9.5, "m²"], "Vinil transparente": [10, "m²"], "Vinil transparente imprimível": [12, "m²"],
  "Vinil blackout": [13, "m²"], "Vinil promocional": [7.5, "m²"], "Vinil monomérico": [11, "m²"], "Vinil polimérico": [22, "m²"], "Vinil cast": [45, "m²"],
  "Vinil automotivo": [38, "m²"], "Vinil jateado": [18, "m²"], "Vinil eletrostático": [25, "m²"], "Vinil perfurado": [28, "m²"], "Vinil refletivo": [55, "m²"],
  "Vinil holográfico": [35, "m²"], "Vinil metalizado": [30, "m²"], "Vinil dourado": [30, "m²"], "Vinil prata": [30, "m²"], "Vinil fluorescente": [28, "m²"],
  "Vinil para piso": [32, "m²"], "Vinil antiderrapante": [40, "m²"], "Vinil removível": [14, "m²"], "Vinil permanente": [11, "m²"],
  "Adesivo dupla face": [35, "m²"], "Adesivo para laminação": [9, "m²"], "Adesivo para recorte eletrônico": [12, "m²"], "Adesivo térmico": [45, "m²"],
  "Lona 220g": [6, "m²"], "Lona 280g": [7, "m²"], "Lona 340g": [8, "m²"], "Lona 380g": [9, "m²"], "Lona 440g": [10.5, "m²"], "Lona 510g": [13, "m²"],
  "Lona blackout": [16, "m²"], "Lona frontlight": [10.5, "m²"], "Lona backlight": [17, "m²"], "Lona fosca": [11, "m²"], "Lona brilho": [10.5, "m²"],
  "Lona translúcida": [15, "m²"], "Lona para banner": [10, "m²"], "Lona para painel": [11, "m²"], "Lona reforçada": [15, "m²"],
  "PVC expandido 1 mm": [22, "m²"], "PVC expandido 2 mm": [32, "m²"], "PVC expandido 3 mm": [42, "m²"], "PVC expandido 5 mm": [65, "m²"], "PVC expandido 10 mm": [125, "m²"],
  "PS 1 mm": [26, "m²"], "PS 2 mm": [45, "m²"], "PS 3 mm": [65, "m²"], "PS 5 mm": [105, "m²"], "ACM 3 mm": [85, "m²"], "ACM 4 mm": [105, "m²"],
  "Acrílico 2 mm": [95, "m²"], "Acrílico 3 mm": [135, "m²"], "Acrílico 4 mm": [180, "m²"], "Acrílico 5 mm": [225, "m²"], "Acrílico 6 mm": [270, "m²"],
  "Policarbonato": [120, "m²"], "PETG": [110, "m²"], "MDF": [45, "m²"], "Compensado": [40, "m²"], "Chapa galvanizada": [75, "m²"], "Chapa de alumínio": [130, "m²"],
  "Chapa de aço": [90, "m²"], "Chapa de PVC rígido": [70, "m²"], "Chapa de poliestireno": [45, "m²"],
  "Papel sulfite 75g": [0.1, "folha A4"], "Papel sulfite 90g": [0.14, "folha A4"], "Papel offset 120g": [0.45, "folha A3"], "Papel offset 150g": [0.55, "folha A3"],
  "Papel offset 180g": [0.7, "folha A3"], "Papel offset 240g": [0.95, "folha A3"], "Papel couchê brilho 90g": [0.35, "folha A3"], "Papel couchê brilho 115g": [0.42, "folha A3"],
  "Papel couchê brilho 150g": [0.55, "folha A3"], "Papel couchê brilho 170g": [0.62, "folha A3"], "Papel couchê brilho 250g": [0.9, "folha A3"], "Papel couchê brilho 300g": [1.1, "folha A3"],
  "Papel couchê fosco 115g": [0.45, "folha A3"], "Papel couchê fosco 150g": [0.58, "folha A3"], "Papel couchê fosco 250g": [0.95, "folha A3"], "Papel couchê fosco 300g": [1.15, "folha A3"],
  "Papel fotográfico": [1.2, "folha A4"], "Papel adesivo": [0.9, "folha A4"], "Papel kraft": [0.6, "folha A3"], "Papel cartão": [0.8, "folha A3"], "Papel duplex": [0.85, "folha A3"],
  "Papel triplex": [1, "folha A3"], "Papel vegetal": [1.3, "folha A3"], "Papel sintético": [3.5, "folha A3"], "Papel térmico": [6, "rolo"],
  "Tecido poliéster": [14, "m²"], "Tecido sublimático": [16, "m²"], "Tecido Oxford": [15, "m²"], "Tecido canvas": [38, "m²"], "Tecido backlight": [45, "m²"],
  "Tecido tensionado": [35, "m²"], "Lona tecido": [25, "m²"], "Malha para bandeira": [12, "m²"], "Helanca": [16, "m²"], "TNT": [3, "m²"], "Algodão para personalização": [25, "m²"],
  "Tinta eco-solvente": [130, "L"], "Tinta solvente": [95, "L"], "Tinta UV": [480, "L"], "Tinta sublimática": [120, "L"], "Tinta pigmentada": [150, "L"], "Tinta corante": [70, "L"],
  "Tinta preta": [130, "L"], "Tinta ciano": [130, "L"], "Tinta magenta": [130, "L"], "Tinta amarela": [130, "L"], "Tinta branca": [550, "L"], "Verniz UV": [450, "L"],
  "Líquido de limpeza": [90, "L"], "Solução de manutenção": [110, "L"], "Cartucho de tinta": [180, "un"], "Cabeça de impressão": [3500, "un"], "Papel de limpeza": [25, "pacote"], "Fita de impressão": [45, "un"],
  "Madeira para banner": [3, "m"], "Ponteira plástica": [0.4, "un"], "Ilhós plástico": [0.08, "un"], "Ilhós metálico": [0.15, "un"], "Cordão": [0.5, "m"], "Corda": [1, "m"],
  "Tubo de alumínio": [25, "m"], "Perfil de alumínio": [35, "m"], "Perfil de PVC": [12, "m"], "Fita dupla face": [12, "rolo"], "Fita banana": [35, "rolo"], "Fita VHB": [65, "rolo"],
  "Fita crepe": [8, "rolo"], "Fita de transferência": [6, "m²"], "Fita de aplicação": [6, "m²"], "Cola de contato": [45, "L"], "Cola instantânea": [8, "un"], "Silicone": [25, "tubo"],
  "Rebite": [0.15, "un"], "Parafuso": [0.2, "un"], "Bucha": [0.1, "un"], "Cantoneira": [1.5, "un"], "Abraçadeira": [0.2, "un"], "Espuma dupla face": [40, "rolo"],
  "Laminação adesiva": [8, "m²"], "Verniz de proteção": [90, "L"],
  "Caneca de cerâmica": [7.5, "un"], "Caneca de polímero": [5, "un"], "Squeeze": [6, "un"], "Copo acrílico": [4, "un"], "Copo plástico": [1.5, "un"], "Chaveiro": [1.8, "un"],
  "Botton": [0.6, "un"], "Imã": [0.4, "un"], "Camiseta": [16, "un"], "Ecobag": [7, "un"], "Mouse pad": [4, "un"], "Azulejo": [3.5, "un"], "Garrafa": [12, "un"], "Bloco para personalização": [5, "un"],
  "Álcool isopropílico": [35, "L"], "Estopa": [18, "kg"], "Pano de limpeza": [3, "un"], "Luvas": [0.5, "par"], "Máscara": [0.5, "un"], "Papel toalha": [8, "pacote"],
  "Lâmina de estilete": [1, "un"], "Lâmina de plotter": [25, "un"], "Espátula": [8, "un"], "Sacos para embalagem": [0.3, "un"], "Filme stretch": [35, "rolo"],
  "Papelão": [3, "un"], "Plástico bolha": [2.5, "m²"], "Etiquetas de identificação": [0.05, "un"], "Materiais de proteção": [5, "un"],
};

const norm = (s: string) => s.trim().toLowerCase();
const tabela = new Map(Object.entries(PRECOS_REFERENCIA_SC).map(([k, v]) => [norm(k), v]));

/** Preenche só materiais com preço zerado; nunca altera custos já informados. */
export function aplicarPrecosReferencia(db: DB): { db: DB; preenchidos: number } {
  let preenchidos = 0;
  const materiais = db.materiais.map((m) => {
    const ref = tabela.get(norm(m.nome));
    if (!ref || m.preco > 0) return m;
    preenchidos++;
    return { ...m, preco: ref[0], medida: m.medida && m.medida !== "un" && m.medida !== "m²" ? m.medida : ref[1] };
  });
  return { db: { ...db, materiais }, preenchidos };
}
