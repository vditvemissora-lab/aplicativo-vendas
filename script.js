// Troque pelo número oficial do WhatsApp da loja (DDI + DDD + Número)
const WHATSAPP_LOJA = "5531999999999";
const META_FRETE_GRATIS = 120.00;

const produtos = [
  {
    id: 1,
    categoria: "Apiário",
    selo: "Lote Fresco",
    avaliacao: "★★★★★ (48)",
    nome: "Mel Puro Silvestre 500g",
    preco: 38.00,
    imagem: "https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=600&q=80",
    descricao: "Colhido artesanalmente na serra, 100% puro e sem aditivos."
  },
  {
    id: 2,
    categoria: "Laticínios",
    selo: "Mais Vendido",
    avaliacao: "★★★★★ (64)",
    nome: "Queijo Artesanal Curado",
    preco: 45.00,
    imagem: "https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?auto=format&fit=crop&w=600&q=80",
    descricao: "Textura macia e sabor marcante, produzido com leite fresco."
  },
  {
    id: 3,
    categoria: "Granja Caipira",
    selo: "Colhido Hoje",
    avaliacao: "★★★★★ (39)",
    nome: "Dúzia de Ovos Caipiras",
    preco: 18.00,
    imagem: "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=600&q=80",
    descricao: "Gema amarelinha e casca firme, de galinhas criadas soltas."
  },
  {
    id: 4,
    categoria: "Alambique",
    selo: "Edição Limitada",
    avaliacao: "★★★★★ (27)",
    nome: "Cachaça Artesanal 700ml",
    preco: 65.00,
    imagem: "https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&w=600&q=80",
    descricao: "Envelhecida com tradição mineira, aroma suave e equilibrado."
  }
];

const quantidadesCards = { 1: 1, 2: 1, 3: 1, 4: 1 };
let carrinho = JSON.parse(localStorage.getItem("carrinho_itacolomi")) || [];
let itensCheckoutAtual = [];
let categoriaAtiva = "Todos";
let termoBusca = "";

function formatarMoeda(valor) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function salvarCarrinho() {
  localStorage.setItem("carrinho_itacolomi", JSON.stringify(carrinho));
  atualizarInterfaceCarrinho();
}

// Renderiza os cards filtrados por categoria e busca
function renderizarProdutos() {
  const lista = document.getElementById("lista-produtos");
  const filtrados = produtos.filter((p) => {
    const bateCategoria = categoriaAtiva === "Todos" || p.categoria === categoriaAtiva;
    const bateBusca =
      p.nome.toLowerCase().includes(termoBusca) ||
      p.descricao.toLowerCase().includes(termoBusca) ||
      p.categoria.toLowerCase().includes(termoBusca);
    return bateCategoria && bateBusca;
  });

  if (filtrados.length === 0) {
    lista.innerHTML = `<p style="grid-column: 1/-1; text-align:center; color:#665344; padding: 32px 0;">Nenhum produto encontrado para essa busca.</p>`;
    return;
  }

  lista.innerHTML = filtrados.map((p) => `
    <article class="card-produto">
      <div>
        <div class="card-imagem-box">
          <span class="selo-destaque">${p.selo}</span>
          <img src="${p.imagem}" alt="${p.nome}" loading="lazy">
        </div>

        <div class="card-corpo">
          <div>
            <span class="card-categoria">${p.categoria}</span>
            <h3>${p.nome}</h3>
            <div class="card-avaliacao">${p.avaliacao}</div>
            <p>${p.descricao}</p>
          </div>

          <div>
            <div class="card-preco">${formatarMoeda(p.preco)}</div>

            <div class="controle-qtd">
              <button type="button" class="btn-qtd" onclick="alterarQtdCard(${p.id}, -1)">−</button>
              <span class="valor-qtd" id="qtd-card-${p.id}">${quantidadesCards[p.id] || 1}</span>
              <button type="button" class="btn-qtd" onclick="alterarQtdCard(${p.id}, 1)">+</button>
            </div>

            <div class="acoes-card">
              <button type="button" class="btn-adicionar" onclick="adicionarAoCarrinho(${p.id})">
                Adicionar ao Carrinho
              </button>
              <button type="button" class="btn-comprar-direto" onclick="comprarDireto(${p.id})">
                Comprar Agora
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  `).join("");
}

