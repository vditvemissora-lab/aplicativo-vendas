// =========================================================================
// 1. INICIALIZAÇÃO DO FIREBASE E CONFIGURAÇÕES GLOBAIS
// =========================================================================
const firebaseConfig = {
  apiKey: "AIzaSyDCZ_gwhBsgH3fdTIvAE680DwbDKrBhTyY",
  authDomain: "produtos-vargem-do-itacolomi.firebaseapp.com",
  databaseURL: "https://produtos-vargem-do-itacolomi-default-rtdb.firebaseio.com",
  projectId: "produtos-vargem-do-itacolomi",
  storageBucket: "produtos-vargem-do-itacolomi.firebasestorage.app",
  messagingSenderId: "362468014987",
  appId: "1:362468014987:web:e1ca8e2660aa6f92b8d8e",
  measurementId: "G-4LRDMBPW4E"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();

let modoCadastro = false;
let usuarioAtual = null;
let ehMinasGerais = true;
let carrinho = [];
let produtoModalAtual = null;
let qtdModalAtual = 1;
let notaAvaliacaoAtual = 5;
let filtroStatusAtual = "pendente";
let ultimoPedidoGerado = null;

let configLoja = {
  nomeSite: "Produtos Vargem do Itacolomi",
  descSite: "Escolha seus produtos, acompanhe o envio e confirme o recebimento direto por aqui.",
  senhaAdmin: "1234",
  capaUrl: ""
};

let configPixAtual = {
  chave: "31990739972",
  nome: "PRODUTOS VARGEM ITACOLOMI",
  cidade: "MARIANA",
  whatsapp: "5531990739972"
};

const produtosPadrao = [
  {
    id: "prod1",
    nome: "Queijo Minas Artesanal",
    icone: "🧀",
    precoMG: 35.00,
    precoBR: 42.00,
    descricao: "Queijo artesanal curado, produzido diariamente na fazenda em Vargem do Itacolomi."
  },
  {
    id: "prod2",
    nome: "Mel Puro Silvestre (500g)",
    icone: "🍯",
    precoMG: 28.00,
    precoBR: 34.00,
    descricao: "Mel 100% puro colhido na região do Itacolomi, sem adição de açúcares."
  },
  {
    id: "prod3",
    nome: "Ovos Caipiras (Dúzia)",
    icone: "🥚",
    precoMG: 15.00,
    precoBR: 18.00,
    descricao: "Ovos de galinhas criadas soltas com alimentação natural."
  }
];

let listaProdutos = [];
let listaPedidos = [];
let listaAvaliacoes = [];

// =========================================================================
// 2. SINCRONIZAÇÃO EM TEMPO REAL COM O FIREBASE
// =========================================================================
function iniciarListenersFirebase() {
  db.ref("configuracoes/loja").on("value", (snapshot) => {
    const dados = snapshot.val();
    if (dados) {
      configLoja = { ...configLoja, ...dados };
    }
    aplicarConfiguracoesNaTela();
  });

  db.ref("configuracoes/pix").on("value", (snapshot) => {
    const dados = snapshot.val();
    if (dados) {
      configPixAtual = { ...configPixAtual, ...dados };
    }
    if (document.getElementById("cfg-chave-pix")) {
      document.getElementById("cfg-chave-pix").value = configPixAtual.chave || "";
      document.getElementById("cfg-nome-pix").value = configPixAtual.nome || "";
      document.getElementById("cfg-cidade-pix").value = configPixAtual.cidade || "";
      document.getElementById("cfg-whatsapp-vendedor").value = configPixAtual.whatsapp || "";
    }
  });

  db.ref("produtos").on("value", (snapshot) => {
    const dados = snapshot.val();
    if (dados) {
      listaProdutos = Object.keys(dados).map(key => ({ id: key, ...dados[key] }));
    } else {
      produtosPadrao.forEach(p => db.ref("produtos/" + p.id).set(p));
      listaProdutos = [...produtosPadrao];
    }
    renderizarVitrine();
    renderizarProdutosAdmin();
  });

  db.ref("pedidos").on("value", (snapshot) => {
    const dados = snapshot.val();
    listaPedidos = dados ? Object.keys(dados).map(key => ({ numero: key, ...dados[key] })) : [];
    listaPedidos.reverse();
    renderizarPedidosComprador();
    renderizarPedidosVendedor();
  });

  db.ref("avaliacoes").on("value", (snapshot) => {
    const dados = snapshot.val();
    listaAvaliacoes = dados ? Object.keys(dados).map(key => ({ id: key, ...dados[key] })) : [];
    listaAvaliacoes.reverse();
    renderizarAvaliacoesVendedor();
  });
}

function aplicarConfiguracoesNaTela() {
  const titulos = ["titulo-pagina-seo", "login-titulo-loja", "topo-titulo"];
  titulos.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerText = configLoja.nomeSite;
  });

  const descEl = document.getElementById("topo-descricao");
  if (descEl) descEl.innerText = configLoja.descSite;

  if (document.getElementById("conf-nome-site")) {
    document.getElementById("conf-nome-site").value = configLoja.nomeSite;
    document.getElementById("conf-desc-site").value = configLoja.descSite;
  }

  // Aplica foto de capa no Login e na Vitrine
  const temCapa = configLoja.capaUrl && configLoja.capaUrl.trim() !== "";
  const vitrineWrap = document.getElementById("vitrine-capa-wrapper");
  const vitrineImg = document.getElementById("vitrine-capa-img");
  const loginWrap = document.getElementById("login-capa-wrapper");
  const loginImg = document.getElementById("login-capa-img");

  if (temCapa) {
    if (vitrineWrap && vitrineImg) {
      vitrineImg.src = configLoja.capaUrl;
      vitrineWrap.style.display = "block";
    }
    if (loginWrap && loginImg) {
      loginImg.src = configLoja.capaUrl;
      loginWrap.style.display = "block";
    }
  } else {
    if (vitrineWrap) vitrineWrap.style.display = "none";
    if (loginWrap) loginWrap.style.display = "none";
  }
}

// =========================================================================
// 3. SISTEMA DE LOGIN E CONTROLE DE SESSÃO
// =========================================================================
window.addEventListener("DOMContentLoaded", () => {
  iniciarListenersFirebase();
  configurarEventosEditorFoto();
  configurarEventosEditorCapa();

  const sessaoSalva = localStorage.getItem("vdi_usuario_logado");
  if (sessaoSalva) {
    usuarioAtual = JSON.parse(sessaoSalva);
    abrirPainelPorPerfil();
  }
});

