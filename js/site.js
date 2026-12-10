/* =========================================================
   PÁGINAS PÚBLICAS
   1. Cursos   2. Carrossel de docentes   3. Lista de eventos   4. Página do evento
   5. Login   6. Cadastro   7. Matrícula
   Cada bloco só roda se o elemento dele existir na página.
   ========================================================= */

/* ===== 1. CURSOS (index.html) ===== */
// Duração e docentes do curso (os docentes vêm das matérias; o curso em si não tem docente)
const professores = (c) => {
  const nomes = docentesDoCurso(c).map((d) => escapar(d.nome));
  return (textoDuracao(c) ? `<p class="curso-horario">Duração: ${textoDuracao(c)}</p>` : "")
    + (nomes.length ? `<p class="curso-horario">Com ${nomes.join(", ")}</p>` : "");
};
const listaCursos = document.getElementById("lista-cursos");
if (listaCursos) {
  const planos = db.ler("planos");
  listaCursos.innerHTML = db.ler("cursos").filter((c) => c.oculto !== "Sim").map((c) => {
    const valores = planos.filter((p) => p.cursoId === c.id && p.valor).map((p) => p.valor);
    const preco = valores.length ? `A partir de ${formatar.dinheiro(Math.min(...valores))}` : "Valor a consultar";
    return `
      <div class="curso-card">
        <h3>${escapar(c.nome)}</h3>
        <p>${escapar(c.descricao)}</p>
        <p class="curso-horario">${escapar(c.horario)}</p>
        ${professores(c)}
        <p class="curso-preco">${preco}</p>
        <a href="matricula.html?curso=${c.id}" class="botao botao-destaque">Matricule-se</a>
      </div>`;
  }).join("") || `<p class="vazio">Em breve, novos cursos.</p>`;
}


/* ===== 2. CARROSSEL CÍCLICO DE DOCENTES (index.html) ===== */
const trilho = document.getElementById("docentes-trilho");
if (trilho) {
  const docentes = ordenarDocentes(db.ler("docentes")).filter((d) => d.oculto !== "Sim");
  let atual = 0;

  const cartaoDocente = (d, ativo = false) => `
    <div class="docente-card${ativo ? " ativo" : ""}">
      <img src="${escapar(d.foto)}" alt="Foto de ${escapar(d.nome)}">
      <h3>${escapar(d.nome)}</h3>
      <p>${escapar(d.area)}</p>
      ${d.rede ? `<a href="${escapar(d.rede)}" target="_blank" rel="noopener">Rede social</a>` : ""}
    </div>`;

  function ajustarAlturaCarrossel() {
    const medicao = document.createElement("div");
    medicao.className = "carrossel-trilho";
    Object.assign(medicao.style, {
      position: "absolute",
      left: "-10000px",
      top: "0",
      visibility: "hidden",
      pointerEvents: "none",
      width: `${trilho.clientWidth}px`,
    });
    medicao.innerHTML = docentes.map((d) => cartaoDocente(d, true)).join("");
    document.body.append(medicao);
    const altura = Math.ceil([...medicao.children]
      .reduce((maior, card) => Math.max(maior, card.getBoundingClientRect().height), 0));
    medicao.remove();
    trilho.style.minHeight = `${altura}px`;
  }

  function desenharCarrossel() {
    const n = docentes.length;
    const visiveis = Math.min(7, n);            // com poucos docentes, ninguém aparece repetido
    const inicio = -Math.floor((visiveis - 1) / 2);
    let html = "";
    for (let i = 0; i < visiveis; i++) {
      const desloc = inicio + i;
      const d = docentes[(((atual + desloc) % n) + n) % n];
      html += cartaoDocente(d, desloc === 0);
    }
    trilho.innerHTML = html;
  }

  // troca de professor com um deslize suave (dir: 1 = próximo, -1 = anterior)
  function mudar(dir) {
    atual += dir;
    desenharCarrossel();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const opcoes = { duration: 350, easing: "ease-out" };
    const cards = [...trilho.children];
    const centro = cards.findIndex((c) => c.classList.contains("ativo"));
    const passo = cards[centro].offsetWidth + 16; // largura do card + gap
    const apagado = { opacity: .45, transform: "scale(.92)" }, aceso = { opacity: 1, transform: "scale(1)" };
    trilho.animate([{ transform: `translateX(${dir * passo}px)` }, { transform: "none" }], opcoes);
    cards[centro].animate([apagado, aceso], opcoes);
    cards[centro - dir]?.animate([aceso, apagado], opcoes);
  }

  const secaoDocentes = trilho.closest(".docentes");
  if (!docentes.length) secaoDocentes.hidden = true;   // nada cadastrado: a seção inteira some
  else {
    const setas = document.querySelectorAll(".carrossel-seta");
    if (docentes.length < 2) setas.forEach((b) => (b.hidden = true));
    document.querySelector(".carrossel-seta.anterior").addEventListener("click", () => mudar(-1));
    document.querySelector(".carrossel-seta.proxima").addEventListener("click", () => mudar(1));
    desenharCarrossel();
    ajustarAlturaCarrossel();
    window.addEventListener("resize", ajustarAlturaCarrossel);
  }
}