function alterarQtdCard(id, delta) {
  const novaQtd = Math.max(1, (quantidadesCards[id] || 1) + delta);
  quantidadesCards[id] = novaQtd;
  const el = document.getElementById(`qtd-card-${id}`);
  if (el) el.textContent = novaQtd;
}

function adicionarAoCarrinho(id) {
  const produto = produtos.find((p) => p.id === id);
  const qtdEscolhida = quantidadesCards[id] || 1;

  const existente = carrinho.find((item) => item.id === id);
  if (existente) {
    existente.quantidade += qtdEscolhida;
  } else {
    carrinho.push({ ...produto, quantidade: qtdEscolhida });
  }

  quantidadesCards[id] = 1;
  const el = document.getElementById(`qtd-card-${id}`);
  if (el) el.textContent = "1";

  salvarCarrinho();
  animarContadorTopo();
  mostrarToast("Adicionado ao carrinho", `${qtdEscolhida}x ${produto.nome}`);
}

function comprarDireto(id) {
  const produto = produtos.find((p) => p.id === id);
  const qtd = quantidadesCards[id] || 1;
  itensCheckoutAtual = [{ ...produto, quantidade: qtd }];
  abrirModalPagamento(itensCheckoutAtual);
}

function mostrarToast(titulo, subtitulo) {
  const container = document.getElementById("toast-container");
  const toast = document.createElement("div");
  toast.className = "toast";

  toast.innerHTML = `
    <div class="toast-texto">
      <strong>✓ ${titulo}</strong>
      <span>${subtitulo}</span>
    </div>
    <button type="button" class="toast-acao">Ver carrinho</button>
  `;

  toast.querySelector(".toast-acao").addEventListener("click", () => {
    abrirGavetaCarrinho();
    toast.remove();
  });

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(10px)";
    toast.style.transition = "all 0.25s ease";
    setTimeout(() => toast.remove(), 250);
  }, 3200);
}

function animarContadorTopo() {
  const badge = document.getElementById("contador-carrinho");
  badge.classList.add("badge-pulse");
  setTimeout(() => badge.classList.remove("badge-pulse"), 220);
}

function obterFreteAtual(subtotal) {
  if (subtotal >= META_FRETE_GRATIS) return 0;
  const select = document.getElementById("opcao-entrega");
  return select ? parseFloat(select.value) || 0 : 0;
}

function atualizarInterfaceCarrinho() {
  const totalUnidades = carrinho.reduce((acc, item) => acc + item.quantidade, 0);
  const subtotal = carrinho.reduce((acc, item) => acc + item.preco * item.quantidade, 0);
  const frete = obterFreteAtual(subtotal);
  const totalFinal = subtotal + frete;

  document.getElementById("contador-carrinho").textContent = totalUnidades;
  document.getElementById("titulo-qtd-carrinho").textContent = totalUnidades;
  document.getElementById("subtotal-carrinho").textContent = formatarMoeda(subtotal);
  document.getElementById("valor-frete-exibido").textContent =
    frete === 0 ? "Grátis" : formatarMoeda(frete);
  document.getElementById("valor-total-carrinho").textContent = formatarMoeda(totalFinal);

  // Atualiza barra de progresso de Frete Grátis
  const textoFreteEl = document.getElementById("texto-frete-gratis");
  const barraProgressoEl = document.getElementById("progresso-frete");
  const percentual = Math.min(100, (subtotal / META_FRETE_GRATIS) * 100);
  barraProgressoEl.style.width = `${percentual}%`;

  if (subtotal >= META_FRETE_GRATIS) {
    textoFreteEl.innerHTML = `🎉 Parabéns! Você ganhou <strong>Frete Grátis</strong> neste pedido!`;
  } else {
    const falta = META_FRETE_GRATIS - subtotal;
    textoFreteEl.innerHTML = `Faltam <strong>${formatarMoeda(falta)}</strong> para você ganhar <strong>Frete Grátis</strong>!`;
  }

  const listaEl = document.getElementById("itens-carrinho");
  const rodapeEl = document.getElementById("rodape-carrinho");

  if (carrinho.length === 0) {
    listaEl.innerHTML = `<p class="carrinho-vazio">Seu carrinho está vazio no momento.</p>`;
    rodapeEl.style.display = "none";
    return;
  }

  rodapeEl.style.display = "block";
  listaEl.innerHTML = carrinho.map((item) => `
    <div class="item-carrinho">
      <img src="${item.imagem}" alt="${item.nome}" class="item-carrinho-thumb">
      <div class="item-carrinho-info">
        <h4>${item.nome}</h4>
        <span>${formatarMoeda(item.preco)} • <strong>${formatarMoeda(item.preco * item.quantidade)}</strong></span>
      </div>
      <div class="item-carrinho-controles">
        <button type="button" class="btn-mini-qtd" onclick="alterarQtdCarrinho(${item.id}, -1)">−</button>
        <strong>${item.quantidade}</strong>
        <button type="button" class="btn-mini-qtd" onclick="alterarQtdCarrinho(${item.id}, 1)">+</button>
        <button type="button" class="btn-remover" onclick="removerDoCarrinho(${item.id})">Excluir</button>
      </div>
    </div>
  `).join("");
}

