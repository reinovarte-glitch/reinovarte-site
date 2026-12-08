/* =========================================================
   PÁGINAS PÚBLICAS
   1. Cursos   2. Carrossel de docentes   3. Ingressos   4. Login
   Cada bloco só roda se o elemento existir na página.
   ========================================================= */

/* ===== 1. CURSOS (index.html) ===== */
const listaCursos = document.getElementById("lista-cursos");
if (listaCursos) {
  listaCursos.innerHTML = db.ler("cursos").map((c) => `
    <div class="curso-card"><h3>${c.nome}</h3><p>${c.descricao}</p></div>
  `).join("");
}


/* ===== 2. CARROSSEL CÍCLICO DE DOCENTES (index.html) =====
   Sempre mostra 7 cards com o atual no centro; ao chegar no fim, volta ao início. */
const trilho = document.getElementById("docentes-trilho");
if (trilho) {
  const docentes = db.ler("docentes");
  let atual = 0;

  function desenharCarrossel() {
    const n = docentes.length;
    let html = "";
    for (let desloc = -3; desloc <= 3; desloc++) {
      const d = docentes[(((atual + desloc) % n) + n) % n];
      html += `
        <div class="docente-card ${desloc === 0 ? "ativo" : ""}">
          <img src="${d.foto}" alt="Foto de ${d.nome}">
          <h3>${d.nome}</h3>
          <p>${d.area}</p>
          ${d.rede ? `<a href="${d.rede}" target="_blank" rel="noopener">Rede social</a>` : ""}
        </div>`;
    }
    trilho.innerHTML = html;
  }

  document.querySelector(".carrossel-seta.anterior").addEventListener("click", () => { atual--; desenharCarrossel(); });
  document.querySelector(".carrossel-seta.proxima").addEventListener("click", () => { atual++; desenharCarrossel(); });
  desenharCarrossel();
}


/* ===== 3. INGRESSOS (ingressos.html) ===== */
const listaIngressos = document.getElementById("lista-ingressos");
if (listaIngressos) {
  listaIngressos.innerHTML = db.ler("ingressos").map((ing) => `
    <div class="ingresso-card">
      <img src="${ing.foto}" alt="">
      <div class="ingresso-info">
        <p class="ingresso-data">${formatar.data(ing.data)} – ${ing.hora}</p>
        <h3>${ing.titulo}</h3>
        <div class="ingresso-rodape">
          <span class="ingresso-preco">${formatar.dinheiro(ing.preco)}</span>
          <a href="compra.html?id=${ing.id}" class="botao botao-destaque">Comprar ingresso</a>
        </div>
      </div>
    </div>
  `).join("") || "<p>Nenhum ingresso disponível no momento.</p>";
}


/* ===== 4. LOGIN (login.html) =====
   Se veio de outra página (ex.: compra), volta para ela depois de entrar. */
const formLogin = document.getElementById("form-login");
if (formLogin) {
  formLogin.addEventListener("submit", (e) => {
    e.preventDefault();
    const ok = auth.entrar(formLogin.email.value.trim(), formLogin.senha.value);
    const voltar = new URLSearchParams(location.search).get("voltar");
    if (!ok) document.getElementById("login-aviso").hidden = false;
    else location.href = voltar && /^[\w-]+\.html/.test(voltar) ? voltar : "conta.html";
  });
}


/* ===== 5. CADASTRO (cadastro.html) =====
   Toda conta nova é do tipo Visitante. */
const formCadastro = document.getElementById("form-cadastro");
if (formCadastro) {
  formCadastro.addEventListener("submit", (e) => {
    e.preventDefault();
    const aviso = document.getElementById("cadastro-aviso");
    const { nome, email, senha, confirmar } = formCadastro;
    const usuarios = db.ler("usuarios");

    let erro = "";
    if (usuarios.some((u) => u.email === email.value.trim())) erro = "Já existe uma conta com esse e-mail.";
    else if (senha.value !== confirmar.value) erro = "As senhas não são iguais.";
    if (erro) { aviso.textContent = erro; aviso.hidden = false; return; }

    usuarios.push({ email: email.value.trim(), senha: senha.value, tipo: "visitante", nome: nome.value.trim() });
    db.salvar("usuarios", usuarios);
    auth.entrar(email.value.trim(), senha.value);
    location.href = "conta.html";
  });
}


/* ===== 6. COMPRA DE INGRESSO (compra.html?id=N) =====
   Pagamento SIMULADO. Depois: trocar a função pagar() pela integração com a InfinitePay. */
const areaCompra = document.getElementById("compra");
if (areaCompra) {
  const id = Number(new URLSearchParams(location.search).get("id"));
  const ing = db.ler("ingressos").find((i) => i.id === id);
  const usuario = auth.usuario();

  if (!ing) {
    areaCompra.innerHTML = `<h1>Ingresso não encontrado</h1><p><a href="ingressos.html">Ver ingressos disponíveis</a></p>`;
  } else if (!usuario) {
    location.href = "login.html?voltar=" + encodeURIComponent(`compra.html?id=${id}`);
  } else {
    areaCompra.innerHTML = `
      <h1>Comprar ingresso</h1>
      <div class="compra-grid">
        <div class="ingresso-card">
          <img src="${ing.foto}" alt="">
          <div class="ingresso-info">
            <p class="ingresso-data">${formatar.data(ing.data)} – ${ing.hora}</p>
            <h3>${ing.titulo}</h3>
            <p class="ingresso-preco">${formatar.dinheiro(ing.preco)} cada</p>
          </div>
        </div>

        <form class="login-caixa" id="form-compra">
          <label for="nome">Nome no ingresso</label>
          <input id="nome" value="${usuario.nome}" required>
          <label for="quantidade">Quantidade</label>
          <input id="quantidade" type="number" min="1" max="10" value="1" required>

          <fieldset class="compra-formas">
            <legend>Forma de pagamento</legend>
            <label><input type="radio" name="forma" value="Pix" checked> Pix</label>
            <label><input type="radio" name="forma" value="Cartão de crédito"> Cartão de crédito</label>
            <label><input type="radio" name="forma" value="Cartão de débito"> Cartão de débito</label>
          </fieldset>

          <p class="compra-total">Total: <strong id="total">${formatar.dinheiro(ing.preco)}</strong></p>
          <button type="submit" class="botao botao-destaque">Pagar com InfinitePay</button>
          <p class="login-rodape">Pagamento de teste: nenhum valor é cobrado.</p>
        </form>
      </div>`;

    const form = document.getElementById("form-compra");
    const total = () => ing.preco * Math.max(1, Number(form.quantidade.value) || 1);
    form.quantidade.addEventListener("input", () => {
      document.getElementById("total").textContent = formatar.dinheiro(total());
    });

    // Ponto de integração com a InfinitePay (por enquanto só registra a compra)
    function pagar(pedido) {
      const compras = db.ler("compras");
      compras.push({ id: db.novoId(compras), ...pedido });
      db.salvar("compras", compras);
      return Promise.resolve();
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      await pagar({
        email: usuario.email, titulo: ing.titulo, data: ing.data,
        quantidade: Number(form.quantidade.value), valor: total(), forma: form.forma.value,
      });
      areaCompra.innerHTML = `
        <div class="login-caixa compra-ok">
          <h1>Compra confirmada</h1>
          <p>${form.quantidade.value}× ${ing.titulo}, ${formatar.data(ing.data)} às ${ing.hora}.</p>
          <a href="conta.html" class="botao botao-destaque">Ver meus ingressos</a>
        </div>`;
    });
  }
}
