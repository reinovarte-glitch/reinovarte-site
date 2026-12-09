/* =========================================================
   MINHA CONTA / PORTAIS
   1. Sessão e estado   2. Ajudantes de tela   3. Cálculos
   4. Abas: Minha conta, Aluno, Professor, Direção   5. Menu lateral
   ========================================================= */

/* ===== 1. SESSÃO E ESTADO ===== */
const usuario = auth.usuario();
if (!usuario) location.href = "login.html";

const conteudo = document.getElementById("conta-conteudo");

// Escolhas da tela que precisam sobreviver quando a aba é redesenhada
const estado = {
  matriculaAluno: null, turmaProfessor: null, cursoGrade: 0,
  tipoPagamento: "alunos", busca: "", abertos: new Set(),
};


/* ===== 2. AJUDANTES DE TELA ===== */
function aba(titulo, ...blocos) {
  conteudo.innerHTML = `<h1>${titulo}</h1>`;
  blocos.flat(Infinity).filter(Boolean).forEach((b) => {
    if (typeof b === "string") conteudo.insertAdjacentHTML("beforeend", b);
    else conteudo.append(b);
  });
}

// Dropdown que redesenha a aba ao mudar
function dropdown(rotuloTexto, opcoes, valor, aoMudar) {
  const caixa = document.createElement("label");
  caixa.className = "dropdown";
  caixa.innerHTML = `<span>${rotuloTexto}</span><select>${opcoes.map(([v, t]) =>
    `<option value="${v}" ${String(v) === String(valor) ? "selected" : ""}>${escapar(t)}</option>`).join("")}</select>`;
  caixa.querySelector("select").addEventListener("change", (e) => { aoMudar(Number(e.target.value) || e.target.value); abrirAbaDoEndereco(); });
  return caixa;
}

// Seção que abre e fecha; lembra o estado entre redesenhos
function colapsavel(chave, titulo, blocos, abertaPorPadrao = false) {
  const det = document.createElement("details");
  det.className = "colapsavel";
  det.dataset.chave = chave;
  det.open = estado.abertos.has(chave) || (abertaPorPadrao && !estado.abertos.has("-" + chave));
  det.innerHTML = `<summary>${titulo}</summary><div class="colapsavel-corpo"></div>`;
  const corpo = det.querySelector(".colapsavel-corpo");
  [blocos].flat(Infinity).filter(Boolean).forEach((b) => typeof b === "string" ? corpo.insertAdjacentHTML("beforeend", b) : corpo.append(b));
  det.addEventListener("toggle", () => {
    estado.abertos.delete(chave); estado.abertos.delete("-" + chave);
    estado.abertos.add(det.open ? chave : "-" + chave);
  });
  return det;
}

function botao(texto, aoClicar, classe = "botao botao-destaque") {
  const b = document.createElement("button");
  b.className = classe;
  b.textContent = texto;
  b.addEventListener("click", aoClicar);
  return b;
}

// Pagamentos em duas colunas. Pendentes podem ser editados (Direção) e pagos com "Pagar agora".
function colunasPagamento({ chave, campos, filtro = () => true, editavel = false, novo = null, quemPaga = null }) {
  const grade = document.createElement("div");
  grade.className = "colunas-pagamento";
  [["Pendentes", "Pendente"], ["Realizados", "Pago"]].forEach(([titulo, status]) => {
    const pendente = status === "Pendente";
    const coluna = document.createElement("div");
    coluna.innerHTML = `<h2>${titulo}</h2>`;
    coluna.append(tabela({
      chave, campos, cartoes: true, textoVazio: pendente ? "Nada pendente." : "Nenhum pagamento ainda.",
      filtro: (p) => p.status === status && filtro(p),
      ordenar: (a, b) => a.vencimento.localeCompare(b.vencimento),
      editavel: editavel && pendente, excluir: editavel && pendente,
      novo: pendente ? novo : null,
      acoes: pendente && quemPaga ? [{
        rotulo: "Pagar agora",
        async fazer(item) {
          const forma = await pagar(item.descricao, item.valor);
          if (!forma) return;
          const lista = db.ler(chave);
          lista.find((x) => x.id === item.id).status = "Pago";
          db.salvar(chave, lista);
          registrarTransacao(quemPaga(item), item.descricao, item.valor, forma);
        },
      }] : [],
    }));
    grade.append(coluna);
  });
  return grade;
}


