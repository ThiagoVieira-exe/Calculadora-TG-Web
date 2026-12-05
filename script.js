// ==========================================================================
// CONFIGURAÇÕES DE PREÇOS, TAXAS E REGRAS DE NEGÓCIO - TG GRÁFICA
// ==========================================================================
const CONFIG = {
  // Taxas fixas e margens
  taxaContabilidade: 2.5,
  taxaFixaDireta: 2.0,
  margemDiretaMultiplicador: 1.15,

  // Tipos de impressão / papéis (preço por folha)
  tiposImpressao: [
    { id: "glossy-frente", nome: "Glossy - Apenas Frente", preco: 0.6 },
    { id: "glossy-frente-verso", nome: "Glossy - Frente e Verso", preco: 0.9 },
    { id: "etiquetas-frente-verso", nome: "Etiquetas - Frente e Verso", preco: 0.7 },
    { id: "offset-180g-frente", nome: "Offset 180g - Apenas Frente", preco: 0.3 },
    { id: "offset-180g-frente-verso", nome: "Offset 180g - Frente e Verso", preco: 0.45 },
    { id: "folhetos-a6-120g-frente", nome: "Folhetos A6 120g - Apenas Frente", preco: 0.07 },
    { id: "offset-240g-frente", nome: "Offset 240g - Apenas Frente", preco: 0.4 },
    { id: "offset-240g-frente-verso", nome: "Offset 240g - Frente e Verso", preco: 0.6 },
  ],

  // Tipos de laminação (preço por folha)
  laminacoes: [
    { id: "sem-laminacao", nome: "Sem Laminação", preco: 0.0, padrao: true },
    { id: "brilho-frente", nome: "Brilho - Apenas Frente", preco: 0.15 },
    { id: "brilho-frente-verso", nome: "Brilho - Frente e Verso", preco: 0.3 },
    { id: "holografico-frente", nome: "Holográfico - Apenas Frente", preco: 0.25 },
    { id: "holografico-frente-verso", nome: "Holográfico - Frente e Verso", preco: 0.5 },
  ],

  // Custos extras por tipo de trabalho
  calcularExtra: function (tipoTrabalho, custoFolha) {
    if (tipoTrabalho === "corte-refile") {
      return custoFolha <= 0.6 ? 3.0 : 4.0;
    }
    if (tipoTrabalho === "folhetos") {
      return 1.0;
    }
    return 0;
  },

  // Tabela de taxas Shopee (comissão + taxa fixa por faixa de preço)
  obterTaxasShopee: function (preco) {
    if (preco <= 79.99) {
      return { percentual: 0.2, taxaFixa: 4.5 };
    }
    if (preco <= 99.99) {
      return { percentual: 0.14, taxaFixa: 16.0 };
    }
    if (preco <= 199.99) {
      return { percentual: 0.14, taxaFixa: 20.0 };
    }
    return { percentual: 0.14, taxaFixa: 26.0 };
  },
};

