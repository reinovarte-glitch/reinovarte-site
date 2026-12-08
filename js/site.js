/* =========================================================
   PÁGINAS PÚBLICAS
   1. Cursos   2. Carrossel de docentes   3. Ingressos   4. Login
   Cada bloco só roda se o elemento existir na página.
   ========================================================= */

/* ===== 1. CURSOS (index.html) ===== */
// Texto do preço de um plano (valor 0 = a consultar)
function precoPlano(plano) {
  if (!plano.valor) return "Valor a consultar";
  return formatar.dinheiro(plano.valor) + (plano.unidade ? ` por ${plano.unidade}` : "");
}

const listaCursos = document.getElementById("lista-cursos");
if (listaCursos) {
  const planos = db.ler("planos");
  listaCursos.innerHTML = db.ler("cursos").map((c) => {
    const valores = planos.filter((p) => p.cursoId === c.id && p.valor).map((p) => p.valor);
    const preco = valores.length ? `A partir de ${formatar.dinheiro(Math.min(...valores))}` : "Valor a consultar";
    return `
      <div class="curso-card">
        <h3>${c.nome}</h3>
        <p>${c.descricao}</p>
        <p class="curso-horario">${c.horario}</p>
        <p class="curso-preco">${preco}</p>
        <a href="matricula.html?curso=${c.id}" class="botao botao-destaque">Matricule-se</a>
      </div>`;
  }).join("");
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
  listaIngressos.innerHTML = db.ler("ingressos").map((ing) => {
    const futuras = eventos.futuras(ing);
    const datas = futuras.slice(0, 3).map((s) => `<li>${formatar.data(s.data)} – ${eventos.horario(s)}</li>`).join("")
      + (futuras.length > 3 ? `<li>+ ${futuras.length - 3} data${futuras.length - 3 > 1 ? "s" : ""}</li>` : "");
    return `
    <div class="ingresso-card">
      <img src="${ing.foto}" alt="">
      <div class="ingresso-info">
        <ul class="ingresso-datas">${datas || "<li>Vendas encerradas</li>"}</ul>
        <h3>${ing.titulo}</h3>
        ${ing.sinopse ? `<p class="ingresso-sinopse">${ing.sinopse}</p>` : ""}
        ${ing.lugarMarcado === "Sim" ? `<p class="ingresso-tag">Lugar marcado</p>` : ""}
        <div class="ingresso-rodape">
          <span class="ingresso-preco">${formatar.dinheiro(ing.preco)}</span>
          ${futuras.length ? `<a href="compra.html?id=${ing.id}" class="botao botao-destaque">Comprar ingresso</a>` : ""}
        </div>
      </div>
    </div>`;
  }).join("") || "<p>Nenhum ingresso disponível no momento.</p>";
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
   Mostra a sinopse e as datas. A pessoa escolhe a data; se o evento tem lugar marcado, abre o mapa
   de assentos daquela data; se não, escolhe só a quantidade.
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
  } else if (!eventos.futuras(ing).length) {
    areaCompra.innerHTML = `<h1>${ing.titulo}</h1><p>As vendas deste evento estão encerradas. <a href="ingressos.html">Ver outros ingressos</a></p>`;
  } else {
    const marcado = eventos.marcado(ing);
    const LIMITE = 10;
    const sessoes = eventos.futuras(ing);
    let sessao = sessoes[0];
    let escolhidos = new Set();
    let quantidadeSolta = 1; // evento sem lugar marcado

    function montar() {
      const ocupados = eventos.ocupados(ing, sessao.id);

      areaCompra.innerHTML = `
        <div class="evento-detalhe">
          <img class="evento-foto" src="${ing.foto}" alt="">
          <div class="evento-texto">
            ${sessoes.length > 1
              ? `<label class="evento-data-escolha" for="sessao">Escolha a data</label>
                 <select id="sessao">${sessoes.map((s) => `<option value="${s.id}" ${s.id === sessao.id ? "selected" : ""}>${formatar.data(s.data)} – ${eventos.horario(s)}</option>`).join("")}</select>`
              : `<p class="ingresso-data">${formatar.data(sessao.data)} – ${eventos.horario(sessao)}</p>`}
            <h1>${ing.titulo}</h1>
            <p class="ingresso-preco">${formatar.dinheiro(ing.preco)} ${marcado ? "por lugar" : "por ingresso"}</p>
            <h2 class="evento-sub">Sinopse</h2>
            <p class="evento-sinopse">${ing.sinopse || "Sinopse em breve."}</p>
            ${marcado ? `<p class="ingresso-tag">Lugar marcado: escolha suas poltronas no mapa abaixo.</p>` : ""}
          </div>
        </div>

        ${marcado ? `
        <section class="mapa-secao" aria-labelledby="mapa-titulo">
          <h2 id="mapa-titulo">Escolha seus lugares</h2>
          ${eventos.legendaHtml}
          ${eventos.mapaHtml(ing, ocupados, escolhidos)}
        </section>` : ""}

        <form class="login-caixa compra-form" id="form-compra">
          <h2>Pagamento</h2>
          <label for="nome">Nome no ingresso</label>
          <input id="nome" value="${usuario.nome}" required>
          ${marcado
            ? `<p class="compra-lugares" id="resumo-lugares" aria-live="polite"></p>`
            : `<label for="quantidade">Quantidade</label>
               <input id="quantidade" type="number" min="1" max="${LIMITE}" value="${quantidadeSolta}" required>`}

          <fieldset class="compra-formas">
            <legend>Forma de pagamento</legend>
            <label><input type="radio" name="forma" value="Pix" checked> Pix</label>
            <label><input type="radio" name="forma" value="Cartão de crédito"> Cartão de crédito</label>
            <label><input type="radio" name="forma" value="Cartão de débito"> Cartão de débito</label>
          </fieldset>

          <p class="compra-total">Total: <strong id="total"></strong></p>
          <p class="login-aviso" id="compra-aviso" role="alert" hidden></p>
          <button type="submit" class="botao botao-destaque" id="botao-pagar">Pagar com InfinitePay</button>
          <p class="login-rodape">Pagamento de teste: nenhum valor é cobrado.</p>
        </form>`;

      const form = document.getElementById("form-compra");
      const aviso = document.getElementById("compra-aviso");
      const campoQuantidade = document.getElementById("quantidade"); // só existe em evento sem lugar marcado
      const quantidade = () => marcado ? escolhidos.size : Math.min(LIMITE, Math.max(1, Number(campoQuantidade.value) || 1));
      const total = () => ing.preco * quantidade();

      function atualizarResumo() {
        document.getElementById("total").textContent = formatar.dinheiro(total());
        if (marcado) {
          document.getElementById("resumo-lugares").innerHTML = escolhidos.size
            ? `Lugares: <strong>${eventos.ordenarLugares(escolhidos).join(", ")}</strong> (${escolhidos.size})`
            : "Nenhum lugar escolhido ainda.";
          document.getElementById("botao-pagar").disabled = escolhidos.size === 0;
        }
      }

      // Trocar de data: cada data tem seu próprio mapa de lugares
      document.getElementById("sessao")?.addEventListener("change", (e) => {
        sessao = sessoes.find((s) => s.id === Number(e.target.value));
        escolhidos = new Set();
        montar();
      });

      if (marcado) {
        areaCompra.querySelector(".mapa").addEventListener("click", (e) => {
          const botao = e.target.closest("[data-assento]");
          if (!botao || botao.disabled) return;
          const codigo = botao.dataset.assento;
          aviso.hidden = true;
          if (escolhidos.has(codigo)) escolhidos.delete(codigo);
          else if (escolhidos.size >= LIMITE) { aviso.textContent = `Você pode escolher até ${LIMITE} lugares por compra.`; aviso.hidden = false; return; }
          else escolhidos.add(codigo);
          const marcou = escolhidos.has(codigo);
          botao.classList.toggle("selecionado", marcou);
          botao.classList.toggle("livre", !marcou);
          botao.setAttribute("aria-pressed", marcou);
          atualizarResumo();
        });
      } else {
        campoQuantidade.addEventListener("input", () => { quantidadeSolta = quantidade(); atualizarResumo(); });
      }
      atualizarResumo();

      // Ponto de integração com a InfinitePay (por enquanto só registra a compra)
      function pagar(pedido) {
        const compras = db.ler("compras");
        compras.push({ id: db.novoId(compras), ...pedido });
        db.salvar("compras", compras);
        return Promise.resolve();
      }

      form.addEventListener("submit", async (e) => {
        e.preventDefault();

        // Confere de novo se alguém não levou o lugar enquanto a pessoa escolhia
        if (marcado) {
          const agora = eventos.ocupados(ing, sessao.id);
          const perdidos = [...escolhidos].filter((c) => agora.has(c));
          if (perdidos.length) {
            perdidos.forEach((c) => escolhidos.delete(c));
            aviso.textContent = `Estes lugares acabaram de ser vendidos: ${perdidos.join(", ")}. Escolha outros.`;
            aviso.hidden = false;
            const msg = aviso.textContent;
            montar();
            const novoAviso = document.getElementById("compra-aviso");
            novoAviso.textContent = msg; novoAviso.hidden = false;
            return;
          }
        }

        const assentos = marcado ? eventos.ordenarLugares(escolhidos) : undefined;
        const qtd = quantidade();
        await pagar({
          email: usuario.email, nome: document.getElementById("nome").value.trim() || usuario.nome,
          ingressoId: ing.id, sessaoId: sessao.id, titulo: ing.titulo, data: sessao.data,
          quantidade: qtd, valor: ing.preco * qtd, forma: new FormData(form).get("forma"), confirmado: false,
          ...(assentos && { assentos }),
        });
        areaCompra.innerHTML = `
          <div class="login-caixa compra-ok">
            <h1>Compra confirmada</h1>
            <p>${qtd}× ${ing.titulo}, ${formatar.data(sessao.data)} às ${eventos.horario(sessao)}.</p>
            ${assentos ? `<p>Lugares: <strong>${assentos.join(", ")}</strong></p>` : ""}
            <a href="conta.html#eventos" class="botao botao-destaque">Ver meus eventos</a>
          </div>`;
      });
    }

    montar();
  }
}