/* ===== 3. LISTA DE EVENTOS (ingressos.html) =====
   Só aparecem eventos com sessões futuras. */
const sessoesFuturas = (eventoId) => db.ler("sessoes")
  .filter((s) => s.eventoId === eventoId && s.data >= hoje)
  .sort((a, b) => (a.data + a.inicio).localeCompare(b.data + b.inicio));

const listaIngressos = document.getElementById("lista-ingressos");
if (listaIngressos && auth.usuario()?.tipo === "direcao") {
  document.body.insertAdjacentHTML("beforeend", '<a class="botao-mais" href="conta.html?novo=evento#dir-eventos" aria-label="Criar evento" title="Criar evento">+</a>');
}
if (listaIngressos) {
  listaIngressos.innerHTML = db.ler("eventos").map((ev) => {
    const sessoes = sessoesFuturas(ev.id);
    if (!sessoes.length) return "";
    const quando = sessoes.length > 1
      ? `${sessoes.length} sessões a partir de ${formatar.data(sessoes[0].data)}`
      : `${formatar.data(sessoes[0].data)}, ${sessoes[0].inicio}`;
    return `
      <a class="ingresso-card" href="evento.html?id=${ev.id}">
        <img src="${escapar(ev.foto)}" alt="">
        <div class="ingresso-info">
          <p class="ingresso-data">${quando}</p>
          <h3>${escapar(ev.titulo)}</h3>
          <div class="ingresso-rodape">
            <span class="ingresso-preco">${formatar.dinheiro(ev.preco)}</span>
            <span class="botao botao-destaque">Ver evento</span>
          </div>
        </div>
      </a>`;
  }).join("") || "<p>Nenhum evento com ingressos à venda no momento.</p>";
}


/* ===== 4. PÁGINA DO EVENTO (evento.html?id=N) =====
   Sinopse, escolha da sessão e, se tiver lugar marcado, o mapa de assentos. */