// ==========================================================================
// FORMATAÇÃO E UTILITÁRIOS
// ==========================================================================
function formatarMoeda(valor) {
  return valor.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// ==========================================================================
// VALIDAÇÃO DE ENTRADAS
// ==========================================================================
function lerEValidarEntradas() {
  const inputQuantFolhas = document.getElementById("quant-folhas");
  const inputCustoAdicional = document.getElementById("custo-adicional");

  const quantFolhaTexto = inputQuantFolhas ? inputQuantFolhas.value.trim() : "";
  const custoAdicionalTexto = inputCustoAdicional ? inputCustoAdicional.value.trim() : "";

  const quantFolha = quantFolhaTexto === "" ? 0 : Number(quantFolhaTexto);
  const custoAdicional = custoAdicionalTexto === "" ? 0 : Number(custoAdicionalTexto);

  if (quantFolhaTexto !== "" && (Number.isNaN(quantFolha) || quantFolha < 0)) {
    return {
      valido: false,
      mensagemErro: "A quantidade de folhas não pode ser negativa.",
      campoFoco: inputQuantFolhas,
    };
  }

  if (custoAdicionalTexto !== "" && (Number.isNaN(custoAdicional) || custoAdicional < 0)) {
    return {
      valido: false,
      mensagemErro: "O valor adicional não pode ser negativo.",
      campoFoco: inputCustoAdicional,
    };
  }

  const temFolhas = quantFolha > 0;
  const temAdicional = custoAdicional > 0;

  if (!temFolhas && !temAdicional) {
    const mensagemErro =
      quantFolhaTexto !== "" || custoAdicionalTexto !== ""
        ? "Informe uma quantidade de folhas ou um valor adicional maior que zero."
        : "Informe a quantidade de folhas ou o valor adicional para calcular.";

    return {
      valido: false,
      mensagemErro,
      campoFoco: inputQuantFolhas,
    };
  }

  return {
    valido: true,
    quantFolha,
    custoAdicional,
    temFolhas,
    temAdicional,
  };
}

function atualizarEstadoCamposFolhas(somenteAdicional) {
  const idsCamposFolhas = ["trabalhos", "select-box-precos", "laminacao"];
  idsCamposFolhas.forEach((id) => {
    const campo = document.getElementById(id);
    if (campo && campo.classList) {
      campo.classList.toggle("campo-ignorado", somenteAdicional);
    }
  });
}

// ==========================================================================
// LÓGICA PRINCIPAL DE CÁLCULO
// ==========================================================================
function calcular() {
  const selectTrabalho = document.getElementById("select-options");
  const selectMultiplicador = document.getElementById("select-options-multiplicador");
  const selectPreco = document.getElementById("select-precos");
  const selectLaminacao = document.getElementById("select-laminacao");

  const vendaDireta = document.getElementById("venda-direta");
  const vendaShopee = document.getElementById("venda-shopee");
  const mensagemValidacao = document.getElementById("mensagem-validacao");

  const validacao = lerEValidarEntradas();

  if (!validacao.valido) {
    atualizarEstadoCamposFolhas(false);
    if (vendaDireta) vendaDireta.textContent = "0,00";
    if (vendaShopee) vendaShopee.textContent = "0,00";

    if (mensagemValidacao) {
      mensagemValidacao.textContent = validacao.mensagemErro;
      mensagemValidacao.style.display = "block";
    }
    return;
  }

  // Limpa mensagens de aviso
  if (mensagemValidacao) {
    mensagemValidacao.textContent = "";
    mensagemValidacao.style.display = "none";
  }

  const { quantFolha, custoAdicional, temFolhas } = validacao;
  atualizarEstadoCamposFolhas(!temFolhas);
  const multiplicador = Number(selectMultiplicador ? selectMultiplicador.value : 3);

  // Regras relacionadas diretamente à quantidade de folhas só se aplicam quando há folhas
  let base = 0;
  let valorAdicional = custoAdicional;

  if (temFolhas) {
    const tipoTrabalho = selectTrabalho ? selectTrabalho.value : "corte-personalizado";
    const custoFolha = Number(selectPreco ? selectPreco.value : 0);
    const custoLaminacao = Number(selectLaminacao ? selectLaminacao.value : 0);

    // 1. Custos extras por tipo de trabalho
    const extra = CONFIG.calcularExtra(tipoTrabalho, custoFolha);

    // 2. Custo de produção
    const custoBase = (custoFolha + custoLaminacao) * quantFolha + extra;

    // 3. Multiplicador da gráfica
    base = custoBase * multiplicador;
  } else {
    // Sem folhas, o multiplicador da gráfica incide sobre o valor adicional
    valorAdicional = custoAdicional * multiplicador;
  }

  // 4. Venda Direta / Site
  const calculoDireta =
    (base + CONFIG.taxaFixaDireta + valorAdicional + CONFIG.taxaContabilidade) *
    CONFIG.margemDiretaMultiplicador;

  // 5. Venda Shopee (Ponto fixo / convergência das faixas de comissão)
  const custoTotal = base + valorAdicional + CONFIG.taxaContabilidade;
  let precoShopee = custoTotal;

  for (let i = 0; i < 20; i++) {
    const taxas = CONFIG.obterTaxasShopee(precoShopee);
    precoShopee = (custoTotal + taxas.taxaFixa) / (1 - taxas.percentual);
  }

  // 6. Arredondamento para cima em inteiros
  const precoDiretaFinal = Math.ceil(calculoDireta);
  const precoShopeeFinal = Math.ceil(precoShopee);

  // 7. Atualização no DOM
  if (vendaDireta) vendaDireta.textContent = formatarMoeda(precoDiretaFinal);
  if (vendaShopee) vendaShopee.textContent = formatarMoeda(precoShopeeFinal);
}

// ==========================================================================
// FUNÇÕES DOS BOTÕES (LIMPAR E COPIAR)
// ==========================================================================
function limparCampos() {
  const selectTrabalho = document.getElementById("select-options");
  const selectMultiplicador = document.getElementById("select-options-multiplicador");
  const selectPreco = document.getElementById("select-precos");
  const selectLaminacao = document.getElementById("select-laminacao");
  const inputQuantFolhas = document.getElementById("quant-folhas");
  const inputCustoAdicional = document.getElementById("custo-adicional");
  const mensagemValidacao = document.getElementById("mensagem-validacao");

  if (selectTrabalho) selectTrabalho.selectedIndex = 0;
  if (selectMultiplicador) selectMultiplicador.value = "3";
  if (selectPreco) selectPreco.selectedIndex = 0;
  if (selectLaminacao) selectLaminacao.value = "0";
  if (inputQuantFolhas) inputQuantFolhas.value = "";
  if (inputCustoAdicional) inputCustoAdicional.value = "";

  if (mensagemValidacao) {
    mensagemValidacao.textContent = "";
    mensagemValidacao.style.display = "none";
  }

  calcular();

  if (inputQuantFolhas) {
    inputQuantFolhas.focus();
  }
}

function copiarOrcamento() {
  const mensagemValidacao = document.getElementById("mensagem-validacao");
  const validacao = lerEValidarEntradas();

  // Validação: precisa ter folhas ou valor adicional válidos para copiar
  if (!validacao.valido) {
    if (mensagemValidacao) {
      mensagemValidacao.textContent = validacao.mensagemErro;
      mensagemValidacao.style.display = "block";
    }
    if (validacao.campoFoco) validacao.campoFoco.focus();
    return;
  }

  const selectTrabalho = document.getElementById("select-options");
  const selectPreco = document.getElementById("select-precos");
  const selectLaminacao = document.getElementById("select-laminacao");
  const vendaDireta = document.getElementById("venda-direta");
  const vendaShopee = document.getElementById("venda-shopee");

  const valorSite = vendaDireta ? vendaDireta.textContent : "0,00";
  const valorShopee = vendaShopee ? vendaShopee.textContent : "0,00";

  const linhasOrcamento = ["Orçamento TG Gráfica:"];

  if (validacao.temFolhas) {
    const trabalho = selectTrabalho ? selectTrabalho.options[selectTrabalho.selectedIndex].text : "";
    const papel = selectPreco ? selectPreco.options[selectPreco.selectedIndex].text : "";
    const laminacao = selectLaminacao ? selectLaminacao.options[selectLaminacao.selectedIndex].text : "";

    linhasOrcamento.push(
      `Trabalho: ${trabalho}`,
      `Papel: ${papel}`,
      `Laminação: ${laminacao}`
    );
  }

  linhasOrcamento.push(`Valor Site: R$ ${valorSite} | Shopee: R$ ${valorShopee}`);
  const textoOrcamento = linhasOrcamento.join("\n");

  const btnCopiar = document.getElementById("btn-copiar");

  const feedbackSucesso = () => {
    if (btnCopiar) {
      const textoOriginal = btnCopiar.textContent;
      btnCopiar.textContent = "Copiado! ✓";
      btnCopiar.classList.add("btn-copiado");

      setTimeout(() => {
        btnCopiar.textContent = textoOriginal;
        btnCopiar.classList.remove("btn-copiado");
      }, 2000);
    }
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard
      .writeText(textoOrcamento)
      .then(feedbackSucesso)
      .catch(() => {
        copiarFallback(textoOrcamento);
        feedbackSucesso();
      });
  } else {
    copiarFallback(textoOrcamento);
    feedbackSucesso();
  }
}

function copiarFallback(texto) {
  const textarea = document.createElement("textarea");
  textarea.value = texto;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}

// ==========================================================================
// INICIALIZAÇÃO DINÂMICA E EVENTOS
// ==========================================================================
function popularSelects() {
  const selectPrecos = document.getElementById("select-precos");
  const selectLaminacao = document.getElementById("select-laminacao");

  if (selectPrecos && CONFIG.tiposImpressao.length) {
    const valorAtual = selectPrecos.value;
    selectPrecos.innerHTML = CONFIG.tiposImpressao
      .map((item) => `<option value="${item.preco}">${item.nome}</option>`)
      .join("");
    if (valorAtual) {
      selectPrecos.value = valorAtual;
    }
  }

  if (selectLaminacao && CONFIG.laminacoes.length) {
    const valorAtual = selectLaminacao.value;
    selectLaminacao.innerHTML = CONFIG.laminacoes
      .map(
        (item) =>
          `<option value="${item.preco}" ${item.padrao ? "selected" : ""}>${item.nome}</option>`
      )
      .join("");
    if (valorAtual) {
      selectLaminacao.value = valorAtual;
    }
  }
}

function registrarEventos() {
  const elementos = [
    "select-options",
    "select-options-multiplicador",
    "select-precos",
    "select-laminacao",
    "quant-folhas",
    "custo-adicional",
  ];

  elementos.forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", calcular);
      el.addEventListener("change", calcular);
    }
  });

  // Atualiza ano no rodapé
  const spanAno = document.getElementById("ano-atual");
  if (spanAno) {
    spanAno.textContent = new Date().getFullYear();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  popularSelects();
  registrarEventos();
  calcular();
});