function alternarCadastroLogin() {
  modoCadastro = !modoCadastro;
  const grupoNome = document.getElementById("grupo-nome-cadastro");
  const btnSubmit = document.getElementById("btn-submit-login");
  const btnAlternar = document.getElementById("btn-alternar-modo");

  if (modoCadastro) {
    grupoNome.style.display = "block";
    document.getElementById("login-nome").required = true;
    btnSubmit.innerText = "Criar Conta e Entrar";
    btnAlternar.innerText = "Já tem conta? Fazer login";
  } else {
    grupoNome.style.display = "none";
    document.getElementById("login-nome").required = false;
    btnSubmit.innerText = "Entrar";
    btnAlternar.innerText = "Não tem conta? Criar cadastro de comprador";
  }
}

function realizarLogin(event) {
  event.preventDefault();
  const emailInput = document.getElementById("login-email").value.trim();
  const senhaInput = document.getElementById("login-senha").value.trim();
  const nomeInput = document.getElementById("login-nome").value.trim();
  const lembrar = document.getElementById("login-lembrar").checked;

  if (emailInput.toLowerCase() === "admin") {
    if (senhaInput === configLoja.senhaAdmin || senhaInput === "1234") {
      usuarioAtual = {
        nome: "Administrador",
        email: "admin",
        perfil: "vendedor"
      };
    } else {
      alert("Senha do vendedor incorreta!");
      return;
    }
  } else {
    const nomeExibicao = nomeInput || emailInput.split("@")[0];
    usuarioAtual = {
      nome: nomeExibicao,
      email: emailInput.toLowerCase(),
      perfil: "comprador"
    };
  }

  if (lembrar) {
    localStorage.setItem("vdi_usuario_logado", JSON.stringify(usuarioAtual));
  } else {
    localStorage.removeItem("vdi_usuario_logado");
  }

  abrirPainelPorPerfil();
}

function abrirPainelPorPerfil() {
  document.getElementById("tela-login").style.display = "none";
  document.getElementById("barra-usuario").style.display = "block";
  document.getElementById("usuario-logado-nome").innerText = usuarioAtual.nome;

  if (usuarioAtual.perfil === "vendedor") {
    document.getElementById("usuario-logado-perfil").innerText = "Vendedor";
    document.getElementById("area-vendedor").style.display = "block";
    document.getElementById("area-comprador").style.display = "none";
    renderizarPedidosVendedor();
    renderizarProdutosAdmin();
    renderizarAvaliacoesVendedor();
  } else {
    document.getElementById("usuario-logado-perfil").innerText = "Comprador";
    document.getElementById("area-comprador").style.display = "block";
    document.getElementById("area-vendedor").style.display = "none";
    renderizarVitrine();
    renderizarPedidosComprador();
  }
}

function sairDaConta() {
  usuarioAtual = null;
  localStorage.removeItem("vdi_usuario_logado");
  document.getElementById("barra-usuario").style.display = "none";
  document.getElementById("area-comprador").style.display = "none";
  document.getElementById("area-vendedor").style.display = "none";
  document.getElementById("tela-login").style.display = "flex";
}

// =========================================================================
// 4. NAVEGAÇÃO DESLIZANTE ENTRE ABAS (COMPRADOR E VENDEDOR)
// =========================================================================
function reiniciarAnimacaoDeslizante(el) {
  if (!el) return;
  el.classList.remove("animar-aba");
  void el.offsetWidth; // Reinicia a animação CSS suavemente
  el.classList.add("animar-aba");
}

function mudarAbaComprador(aba) {
  const vitrineEl = document.getElementById("sub-comprador-vitrine");
  const pedidosEl = document.getElementById("sub-comprador-pedidos");

  vitrineEl.style.display = aba === "vitrine" ? "block" : "none";
  pedidosEl.style.display = aba === "pedidos" ? "block" : "none";

  reiniciarAnimacaoDeslizante(aba === "vitrine" ? vitrineEl : pedidosEl);

  document.getElementById("tab-comp-vitrine").classList.toggle("ativa", aba === "vitrine");
  document.getElementById("tab-comp-pedidos").classList.toggle("ativa", aba === "pedidos");
}

function mudarAbaVendedor(aba) {
  const abas = ["pedidos", "produtos", "avaliacoes", "config"];
  abas.forEach(item => {
    const el = document.getElementById(`sub-vendedor-${item}`);
    const ativa = item === aba;
    el.style.display = ativa ? "block" : "none";
    if (ativa) reiniciarAnimacaoDeslizante(el);
    document.getElementById(`tab-vend-${item}`).classList.toggle("ativa", ativa);
  });
}

// =========================================================================
// 5. CEP, VITRINE DE PRODUTOS E MODAL DE DETALHES
// =========================================================================
function mascaraEVerificarCEP(input) {
  let v = input.value.replace(/\D/g, "");
  if (v.length > 5) v = v.replace(/^(\d{5})(\d)/, "$1-$2");
  input.value = v;

  const statusEl = document.getElementById("status-cep-discreto");
  if (v.length === 9) {
    const prefixo = parseInt(v.substring(0, 2), 10);
    ehMinasGerais = prefixo >= 30 && prefixo <= 39;
    statusEl.innerText = ehMinasGerais
      ? "✔ Entrega Local / MG (Tabela Regional aplicada)"
      : "🚚 Envio Nacional (Tabela Demais Estados aplicada)";
    statusEl.style.color = ehMinasGerais ? "#2e7d32" : "#b85d19";
    renderizarVitrine();
    atualizarCarrinho();
  } else {
    statusEl.innerText = "";
  }
}

function obterPrecoProduto(prod) {
  return ehMinasGerais ? Number(prod.precoMG) : Number(prod.precoBR);
}

function renderizarIconeOuFoto(icone) {
  if (icone && (icone.startsWith("http") || icone.startsWith("data:image") || icone.includes("/"))) {
    return `<img src="${icone}" alt="Produto" style="width: 100%; aspect-ratio: 1 / 1; object-fit: cover; border-radius: 6px; background: #f9f9f9;">`;
  }
  return `<div style="font-size: 42px; text-align: center; padding: 15px 0;">${icone || "🌿"}</div>`;
}

function renderizarVitrine() {
  const grid = document.getElementById("grid-produtos");
  if (!grid) return;
  grid.innerHTML = "";

  listaProdutos.forEach(prod => {
    const preco = obterPrecoProduto(prod);
    const card = document.createElement("div");
    card.className = "card-produto";
    card.innerHTML = `
      ${renderizarIconeOuFoto(prod.icone)}
      <h3>${prod.nome}</h3>
      <p class="preco-produto">R$ ${preco.toFixed(2).replace(".", ",")}</p>
      <div style="display: flex; gap: 6px; margin-top: 8px;">
        <button type="button" class="btn-detalhes" onclick="abrirDetalhes('${prod.id}')">Detalhes</button>
        <button type="button" class="btn-comprar" onclick="adicionarDiretoCarrinho('${prod.id}')">+ Carrinho</button>
      </div>
    `;
    grid.appendChild(card);
  });
}