/* ===== 3. CÁLCULOS ===== */
const curso = (id) => db.ler("cursos").find((c) => c.id === id);
const minhasMatriculas = () => db.ler("matriculas").filter((m) => m.email === usuario.email && m.status === "Ativa");

// Aulas da semana de uma matrícula (só as matérias escolhidas, se o curso tiver matérias)
function aulasDaMatricula(m) {
  const c = curso(m.cursoId);
  return db.ler("grade").filter((g) => g.cursoId === m.cursoId && (c?.temMaterias !== "Sim" || m.materias.includes(g.materiaId)));
}

function cursosDoProfessor() {
  const materias = db.ler("materias");
  return db.ler("cursos").filter((c) => c.docenteId === usuario.docenteId
    || materias.some((m) => m.cursoId === c.id && m.docenteId === usuario.docenteId));
}

// Garante que o valor guardado ainda existe na lista de opções
function valorValido(valor, opcoes) {
  return opcoes.some(([v]) => v === valor) ? valor : opcoes[0]?.[0];
}

function semMatricula() {
  return `<p>Você ainda não está matriculado em nenhum curso. <a href="index.html#cursos">Conheça os cursos</a>.</p>`;
}


/* ===== 4. ABAS ===== */
const CAMPOS = {
  avisos: [["data", "Data", "date"], ["cursoId", "Curso", "curso"], ["texto", "Aviso", "textarea"]],
  mensalidade: [["descricao", "Descrição", "text"], ["valor", "Valor", "dinheiro"], ["vencimento", "Vencimento", "date"]],
};