function alterarQtdCarrinho(id, delta) {
  const item = carrinho.find((i) => i.id === id);
  if (!item) return;

  item.quantidade += delta;
  if (item.quantidade <= 0) {
    carrinho = carrinho.filter((i) => i.id !== id);
  }
  salvarCarrinho();
}

function removerDoCarrinho(id) {
  carrinho = carrinho.filter((i) => i.id !== id);
  salvarCarrinho();
}

function abrirGavetaCarrinho() {
  document.getElementById("gaveta-carrinho").classList.add("aberta");
  document.getElementById("overlay-carrinho").classList.add("ativo");
}

function fecharGavetaCarrinho() {
  document.getElementById("gaveta-carrinho").classList.remove("aberta");
  document.getElementById("overlay-carrinho").classList.remove("ativo");
}

function abrirModalPagamento(itens) {
  fecharGavetaCarrinho();
  const subtotal = itens.reduce((acc, i) => acc + i.preco * i.quantidade, 0);
  const frete = obterFreteAtual(subtotal);
  const total = subtotal + frete;

  const selectEntrega = document.getElementById("opcao-entrega");
  const nomeEntrega = frete === 0 && subtotal >= META_FRETE_GRATIS
    ? "Frete Grátis (Pedido acima de R$ 120)"
    : selectEntrega.options[selectEntrega.selectedIndex].dataset.nome;

  const resumo = document.getElementById("resumo-checkout");
  resumo.innerHTML = `
    <strong>Resumo do Pedido:</strong>
    <ul style="margin: 8px 0 8px 18px;">
      ${itens.map((i) => `<li>${i.quantidade}x ${i.nome} — ${formatarMoeda(i.preco * i.quantidade)}</li>`).join("")}
    </ul>
    <div style="font-size:0.85rem; color:#665344; margin-bottom:4px;">Entrega: ${nomeEntrega} (${frete === 0 ? "Grátis" : formatarMoeda(frete)})</div>
    <div>Total a pagar: <strong style="font-size:1.1rem; color:#3A2618;">${formatarMoeda(total)}</strong></div>
  `;

  document.getElementById("modal-pagamento").classList.add("aberto");
}

function fecharModalPagamento() {
  document.getElementById("modal-pagamento").classList.remove("aberto");
}