const areaEvento = document.getElementById("evento");
if (areaEvento) {
  const id = Number(new URLSearchParams(location.search).get("id"));
  const ev = db.ler("eventos").find((e) => e.id === id);
  const sessoes = ev ? sessoesFuturas(ev.id) : [];
  const marcado = ev?.lugarMarcado === "Sim";
  const escolha = { sessaoId: sessoes[0]?.id, assentos: [], quantidade: 1 };

  const ocupados = () => db.ler("compras")
    .filter((c) => c.sessaoId === escolha.sessaoId)
    .flatMap((c) => c.assentos.split(",").map((a) => a.trim()).filter(Boolean));

  function mapaAssentos() {
    if (!ev.mapa?.seats?.length) return `<p class="vazio">O mapa desta sala ainda não foi montado.</p>`;
    const tomados = ocupados();
    const palcoPadrao = ev.mapa.version === 2 || Array.isArray(ev.mapa.areas) ? "" : `<div class="palco">Palco</div>`;
    return palcoPadrao +
      mapaHtml(ev.mapa, (lugar) => tomados.includes(lugar) ? "ocupado" : escolha.assentos.includes(lugar) ? "escolhido" : "") +
      `<p class="assentos-legenda"><span class="assento"></span> Livre <span class="assento escolhido"></span> Escolhido <span class="assento ocupado"></span> Ocupado</p>`;
  }

  function desenharEvento() {
    const qtd = marcado ? escolha.assentos.length : escolha.quantidade;
    const fotosDivulgacao = Array.isArray(ev.fotosDivulgacao) ? ev.fotosDivulgacao : [];
    const galeria = fotosDivulgacao.length ? `
      <section class="evento-galeria">
        <h2>Fotos de divulgação</h2>
        <div class="evento-galeria-grade">${fotosDivulgacao.map((foto, i) => `
          <img src="${escapar(foto)}" alt="Foto de divulgação ${i + 1} de ${escapar(ev.titulo)}">`).join("")}
        </div>
      </section>` : "";
    areaEvento.innerHTML = `
      <h1 class="evento-titulo">${escapar(ev.titulo)}</h1>
      <div class="evento-grid">
        <div class="evento-informacoes">
          <div class="evento-introducao">
            <div class="evento-capa"><img src="${escapar(ev.foto)}" alt="Imagem de divulgação de ${escapar(ev.titulo)}"></div>
            <div>
              <p class="evento-sinopse">${escapar(ev.sinopse)}</p>
              <p class="ingresso-preco">${formatar.dinheiro(ev.preco)} por ingresso</p>
            </div>
          </div>
          ${galeria}
        </div>

        <div class="login-caixa">
          <fieldset class="opcoes">
            <legend>Escolha a sessão</legend>
            ${sessoes.map((s) => `
              <label><input type="radio" name="sessao" value="${s.id}" ${s.id === escolha.sessaoId ? "checked" : ""}>
                ${DIAS[new Date(s.data + "T12:00").getDay()]}, ${formatar.data(s.data)}, ${s.inicio} às ${s.fim}</label>`).join("")}
          </fieldset>

          ${marcado ? `<h2 class="subtitulo">Escolha os assentos</h2>${mapaAssentos()}
            <p>${escolha.assentos.length ? `Assentos: ${escolha.assentos.join(", ")}` : "Toque nos assentos livres para escolher."}</p>`
          : `<label for="quantidade">Quantidade</label>
             <input id="quantidade" type="number" min="1" max="10" value="${escolha.quantidade}">`}

          <p class="compra-total">Total: ${formatar.dinheiro(ev.preco * qtd)}</p>
          <button class="botao botao-destaque" id="comprar" ${qtd ? "" : "disabled"}>Comprar ingresso</button>
        </div>
      </div>`;
  }

  if (!ev || !sessoes.length) {
    areaEvento.innerHTML = `<h1>Evento indisponível</h1><p><a href="ingressos.html">Ver eventos com ingressos à venda</a></p>`;
  } else {
    areaEvento.addEventListener("change", (e) => {
      if (e.target.name === "sessao") { escolha.sessaoId = Number(e.target.value); escolha.assentos = []; desenharEvento(); }
      if (e.target.id === "quantidade") { escolha.quantidade = Math.min(10, Math.max(1, Number(e.target.value) || 1)); desenharEvento(); }
    });

    areaEvento.addEventListener("click", async (e) => {
      const lugar = e.target.dataset.assento;
      if (lugar) {
        escolha.assentos = escolha.assentos.includes(lugar)
          ? escolha.assentos.filter((a) => a !== lugar)
          : [...escolha.assentos, lugar];
        return desenharEvento();
      }
      if (e.target.id !== "comprar") return;

      const usuario = auth.usuario();
      if (!usuario) { location.href = "login.html?voltar=" + encodeURIComponent(`evento.html?id=${id}`); return; }

      const qtd = marcado ? escolha.assentos.length : escolha.quantidade;
      const sessao = sessoes.find((s) => s.id === escolha.sessaoId);
      const descricao = `Ingresso: ${ev.titulo} (${qtd}×${marcado ? ", " + escolha.assentos.join(", ") : ""})`;
      const forma = await pagar(`${descricao}, ${formatar.data(sessao.data)} às ${sessao.inicio}`, ev.preco * qtd);
      if (!forma) return;

      const compras = db.ler("compras");
      compras.push({ id: db.novoId(compras), email: usuario.email, nome: usuario.nome, eventoId: ev.id, sessaoId: sessao.id,
        quantidade: qtd, assentos: escolha.assentos.join(", "), valor: ev.preco * qtd, presenca: "Pendente" });
      db.salvar("compras", compras);
      registrarTransacao(usuario.email, descricao, ev.preco * qtd, forma);

      areaEvento.innerHTML = `
        <div class="login-caixa compra-ok">
          <h1>Compra confirmada</h1>
          <p>${escapar(ev.titulo)}, ${formatar.data(sessao.data)} às ${sessao.inicio}${marcado ? `. Assentos ${escolha.assentos.join(", ")}` : ""}.</p>
          <a href="conta.html#eventos" class="botao botao-destaque">Ver meus eventos</a>
        </div>`;
    });

    desenharEvento();
  }
}


