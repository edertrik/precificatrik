# Google Search Console
- [x] Confirmar a conta conectada e obter a etiqueta de verificação do domínio principal.
- [x] Preparar e validar na prévia a etiqueta e o sitemap com as páginas pública e de contato.
- [ ] Publicar a etiqueta e o sitemap: aguardando aprovação de publicação.
- [ ] Corrigir o DNS externo do domínio principal, concluir a verificação e enviar o sitemap.

# Melhorias das configurações
## Conferência da precificação personalizada
- [x] Verificar laminação pela área informada, sem tabela de tamanhos nem alteração automática de preços cadastrados.
- [x] Corrigir referência da bolinha conforme a fórmula escolhida e sinalizar faturamento previsto ausente.
- [x] Testar cálculos e conferir avisos na tela.
## Terceirizado entregue pronto
- [x] Excluir acabamento e mão de obra internos do custo terceirizado; preservar aprovados e conferir preço e margem na tela.
- [x] Aplicar comissão de 2% aos produtos próprios e terceirizados, sem duplicar nos custos variáveis, e verificar cálculos e persistência.
## Layout de etapas e filtros dos pedidos
- [x] Uniformizar ícones sem visto sobreposto em Orçamentos e Pedidos, preservando tamanho e cores.
- [x] Substituir a seleção de pagamentos por botões A receber, Pagos e Todos e verificar nas telas.
## Sinalização de entrega e cobrança
- [x] Entrega não paga amarela, cobrança pendente vermelha e pagamento verde, persistidos e verificados.
- [x] Chave PIX CNPJ abaixo da forma de pagamento na cobrança, com fallback informado.
- [x] Corrigir e verificar consulta por CNPJ nos cadastros de clientes, fornecedores e empresa.
- [x] Completar identidade e endereço da empresa, preservando dados existentes.
- [x] Incluir identidade, logo e dados completos no PDF de orçamento.
- [x] Oferecer oito temas persistentes, incluindo noturno.
- [x] Testar configurações, temas e impressão em computador e celular.
# Orçamento online
- [x] Descrição do serviço gerada por IA no orçamento.
- [x] Página para o cliente aprovar/recusar com data registrada.

# Centros de despesas
- [x] Separar despesas fixas e variáveis com valor mensal recorrente.
- [x] Sincronizar custo mensal e ratear nos preços pelo faturamento previsto.
- [x] Testar cálculos e lançamento completo nas telas.

# Custos mensais reais
- [x] Criar lançamentos por mês com custos fixos, variáveis, impostos e faturamento reais.
- [x] Calcular lucro e margem restante sem alterar os preços dos orçamentos.
- [x] Verificar cálculos, persistência e uso da tela.
- [x] Somar custos fixos e variáveis do mês e comparar o impacto por item e orçamento, sem duplicar custos já incluídos.

# Melhorias da planilha
- [x] Margem opcional sobre o preço de venda.
- [x] Taxas por forma de pagamento e comissão.
- [x] Lucro estimado por orçamento, só na tela.
- [x] Alertas mensais: fixas acima do faturamento, abaixo do ponto de equilíbrio, margem negativa.
- [x] Preço real por item e margem real na tela de custos, sem alterar preços fixos.

# Cliente no orçamento
- [x] Buscar cliente pelo nome e cadastrar novo direto no orçamento quando não existe.
- [x] Testar cadastro, seleção e persistência.

## Integridade de preços
- [x] Orçamento aprovado congela preços (mudança de custo não altera)
- [ ] Composição de custos própria por produto/linha
- [ ] Sem duplicidade de funcionário, máquina e despesas fixas
- [x] Catálogo inicial (desativado) + campos de cadastro e ativar/desativar
- [x] Corrigir catálogo completo por categoria, preservar custos e exibir todos os cadastros.
- [x] Manter somente os 21 produtos solicitados com ícones próprios, preservando os demais cadastros.
- [x] Planilha TRIK-B: depreciação de equipamentos, valor da hora automático, novas despesas fixas

# Uso das telas
- [x] Popups só fecham por Salvar, Cancelar ou x de fechar; clicar fora mantém a caixa aberta.