document.addEventListener("DOMContentLoaded", () => {
  renderizarProdutos();
  atualizarInterfaceCarrinho();

  // Busca em tempo real
  document.getElementById("busca-produto").addEventListener("input", (e) => {
    termoBusca = e.target.value.trim().toLowerCase();
    renderizarProdutos();
  });

  // Filtro por chips de categoria
  document.querySelectorAll(".chip-filtro").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll(".chip-filtro").forEach((c) => c.classList.remove("ativo"));
      chip.classList.add("ativo");
      categoriaAtiva = chip.dataset.categoria;
      renderizarProdutos();
    });
  });

  // Controles do carrinho
  document.getElementById("abrir-carrinho").addEventListener("click", abrirGavetaCarrinho);
  document.getElementById("fechar-carrinho").addEventListener("click", fecharGavetaCarrinho);
  document.getElementById("overlay-carrinho").addEventListener("click", fecharGavetaCarrinho);
  document.getElementById("opcao-entrega").addEventListener("change", atualizarInterfaceCarrinho);

  // Cálculo rápido de CEP
  document.getElementById("btn-calcular-frete").addEventListener("click", () => {
    const cepLimpo = document.getElementById("input-cep").value.replace(/\D/g, "");
    if (cepLimpo.length !== 8) {
      mostrarToast("CEP inválido", "Digite os 8 números do seu CEP.");
      return;
    }
    const select = document.getElementById("opcao-entrega");
    // Exemplo: CEPs começando com 354 (região de Mariana/Ouro Preto) selecionam Entrega Local
    select.value = cepLimpo.startsWith("354") ? "12" : "24.9";
    atualizarInterfaceCarrinho();
    mostrarToast("Frete atualizado", "Valor de entrega calculado para o CEP informado.");
  });

  document.getElementById("btn-ir-pagamento").addEventListener("click", () => {
    itensCheckoutAtual = [...carrinho];
    abrirModalPagamento(itensCheckoutAtual);
  });

  document.getElementById("fechar-pagamento").addEventListener("click", fecharModalPagamento);

  // Login simulado na barra superior
  document.getElementById("btn-conta").addEventListener("click", () => {
    const texto = document.getElementById("texto-conta");
    if (texto.textContent === "Entrar") {
      const nome = prompt("Digite seu nome para entrar na conta:");
      if (nome && nome.trim()) {
        texto.textContent = nome.trim().split(" ")[0];
        document.getElementById("cliente-nome").value = nome.trim();
        mostrarToast("Bem-vindo!", `Conectado como ${nome.trim()}`);
      }
    } else {
      mostrarToast("Conta conectada", `Logado como ${texto.textContent}`);
    }
  });

  // Confirmação do pedido com loading e envio para WhatsApp
  document.getElementById("form-pagamento").addEventListener("submit", (e) => {
    e.preventDefault();
    const btn = document.getElementById("btn-confirmar-pedido");
    const spinner = document.getElementById("spinner-checkout");
    const textoBtn = btn.querySelector(".texto-btn");

    btn.disabled = true;
    spinner.style.display = "inline-block";
    textoBtn.textContent = "Processando pedido...";

    setTimeout(() => {
      const nome = document.getElementById("cliente-nome").value.trim();
      const endereco = document.getElementById("cliente-endereco").value.trim();
      const forma = document.getElementById("forma-pagamento").value;
      const subtotal = itensCheckoutAtual.reduce((acc, i) => acc + i.preco * i.quantidade, 0);
      const frete = obterFreteAtual(subtotal);
      const total = subtotal + frete;

      const linhasItens = itensCheckoutAtual
        .map((i) => `• ${i.quantidade}x ${i.nome} (${formatarMoeda(i.preco * i.quantidade)})`)
        .join("\n");

      const mensagemWhatsApp = encodeURIComponent(
        `*Novo Pedido — Produtos Vargem do Itacolomi*\n\n` +
        `*Cliente:* ${nome}\n` +
        `*Entrega:* ${endereco}\n` +
        `*Pagamento:* ${forma}\n\n` +
        `*Itens:*\n${linhasItens}\n\n` +
        `*Frete:* ${frete === 0 ? "Grátis" : formatarMoeda(frete)}\n` +
        `*Total:* ${formatarMoeda(total)}`
      );

      if (itensCheckoutAtual.length === carrinho.length) {
        carrinho = [];
        salvarCarrinho();
      }

      btn.disabled = false;
      spinner.style.display = "none";
      textoBtn.textContent = "Confirmar e Finalizar Pedido";
      fecharModalPagamento();

      mostrarToast("Pedido Confirmado!", "Abrindo resumo do pedido no WhatsApp...");
      window.open(`https://wa.me/${WHATSAPP_LOJA}?text=${mensagemWhatsApp}`, "_blank");
    }, 900);
  });
});