/* ===== 5. LOGIN (login.html) =====
   Se veio de outra página (ex.: compra), volta para ela depois de entrar. */
const formLogin = document.getElementById("form-login");
if (formLogin) {
  formLogin.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ok = await auth.entrar(formLogin.email.value.trim(), formLogin.senha.value);
    const voltar = new URLSearchParams(location.search).get("voltar");
    if (!ok) document.getElementById("login-aviso").hidden = false;
    else location.href = voltar && /^[\w-]+\.html/.test(voltar) ? voltar : "conta.html";
  });
}


/* --- Google (login.html e cadastro.html; só funciona com o Firebase) --- */
const botaoGoogle = document.getElementById("entrar-google");
if (botaoGoogle && auth.entrarGoogle) {
  botaoGoogle.hidden = false;
  botaoGoogle.addEventListener("click", async () => {
    const aviso = document.getElementById("google-aviso");
    aviso.hidden = true;
    try {
      await auth.entrarGoogle();
      const voltar = new URLSearchParams(location.search).get("voltar");
      location.href = voltar && /^[\w-]+\.html/.test(voltar) ? voltar : "conta.html";
    } catch (e) {
      console.error(e);
      if (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request") return;
      aviso.textContent = e.code === "auth/popup-blocked"
        ? "O navegador bloqueou a janela do Google. Libere os pop-ups e tente de novo."
        : "Não foi possível entrar com o Google.";
      aviso.hidden = false;
    }
  });
}


/* --- Já sou aluno (ja-sou-aluno.html) --- */
const formVinculo = document.getElementById("form-vinculo");
if (formVinculo) {
  const PENDENTE = "reinovarte:vinculo-pendente";
  const aviso = document.getElementById("vinculo-aviso");
  const avisar = (texto) => { aviso.textContent = texto; aviso.hidden = false; };

  async function vincular(alunoId) {
    if (db.vincular) { // Firebase: quem valida são as regras do banco
      try { await db.vincular(alunoId); } catch (erro) {
        console.error(erro);
        return avisar(erro.message);
      }
      sessionStorage.removeItem(PENDENTE);
      location.href = "conta.html";
      return;
    }
    const eu = auth.usuario();
    const lista = db.ler("alunos");
    const aluno = lista.find((a) => a.id === alunoId);
    sessionStorage.removeItem(PENDENTE);
    if (!aluno || (aluno.vinculado && aluno.email !== eu.email) || lista.some((a) => a.id !== alunoId && a.email === eu.email))
      return avisar("Não foi possível ligar este cadastro à sua conta. Fale com a Direção.");
    Object.assign(aluno, { email: eu.email, vinculado: true });
    await db.salvar("alunos", lista); // cursos, notas e cobranças vêm junto pelo cadastro
    if (eu.tipo === "visitante") await auth.atualizar({ tipo: "aluno" });
    location.href = "conta.html";
  }

  formVinculo.addEventListener("submit", async (e) => {
    e.preventDefault();
    aviso.hidden = true;
    const v = (id) => document.getElementById(id).value;
    let achado;
    try {
      achado = await db.lerVinculo(await codigoVinculo(v("numero"), v("cpf"), v("nome")));
    } catch (erro) {
      console.error(erro);
      return avisar(erro.code === "permission-denied"
        ? "A consulta está bloqueada no banco (publique o firestore.rules novo)."
        : "Não foi possível consultar. Abra o site por https ou localhost e tente de novo.");
    }
    if (!achado?.alunoId) return avisar("Os dados não conferem. Revise ou fale com a Direção.");
    if (auth.usuario()) return vincular(achado.alunoId);
    sessionStorage.setItem(PENDENTE, achado.alunoId);
    avisar("Encontramos seu cadastro. Entre ou crie uma conta para continuar.");
    document.getElementById("vinculo-conta").hidden = false;
  });

  const pendente = Number(sessionStorage.getItem(PENDENTE));
  if (pendente && auth.usuario()) vincular(pendente);
}


/* ===== 6. CADASTRO (cadastro.html) — toda conta nova é Visitante ===== */
const formCadastro = document.getElementById("form-cadastro");
if (formCadastro) {
  formCadastro.addEventListener("submit", async (e) => {
    e.preventDefault();
    const aviso = document.getElementById("cadastro-aviso");
    const { nome, email, senha, confirmar } = formCadastro;
    const usuarios = db.ler("usuarios");

    let erro = "";
    if (usuarios.some((u) => u.email === email.value.trim())) erro = "Já existe uma conta com esse e-mail.";
    else if (senha.value !== confirmar.value) erro = "As senhas não são iguais.";
    if (erro) { aviso.textContent = erro; aviso.hidden = false; return; }

    if (auth.cadastrar) { // Firebase
      try { await auth.cadastrar(nome.value.trim(), email.value.trim(), senha.value); }
      catch (err) {
        aviso.textContent = err.code === "auth/email-already-in-use" ? "Já existe uma conta com esse e-mail." : "Não foi possível criar a conta.";
        aviso.hidden = false; return;
      }
    } else {
      usuarios.push({ email: email.value.trim(), senha: senha.value, tipo: "visitante", nome: nome.value.trim() });
      db.salvar("usuarios", usuarios);
      auth.entrar(email.value.trim(), senha.value);
    }
    const voltar = new URLSearchParams(location.search).get("voltar");
    location.href = voltar === "ja-sou-aluno.html" ? voltar : "conta.html";
  });
}


/* ===== 7. MATRÍCULA (matricula.html?curso=N) =====
   Curso → modalidade → matérias. A modalidade limita quantas matérias podem ser
   escolhidas, e só aparecem as que a Direção marcou como disponíveis. */
const areaMatricula = document.getElementById("matricula");
// "com Ana" ao lado do nome da matéria
const detalhesMateria = (m) => {
  const nomes = professoresDaMateria(m).map((id) => nomeDe("docente", id)).filter(Boolean);
  return nomes.length ? ` <small>com ${escapar(nomes.join(", "))}</small>` : "";
};
const cursosMatricula = areaMatricula ? db.ler("cursos") : [];
if (areaMatricula && !cursosMatricula.length) {
  areaMatricula.innerHTML = `<h1>Matrícula</h1><p>As matrículas ainda não estão abertas. <a href="index.html">Voltar ao início</a>.</p>`;
} else if (areaMatricula) {
  const cursos = cursosMatricula;
  const escolha = {
    cursoId: (cursos.find((c) => c.id === Number(new URLSearchParams(location.search).get("curso"))) || cursos[0]).id,
    planoId: null,
    materias: [],
  };

  function desenharMatricula() {
    const curso = cursos.find((c) => c.id === escolha.cursoId);
    const planos = db.ler("planos").filter((p) => p.cursoId === curso.id);
    if (!planos.some((p) => p.id === escolha.planoId)) escolha.planoId = planos[0]?.id;
    const plano = planos.find((p) => p.id === escolha.planoId) ?? (planos.length ? undefined : { id: 0, nome: "Sem modalidade", valor: 0, materias: 0 });
    const disponiveis = materiasDe(curso, true);

    const limite = plano?.materias ? Math.min(plano.materias, disponiveis.length) : disponiveis.length;
    const exigido = plano?.materias ? limite : Math.min(1, disponiveis.length);
    escolha.materias = escolha.materias.filter((id) => disponiveis.some((m) => m.id === id)).slice(0, limite);
    if (disponiveis.length === 1) escolha.materias = [disponiveis[0].id]; // só uma matéria: já vem escolhida
    const completo = plano && escolha.materias.length >= exigido;

    areaMatricula.innerHTML = `
      <h1>Matrícula</h1>
      <p class="matricula-instrucao">Escolha um curso e confira as opções antes de confirmar sua matrícula.</p>
      <div class="login-caixa matricula-caixa">
        <label for="curso">1. Curso</label>
        <select id="curso">${cursos.map((c) => `<option value="${c.id}" ${c.id === curso.id ? "selected" : ""}>${escapar(c.nome)}</option>`).join("")}</select>
        <p class="curso-horario">${escapar(curso.horario)}</p>
        ${professores(curso)}

        ${planos.length ? `<fieldset class="opcoes">
          <legend>2. Modalidade</legend>
          ${planos.map((p) => `
            <label><input type="radio" name="plano" value="${p.id}" ${p.id === escolha.planoId ? "checked" : ""}>
              ${escapar(p.nome)} – ${precoPlano(p)}</label>`).join("") || "<p>Nenhuma modalidade cadastrada.</p>"}
        </fieldset>` : `<div class="matricula-sem-modalidade"><strong>2. Sem modalidade</strong><p>Este curso não exige uma modalidade. Você pode continuar sem selecionar uma.</p></div>`}

        ${disponiveis.length ? `
        <fieldset class="opcoes">
          <legend>3. Matérias ${plano?.materias ? `(escolha ${limite})` : "(escolha quantas quiser)"}</legend>
          ${disponiveis.map((m) => {
            const marcada = escolha.materias.includes(m.id);
            const bloqueada = !marcada && escolha.materias.length >= limite;
            return `<label class="${bloqueada ? "bloqueada" : ""}"><input type="checkbox" value="${m.id}" ${marcada ? "checked" : ""} ${bloqueada ? "disabled" : ""}> ${escapar(m.nome)}${detalhesMateria(m)}</label>`;
          }).join("")}
        </fieldset>
        <p class="login-rodape">${escolha.materias.length} de ${plano?.materias ? limite : "quantas quiser"} selecionada(s)</p>` : ""}

        <p class="compra-total">${plano ? precoPlano(plano) : ""}</p>
        <p class="login-aviso" id="matricula-aviso" hidden></p>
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

  areaMatricula.addEventListener("click", async (e) => {
    if (e.target.id !== "confirmar") return;
    const usuario = auth.usuario();
    if (!usuario) {
      location.href = "login.html?voltar=" + encodeURIComponent(`matricula.html?curso=${escolha.cursoId}`);
      return;
    }
    const matriculas = db.ler("matriculas");
    const jaCadastrado = db.ler("alunos").find((x) => x.email === usuario.email);
    if (jaCadastrado && matriculas.some((m) => m.alunoId === jaCadastrado.id && m.cursoId === escolha.cursoId && m.status === "Ativa")) {
      const aviso = document.getElementById("matricula-aviso");
      aviso.textContent = "Você já está matriculado neste curso.";
      aviso.hidden = false;
      return;
    }

    const plano = db.ler("planos").find((p) => p.id === escolha.planoId) ?? { id: 0, nome: "Sem modalidade", valor: 0 };
    if (db.matricularTeste) { // Firebase
      try {
        const forma = plano.valor ? await (db.pagarTeste || pagar)(plano.nome, plano.valor) : "";
        if (forma === null) return;
        await db.matricularTeste(escolha, plano, forma);
        location.href = "conta.html#curso";
      } catch (erro) {
        console.error(erro);
        alert(erro.code === "permission-denied" ? "Matrícula de teste desligada ou regras não publicadas." : erro.message);
      }
      return;
    }
    // acha (ou cria) a pessoa no cadastro de alunos
    const cadastro = db.ler("alunos");
    let aluno = cadastro.find((x) => x.email === usuario.email);
    if (!aluno) {
      aluno = { id: db.novoId(cadastro), nome: usuario.nome, email: usuario.email, telefone: "", nascimento: "" };
      cadastro.push(aluno);
      db.salvar("alunos", cadastro);
    }
    numerarAlunos(); // cadastro pré-feito já nasce com número de matrícula
    const numero = db.ler("alunos").find((x) => x.id === aluno.id).numero;
    // turmaId 0 = a Direção ainda vai encaixar o aluno numa turma
    const nova = { id: db.novoId(matriculas), alunoId: aluno.id, cursoId: escolha.cursoId, turmaId: 0,
      planoId: plano.id, materias: escolha.materias, nota: "", faltas: 0, inicio: hoje, status: "Ativa" };
    matriculas.push(nova);
    db.salvar("matriculas", matriculas);

    // primeira mensalidade fica pendente no portal do aluno
    if (plano.valor) {
      const pagamentos = db.ler("pagamentos");
      pagamentos.push({ id: db.novoId(pagamentos), alunoId: aluno.id, descricao: `${plano.nome}: 1º pagamento`,
        valor: plano.valor, vencimento: hoje, status: "Pendente" });
      db.salvar("pagamentos", pagamentos);
    }
    if (usuario.tipo === "visitante") auth.atualizar({ tipo: "aluno" }); // ganha acesso ao portal do aluno

    areaMatricula.innerHTML = `
      <div class="login-caixa compra-ok">
        <h1>Matrícula feita</h1>
        <p>Seu número de matrícula é <strong>${numero}</strong>.</p>
        <p>${escapar(nomeDe("curso", nova.cursoId))}, ${escapar(plano.nome)}${nova.materias.length ? `: ${escapar(nomesMaterias(nova.materias))}` : ""}.</p>
        <a href="conta.html#curso" class="botao botao-destaque">Ir para o portal do aluno</a>
      </div>`;
  });

  desenharMatricula();
}
