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
    const incluso = valor === 0 && ["molho", "proteina"].includes(produto.etapa);
    if (!Number.isSafeInteger(valor) || (valor <= 0 && !incluso)) {
      throw new Error(`O produto "${produto.nome}" tem um preço inválido.`);
    }
    return valor;
  }

  // preço para aluno em centavos; produtos antigos ainda podem ter só o desconto em %
  function centsAluno(produto) {
    const cheio = cents(produto);
    if (produto.precoAluno === undefined) {
      return Math.round(cheio * (100 - Number(produto.descontoAluno || 0)) / 100);
    }
    const aluno = Math.round(Number(produto.precoAluno) * 100);
    return aluno > 0 && aluno < cheio ? aluno : cheio;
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

  document.getElementById("cantina-carregando")?.remove();
  const usuario = auth.usuario();
  if (!usuario) {
    login.innerHTML = 'Para fazer um pedido, <a href="login.html">entre na sua conta</a>.';
    login.hidden = false;
    return;
  }

  const ehAluno = usuario.tipo === "aluno";
  document.getElementById("cantina-nome").value = usuario.nome || usuario.email || "";
  descontoAviso.hidden = !ehAluno;
  descontoAviso.textContent = "Os preços de aluno são aplicados automaticamente no pedido.";

  let produtos;
  try {
    produtos = db.ler("produtosCantina")
      .filter((produto) => produto.ativo !== false && produto.ativo !== "Não");

    for (const produto of produtos) {
      cents(produto);
    }
  } catch (erro) {
    console.error("Catálogo da Cantina inválido:", erro);
    mostrarStatus("Há um produto com preço inválido. Avise a Direção.", true);
    return;
  }

  if (!produtos.length) {
    catalogo.innerHTML = '<p class="cantina-vazio">Ainda não há produtos disponíveis.</p>';
    mostrarStatus("Ainda não há produtos disponíveis no momento.");
    return;
  }

  const cartao = (produto) => {
    const valor = cents(produto);
    const valorAluno = centsAluno(produto);
    const preco = ehAluno && valorAluno < valor
      ? `<span class="cantina-preco-antigo">${moeda(valor)}</span><strong>${moeda(valorAluno)}</strong><small>Preço de aluno</small>`
      : `<strong>${valor ? moeda(valor) : "Incluso"}</strong>`;

    const nome = escapar(produto.nome);
    return `<article class="cantina-item">
      <div class="cantina-item-titulo">
        <h3>${nome}</h3>
        <p>${escapar(produto.descricao)}</p>
        <div class="cantina-item-preco">${preco}</div>
      </div>
      <div class="cantina-item-lado">
        ${produto.foto ? `<img src="${escapar(produto.foto)}" alt="" loading="lazy" decoding="async">` : ""}
        <div class="cantina-quantidade">
          <button type="button" data-passo="-1" aria-label="Tirar um: ${nome}">−</button>
          <input type="text" readonly value="0" data-quantidade="${escapar(produto.id)}" aria-label="Quantidade de ${nome}">
          <button type="button" data-passo="1" aria-label="Adicionar um: ${nome}">+</button>
        </div>
      </div>
    </article>`;
  };

  const categorias = db.ler("categoriasCantina");
  const ETAPAS = [["massa", "1. Escolha a massa"], ["molho", "2. Escolha o molho"], ["proteina", "3. Escolha a proteína"]];
  const etapaDe = (p) => ETAPAS.some(([id]) => id === p.etapa) ? p.etapa : "";
  const avulsos = produtos.filter((p) => !etapaDe(p));
  const grupos = categorias.map((c) => ({
    id: c.id, nome: c.nome, itens: avulsos.filter((p) => Number(p.categoriaId) === Number(c.id)),
  }));
  const soltos = avulsos.filter((p) => !categorias.some((c) => Number(c.id) === Number(p.categoriaId)));
  grupos.push({ id: 0, nome: "Outros", itens: soltos });
  const comItens = grupos.filter((g) => g.itens.length);
  const temCategorias = comItens.some((g) => g.id !== 0) || avulsos.length < produtos.length;
  if (avulsos.length < produtos.length) {
    comItens.unshift({ id: "macarrao", nome: "Monte seu macarrão", itens: produtos.filter(etapaDe) });
  }
  const grade = (itens) => `<div class="cantina-grade">${itens.map(cartao).join("")}</div>`;
  const passos = (itens) => ETAPAS.map(([id, titulo]) =>
    `<h3 class="cantina-passo">${titulo}</h3>${grade(itens.filter((p) => p.etapa === id))}`).join("");
  catalogo.innerHTML = comItens.map((g) => `<section class="cantina-secao" id="categoria-${g.id}">
      ${temCategorias ? `<h2>${escapar(g.nome)}</h2>` : ""}
      ${g.id === "macarrao" ? passos(g.itens) : grade(g.itens)}
    </section>`).join("");
  const atalhos = document.getElementById("cantina-categorias");
  atalhos.hidden = comItens.length < 2;
  atalhos.innerHTML = comItens.map((g) => `<button type="button" data-categoria="${g.id}">${escapar(g.nome)}</button>`).join("");
  atalhos.addEventListener("click", (evento) => {
    const id = evento.target.dataset.categoria;
    if (id !== undefined) document.getElementById(`categoria-${id}`).scrollIntoView({ behavior: "smooth" });
  });

  form.hidden = false;

  const itensSacola = document.getElementById("cantina-itens");
  const barra = document.getElementById("cantina-barra");
  const aviso = document.getElementById("cantina-falta");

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
        total += (ehAluno ? centsAluno(produto) : preco) * quantidade;
      }
    }

    totalEl.textContent = moeda(total);
    const escolhidos = [...catalogo.querySelectorAll("[data-quantidade]")].filter((i) => Number(i.value) > 0);
    itensSacola.innerHTML = escolhidos.map((i) => {
      const produto = produtos.find((p) => String(p.id) === i.dataset.quantidade);
      return `<li><b>${i.value}×</b> ${escapar(produto.nome)}</li>`;
    }).join("") || "<li>Toque em + para adicionar.</li>";
    barra.hidden = !quantidadeTotal;
    barra.textContent = `Ver sacola (${quantidadeTotal}) · ${moeda(total)}`;
    for (const botaoPasso of catalogo.querySelectorAll("[data-passo]")) {
      const input = botaoPasso.parentElement.querySelector("input");
      botaoPasso.disabled = botaoPasso.dataset.passo === "1" ? quantidadeTotal >= 10 : Number(input.value) === 0;
    }
    // cada massa pede pelo menos um molho e uma proteína
    const porEtapa = { massa: 0, molho: 0, proteina: 0 };
    for (const i of escolhidos) {
      const { etapa } = produtos.find((p) => String(p.id) === i.dataset.quantidade);
      if (etapa in porEtapa) porEtapa[etapa] += Number(i.value);
    }
    const { massa, molho, proteina } = porEtapa;
    const faltam = [];
    if ((molho || proteina) && !massa) faltam.push("a massa");
    if (molho < massa) faltam.push("o molho");
    if (proteina < massa) faltam.push("a proteína");
    aviso.hidden = !faltam.length;
    aviso.textContent = faltam.length ? `Para completar o macarrão, escolha ${faltam.join(" e ")}.` : "";
    submit.disabled = selecionados === 0 || quantidadeTotal > 10 || faltam.length > 0;
  }

  catalogo.addEventListener("click", (evento) => {
    const botaoPasso = evento.target.closest("[data-passo]");
    if (!botaoPasso) return;
    const input = botaoPasso.parentElement.querySelector("input");
    input.value = Math.max(0, Number(input.value) + Number(botaoPasso.dataset.passo));
    atualizarTotal();
  });
  const semAcento = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  document.getElementById("cantina-busca").addEventListener("input", (evento) => {
    const termo = semAcento(evento.target.value);
    catalogo.querySelectorAll(".cantina-item").forEach((item) => {
      item.hidden = !semAcento(item.querySelector(".cantina-item-titulo").textContent).includes(termo);
    });
    catalogo.querySelectorAll(".cantina-secao").forEach((secao) => {
      secao.hidden = !secao.querySelector(".cantina-item:not([hidden])");
    });
  });
  // Enter na busca não envia o pedido
  document.getElementById("cantina-busca").addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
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
