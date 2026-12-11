// Cantina · catálogo, cálculo de exibição e checkout.
(() => {
  const form = document.getElementById("cantina-form");
  if (!form) return;

  const login = document.getElementById("cantina-login");
  const catalogo = document.getElementById("cantina-catalogo");
  const descontoAviso = document.getElementById("cantina-desconto");
  const status = document.getElementById("cantina-status");
  const totalEl = document.getElementById("cantina-total");
  const submit = form.querySelector('button[type="submit"]');

  const moeda = (centavos) => new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(centavos / 100);

  function mostrarStatus(mensagem, erro = false) {
    status.textContent = mensagem;
    status.classList.toggle("erro", erro);
    status.hidden = false;
  }

  function cents(produto) {
    const valor = Math.round(Number(produto.preco) * 100);
    if (!Number.isSafeInteger(valor) || valor <= 0) {
      throw new Error(`O produto "${produto.nome}" tem um preço inválido.`);
    }
    return valor;
  }

  function descontoPercentual(produto) {
    const valor = Number(produto.descontoAluno ?? 0);
    if (!Number.isInteger(valor) || valor < 0 || valor > 100) {
      throw new Error(`O produto "${produto.nome}" tem um desconto inválido.`);
    }
    return valor;
  }

  function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (caractere) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[caractere]);
  }

  const usuario = auth.usuario();
  if (!usuario) {
    login.innerHTML = 'Para fazer um pedido, <a href="login.html">entre na sua conta</a>.';
    login.hidden = false;
    return;
  }

  const ehAluno = usuario.tipo === "aluno";
  document.getElementById("cantina-nome").value = usuario.nome || usuario.email || "";
  descontoAviso.hidden = !ehAluno;
  descontoAviso.textContent = "Os preços com desconto para alunos são aplicados automaticamente no pedido.";

  let produtos;
  try {
    produtos = db.ler("produtosCantina")
      .filter((produto) => produto.ativo !== false && produto.ativo !== "Não");

    for (const produto of produtos) {
      cents(produto);
      descontoPercentual(produto);
    }
  } catch (erro) {
    console.error("Catálogo da Cantina inválido:", erro);
    mostrarStatus("Há um produto com preço ou desconto inválido. Avise a Direção.", true);
    return;
  }

  if (!produtos.length) {
    catalogo.innerHTML = '<p class="cantina-vazio">Ainda não há produtos disponíveis.</p>';
    mostrarStatus("Ainda não há produtos disponíveis no momento.");
    return;
  }

  catalogo.innerHTML = produtos.map((produto) => {
    const valor = cents(produto);
    const desconto = descontoPercentual(produto);
    const valorAluno = Math.round(valor * (100 - desconto) / 100);
    const preco = ehAluno && desconto > 0
      ? `<span class="cantina-preco-antigo">${moeda(valor)}</span><strong>${moeda(valorAluno)}</strong><small>${desconto}% de desconto para alunos</small>`
      : `<strong>${moeda(valor)}</strong>`;

    return `<article class="cantina-item">
      <div class="cantina-item-titulo">
        <h2>${escapar(produto.nome)}</h2>
        <p>${escapar(produto.descricao)}</p>
      </div>
      <div class="cantina-item-preco">${preco}</div>
      <label class="cantina-quantidade">Qtd.
        <input type="number" min="0" max="10" value="0" inputmode="numeric" data-quantidade="${escapar(produto.id)}" aria-label="Quantidade de ${escapar(produto.nome)}">
      </label>
    </article>`;
  }).join("");

  form.hidden = false;

  function atualizarTotal() {
    let total = 0;
    let selecionados = 0;
    let quantidadeTotal = 0;

    for (const input of catalogo.querySelectorAll("[data-quantidade]")) {
      const quantidade = Number(input.value);
      const produto = produtos.find((item) => String(item.id) === input.dataset.quantidade);
      if (!Number.isInteger(quantidade) || quantidade < 0 || quantidade > 10 || !produto) {
        submit.disabled = true;
        return;
      }
      if (quantidade > 0) {
        selecionados++;
        quantidadeTotal += quantidade;
        const preco = cents(produto);
        const desconto = ehAluno ? descontoPercentual(produto) : 0;
        total += Math.round(preco * (100 - desconto) / 100) * quantidade;
      }
    }

    totalEl.textContent = moeda(total);
    submit.disabled = selecionados === 0 || quantidadeTotal > 10;
    if (quantidadeTotal > 10) {
      mostrarStatus("O limite é de 10 unidades por pedido.", true);
    } else if (status.textContent === "O limite é de 10 unidades por pedido.") {
      status.hidden = true;
      status.classList.remove("erro");
    }
  }

  catalogo.addEventListener("input", atualizarTotal);
  atualizarTotal();

  const params = new URLSearchParams(location.search);
  const orderNsu = params.get("order_nsu");
  const transactionNsu = params.get("transaction_nsu");
  const receiptUrl = params.get("receipt_url");

  if (orderNsu && transactionNsu && receiptUrl) {
    db.confirmarPagamentoCantina({ orderNsu, transactionNsu, receiptUrl })
      .then((resultado) => {
        mostrarStatus(resultado?.status === "pago"
          ? "Pagamento confirmado. Seu pedido está registrado para retirada no balcão."
          : "Pagamento recebido e em confirmação. Consulte a Direção se o pedido não for atualizado.");
        history.replaceState({}, "", location.pathname);
      })
      .catch((erro) => {
        console.error("Confirmação do pagamento da Cantina:", erro);
        mostrarStatus(erro.message || "Não foi possível confirmar o pagamento. Tente novamente ou procure a Direção.", true);
      });
  }

  form.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    submit.disabled = true;
    const itens = [...catalogo.querySelectorAll("[data-quantidade]")]
      .map((input) => ({ produtoId: Number(input.dataset.quantidade), quantidade: Number(input.value) }))
      .filter((item) => item.quantidade > 0);
    const dados = new FormData(form);

    try {
      const resultado = await db.criarPedidoCantina({
        nome: dados.get("nome"),
        observacoes: dados.get("observacoes"),
        metodo: dados.get("metodo"),
        itens,
      });

      if (resultado.checkoutUrl) {
        location.assign(resultado.checkoutUrl);
        return;
      }

      mostrarStatus(resultado.status === "pago"
        ? "Pedido registrado. O valor foi coberto pelo desconto."
        : "Pedido enviado. Pague em dinheiro no balcão ao retirar.");
      form.reset();
      atualizarTotal();
    } catch (erro) {
      console.error("Pedido da Cantina:", erro);
      mostrarStatus(erro.message || "Não foi possível enviar o pedido. Tente novamente.", true);
      atualizarTotal();
    }
  });
})();
