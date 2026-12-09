// 1. CONEXÃO COM O SEU FIREBASE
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

let configPixAtual = {
  chave: "31990739972",
  nome: "PRODUTOS VARGEM ITACOLOMI",
  cidade: "MARIANA",
  whatsapp: "5531990739972"
};

// 2. SINCRONIZAR CONFIGURAÇÕES NA NUVEM
db.ref("configuracoes/pix").on("value", (snapshot) => {
  const dados = snapshot.val();
  if (dados) {
    configPixAtual = dados;
    if (document.getElementById("cfg-chave-pix")) {
      document.getElementById("cfg-chave-pix").value = dados.chave || "";
      document.getElementById("cfg-nome-pix").value = dados.nome || "";
      document.getElementById("cfg-cidade-pix").value = dados.cidade || "";
      document.getElementById("cfg-whatsapp-vendedor").value = dados.whatsapp || "";
    }
  }
});

function salvarConfiguracoesNuvem() {
  const novaConfig = {
    chave: document.getElementById("cfg-chave-pix").value.trim(),
    nome: removerAcentos(document.getElementById("cfg-nome-pix").value.trim()).toUpperCase().substring(0, 25),
    cidade: removerAcentos(document.getElementById("cfg-cidade-pix").value.trim()).toUpperCase().substring(0, 15),
    whatsapp: document.getElementById("cfg-whatsapp-vendedor").value.replace(/\D/g, "")
  };

  if (!novaConfig.chave || !novaConfig.nome || !novaConfig.cidade) {
    alert("Preencha a chave Pix, o nome do recebedor e a cidade!");
    return;
  }

  db.ref("configuracoes/pix").set(novaConfig)
    .then(() => alert("Configurações salvas na nuvem!"))
    .catch((erro) => alert("Erro ao salvar: " + erro.message));
}

// 3. GERADOR OFICIAL DO CÓDIGO PIX (BANCO CENTRAL)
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

  const merchantAccount = formatarCampoEMV("00", "br.gov.bcb.pix") + formatarCampoEMV("01", configPixAtual.chave);
  const additionalData = formatarCampoEMV("05", txid);

  const payload =
    formatarCampoEMV("00", "01") +
    formatarCampoEMV("26", merchantAccount) +
    formatarCampoEMV("52", "0000") +
    formatarCampoEMV("53", "986") +
    formatarCampoEMV("54", valorFormatado) +
    formatarCampoEMV("58", "BR") +
    formatarCampoEMV("59", configPixAtual.nome) +
    formatarCampoEMV("60", configPixAtual.cidade) +
    formatarCampoEMV("62", additionalData) +
    "6304";

  return payload + calcularCRC16(payload);
}

// 4. FINALIZAR PEDIDO: SALVA NA NUVEM, GERA QR CODE E EXIBE RECIBO
let ultimoPedidoGerado = null;

function processarPedidoCompleto(dadosPedido) {
  dadosPedido.numero = dadosPedido.numero || Math.floor(1000 + Math.random() * 9000).toString();
  dadosPedido.data = dadosPedido.data || new Date().toLocaleString("pt-BR");
  dadosPedido.status = "Aguardando Pagamento Pix";

  // Salva o pedido no Firebase
  db.ref("pedidos/" + dadosPedido.numero).set(dadosPedido);

  // Gera o Pix Copia e Cola e o QR Code
  const codigoPix = gerarStringPix(dadosPedido.total, "PED" + dadosPedido.numero);
  document.getElementById("box-pix-checkout").style.display = "block";
  document.getElementById("campo-copia-cola").value = codigoPix;

  const containerQR = document.getElementById("qrcode-container");
  containerQR.innerHTML = "";
  new QRCode(containerQR, { text: codigoPix, width: 200, height: 200 });

  // Preenche e exibe o Recibo
  ultimoPedidoGerado = dadosPedido;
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
    const subtotal = (item.preco * item.quantidade).toFixed(2).replace(".", ",");
    tbody.innerHTML += `
      <tr>
        <td style="padding: 6px 0; border-bottom: 1px dotted #ccc;">${item.quantidade}x</td>
        <td style="padding: 6px 0; border-bottom: 1px dotted #ccc;">${item.nome}</td>
        <td style="padding: 6px 0; border-bottom: 1px dotted #ccc; text-align: right;">R$ ${subtotal}</td>
      </tr>
    `;
  });

  document.getElementById("recibo-valor-final").innerText = `R$ ${Number(dadosPedido.total).toFixed(2).replace(".", ",")}`;
  document.getElementById("box-recibo").style.display = "block";
}

function copiarCodigoPix() {
  const input = document.getElementById("campo-copia-cola");
  input.select();
  input.setSelectionRange(0, 99999);
  navigator.clipboard.writeText(input.value);
  alert("Código Pix Copia e Cola copiado!");
}

function enviarReciboWhatsApp() {
  if (!ultimoPedidoGerado) return;
  const p = ultimoPedidoGerado;
  let texto = `*COMPROVANTE DE PEDIDO #${p.numero}*\n*Produtos Vargem do Itacolomi*\n\n`;
  texto += `*Cliente:* ${p.cliente}\n*Entrega:* ${p.endereco}\n\n*Itens:*\n`;
  p.itens.forEach(i => {
    texto += `- ${i.quantidade}x ${i.nome} (R$ ${(i.preco * i.quantidade).toFixed(2).replace(".", ",")})\n`;
  });
  texto += `\n*Total: R$ ${Number(p.total).toFixed(2).replace(".", ",")}*\n_Segue anexo o comprovante do Pix!_`;

  window.open(`https://wa.me/${configPixAtual.whatsapp}?text=${encodeURIComponent(texto)}`, "_blank");
}