# Custos por processo unificado em Itens
- [x] Remover a tela separada de Custos por processo do menu e do endereço.
- [x] Editar minutos por etapa, valor da hora, equipamentos e folha dentro da aba Processos de Itens.
- [x] Testar edição dos minutos na aba e ausência da tela no menu.

# Criação de arte no orçamento
- [x] Campo "Criação de arte (R$)" na parte de baixo, junto de entrega e forma de pagamento.
- [x] Valor soma no total, sai no PDF, no WhatsApp, no link de aprovação e no lucro estimado.

# Ajustes de precificação
- [x] Apenas preço do processo, inicializar todos em R$ 20 e aplicar 3% de perda nos materiais.
- [x] Taxa exclusiva no crédito no preço sugerido e nos demonstrativos.
- [x] Verificar cálculo e salvamento e explicar diferença do banner vendido a R$ 240.

# Modelo de despesas fixas
- [x] Salvar e cadastrar as 26 despesas informadas, preservando outras contas e lançamentos mensais.
- [x] Permitir reaplicar o modelo no Financeiro sem criar parcelas fictícias.
- [x] Verificar valores, aplicação única e persistência nas telas.

# Financeiro por mês
- [x] Separar Despesas e Receitas; colunas fixas e variáveis sem classificação repetida.
- [x] Repetir contas fixas mensalmente com vencimento configurado, preservando faturas antigas.
- [x] Registrar data de pagamento por fatura e recebimento, filtrando pelo mês.
- [x] Testar recorrência, meses, pagamento e persistência nas telas.

# Fornecedor na conta a pagar
- [x] Cadastrar fornecedor ao lado da seleção, mantendo a conta preenchida e selecionando o novo cadastro.
- [x] Verificar cadastro e salvamento em despesas fixas e variáveis.

# Atualização da lista por Excel
- [x] Aplicar nomes, sequência e valores da nova planilha sem excluir cadastros ou alterar aprovados.
- [x] Aceitar a planilha original e exportar um modelo com quatro abas para futuras atualizações.
- [x] Conferir atualização de preços, novos itens, ordem e persistência.

# PDF e lista de orçamentos
- [x] Formatar cabeçalho do PDF com logo, empresa, número/data e quadro do cliente em duas colunas.
- [x] Abrir o orçamento para edição ao clicar no nome do cliente na lista.
- [x] Incluir as imagens de layout no PDF baixado pelo cliente, identificadas por item e sem dados internos.

# Numeração dos orçamentos
- [x] Numerar os orçamentos existentes e os próximos em sequência a partir de 2601, preservando seus dados e vínculos.

# Parcelas variáveis
- [x] Permitir uma data de vencimento independente para cada parcela e verificar o lançamento.

# Edição de despesas
- [x] Editar contas fixas e variáveis preservando pagamentos; verificar valores, datas e persistência.

# Totais do Financeiro
- [x] Conferir e corrigir totais pagos e recebidos por data de pagamento nas abas e no calendário, incluindo pagamentos de contas vencidas em outro mês.

# Documentos únicos nos contatos
- [x] Impedir CPF/CNPJ repetidos e carregar o cadastro existente em Clientes, Orçamentos e Financeiro; testar criação, edição e reutilização.

# Painel gerencial
- [x] Acrescentar datas inicial e final livres, filtrar os indicadores e gráficos pelo intervalo e testar na tela.
- [x] Criar filtros por dia, semana, mês, trimestre e ano com navegação entre períodos.
- [x] Reunir indicadores de vendas, pedidos, recebimentos e contas em aberto usando as datas corretas.
- [x] Adicionar evolução financeira, composição de despesas, funil comercial e central de vencimentos.
- [x] Testar cálculos, navegação, leitura responsiva e persistência dos dados existentes.
- [x] Exibir gráfico de ticket médio mensal de janeiro a dezembro, valor do mês de referência e média geral anual.

# Cadastros
- [x] Cliente e fornecedor novos gravados com letras maiúsculas por padrão (nome, contato, endereço, observações); e-mail e telefones intactos.