/* ===== 7. MATRÍCULA (matricula.html?curso=N) =====
   Curso → plano → matérias. O plano limita quantas matérias podem ser escolhidas,
   e só aparecem as matérias que a Direção marcou como disponíveis. */
const areaMatricula = document.getElementById("matricula");
if (areaMatricula) {
  const cursos = db.ler("cursos");
  const escolha = {
    cursoId: Number(new URLSearchParams(location.search).get("curso")) || cursos[0].id,
    planoId: null,
    materias: [],
  };

  function desenharMatricula() {
    const planos = db.ler("planos").filter((p) => p.cursoId === escolha.cursoId);
    if (!planos.some((p) => p.id === escolha.planoId)) escolha.planoId = planos[0]?.id;
    const plano = planos.find((p) => p.id === escolha.planoId);
    const disponiveis = cursoTemMaterias(escolha.cursoId)
      ? db.ler("materias").filter((m) => m.cursoId === escolha.cursoId && m.disponivel === "Sim")
      : [];
    const curso = cursos.find((c) => c.id === escolha.cursoId);

    // quantas matérias precisa escolher (0 = escolha livre, mínimo 1)
    const limite = plano?.materias ? Math.min(plano.materias, disponiveis.length) : disponiveis.length;
    const exigido = plano?.materias ? limite : Math.min(1, disponiveis.length);
    escolha.materias = escolha.materias.filter((id) => disponiveis.some((m) => m.id === id)).slice(0, limite);
    const completo = plano && escolha.materias.length >= exigido;

    areaMatricula.innerHTML = `
      <h1>Matrícula</h1>
      <div class="login-caixa matricula-caixa">
        <label for="curso">Curso</label>
        <select id="curso">${cursos.map((c) => `<option value="${c.id}" ${c.id === escolha.cursoId ? "selected" : ""}>${c.nome}</option>`).join("")}</select>
        <p class="curso-horario">${curso.horario}</p>

        <fieldset class="compra-formas">
          <legend>Modalidade</legend>
          ${planos.map((p) => `
            <label><input type="radio" name="plano" value="${p.id}" ${p.id === escolha.planoId ? "checked" : ""}>
              ${p.nome} – ${precoPlano(p)}</label>`).join("") || "<p>Nenhuma modalidade cadastrada.</p>"}
        </fieldset>

        ${disponiveis.length ? `
        <fieldset class="compra-formas">
          <legend>Matérias ${plano?.materias ? `(escolha ${limite})` : "(escolha quantas quiser)"}</legend>
          ${disponiveis.map((m) => {
            const marcada = escolha.materias.includes(m.id);
            const bloqueada = !marcada && escolha.materias.length >= limite;
            return `<label class="${bloqueada ? "bloqueada" : ""}"><input type="checkbox" value="${m.id}" ${marcada ? "checked" : ""} ${bloqueada ? "disabled" : ""}> ${m.nome}</label>`;
          }).join("")}
        </fieldset>
        <p class="login-rodape">${escolha.materias.length} de ${plano?.materias ? limite : "quantas quiser"} selecionada(s)</p>` : ""}

        <p class="compra-total">${plano ? precoPlano(plano) : ""}</p>
        <button class="botao botao-destaque" id="confirmar" ${completo ? "" : "disabled"}>Confirmar matrícula</button>
      </div>`;
  }

  areaMatricula.addEventListener("change", (e) => {
    if (e.target.id === "curso") { escolha.cursoId = Number(e.target.value); escolha.materias = []; }
    if (e.target.name === "plano") escolha.planoId = Number(e.target.value);
    if (e.target.type === "checkbox") {
      const id = Number(e.target.value);
      escolha.materias = e.target.checked ? [...escolha.materias, id] : escolha.materias.filter((x) => x !== id);
    }
    desenharMatricula();
  });

  areaMatricula.addEventListener("click", (e) => {
    if (e.target.id !== "confirmar") return;
    const usuario = auth.usuario();
    if (!usuario) {
      location.href = "login.html?voltar=" + encodeURIComponent(`matricula.html?curso=${escolha.cursoId}`);
      return;
    }
    const plano = db.ler("planos").find((p) => p.id === escolha.planoId);
    const nomes = db.ler("materias").filter((m) => escolha.materias.includes(m.id)).map((m) => m.nome);
    const matriculas = db.ler("matriculas");
    matriculas.push({
      id: db.novoId(matriculas), email: usuario.email, nome: usuario.nome, cursoId: escolha.cursoId,
      plano: plano.nome, planoId: plano.id, materias: nomes.join(", "), materiaIds: escolha.materias, valor: plano.valor, data: new Date().toISOString().slice(0, 10),
    });
    db.salvar("matriculas", matriculas);
    areaMatricula.innerHTML = `
      <div class="login-caixa compra-ok">
        <h1>Matrícula enviada</h1>
        <p>${cursos.find((c) => c.id === escolha.cursoId).nome}, ${plano.nome}${nomes.length ? `: ${nomes.join(", ")}` : ""}.</p>
        <a href="conta.html" class="botao botao-destaque">Ir para minha conta</a>
      </div>`;
  });

  desenharMatricula();
}