function abrirDetalhes(id) {
  const prod = listaProdutos.find(p => p.id === id);
  if (!prod) return;
  produtoModalAtual = prod;
  qtdModalAtual = 1;

  document.getElementById("modal-icone").innerHTML = renderizarIconeOuFoto(prod.icone);
  document.getElementById("modal-titulo").innerText = prod.nome;
  document.getElementById("modal-preco").innerText = `R$ ${obterPrecoProduto(prod).toFixed(2).replace(".", ",")}`;
  document.getElementById("modal-descricao").innerText = prod.descricao || "";
  document.getElementById("modal-qtd").innerText = "1";
  document.getElementById("modal-detalhes").style.display = "flex";
}

function fecharDetalhes() {
  document.getElementById("modal-detalhes").style.display = "none";
}

function alterarQtdModal(delta) {
  qtdModalAtual = Math.max(1, qtdModalAtual + delta);
  document.getElementById("modal-qtd").innerText = qtdModalAtual;
}

function adicionarDoModalAoCarrinho() {
  if (!produtoModalAtual) return;
  adicionarItemAoCarrinho(produtoModalAtual, qtdModalAtual);
  fecharDetalhes();
}

function adicionarDiretoCarrinho(id) {
  const prod = listaProdutos.find(p => p.id === id);
  if (prod) adicionarItemAoCarrinho(prod, 1);
}

// =========================================================================
// 6. CARRINHO DE COMPRAS
// =========================================================================
function adicionarItemAoCarrinho(prod, qtd) {
  const existente = carrinho.find(item => item.id === prod.id);
  if (existente) {
    existente.quantidade += qtd;
  } else {
    carrinho.push({
      id: prod.id,
      nome: prod.nome,
      quantidade: qtd
    });
  }
  atualizarCarrinho();
}

function removerDoCarrinho(id) {
  carrinho = carrinho.filter(item => item.id !== id);
  atualizarCarrinho();
}

function atualizarCarrinho() {
  const listaEl = document.getElementById("lista-carrinho-itens");
  const vaziaEl = document.getElementById("lista-carrinho-vazia");
  const totalContainer = document.getElementById("container-total");
  const entregaContainer = document.getElementById("container-entrega");
  const btnFinalizar = document.getElementById("btn-finalizar-pedido");

  listaEl.innerHTML = "";

  if (carrinho.length === 0) {
    vaziaEl.style.display = "block";
    totalContainer.style.display = "none";
    entregaContainer.style.display = "none";
    btnFinalizar.style.display = "none";
    return;
  }

  vaziaEl.style.display = "none";
  totalContainer.style.display = "flex";
  entregaContainer.style.display = "flex";
  btnFinalizar.style.display = "block";

  let total = 0;

  carrinho.forEach(item => {
    const prod = listaProdutos.find(p => p.id === item.id);
    const precoUnit = prod ? obterPrecoProduto(prod) : 0;
    const subtotal = precoUnit * item.quantidade;
    total += subtotal;

    const li = document.createElement("li");
    li.style.display = "flex";
    li.style.justifyContent = "space-between";
    li.style.alignItems = "center";
    li.style.padding = "6px 0";
    li.style.borderBottom = "1px solid #eee";
    li.innerHTML = `
      <span><strong>${item.quantidade}x</strong> ${item.nome}</span>
      <div>
        <span style="margin-right: 10px;">R$ ${subtotal.toFixed(2).replace(".", ",")}</span>
        <button type="button" onclick="removerDoCarrinho('${item.id}')" style="background:#c62828; color:#fff; border:none; border-radius:4px; padding:2px 6px; cursor:pointer;">X</button>
      </div>
    `;
    listaEl.appendChild(li);
  });

  document.getElementById("valor-total").innerText = `R$ ${total.toFixed(2).replace(".", ",")}`;
}