# Precificação e saúde real
- [x] Confirmar Simples Nacional em 8,5% sem apagar outros impostos cadastrados.
- [x] Criar termômetro mensal com margem real, prejuízo vermelho, lucro a partir de 1% verde e vendas necessárias para equilíbrio.
- [x] Alertar quando as deduções e a margem configurada tornarem o preço inviável, sem aplicar cálculo alternativo silencioso.
- [x] Mostrar o rateio de custo fixo também em reais no detalhamento do preço.
- [x] Comparar o rateio atual com simulações por pedido e pontos de produção, sem alterar preços.
- [x] Manter produtos próprios sem comissão; preservar somente a comissão especial dos terceirizados.
- [x] Oferecer arredondamento comercial opcional, preservando e exibindo o valor original.

# Aproveitamento seguro da planilha
- [x] Registrar recebimentos parciais com data e forma, preservando entradas antigas sem inventar datas.
- [x] Usar o mesmo histórico no Painel e Calendário; manter preços, telas e saúde financeira existentes.
- [x] Mostrar histórico e saldo no pedido, sem duplicar tabela no Financeiro; testar meses diferentes e persistência.

# Fluxo de caixa no Financeiro
- [x] Acrescentar resumo anual/mensal e formas de pagamento, sem alterar precificação nem repetir contas a receber.
- [x] Lançar dinheiro e importar CSV do banco/InfinitePay com prévia, antiduplicação e conciliação com registros existentes.
- [x] Conferir os dois extratos enviados e transferências; não publicar dados bancários no código.
- [x] Testar cálculos, importação e persistência na tela.
- [x] Classificar todos os Pix da InfinitePay ao titular como retiradas, conforme confirmação do usuário.

# Referência visual do fluxo de caixa
- [x] Adaptar cartões, gráfico, resumo mensal e detalhamento por fonte/forma ao HTML enviado, sem importar totais fixos nem repetir contas a receber.
- [x] Conferir na tela e testar o fluxo preservado.

# Captura do fluxo de caixa
- [x] Aplicar Ano todo/meses, resultado em destaque, recebido/pago/a receber e formas por período sem copiar valores.
- [x] Conferir seleção e totais na tela, computador e celular.

# Dinheiro recebido por mês
- [x] Registrar os totais informados de janeiro a novembro de 2026 sem criar datas ou pagamentos fictícios.
- [x] Somar os totais às entradas em dinheiro sem duplicar recebimentos datados e calcular dezembro pelo sistema.
- [x] Testar valores, persistência e apresentação no fluxo de caixa.

# Segurança das dependências
- [x] Atualizar brace-expansion, js-yaml, seroval, zod, ws e source-map-js pelas versões compatíveis e conferir o lockfile.
- [x] Executar os 291 testes e conferir a exportação de Excel na tela.
- [ ] Resolver glob, uuid e unzipper do exceljs: aguardam uma versão do exceljs com faixas compatíveis com as correções; a versão publicada 4.4.0 mantém faixas antigas.

# Ideias da calculadora Maleta da Gráfica
- [x] Conferir no orçamento o consumo real de bobina e chapa (formato no cadastro do material), só na tela, sem mudar preços.
- [ ] Comparar a oferta do cliente com o lucro estimado: aguarda escolha do usuário.
- [ ] Documentos de produção (ordem de serviço, aprovação de arte, recibo do sinal): aguarda escolha do usuário.

# Catálogo comercial de comunicação visual
- [x] Criar página com os produtos ativos de comunicação visual, sem custos, margens ou preços de mercado.
- [x] Gerar PDF com identidade e contatos da empresa, sem prometer prazos ou serviços não confirmados.
- [x] Testar seleção dos produtos, geração do PDF e uso no computador e no celular.

## Editar pedido aprovado
- [x] Travar pedidos aprovados (novos e já existentes) e mostrar o botão Editar.
- [x] Ao salvar a edição, manter a data original e registrar "Alterado em" com a data do dia; itens não mexidos mantêm valor e custo aprovados.
- [x] Testar regra e tela.

## Alerta de edição aprovada — Project monitoring
- [x] Preservar o resultado salvo nos botões Link de aprovação e Avisar cliente e conferir os demais botões de saída.
- [x] Testar data de alteração e custos congelados; resolver o alerta confirmado.

## Segurança dos alertas selecionados
- [x] Revogar compartilhamento autorizado antes da exclusão local, sem excluir se a revogação falhar.
- [x] Testar revogação, ausência de chave e falhas; atualizar somente os dois alertas selecionados.