const ABAS = [
  /* ---------- Minha conta (todos) ---------- */
  { id: "eventos", grupo: "Minha conta", titulo: "Eventos", tipos: ["visitante", "aluno", "professor", "direcao"], abrir() {
      const sessoes = db.ler("sessoes"), eventos = db.ler("eventos");
      const minhas = db.ler("compras").filter((c) => c.email === usuario.email).map((c) => ({
        ...c, sessao: sessoes.find((s) => s.id === c.sessaoId), evento: eventos.find((e) => e.id === c.eventoId),
      })).filter((c) => c.sessao && c.evento).sort((a, b) => a.sessao.data.localeCompare(b.sessao.data));

      const cards = (lista) => lista.length ? `<div class="eventos-grid">${lista.map((c) => `
        <article class="evento-card">
          <img src="${escapar(c.evento.foto)}" alt="">
          <div>
            <h3>${escapar(c.evento.titulo)}</h3>
            <p>${DIAS[new Date(c.sessao.data + "T12:00").getDay()]}, ${formatar.data(c.sessao.data)}</p>
            <p>${c.sessao.inicio} às ${c.sessao.fim}</p>
            <p>${c.assentos ? `Assentos ${escapar(c.assentos)}` : `${c.quantidade} ingresso(s)`}</p>
            <span class="selo ${c.presenca === "Confirmada" ? "selo-ok" : ""}">Presença ${c.presenca.toLowerCase()}</span>
          </div>
        </article>`).join("")}</div>` : `<p class="vazio">Nada por aqui.</p>`;

      const futuros = minhas.filter((c) => c.sessao.data >= hoje);
      const passados = minhas.filter((c) => c.sessao.data < hoje).reverse();
      aba("Meus eventos",
        colapsavel("ev-futuros", `Próximos (${futuros.length})`, [cards(futuros), `<a href="ingressos.html" class="botao botao-destaque">Ver eventos à venda</a>`], true),
        colapsavel("ev-passados", `Já foram (${passados.length})`, cards(passados), true));
  } },

  { id: "pagamentos", grupo: "Minha conta", titulo: "Pagamentos", tipos: ["visitante", "aluno", "professor", "direcao"], abrir() {
      const minhas = db.ler("transacoes").filter((t) => t.email === usuario.email);
      aba("Pagamentos realizados",
        `<p>${minhas.length} pagamento(s), total de ${formatar.dinheiro(minhas.reduce((s, t) => s + t.valor, 0))}.</p>`,
        tabela({ chave: "transacoes", filtro: (t) => t.email === usuario.email, ordenar: (a, b) => b.data.localeCompare(a.data),
          campos: [["data", "Data", "date"], ["descricao", "Descrição"], ["forma", "Forma"], ["valor", "Valor", "dinheiro"]],
          textoVazio: "Você ainda não fez nenhum pagamento." }));
  } },

  /* ---------- Portal do Aluno ---------- */
  { id: "curso", grupo: "Portal do Aluno", titulo: "Meus cursos", tipos: ["aluno"], abrir() {
      const planos = db.ler("planos"), materias = db.ler("materias");
      const cards = minhasMatriculas().map((m) => {
        const c = curso(m.cursoId), aulas = aulasDaMatricula(m);
        const dias = [...new Set(aulas.map((a) => a.dia))].sort().map((d) => DIAS[d]);
        const semanas = c.duracaoSemanas || 0;
        const passadas = Math.max(0, Math.floor((new Date(hoje) - new Date(m.inicio)) / 6048e5));
        const restantes = Math.max(0, (semanas - passadas) * aulas.length);
        const termino = new Date(new Date(m.inicio).getTime() + semanas * 6048e5)
          .toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
        const listaMaterias = c.temMaterias === "Sim"
          ? m.materias.map((id) => materias.find((x) => x.id === id)).filter(Boolean)
              .map((x) => `<li>${escapar(x.nome)} <span>com ${escapar(nomeDe("docente", x.docenteId))}</span></li>`).join("")
          : `<li>Curso completo <span>com ${escapar(nomeDe("docente", c.docenteId))}</span></li>`;
        return `
          <article class="meu-curso">
            <h2>${escapar(c.nome)}</h2>
            <p>${escapar(c.descricao)}</p>
            <div class="meu-curso-dados">
              <div><span>Modalidade</span><strong>${escapar(planos.find((p) => p.id === m.planoId)?.nome || "—")}</strong></div>
              <div><span>Dias</span><strong>${dias.join(", ") || "A definir"}</strong></div>
              <div><span>Aulas restantes</span><strong>${semanas ? `≈ ${restantes}` : "—"}</strong></div>
              <div><span>Duração</span><strong>${semanas ? `≈ ${Math.round(semanas / 4.33)} meses (até ${termino})` : "A definir"}</strong></div>
            </div>
            <h3>Matérias</h3>
            <ul class="lista-materias">${listaMaterias}</ul>
          </article>`;
      });
      aba("Meus cursos", cards.join("") || semMatricula());
  } },

  { id: "grade", grupo: "Portal do Aluno", titulo: "Grade horária", tipos: ["aluno"], abrir() {
      const opcoes = minhasMatriculas().map((m) => [m.id, nomeDe("curso", m.cursoId)]);
      if (!opcoes.length) return aba("Grade horária", semMatricula());
      estado.matriculaAluno = valorValido(estado.matriculaAluno, opcoes);
      const m = minhasMatriculas().find((x) => x.id === estado.matriculaAluno);
      aba("Grade horária", dropdown("Curso", opcoes, m.id, (v) => (estado.matriculaAluno = v)), gradeSemanal(aulasDaMatricula(m)));
  } },

  { id: "notas", grupo: "Portal do Aluno", titulo: "Notas e faltas", tipos: ["aluno"], abrir() {
      const opcoes = minhasMatriculas().map((m) => [m.id, nomeDe("curso", m.cursoId)]);
      if (!opcoes.length) return aba("Notas e faltas", semMatricula());
      estado.matriculaAluno = valorValido(estado.matriculaAluno, opcoes);
      aba("Notas e faltas",
        dropdown("Curso", opcoes, estado.matriculaAluno, (v) => (estado.matriculaAluno = v)),
        tabela({ chave: "matriculas", filtro: (m) => m.id === estado.matriculaAluno,
          campos: [["materias", "Matérias", "materias"], ["nota", "Nota"], ["faltas", "Faltas"]] }));
  } },

  { id: "avisos-aluno", grupo: "Portal do Aluno", titulo: "Avisos", tipos: ["aluno"], abrir() {
      const meusCursos = minhasMatriculas().map((m) => m.cursoId);
      const ordem = (a, b) => b.data.localeCompare(a.data);
      aba("Avisos",
        "<h2>Da instituição</h2>",
        tabela({ chave: "avisos", campos: [["data", "Data", "date"], ["texto", "Aviso"]], filtro: (a) => a.cursoId === 0, ordenar: ordem }),
        "<h2>Dos professores</h2>",
        tabela({ chave: "avisos", campos: CAMPOS.avisos, filtro: (a) => meusCursos.includes(a.cursoId), ordenar: ordem }));
  } },

  { id: "mensalidades", grupo: "Portal do Aluno", titulo: "Mensalidades", tipos: ["aluno"], abrir() {
      const minhas = minhasMatriculas().map((m) => m.id);
      aba("Mensalidades", colunasPagamento({
        chave: "pagamentos", filtro: (p) => minhas.includes(p.matriculaId), quemPaga: () => usuario.email,
        campos: [["matriculaId", "Curso", [...minhasMatriculas().map((m) => [m.id, nomeDe("curso", m.cursoId)])]], ...CAMPOS.mensalidade],
      }));
  } },

  /* ---------- Portal do Professor ---------- */
  { id: "turmas", grupo: "Portal do Professor", titulo: "Minhas turmas", tipos: ["professor"], abrir() {
      const opcoes = cursosDoProfessor().map((c) => [c.id, c.nome]);
      if (!opcoes.length) return aba("Minhas turmas", "<p>Nenhuma turma atribuída a você.</p>");
      estado.turmaProfessor = valorValido(estado.turmaProfessor, opcoes);
      aba("Minhas turmas",
        dropdown("Turma", opcoes, estado.turmaProfessor, (v) => (estado.turmaProfessor = v)),
        "<p>Edite notas e faltas direto na tabela; tudo é salvo na hora.</p>",
        tabela({ chave: "matriculas", editavel: true, filtro: (m) => m.cursoId === estado.turmaProfessor && m.status === "Ativa",
          ordenar: (a, b) => a.nome.localeCompare(b.nome), textoVazio: "Nenhum aluno nesta turma.",
          campos: [["nome", "Aluno", "text", true], ["materias", "Matérias", "materias"], ["nota", "Nota", "number"], ["faltas", "Faltas", "number"]] }));
  } },

  { id: "avisos-prof", grupo: "Portal do Professor", titulo: "Avisos", tipos: ["professor"], abrir() {
      const meus = cursosDoProfessor().map((c) => c.id);
      aba("Avisos",
        "<h2>Das minhas turmas</h2>",
        tabela({ chave: "avisos", campos: [["data", "Data", "date"], ["cursoId", "Turma", meus.map((id) => [id, nomeDe("curso", id)])], ["texto", "Aviso", "textarea"]],
          editavel: true, excluir: true, filtro: (a) => meus.includes(a.cursoId),
          novo: () => ({ cursoId: meus[0], data: hoje, texto: "" }) }),
        "<h2>Da instituição</h2>",
        tabela({ chave: "avisos", campos: [["data", "Data", "date"], ["texto", "Aviso"]], filtro: (a) => a.cursoId === 0 }));
  } },

  { id: "salarios", grupo: "Portal do Professor", titulo: "Salários", tipos: ["professor"], abrir() {
      aba("Meus salários", colunasPagamento({ chave: "salarios", campos: CAMPOS.mensalidade, filtro: (p) => p.docenteId === usuario.docenteId }));
  } },

  /* ---------- Direção ---------- */
  { id: "dir-eventos", grupo: "Direção", titulo: "Ingressos e eventos", tipos: ["direcao"], abrir() {
      const todasSessoes = db.ler("sessoes"), compras = db.ler("compras");
      const novoEvento = botao("Novo evento", () => {
        const eventos = db.ler("eventos"), sessoes = db.ler("sessoes");
        const id = db.novoId(eventos);
        eventos.push({ id, titulo: "Novo evento", sinopse: "", preco: 0, lugarMarcado: "Não", fileiras: 8, assentosPorFileira: 12, foto: "img/espetaculo-1.jpg" });
        sessoes.push({ id: db.novoId(sessoes), eventoId: id, data: hoje, inicio: "20:00", fim: "22:00" });
        db.salvar("eventos", eventos); db.salvar("sessoes", sessoes);
        estado.abertos.add("evento-" + id);
        abrirAbaDoEndereco();
      });

      const blocos = db.ler("eventos").map((ev) => {
        const doEvento = compras.filter((c) => c.eventoId === ev.id);
        const vendidos = doEvento.reduce((s, c) => s + Number(c.quantidade), 0);
        const confirmados = doEvento.filter((c) => c.presenca === "Confirmada").reduce((s, c) => s + Number(c.quantidade), 0);
        const opcoesSessao = todasSessoes.filter((s) => s.eventoId === ev.id).map((s) => [s.id, rotulo(s)]);
        return colapsavel("evento-" + ev.id, `${escapar(ev.titulo)} <span class="resumo">${vendidos} vendido(s) · ${confirmados} confirmado(s)</span>`, [
          "<h3>Dados do evento</h3>",
          tabela({ chave: "eventos", cartoes: true, editavel: true, excluir: true, filtro: (e) => e.id === ev.id,
            campos: [["foto", "Capa (16:9)", "foto:16/9"], ["titulo", "Título", "text"], ["sinopse", "Sinopse", "textarea"],
              ["preco", "Preço", "dinheiro"], ["lugarMarcado", "Lugar marcado?", ["Sim", "Não"]],
              ...(ev.lugarMarcado === "Sim" ? [["fileiras", "Fileiras", "number"], ["assentosPorFileira", "Assentos por fileira", "number"]] : [])] }),
          "<h3>Datas e horários</h3>",
          tabela({ chave: "sessoes", editavel: true, excluir: true, filtro: (s) => s.eventoId === ev.id,
            ordenar: (a, b) => a.data.localeCompare(b.data),
            campos: [["data", "Data", "date"], ["inicio", "Início", "time"], ["fim", "Término", "time"]],
            novo: () => ({ eventoId: ev.id, data: hoje, inicio: "20:00", fim: "22:00" }) }),
          "<h3>Público</h3>",
          tabela({ chave: "compras", editavel: true, excluir: true, filtro: (c) => c.eventoId === ev.id,
            ordenar: (a, b) => a.nome.localeCompare(b.nome), textoVazio: "Nenhum ingresso vendido ainda.",
            campos: [["nome", "Nome", "text", true], ["email", "E-mail", "text", true], ["sessaoId", "Sessão", opcoesSessao],
              ...(ev.lugarMarcado === "Sim" ? [["assentos", "Assentos", "text"]] : [["quantidade", "Qtd.", "number"]]),
              ["presenca", "Presença", ["Pendente", "Confirmada"]]],
            acoes: [{ rotulo: "Confirmar presença", quando: (c) => c.presenca !== "Confirmada", fazer(item) {
              const lista = db.ler("compras");
              lista.find((x) => x.id === item.id).presenca = "Confirmada";
              db.salvar("compras", lista);
            } }] }),
        ]);
      });
      aba("Ingressos e eventos", novoEvento, blocos);
  } },

  { id: "dir-cursos", grupo: "Direção", titulo: "Cursos e matérias", tipos: ["direcao"], abrir() {
      const novoCurso = botao("Novo curso", () => {
        const cursos = db.ler("cursos"), id = db.novoId(cursos);
        cursos.push({ id, nome: "Novo curso", descricao: "", horario: "", docenteId: 1, temMaterias: "Não", duracaoSemanas: 24 });
        db.salvar("cursos", cursos);
        estado.abertos.add("curso-" + id);
        abrirAbaDoEndereco();
      });
      const blocos = db.ler("cursos").map((c) => colapsavel("curso-" + c.id, escapar(c.nome), [
        tabela({ chave: "cursos", cartoes: true, editavel: true, excluir: true, filtro: (x) => x.id === c.id,
          campos: [["nome", "Nome", "text"], ["descricao", "Descrição", "textarea"], ["horario", "Horário (texto)", "text"],
            ["duracaoSemanas", "Duração (semanas)", "number"], ["docenteId", "Docente responsável", "docente"],
            ["temMaterias", "Tem mais de uma matéria?", ["Sim", "Não"]]] }),
        "<h3>Modalidades</h3>",
        "<p class='dica'>Nº de matérias = quantas o aluno escolhe nessa modalidade (0 = sem limite).</p>",
        tabela({ chave: "planos", editavel: true, excluir: true, filtro: (p) => p.cursoId === c.id,
          campos: [["nome", "Modalidade", "text"], ["valor", "Valor", "dinheiro"], ["unidade", "Por", [["mês", "mês"], ["parcela", "parcela"], ["", "—"]]],
            ...(c.temMaterias === "Sim" ? [["materias", "Nº de matérias", "number"]] : [])],
          novo: () => ({ cursoId: c.id, nome: "Nova modalidade", valor: 0, unidade: "mês", materias: 1 }) }),
        c.temMaterias === "Sim" ? [
          "<h3>Matérias</h3>",
          tabela({ chave: "materias", editavel: true, excluir: true, filtro: (m) => m.cursoId === c.id,
            campos: [["nome", "Matéria", "text"], ["docenteId", "Docente", "docente"], ["disponivel", "Disponível no semestre", ["Sim", "Não"]]],
            novo: () => ({ cursoId: c.id, nome: "Nova matéria", docenteId: c.docenteId, disponivel: "Sim" }) }),
        ] : "",
      ]));
      aba("Cursos e matérias", novoCurso, blocos);
  } },

  { id: "dir-docentes", grupo: "Direção", titulo: "Docentes", tipos: ["direcao"], abrir() {
      aba("Docentes", tabela({ chave: "docentes", cartoes: true, editavel: true, excluir: true,
        campos: [["foto", "Foto", "foto:5/7"], ["nome", "Nome", "text"], ["area", "Área", "text"], ["rede", "Rede social (link)", "text"]],
        novo: () => ({ nome: "Novo docente", area: "", foto: "img/docente.jpg", rede: "" }) }));
  } },

  { id: "dir-grade", grupo: "Direção", titulo: "Grade horária", tipos: ["direcao"], abrir() {
      const cursos = db.ler("cursos");
      const opcoes = [[0, "Todos os cursos"], ...cursos.map((c) => [c.id, c.nome])];
      estado.cursoGrade = valorValido(estado.cursoGrade, opcoes);
      const sel = estado.cursoGrade;
      const doFiltro = (g) => !sel || g.cursoId === sel;
      const materias = db.ler("materias").filter((m) => !sel || m.cursoId === sel)
        .map((m) => [m.id, sel ? m.nome : `${m.nome} (${nomeDe("curso", m.cursoId)})`]);

      aba("Grade horária",
        dropdown("Curso", opcoes, sel, (v) => (estado.cursoGrade = v)),
        gradeSemanal(db.ler("grade").filter(doFiltro)),
        colapsavel("editar-grade", "Editar horários", tabela({
          chave: "grade", editavel: true, excluir: true, filtro: doFiltro,
          ordenar: (a, b) => a.dia - b.dia || a.inicio.localeCompare(b.inicio),
          campos: [["cursoId", "Curso", cursos.map((c) => [c.id, c.nome])], ["materiaId", "Matéria", [[0, "Curso todo"], ...materias]],
            ["dia", "Dia", DIAS.map((d, i) => [i, d])], ["inicio", "Início", "time"], ["fim", "Término", "time"], ["sala", "Sala", "text"]],
          novo: () => ({ cursoId: sel || cursos[0].id, materiaId: 0, dia: 1, inicio: "19:00", fim: "22:00", sala: "" }) })));
  } },

  { id: "dir-turmas", grupo: "Direção", titulo: "Turmas e alunos", tipos: ["direcao"], abrir() {
      const busca = document.createElement("input");
      busca.type = "search";
      busca.className = "busca";
      busca.placeholder = "Buscar aluno pelo nome…";
      busca.value = estado.busca;
      busca.addEventListener("input", () => { estado.busca = busca.value; filtrarBusca(); });

      const planos = db.ler("planos"), matriculas = db.ler("matriculas");
      const blocos = db.ler("cursos").map((c) => {
        const total = matriculas.filter((m) => m.cursoId === c.id && m.status === "Ativa").length;
        return colapsavel("turma-" + c.id, `${escapar(c.nome)} <span class="resumo">${total} aluno(s) ativo(s)</span>`,
          tabela({ chave: "matriculas", editavel: true, excluir: true, filtro: (m) => m.cursoId === c.id,
            ordenar: (a, b) => a.nome.localeCompare(b.nome), textoVazio: "Nenhum aluno nesta turma.",
            campos: [["nome", "Nome", "text"], ["email", "E-mail", "text"],
              ["planoId", "Modalidade", planos.filter((p) => p.cursoId === c.id).map((p) => [p.id, p.nome])],
              ["materias", "Matérias", "materias"], ["nota", "Nota", "number"], ["faltas", "Faltas", "number"],
              ["status", "Situação", ["Ativa", "Trancada", "Concluída"]]],
            novo: () => ({ nome: "Novo aluno", email: "", cursoId: c.id, planoId: planos.find((p) => p.cursoId === c.id)?.id,
              materias: [], nota: "", faltas: 0, inicio: hoje, status: "Ativa" }) }));
      });
      aba("Turmas e alunos", busca, blocos);
      filtrarBusca();
  } },

  { id: "dir-pagamentos", grupo: "Direção", titulo: "Pagamentos", tipos: ["direcao"], abrir() {
      const deAlunos = estado.tipoPagamento === "alunos";
      const matriculas = db.ler("matriculas");
      const opcoesMatricula = matriculas.map((m) => [m.id, `${m.nome} – ${nomeDe("curso", m.cursoId)}`]);
      aba("Pagamentos",
        dropdown("Mostrar", [["alunos", "Alunos → instituição"], ["professores", "Instituição → professores"]],
          estado.tipoPagamento, (v) => (estado.tipoPagamento = v)),
        "<p class='dica'>Compras de ingressos ficam em Ingressos e eventos.</p>",
        colunasPagamento(deAlunos
          ? { chave: "pagamentos", editavel: true,
              campos: [["matriculaId", "Aluno", opcoesMatricula], ...CAMPOS.mensalidade, ["status", "Status", ["Pendente", "Pago"]]],
              novo: () => ({ matriculaId: matriculas[0]?.id, descricao: "Mensalidade", valor: 0, vencimento: hoje, status: "Pendente" }),
              quemPaga: (p) => matriculas.find((m) => m.id === p.matriculaId)?.email || usuario.email }
          : { chave: "salarios", editavel: true,
              campos: [["docenteId", "Professor", "docente"], ...CAMPOS.mensalidade, ["status", "Status", ["Pendente", "Pago"]]],
              novo: () => ({ docenteId: 1, descricao: "Salário", valor: 0, vencimento: hoje, status: "Pendente" }),
              quemPaga: () => usuario.email }));
  } },

  { id: "dir-avisos", grupo: "Direção", titulo: "Avisos", tipos: ["direcao"], abrir() {
      const ordem = (a, b) => b.data.localeCompare(a.data);
      aba("Avisos",
        "<h2>Da instituição</h2>",
        tabela({ chave: "avisos", campos: [["data", "Data", "date"], ["texto", "Aviso", "textarea"]], editavel: true, excluir: true,
          filtro: (a) => a.cursoId === 0, ordenar: ordem, novo: () => ({ cursoId: 0, data: hoje, texto: "" }) }),
        "<h2>Dos professores</h2>",
        tabela({ chave: "avisos", campos: CAMPOS.avisos, editavel: true, excluir: true, filtro: (a) => a.cursoId !== 0, ordenar: ordem }));
  } },
];