// =========================================================================
// 7. GERADOR PIX (PADRÃO EMV BANCO CENTRAL) E FINALIZAÇÃO DO PEDIDO
// =========================================================================
function removerAcentos(str) {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function formatarCampoEMV(id, valor) {
  return `${id}${valor.length.toString().padStart(2, "0")}${valor}`;
}

function calcularCRC16(payload) {
  let crc = 0xFFFF;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function gerarStringPix(valorNumerico, idPedido = "PEDIDO") {
  const valorFormatado = Number(valorNumerico).toFixed(2);
  const txid = removerAcentos(idPedido).replace(/[^a-zA-Z0-9]/g, "").substring(0, 25) || "***";
  const nomeRecebedor = removerAcentos(configPixAtual.nome || "PRODUTOS VARGEM ITACOLOMI").toUpperCase().substring(0, 25);
  const cidadeRecebedor = removerAcentos(configPixAtual.cidade || "MARIANA").toUpperCase().substring(0, 15);

  const merchantAccount = formatarCampoEMV("00", "br.gov.bcb.pix") + formatarCampoEMV("01", configPixAtual.chave);
  const additionalData = formatarCampoEMV("05", txid);

  const payload =
    formatarCampoEMV("00", "01") +
    formatarCampoEMV("26", merchantAccount) +
    formatarCampoEMV("52", "0000") +
    formatarCampoEMV("53", "986") +
    formatarCampoEMV("54", valorFormatado) +
    formatarCampoEMV("58", "BR") +
    formatarCampoEMV("59", nomeRecebedor) +
    formatarCampoEMV("60", cidadeRecebedor) +
    formatarCampoEMV("62", additionalData) +
    "6304";

  return payload + calcularCRC16(payload);
}

function finalizarPedidoNoSite() {
  if (carrinho.length === 0) return;

  const endereco = document.getElementById("input-endereco").value.trim();
  const telefone = document.getElementById("input-telefone").value.trim();

  if (!endereco || !telefone) {
    alert("Por favor, preencha o endereço completo e o WhatsApp para contato.");
    return;
  }

  let totalPedido = 0;
  const itensFormatados = carrinho.map(item => {
    const prod = listaProdutos.find(p => p.id === item.id);
    const preco = prod ? obterPrecoProduto(prod) : 0;
    totalPedido += preco * item.quantidade;
    return {
      id: item.id,
      nome: item.nome,
      quantidade: item.quantidade,
      preco: preco
    };
  });

  const numeroPedido = Math.floor(1000 + Math.random() * 9000).toString();
  const dadosPedido = {
    numero: numeroPedido,
    data: new Date().toLocaleString("pt-BR"),
    cliente: usuarioAtual ? usuarioAtual.nome : "Cliente",
    emailCliente: usuarioAtual ? usuarioAtual.email : "",
    telefone: telefone,
    endereco: endereco,
    itens: itensFormatados,
    total: totalPedido,
    status: "pendente",
    avaliado: false
  };

  db.ref("pedidos/" + numeroPedido).set(dadosPedido)
    .then(() => {
      exibirPixERecibo(dadosPedido);
      carrinho = [];
      atualizarCarrinho();
    })
    .catch((err) => alert("Erro ao registrar pedido: " + err.message));
}

function exibirPixERecibo(dadosPedido) {
  ultimoPedidoGerado = dadosPedido;

  const codigoPix = gerarStringPix(dadosPedido.total, "PED" + dadosPedido.numero);
  document.getElementById("box-pix-checkout").style.display = "block";
  document.getElementById("campo-copia-cola").value = codigoPix;

  const containerQR = document.getElementById("qrcode-container");
  containerQR.innerHTML = "";
  new QRCode(containerQR, { text: codigoPix, width: 200, height: 200 });

  document.getElementById("recibo-dados-cliente").innerHTML = `
    <strong>PEDIDO:</strong> #${dadosPedido.numero}<br>
    <strong>DATA:</strong> ${dadosPedido.data}<br>
    <strong>CLIENTE:</strong> ${dadosPedido.cliente}<br>
    <strong>CONTATO:</strong> ${dadosPedido.telefone}<br>
    <strong>ENTREGA:</strong> ${dadosPedido.endereco}
  `;

  const tbody = document.getElementById("recibo-lista-itens");
  tbody.innerHTML = "";
  dadosPedido.itens.forEach(item => {
    tbody.innerHTML += `
      <tr>
        <td>${item.quantidade}x</td>
        <td>${item.nome}</td>
        <td style="text-align: right;">R$ ${(item.preco * item.quantidade).toFixed(2).replace(".", ",")}</td>
      </tr>
    `;
  });

  document.getElementById("recibo-valor-final").innerText = `R$ ${Number(dadosPedido.total).toFixed(2).replace(".", ",")}`;
  document.getElementById("box-recibo").style.display = "block";
  document.getElementById("box-pix-checkout").scrollIntoView({ behavior: "smooth" });
}

function copiarCodigoPix() {
  const input = document.getElementById("campo-copia-cola");
  input.select();
  navigator.clipboard.writeText(input.value);
  alert("Código Pix Copia e Cola copiado!");
}

function enviarReciboWhatsApp() {
  if (!ultimoPedidoGerado) return;
  const p = ultimoPedidoGerado;

  let texto = `*COMPROVANTE DE PEDIDO #${p.numero}*\n`;
  texto += `*${configLoja.nomeSite}*\n\n`;
  texto += `*Cliente:* ${p.cliente}\n`;
  texto += `*Telefone:* ${p.telefone}\n`;
  texto += `*Endereço:* ${p.endereco}\n\n`;
  texto += `*Itens do Pedido:*\n`;

  p.itens.forEach(i => {
    const subtotal = (i.preco * i.quantidade).toFixed(2).replace(".", ",");
    texto += `- ${i.quantidade}x ${i.nome} (R$ ${subtotal})\n`;
  });

  const totalFormatado = Number(p.total).toFixed(2).replace(".", ",");
  texto += `\n*VALOR TOTAL: R$ ${totalFormatado}*\n\n`;
  texto += `_Segue anexo o comprovante do Pix!_`;

  const url = `https://wa.me/${configPixAtual.whatsapp}?text=${encodeURIComponent(texto)}`;
  window.open(url, "_blank");
}

// =========================================================================
// 8. ACOMPANHAMENTO DE PEDIDOS E AVALIAÇÕES (COMPRADOR)
// =========================================================================
function renderizarPedidosComprador() {
  const container = document.getElementById("lista-pedidos-comprador");
  const badge = document.getElementById("badge-pedidos-cliente");
  if (!container || !usuarioAtual) return;

  const meusPedidos = listaPedidos.filter(p => p.emailCliente === usuarioAtual.email);
  if (meusPedidos.length > 0) {
    badge.style.display = "inline-block";
    badge.innerText = meusPedidos.length;
  } else {
    badge.style.display = "none";
  }

  if (meusPedidos.length === 0) {
    container.innerHTML = "<p class='texto-descricao-centro'>Você ainda não fez nenhum pedido.</p>";
    return;
  }

  container.innerHTML = "";
  meusPedidos.forEach(p => {
    const statusTexto = p.status === "pendente" ? "⏳ Aguardando confirmação"
      : p.status === "envio" ? "🚚 Saiu para entrega / Enviado"
      : "✅ Entregue e Concluído";

    const itensHtml = (p.itens || []).map(i => `${i.quantidade}x ${i.nome}`).join(", ");
    const card = document.createElement("div");
    card.className = "card-pedido-item";
    card.style.border = "1px solid #ddd";
    card.style.borderRadius = "8px";
    card.style.padding = "12px";
    card.style.marginBottom = "10px";
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between;">
        <strong>Pedido #${p.numero}</strong>
        <span>${statusTexto}</span>
      </div>
      <small style="color:#666;">${p.data}</small>
      <p style="margin: 8px 0; font-size: 13px;">${itensHtml}</p>
      <strong>Total: R$ ${Number(p.total).toFixed(2).replace(".", ",")}</strong>
      <div style="margin-top: 10px; display:flex; gap: 8px; flex-wrap: wrap;">
        <button type="button" class="btn-detalhes" onclick="reabrirRecibo('${p.numero}')">🧾 Ver Pix / Recibo</button>
        ${p.status === "envio" ? `<button type="button" class="btn-principal" onclick="confirmarRecebimento('${p.numero}')">📦 Confirmar Recebimento</button>` : ""}
        ${p.status === "concluido" && !p.avaliado ? `<button type="button" class="btn-principal" onclick="abrirModalAvaliacao('${p.numero}')">⭐ Avaliar Pedido</button>` : ""}
      </div>
    `;
    container.appendChild(card);
  });
}

function reabrirRecibo(numero) {
  const pedido = listaPedidos.find(p => p.numero === numero);
  if (pedido) {
    mudarAbaComprador("vitrine");
    exibirPixERecibo(pedido);
  }
}

function confirmarRecebimento(numero) {
  db.ref(`pedidos/${numero}/status`).set("concluido").then(() => {
    abrirModalAvaliacao(numero);
  });
}

function abrirModalAvaliacao(numeroPedido) {
  document.getElementById("aval-pedido-id").value = numeroPedido;
  document.getElementById("aval-comentario").value = "";
  selecionarNota(5);
  document.getElementById("modal-avaliacao").style.display = "flex";
}

function fecharModalAvaliacao() {
  document.getElementById("modal-avaliacao").style.display = "none";
}

function selecionarNota(nota) {
  notaAvaliacaoAtual = nota;
  const estrelas = document.querySelectorAll("#estrelas-seletor span");
  estrelas.forEach(s => {
    const n = parseInt(s.getAttribute("data-nota"), 10);
    s.style.color = n <= nota ? "#f5b301" : "#ccc";
    s.style.cursor = "pointer";
    s.style.fontSize = "28px";
  });
}

function enviarAvaliacaoPedido() {
  const numeroPedido = document.getElementById("aval-pedido-id").value;
  const comentario = document.getElementById("aval-comentario").value.trim();

  const avaliacao = {
    pedido: numeroPedido,
    cliente: usuarioAtual ? usuarioAtual.nome : "Cliente",
    nota: notaAvaliacaoAtual,
    comentario: comentario,
    data: new Date().toLocaleDateString("pt-BR")
  };

  db.ref("avaliacoes/" + numeroPedido).set(avaliacao);
  db.ref(`pedidos/${numeroPedido}/avaliado`).set(true);
  fecharModalAvaliacao();
  alert("Obrigado pela sua avaliação!");
}

// =========================================================================
// 9. PAINEL DO VENDEDOR (PEDIDOS, AVALIAÇÕES E CONFIGURAÇÕES)
// =========================================================================
function filtrarPedidosVendedor(status) {
  filtroStatusAtual = status;
  ["pendente", "envio", "concluido"].forEach(s => {
    document.getElementById(`filtro-${s}`).classList.toggle("ativo", s === status);
  });
  renderizarPedidosVendedor();
}

function renderizarPedidosVendedor() {
  const container = document.getElementById("lista-pedidos-vendedor");
  if (!container) return;

  const pendentes = listaPedidos.filter(p => p.status === "pendente");
  const envios = listaPedidos.filter(p => p.status === "envio");
  const concluidos = listaPedidos.filter(p => p.status === "concluido");

  document.getElementById("cont-pendente").innerText = pendentes.length;
  document.getElementById("cont-envio").innerText = envios.length;
  document.getElementById("cont-concluido").innerText = concluidos.length;

  const filtrados = listaPedidos.filter(p => p.status === filtroStatusAtual);
  if (filtrados.length === 0) {
    container.innerHTML = "<p class='texto-descricao-centro'>Nenhum pedido nesta categoria.</p>";
    return;
  }

  container.innerHTML = "";
  filtrados.forEach(p => {
    const itensHtml = (p.itens || []).map(i => `${i.quantidade}x ${i.nome}`).join("<br>");
    const card = document.createElement("div");
    card.className = "card-bloco animar-aba";
    card.style.marginBottom = "10px";
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between;">
        <strong>Pedido #${p.numero} - ${p.cliente}</strong>
        <span>R$ ${Number(p.total).toFixed(2).replace(".", ",")}</span>
      </div>
      <small style="color:#666;">${p.data} • Tel: ${p.telefone}</small>
      <p style="font-size: 13px; margin: 6px 0;"><strong>Endereço:</strong> ${p.endereco}</p>
      <div style="background:#f9f9f9; padding:8px; border-radius:6px; font-size:13px; margin-bottom:10px;">
        ${itensHtml}
      </div>
      <div style="display:flex; gap:8px;">
        ${p.status === "pendente" ? `<button type="button" class="btn-principal" onclick="alterarStatusPedido('${p.numero}', 'envio')">🚚 Marcar como Enviado</button>` : ""}
        ${p.status === "envio" ? `<button type="button" class="btn-principal" onclick="alterarStatusPedido('${p.numero}', 'concluido')">✅ Concluir Pedido</button>` : ""}
        <button type="button" onclick="excluirPedido('${p.numero}')" style="background:#c62828; color:white; border:none; border-radius:6px; padding:8px 12px; cursor:pointer;">Excluir</button>
      </div>
    `;
    container.appendChild(card);
  });
}

function alterarStatusPedido(numero, novoStatus) {
  db.ref(`pedidos/${numero}/status`).set(novoStatus);
}

function excluirPedido(numero) {
  if (confirm(`Deseja realmente excluir o pedido #${numero}?`)) {
    db.ref(`pedidos/${numero}`).remove();
  }
}

function renderizarProdutosAdmin() {
  const grid = document.getElementById("grid-produtos-admin");
  if (!grid) return;
  grid.innerHTML = "";

  listaProdutos.forEach(prod => {
    const card = document.createElement("div");
    card.className = "card-produto";
    card.innerHTML = `
      ${renderizarIconeOuFoto(prod.icone)}
      <h3>${prod.nome}</h3>
      <p style="font-size:12px; margin:4px 0;">MG: R$ ${Number(prod.precoMG).toFixed(2)} | BR: R$ ${Number(prod.precoBR).toFixed(2)}</p>
      <div style="display:flex; gap:6px; margin-top:8px;">
        <button type="button" class="btn-detalhes" onclick="abrirModalProduto('${prod.id}')">✏️ Editar</button>
        <button type="button" onclick="excluirProduto('${prod.id}')" style="background:#c62828; color:#fff; border:none; border-radius:6px; padding:6px 10px; cursor:pointer;">🗑️</button>
      </div>
    `;
    grid.appendChild(card);
  });
}

function excluirProduto(id) {
  if (confirm("Remover este produto do catálogo?")) {
    db.ref("produtos/" + id).remove();
  }
}

function renderizarAvaliacoesVendedor() {
  const container = document.getElementById("lista-avaliacoes-vendedor");
  if (!container) return;

  if (listaAvaliacoes.length === 0) {
    container.innerHTML = "<p class='texto-descricao-centro'>Nenhuma avaliação recebida ainda.</p>";
    return;
  }

  container.innerHTML = "";
  listaAvaliacoes.forEach(av => {
    const estrelas = "★".repeat(av.nota) + "☆".repeat(5 - av.nota);
    const card = document.createElement("div");
    card.className = "card-bloco";
    card.style.marginBottom = "8px";
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between;">
        <strong>${av.cliente} (Pedido #${av.pedido})</strong>
        <span style="color:#f5b301; font-size:16px;">${estrelas}</span>
      </div>
      <small style="color:#666;">${av.data}</small>
      <p style="margin:6px 0 0; font-size:13px;">${av.comentario || "Sem comentário escrito."}</p>
    `;
    container.appendChild(card);
  });
}

function salvarConfiguracoes() {
  const nomeSite = document.getElementById("conf-nome-site").value.trim();
  const descSite = document.getElementById("conf-desc-site").value.trim();
  const novaSenha = document.getElementById("conf-nova-senha").value.trim();

  const atualizacao = {
    nomeSite: nomeSite || configLoja.nomeSite,
    descSite: descSite || configLoja.descSite,
    senhaAdmin: novaSenha || configLoja.senhaAdmin,
    capaUrl: configLoja.capaUrl || ""
  };

  db.ref("configuracoes/loja").set(atualizacao)
    .then(() => {
      document.getElementById("conf-nova-senha").value = "";
      alert("Configurações gerais salvas na nuvem!");
    })
    .catch(err => alert("Erro ao salvar: " + err.message));
}

function salvarConfiguracoesNuvem() {
  const novaConfig = {
    chave: document.getElementById("cfg-chave-pix").value.trim(),
    nome: removerAcentos(document.getElementById("cfg-nome-pix").value.trim()).toUpperCase().substring(0, 25),
    cidade: removerAcentos(document.getElementById("cfg-cidade-pix").value.trim()).toUpperCase().substring(0, 15),
    whatsapp: document.getElementById("cfg-whatsapp-vendedor").value.replace(/\D/g, "")
  };

  db.ref("configuracoes/pix").set(novaConfig)
    .then(() => alert("Configurações do Pix salvas na nuvem!"))
    .catch((erro) => alert("Erro ao salvar Pix: " + erro.message));
}

// =========================================================================
// 10. EDITOR DE FOTO DE CAPA (CANVA 10:3 COM MÁSCARA TRANSPARENTE)
// =========================================================================
let capaImg = null;
let capaZoom = 1;
let capaOffsetX = 0;
let capaOffsetY = 0;
let arrastandoCapa = false;
let inicioCapaX = 0;
let inicioCapaY = 0;

// Canvas 340x140 | Moldura útil panorâmica 300x90 (proporção 10:3, igual a 1200x360 no Canva)
const CAPA_CANVAS_W = 340;
const CAPA_CANVAS_H = 140;
const CAPA_MOLDURA_W = 300;
const CAPA_MOLDURA_H = 90;
const CAPA_MARGEM_X = (CAPA_CANVAS_W - CAPA_MOLDURA_W) / 2;
const CAPA_MARGEM_Y = (CAPA_CANVAS_H - CAPA_MOLDURA_H) / 2;

function configurarEventosEditorCapa() {
  const dropzone = document.getElementById("dropzone-capa");
  const canvas = document.getElementById("canvas-editor-capa");

  if (dropzone) {
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.style.background = "#e0efe0";
    });
    dropzone.addEventListener("dragleave", () => {
      dropzone.style.background = "#f4f8f4";
    });
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.style.background = "#f4f8f4";
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        carregarCapaNoEditor(e.dataTransfer.files[0]);
      }
    });
  }

  if (canvas) {
    canvas.addEventListener("mousedown", (e) => {
      if (e.button !== 0 || !capaImg) return;
      arrastandoCapa = true;
      inicioCapaX = e.clientX - capaOffsetX;
      inicioCapaY = e.clientY - capaOffsetY;
      canvas.style.cursor = "grabbing";
    });

    window.addEventListener("mousemove", (e) => {
      if (!arrastandoCapa || !capaImg) return;
      capaOffsetX = e.clientX - inicioCapaX;
      capaOffsetY = e.clientY - inicioCapaY;
      desenharEditorCapa();
    });

    window.addEventListener("mouseup", () => {
      arrastandoCapa = false;
      canvas.style.cursor = "grab";
    });

    canvas.addEventListener("touchstart", (e) => {
      if (e.touches.length === 1 && capaImg) {
        arrastandoCapa = true;
        inicioCapaX = e.touches[0].clientX - capaOffsetX;
        inicioCapaY = e.touches[0].clientY - capaOffsetY;
      }
    }, { passive: false });

    canvas.addEventListener("touchmove", (e) => {
      if (arrastandoCapa && e.touches.length === 1) {
        e.preventDefault();
        capaOffsetX = e.touches[0].clientX - inicioCapaX;
        capaOffsetY = e.touches[0].clientY - inicioCapaY;
        desenharEditorCapa();
      }
    }, { passive: false });

    canvas.addEventListener("touchend", () => {
      arrastandoCapa = false;
    });
  }
}

function carregarCapaNoEditor(arquivo) {
  if (!arquivo || !arquivo.type.startsWith("image/")) {
    alert("Selecione uma imagem válida (PNG ou JPG exportada do Canva).");
    return;
  }

  const leitor = new FileReader();
  leitor.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      capaImg = img;
      document.getElementById("instrucao-upload-capa").style.display = "none";
      document.getElementById("editor-capa-wrapper").style.display = "flex";
      document.getElementById("conf-capa-url").value = "";

      const escala = Math.max(CAPA_MOLDURA_W / img.width, CAPA_MOLDURA_H / img.height);
      capaZoom = escala;

      const slider = document.getElementById("slider-zoom-capa");
      slider.min = (capaZoom * 0.4).toFixed(2);
      slider.max = (capaZoom * 3).toFixed(2);
      slider.value = capaZoom;

      capaOffsetX = (CAPA_CANVAS_W - img.width * capaZoom) / 2;
      capaOffsetY = (CAPA_CANVAS_H - img.height * capaZoom) / 2;
      desenharEditorCapa();
    };
    img.src = e.target.result;
  };
  leitor.readAsDataURL(arquivo);
}

function ajustarZoomCapa(novoZoom) {
  if (!capaImg) return;
  const zoomAnterior = capaZoom;
  capaZoom = parseFloat(novoZoom);

  const centroX = CAPA_CANVAS_W / 2;
  const centroY = CAPA_CANVAS_H / 2;
  capaOffsetX = centroX - ((centroX - capaOffsetX) / zoomAnterior) * capaZoom;
  capaOffsetY = centroY - ((centroY - capaOffsetY) / zoomAnterior) * capaZoom;
  desenharEditorCapa();
}

function desenharEditorCapa() {
  const canvas = document.getElementById("canvas-editor-capa");
  if (!canvas || !capaImg) return;

  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(0, 0, CAPA_CANVAS_W, CAPA_CANVAS_H);

  ctx.drawImage(capaImg, capaOffsetX, capaOffsetY, capaImg.width * capaZoom, capaImg.height * capaZoom);

  // Máscara transparente ao redor da moldura panorâmica
  ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
  ctx.fillRect(0, 0, CAPA_CANVAS_W, CAPA_MARGEM_Y);
  ctx.fillRect(0, CAPA_MARGEM_Y + CAPA_MOLDURA_H, CAPA_CANVAS_W, CAPA_MARGEM_Y);
  ctx.fillRect(0, CAPA_MARGEM_Y, CAPA_MARGEM_X, CAPA_MOLDURA_H);
  ctx.fillRect(CAPA_MARGEM_X + CAPA_MOLDURA_W, CAPA_MARGEM_Y, CAPA_MARGEM_X, CAPA_MOLDURA_H);

  ctx.strokeStyle = "#4caf50";
  ctx.lineWidth = 2;
  ctx.strokeRect(CAPA_MARGEM_X, CAPA_MARGEM_Y, CAPA_MOLDURA_W, CAPA_MOLDURA_H);
}

function exportarCapaRecortada() {
  if (!capaImg) return null;
  const outW = 1000;
  const outH = 300;
  const fator = outW / CAPA_MOLDURA_W;

  const canvasFinal = document.createElement("canvas");
  canvasFinal.width = outW;
  canvasFinal.height = outH;

  const ctx = canvasFinal.getContext("2d");
  ctx.fillStyle = "#2e4d30";
  ctx.fillRect(0, 0, outW, outH);

  ctx.drawImage(
    capaImg,
    (capaOffsetX - CAPA_MARGEM_X) * fator,
    (capaOffsetY - CAPA_MARGEM_Y) * fator,
    capaImg.width * capaZoom * fator,
    capaImg.height * capaZoom * fator
  );

  return canvasFinal.toDataURL("image/jpeg", 0.82);
}

function salvarCapaLoja() {
  const capaRecortada = exportarCapaRecortada();
  const linkUrl = document.getElementById("conf-capa-url").value.trim();
  const capaFinal = capaRecortada || linkUrl;

  if (!capaFinal) {
    alert("Escolha uma imagem do Canva ou cole um link antes de salvar.");
    return;
  }

  db.ref("configuracoes/loja/capaUrl").set(capaFinal)
    .then(() => {
      alert("Foto de capa salva e publicada na loja!");
    })
    .catch(err => alert("Erro ao salvar capa: " + err.message));
}

function removerCapaLoja() {
  if (confirm("Remover a foto de capa atual?")) {
    capaImg = null;
    document.getElementById("conf-capa-url").value = "";
    document.getElementById("instrucao-upload-capa").style.display = "block";
    document.getElementById("editor-capa-wrapper").style.display = "none";
    db.ref("configuracoes/loja/capaUrl").set("");
  }
}

// =========================================================================
// 11. EDITOR DE PRODUTO 1:1 COM MÁSCARA SEMITRANSPARENTE E TRAVA POR CLIQUE
// =========================================================================
let editorImg = null;
let editorZoom = 1;
let editorOffsetX = 0;
let editorOffsetY = 0;
let arrastandoImagem = false;
let moveuDuranteClique = false;
let posicaoTravada = false;
let inicioArrastoX = 0;
let inicioArrastoY = 0;

const CANVAS_TAM = 320;
const MOLDURA_TAM = 220;
const MOLDURA_MARGEM = (CANVAS_TAM - MOLDURA_TAM) / 2;
const SAIDA_FINAL_PX = 500;

function configurarEventosEditorFoto() {
  const dropzone = document.getElementById("dropzone-foto");
  const canvas = document.getElementById("canvas-editor-foto");

  if (dropzone) {
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.style.background = "#e0efe0";
    });
    dropzone.addEventListener("dragleave", () => {
      dropzone.style.background = "#f4f8f4";
    });
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.style.background = "#f4f8f4";
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        carregarImagemNoEditor(e.dataTransfer.files[0]);
      }
    });
  }

  if (canvas) {
    canvas.addEventListener("mousedown", (e) => {
      if (e.button !== 0 || !editorImg) return;
      arrastandoImagem = true;
      moveuDuranteClique = false;
      inicioArrastoX = e.clientX - editorOffsetX;
      inicioArrastoY = e.clientY - editorOffsetY;
      canvas.style.cursor = "grabbing";
    });

    window.addEventListener("mousemove", (e) => {
      if (!arrastandoImagem || !editorImg) return;
      const dx = Math.abs((e.clientX - inicioArrastoX) - editorOffsetX);
      const dy = Math.abs((e.clientY - inicioArrastoY) - editorOffsetY);
      if (dx > 2 || dy > 2) {
        moveuDuranteClique = true;
        posicaoTravada = false;
        atualizarTextoStatusEditor();
      }
      editorOffsetX = e.clientX - inicioArrastoX;
      editorOffsetY = e.clientY - inicioArrastoY;
      desenharEditorCanvas();
    });

    window.addEventListener("mouseup", (e) => {
      if (!arrastandoImagem) return;
      arrastandoImagem = false;
      canvas.style.cursor = "grab";

      if (!moveuDuranteClique && e.target === canvas) {
        posicaoTravada = !posicaoTravada;
        atualizarTextoStatusEditor();
        desenharEditorCanvas();
      }
    });

    canvas.addEventListener("touchstart", (e) => {
      if (e.touches.length === 1 && editorImg) {
        arrastandoImagem = true;
        posicaoTravada = false;
        inicioArrastoX = e.touches[0].clientX - editorOffsetX;
        inicioArrastoY = e.touches[0].clientY - editorOffsetY;
      }
    }, { passive: false });

    canvas.addEventListener("touchmove", (e) => {
      if (arrastandoImagem && e.touches.length === 1) {
        e.preventDefault();
        editorOffsetX = e.touches[0].clientX - inicioArrastoX;
        editorOffsetY = e.touches[0].clientY - inicioArrastoY;
        desenharEditorCanvas();
      }
    }, { passive: false });

    canvas.addEventListener("touchend", () => {
      arrastandoImagem = false;
    });
  }
}

function atualizarTextoStatusEditor() {
  const statusEl = document.getElementById("status-enquadramento");
  if (!statusEl) return;
  if (posicaoTravada) {
    statusEl.innerText = "🔒 Posição fixada! Clique em Salvar Produto ou arraste novamente para ajustar";
    statusEl.style.color = "#1b5e20";
  } else {
    statusEl.innerText = "✋ Arraste a foto para enquadrar no quadrado e clique para fixar";
    statusEl.style.color = "#2e4d30";
  }
}

function carregarImagemNoEditor(arquivo) {
  if (!arquivo || !arquivo.type.startsWith("image/")) {
    alert("Selecione um arquivo de imagem válido.");
    return;
  }

  const leitor = new FileReader();
  leitor.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      editorImg = img;
      posicaoTravada = false;
      document.getElementById("area-instrucao-upload").style.display = "none";
      document.getElementById("editor-moldura-wrapper").style.display = "flex";
      document.getElementById("input-prod-icone").value = "";
      centralizarImagemNoEditor();
      atualizarTextoStatusEditor();
      desenharEditorCanvas();
    };
    img.src = e.target.result;
  };
  leitor.readAsDataURL(arquivo);
}

function centralizarImagemNoEditor() {
  if (!editorImg) return;
  const escala = Math.max(MOLDURA_TAM / editorImg.width, MOLDURA_TAM / editorImg.height);
  editorZoom = escala;

  const slider = document.getElementById("slider-zoom-foto");
  slider.min = (editorZoom * 0.5).toFixed(2);
  slider.max = (editorZoom * 3).toFixed(2);
  slider.value = editorZoom;

  editorOffsetX = (CANVAS_TAM - editorImg.width * editorZoom) / 2;
  editorOffsetY = (CANVAS_TAM - editorImg.height * editorZoom) / 2;
}

function ajustarZoomEditor(novoZoom) {
  if (!editorImg) return;
  const zoomAnterior = editorZoom;
  editorZoom = parseFloat(novoZoom);
  posicaoTravada = false;

  const centro = CANVAS_TAM / 2;
  editorOffsetX = centro - ((centro - editorOffsetX) / zoomAnterior) * editorZoom;
  editorOffsetY = centro - ((centro - editorOffsetY) / zoomAnterior) * editorZoom;

  atualizarTextoStatusEditor();
  desenharEditorCanvas();
}

function desenharEditorCanvas() {
  const canvas = document.getElementById("canvas-editor-foto");
  if (!canvas || !editorImg) return;

  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, CANVAS_TAM, CANVAS_TAM);

  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(0, 0, CANVAS_TAM, CANVAS_TAM);

  ctx.drawImage(
    editorImg,
    editorOffsetX,
    editorOffsetY,
    editorImg.width * editorZoom,
    editorImg.height * editorZoom
  );

  ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
  ctx.fillRect(0, 0, CANVAS_TAM, MOLDURA_MARGEM);
  ctx.fillRect(0, MOLDURA_MARGEM + MOLDURA_TAM, CANVAS_TAM, MOLDURA_MARGEM);
  ctx.fillRect(0, MOLDURA_MARGEM, MOLDURA_MARGEM, MOLDURA_TAM);
  ctx.fillRect(MOLDURA_MARGEM + MOLDURA_TAM, MOLDURA_MARGEM, MOLDURA_MARGEM, MOLDURA_TAM);

  ctx.strokeStyle = posicaoTravada ? "#4caf50" : "#ffffff";
  ctx.lineWidth = posicaoTravada ? 3 : 2;
  ctx.strokeRect(MOLDURA_MARGEM, MOLDURA_MARGEM, MOLDURA_TAM, MOLDURA_TAM);
}

function exportarImagemRecortada() {
  if (!editorImg) return null;
  const fatorEscala = SAIDA_FINAL_PX / MOLDURA_TAM;

  const canvasFinal = document.createElement("canvas");
  canvasFinal.width = SAIDA_FINAL_PX;
  canvasFinal.height = SAIDA_FINAL_PX;

  const ctx = canvasFinal.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, SAIDA_FINAL_PX, SAIDA_FINAL_PX);

  ctx.drawImage(
    editorImg,
    (editorOffsetX - MOLDURA_MARGEM) * fatorEscala,
    (editorOffsetY - MOLDURA_MARGEM) * fatorEscala,
    editorImg.width * editorZoom * fatorEscala,
    editorImg.height * editorZoom * fatorEscala
  );

  return canvasFinal.toDataURL("image/jpeg", 0.8);
}

function atualizarPreviewPorLink(valor) {
  const v = valor.trim();
  if (v.startsWith("http") || v.startsWith("data:image")) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      editorImg = img;
      posicaoTravada = false;
      document.getElementById("area-instrucao-upload").style.display = "none";
      document.getElementById("editor-moldura-wrapper").style.display = "flex";
      centralizarImagemNoEditor();
      atualizarTextoStatusEditor();
      desenharEditorCanvas();
    };
    img.src = v;
  }
}

function abrirModalProduto(id = "") {
  document.getElementById("edit-prod-id").value = id;
  document.getElementById("input-prod-arquivo").value = "";
  editorImg = null;
  posicaoTravada = false;

  if (id) {
    const prod = listaProdutos.find(p => p.id === id);
    document.getElementById("input-prod-icone").value = prod.icone || "";
    document.getElementById("input-prod-nome").value = prod.nome || "";
    document.getElementById("input-prod-preco-mg").value = prod.precoMG || "";
    document.getElementById("input-prod-preco-br").value = prod.precoBR || "";
    document.getElementById("input-prod-desc").value = prod.descricao || "";

    if (prod.icone && (prod.icone.startsWith("http") || prod.icone.startsWith("data:image"))) {
      atualizarPreviewPorLink(prod.icone);
    } else {
      document.getElementById("area-instrucao-upload").style.display = "block";
      document.getElementById("editor-moldura-wrapper").style.display = "none";
    }
  } else {
    document.getElementById("input-prod-icone").value = "";
    document.getElementById("input-prod-nome").value = "";
    document.getElementById("input-prod-preco-mg").value = "";
    document.getElementById("input-prod-preco-br").value = "";
    document.getElementById("input-prod-desc").value = "";
    document.getElementById("area-instrucao-upload").style.display = "block";
    document.getElementById("editor-moldura-wrapper").style.display = "none";
  }
  document.getElementById("modal-produto").style.display = "flex";
}

function fecharModalProduto() {
  document.getElementById("modal-produto").style.display = "none";
}

function salvarProduto() {
  const idExistente = document.getElementById("edit-prod-id").value;
  const id = idExistente || "prod_" + Date.now();

  const fotoRecortada = exportarImagemRecortada();
  const linkOuEmoji = document.getElementById("input-prod-icone").value.trim();
  const imagemFinal = fotoRecortada || linkOuEmoji || "🌿";

  const dadosProduto = {
    id: id,
    icone: imagemFinal,
    nome: document.getElementById("input-prod-nome").value.trim(),
    precoMG: parseFloat(document.getElementById("input-prod-preco-mg").value) || 0,
    precoBR: parseFloat(document.getElementById("input-prod-preco-br").value) || 0,
    descricao: document.getElementById("input-prod-desc").value.trim()
  };

  if (!dadosProduto.nome) {
    alert("Informe o nome do produto.");
    return;
  }

  db.ref("produtos/" + id).set(dadosProduto).then(() => {
    fecharModalProduto();
  });
}