// Busca imediata de alunos (aba Turmas da Direção)
function filtrarBusca() {
  const termo = estado.busca.trim().toLowerCase();
  conteudo.querySelectorAll("details.colapsavel").forEach((det) => {
    const linhas = det.querySelectorAll("tr[data-busca]");
    let achou = 0;
    linhas.forEach((tr) => {
      const mostra = !termo || tr.dataset.busca.includes(termo);
      tr.hidden = !mostra;
      if (mostra) achou++;
    });
    if (termo) { det.hidden = !achou; det.open = achou > 0; }
    else det.hidden = false;
  });
}


/* ===== 5. MENU LATERAL ===== */
const menuConta = document.getElementById("conta-menu");
const minhasAbas = ABAS.filter((a) => a.tipos.includes(usuario.tipo));
const grupos = [...new Set(minhasAbas.map((a) => a.grupo))];

menuConta.innerHTML = `
  <nav>${grupos.map((g) => `
    <p class="conta-tipo">${g}</p>
    ${minhasAbas.filter((a) => a.grupo === g).map((a) => `<a href="#${a.id}">${a.titulo}</a>`).join("")}`).join("")}
  </nav>
  <label class="conta-menu-celular"><span>Ir para</span>
    <select>${grupos.map((g) => `<optgroup label="${g}">${minhasAbas.filter((a) => a.grupo === g)
      .map((a) => `<option value="${a.id}">${a.titulo}</option>`).join("")}</optgroup>`).join("")}</select>
  </label>
  <div class="conta-menu-rodape">
    ${usuario.tipo === "direcao" ? `<button class="botao-texto" id="restaurar">Restaurar dados de teste</button>` : ""}
    <button class="botao-texto" id="sair">Sair</button>
  </div>`;

function abrirAbaDoEndereco() {
  const atual = minhasAbas.find((a) => "#" + a.id === location.hash) || minhasAbas[0];
  menuConta.querySelectorAll("a").forEach((l) => l.classList.toggle("ativo", l.hash === "#" + atual.id));
  menuConta.querySelector(".conta-menu-celular select").value = atual.id;
  const rolagem = window.scrollY;
  atual.abrir();
  window.scrollTo(0, rolagem); // redesenhar não faz a página pular
}

menuConta.querySelector(".conta-menu-celular select").addEventListener("change", (e) => { location.hash = e.target.value; });
window.recarregar = abrirAbaDoEndereco;
window.aposDesenhar = () => { if (location.hash === "#dir-turmas") filtrarBusca(); };
window.addEventListener("hashchange", () => { abrirAbaDoEndereco(); window.scrollTo(0, 0); });
document.getElementById("sair").addEventListener("click", auth.sair);
document.getElementById("restaurar")?.addEventListener("click", () => {
  if (confirm("Apagar todas as alterações e voltar aos dados de teste?")) { db.restaurar(); abrirAbaDoEndereco(); }
});
abrirAbaDoEndereco();
