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
  tipoPagamento: "alunos", busca: "", abertos: new Set(), turmaDoCurso: {},
  vistaDocentes: "cards", buscaDocente: "",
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
  caixa.querySelector("select").addEventListener("change", (e) => { const v = e.target.value; aoMudar(v !== "" && !isNaN(v) ? Number(v) : v); abrirAbaDoEndereco(); });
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

// Pagamentos em duas colunas: Pendentes | Realizados. "acoes" valem só para os pendentes.
function colunasPagamento({ chave, campos, filtro = () => true, editavel = false, novo = null, acoes = [] }) {
  const grade = document.createElement("div");
  grade.className = "colunas-pagamento";
  [["Pendentes", false], ["Realizados", true]].forEach(([titulo, pago]) => {
    const pendente = !pago;
    const coluna = document.createElement("div");
    coluna.innerHTML = `<h2>${titulo}</h2>`;
    coluna.append(tabela({
      chave, campos, cartoes: true, textoVazio: pendente ? "Nada pendente." : "Nenhum pagamento ainda.",
      filtro: (p) => (p.status === "Pago") === pago && filtro(p),
      ordenar: (a, b) => a.vencimento.localeCompare(b.vencimento),
      editavel: editavel && pendente, excluir: editavel && pendente,
      novo: pendente ? novo : null, acoes: pendente ? acoes : [],
    }));
    grade.append(coluna);
  });
  return grade;
}

function marcarComo(chave, id, status) {
  const lista = db.ler(chave);
  lista.find((x) => x.id === id).status = status;
  db.salvar(chave, lista);
}

// Abre o pagamento (InfinitePay) e, se concluído, marca como Pago e registra a transação
function acaoPagar(chave, emailDe) {
  return {
    rotulo: "Pagar agora",
    quando: (item) => item.status !== "Rascunho",
    async fazer(item) {
      const forma = await pagar(item.descricao, item.valor);
      if (!forma) return;
      marcarComo(chave, item.id, "Pago");
      registrarTransacao(emailDe(item), item.descricao, item.valor, forma);
    },
  };
}

// Cobrança criada pela Direção fica em Rascunho até ser enviada ao aluno
const acaoEnviar = {
  rotulo: "Enviar ao aluno",
  quando: (item) => item.status === "Rascunho",
  fazer: (item) => marcarComo("pagamentos", item.id, "Pendente"),
};


/* ===== 3. CÁLCULOS ===== */
const curso = (id) => db.ler("cursos").find((c) => c.id === id);
const alunoLogado = () => db.ler("alunos").find((a) => a.email === usuario.email);
const minhasMatriculas = () => {
  const eu = alunoLogado();
  return eu ? db.ler("matriculas").filter((m) => m.alunoId === eu.id && m.status === "Ativa") : [];
};
const porNomeAluno = (a, b) => nomeDe("aluno", a.alunoId).localeCompare(nomeDe("aluno", b.alunoId));
const nomeAluno = (id) => nomeDe("aluno", id);

// Aulas da semana de uma matrícula (só as matérias escolhidas, se o curso tiver matérias)
function aulasDaMatricula(m) {
  const c = curso(m.cursoId);
  return db.ler("grade").filter((g) => g.cursoId === m.cursoId && (c?.temMaterias !== "Sim" || m.materias.includes(g.materiaId)));
}

// Só cursos SEM matérias têm docente responsável; matérias não têm docente
function cursosDoProfessor() {
  return db.ler("cursos").filter((c) => c.temMaterias !== "Sim" && c.docenteId === usuario.docenteId);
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
              .map((x) => `<li>${escapar(x.nome)}</li>`).join("")
          : `<li>Curso completo${c.docenteId ? ` <span>com ${escapar(nomeDe("docente", c.docenteId))}</span>` : ""}</li>`;
        return `
          <article class="meu-curso">
            <h2>${escapar(c.nome)}</h2>
            <p>${escapar(c.descricao)}</p>
            <div class="meu-curso-dados">
              <div><span>Turma</span><strong>${m.turmaId ? escapar(nomeDe("turma", m.turmaId)) : "A definir"}</strong></div>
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
      const eu = alunoLogado();
      aba("Mensalidades", colunasPagamento({
        chave: "pagamentos", campos: CAMPOS.mensalidade, acoes: [acaoPagar("pagamentos", () => usuario.email)],
        filtro: (p) => p.alunoId === eu?.id && p.status !== "Rascunho",   // rascunhos ainda não foram enviados
      }));
  } },

  /* ---------- Portal do Professor ---------- */
  { id: "turmas", grupo: "Portal do Professor", titulo: "Minhas turmas", tipos: ["professor"], abrir() {
      const meusCursos = cursosDoProfessor().map((c) => c.id);
      const opcoes = db.ler("turmas").filter((t) => meusCursos.includes(t.cursoId)).map((t) => [t.id, `${nomeDe("curso", t.cursoId)} – ${t.nome}`]);
      if (!opcoes.length) return aba("Minhas turmas", "<p>Nenhuma turma atribuída a você.</p>");
      estado.turmaProfessor = valorValido(estado.turmaProfessor, opcoes);
      aba("Minhas turmas",
        dropdown("Turma", opcoes, estado.turmaProfessor, (v) => (estado.turmaProfessor = v)),
        "<p>Edite notas e faltas direto na tabela; tudo é salvo na hora.</p>",
        tabela({ chave: "matriculas", editavel: true, filtro: (m) => m.turmaId === estado.turmaProfessor && m.status === "Ativa",
          ordenar: porNomeAluno, textoVazio: "Nenhum aluno nesta turma.",
          campos: [["alunoId", "Aluno", "aluno", true], ["materias", "Matérias", "materias"], ["nota", "Nota", "number"], ["faltas", "Faltas", "number"]] }));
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
        eventos.push({ id, titulo: "Novo evento", sinopse: "", preco: 0, lugarMarcado: "Não", mapa: { cols: 24, rows: 14, seats: [] }, foto: "img/espetaculo-1.jpg" });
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
          tabela({ chave: "eventos", cartoes: true, editavel: true, filtro: (e) => e.id === ev.id,
            campos: [["foto", "Capa (16:9)", "foto:16/9"], ["titulo", "Título", "text"], ["sinopse", "Sinopse", "textarea"],
              ["preco", "Preço", "dinheiro"], ["lugarMarcado", "Lugar marcado?", ["Sim", "Não"]],
              ...(ev.lugarMarcado === "Sim" ? [["mapa", "Mapa da sala", "mapa"]] : [])] }),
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
          `<hr class="separador">`,
          botao("Remover evento", () => removerEvento(ev), "botao-texto botao-perigo"),
        ]);
      });
      aba("Ingressos e eventos", novoEvento, blocos.length ? blocos : `<p class="vazio">Nenhum evento cadastrado. Use “Novo evento”.</p>`);
  } },

  { id: "dir-cursos", grupo: "Direção", titulo: "Cursos e matérias", tipos: ["direcao"], abrir() {
      const novoCurso = botao("Novo curso", () => {
        const cursos = db.ler("cursos"), id = db.novoId(cursos);
        cursos.push({ id, nome: "Novo curso", descricao: "", horario: "", docenteId: db.ler("docentes")[0]?.id ?? 0, temMaterias: "Não", duracaoSemanas: 24 });
        db.salvar("cursos", cursos);
        estado.abertos.add("curso-" + id);
        abrirAbaDoEndereco();
      });
      const blocos = db.ler("cursos").map((c) => colapsavel("curso-" + c.id, escapar(c.nome), [
        tabela({ chave: "cursos", cartoes: true, editavel: true, excluir: true, filtro: (x) => x.id === c.id,
          campos: [["nome", "Nome", "text"], ["descricao", "Descrição", "textarea"], ["horario", "Horário (texto)", "text"],
            ["duracaoSemanas", "Duração (semanas)", "number"],
            ["temMaterias", "Tem mais de uma matéria?", ["Sim", "Não"]],
            // professor responsável só existe em curso sem matérias; matérias não têm docente
            ...(c.temMaterias === "Sim" ? [] : [["docenteId", "Docente responsável", "docente"]])] }),
        "<h3>Modalidades</h3>",
        "<p class='dica'>Nº de matérias = quantas o aluno escolhe nessa modalidade (0 = sem limite).</p>",
        tabela({ chave: "planos", editavel: true, excluir: true, filtro: (p) => p.cursoId === c.id,
          campos: [["nome", "Modalidade", "text"], ["valor", "Valor", "dinheiro"], ["unidade", "Por", [["mês", "mês"], ["parcela", "parcela"], ["", "—"]]],
            ...(c.temMaterias === "Sim" ? [["materias", "Nº de matérias", "number"]] : [])],
          novo: () => ({ cursoId: c.id, nome: "Nova modalidade", valor: 0, unidade: "mês", materias: 1 }) }),
        c.temMaterias === "Sim" ? [
          "<h3>Matérias</h3>",
          tabela({ chave: "materias", editavel: true, excluir: true, filtro: (m) => m.cursoId === c.id,
            campos: [["nome", "Matéria", "text"], ["disponivel", "Disponível no semestre", ["Sim", "Não"]]],
            novo: () => ({ cursoId: c.id, nome: "Nova matéria", disponivel: "Sim" }) }),
        ] : "",
      ]));
      aba("Cursos e matérias", novoCurso, blocos.length ? blocos : `<p class="vazio">Nenhum curso cadastrado. Use “Novo curso”.</p>`);
  } },

  { id: "dir-docentes", grupo: "Direção", titulo: "Docentes", tipos: ["direcao"], abrir() {
      const emCards = estado.vistaDocentes === "cards";
      const busca = document.createElement("input");
      busca.type = "search"; busca.className = "busca"; busca.placeholder = "Buscar docente por nome ou área…";
      busca.value = estado.buscaDocente;
      busca.addEventListener("input", () => { estado.buscaDocente = busca.value; });
      ligarBuscaLinhas(busca);

      // alterna entre cards e lista (lembra a escolha)
      const vista = document.createElement("div");
      vista.className = "vista-alterna"; vista.setAttribute("role", "group"); vista.setAttribute("aria-label", "Modo de exibição");
      [["cards", "Cards"], ["lista", "Lista"]].forEach(([v, texto]) => {
        const b = botao(texto, () => { estado.vistaDocentes = v; abrirAbaDoEndereco(); }, "vista-botao" + (v === estado.vistaDocentes ? " ativo" : ""));
        b.setAttribute("aria-pressed", v === estado.vistaDocentes);
        vista.append(b);
      });
      const barra = document.createElement("div");
      barra.className = "barra-ferramentas";
      barra.append(busca, vista);

      aba("Docentes", barra, tabela({ chave: "docentes", cartoes: emCards, editavel: true, excluir: true,
        buscaDe: (d) => `${d.nome} ${d.area}`, textoVazio: "Nenhum docente cadastrado.",
        campos: [["foto", "Foto", "foto:5/7"], ["nome", "Nome", "text"], ["area", "Área", "text"], ["rede", "Rede social (link)", "text"]],
        novo: () => ({ nome: "Novo docente", area: "", foto: "img/docente.jpg", rede: "" }) }));
      busca.dispatchEvent(new Event("input"));
  } },

  { id: "dir-grade", grupo: "Direção", titulo: "Grade horária", tipos: ["direcao"], abrir() {
      const cursos = db.ler("cursos");
      const opcoes = [[0, "Todos os cursos"], ...cursos.map((c) => [c.id, c.nome])];
      estado.cursoGrade = valorValido(estado.cursoGrade, opcoes);
      const sel = estado.cursoGrade;

      aba("Grade horária",
        dropdown("Curso", opcoes, sel, (v) => (estado.cursoGrade = v)),
        botao("Nova aula", () => modalAula({ cursoId: sel || null })),
        "<p class='dica'>Dê dois cliques numa célula vazia para criar uma aula, ou numa aula para editar. Arraste uma aula para mudar o dia ou o horário.</p>",
        gradeSemanal(db.ler("grade").filter((g) => !sel || g.cursoId === sel), {
          editavel: true,
          aoCelula: ({ dia, hora }) => modalAula({ dia, inicio: deMinutos(hora * 60), cursoId: sel || null }),
          aoAula: (aula) => modalAula({ aula }),
          aoMover: (aula, dia, hora) => moverAula(aula, dia, hora),
        }));
  } },

  { id: "dir-turmas", grupo: "Direção", titulo: "Turmas", tipos: ["direcao"], abrir() {
      const busca = document.createElement("input");
      busca.type = "search"; busca.className = "busca"; busca.placeholder = "Buscar aluno em todas as turmas…";
      busca.value = estado.busca;
      const corpo = document.createElement("div");
      corpo.className = "turmas-corpo";

      const desenharCorpo = () => {
        const termo = estado.busca.trim().toLowerCase();
        corpo.replaceChildren(...(termo ? [resultadosBusca(termo)] : cardsDosCursos()));
        if (!corpo.children.length) corpo.innerHTML = `<p class="vazio">Cadastre um curso para criar turmas.</p>`;
      };
      busca.addEventListener("input", () => { estado.busca = busca.value; desenharCorpo(); });
      aba("Turmas", busca, corpo);
      desenharCorpo();
  } },

  { id: "dir-alunos", grupo: "Direção", titulo: "Cadastro de alunos", tipos: ["direcao"], abrir() {
      const busca = document.createElement("input");
      busca.type = "search"; busca.className = "busca"; busca.placeholder = "Buscar aluno pelo nome…";
      ligarBuscaLinhas(busca);
      aba("Cadastro de alunos",
        "<p class='dica'>Quem está aqui pode ser escolhido nas turmas, matrículas e cobranças.</p>", busca,
        tabela({ chave: "alunos", editavel: true, excluir: true, ordenar: (a, b) => a.nome.localeCompare(b.nome),
          campos: [["nome", "Nome", "text"], ["email", "E-mail", "text"], ["telefone", "Telefone", "text"], ["nascimento", "Nascimento", "date"]],
          novo: () => ({ nome: "Novo aluno", email: "", telefone: "", nascimento: "" }),
          aoExcluir(aluno) {
            const vinculado = db.ler("matriculas").some((m) => m.alunoId === aluno.id) || db.ler("pagamentos").some((p) => p.alunoId === aluno.id);
            if (vinculado) alert(`${aluno.nome} tem matrícula ou cobrança. Remova esses vínculos antes de apagar o cadastro.`);
            return !vinculado;
          } }));
      conteudo.append(botao("Apagar todos os alunos", () => apagarTudo(
        "Apagar TODOS os alunos?\nIsso apaga também as matrículas e as cobranças de alunos.", ["alunos", "matriculas", "pagamentos"]), "botao-texto botao-perigo"));
      busca.dispatchEvent(new Event("input"));
  } },

  { id: "dir-pagamentos", grupo: "Direção", titulo: "Pagamentos", tipos: ["direcao"], abrir() {
      const deAlunos = estado.tipoPagamento === "alunos";
      const seletor = dropdown("Mostrar", [["alunos", "Cobranças dos alunos"], ["professores", "Salários (instituição → professores)"]],
        estado.tipoPagamento, (v) => (estado.tipoPagamento = v));
      const limpar = (rotuloBotao, texto, chaves) => botao(rotuloBotao, () => apagarTudo(texto, chaves), "botao-texto botao-perigo");
      if (!deAlunos) {
        return aba("Pagamentos", seletor, limpar("Apagar todos os salários", "Apagar TODOS os salários?", ["salarios"]), colunasPagamento({
          chave: "salarios", editavel: true, acoes: [acaoPagar("salarios", () => usuario.email)],
          campos: [["docenteId", "Professor", "docente"], ...CAMPOS.mensalidade, ["status", "Status", ["Pendente", "Pago"]]],
          novo: () => {
            const d = db.ler("docentes")[0];
            if (!d) { alert("Cadastre um docente antes (aba “Docentes”)."); return null; }
            return { docenteId: d.id, descricao: "Salário", valor: 0, vencimento: hoje, status: "Pendente" };
          } }));
      }
      aba("Pagamentos", seletor, limpar("Apagar todas as cobranças", "Apagar TODAS as cobranças dos alunos?", ["pagamentos"]),
        "<p class='dica'>Crie a cobrança e use “Enviar ao aluno”: ela aparece no portal do aluno, que paga por lá. Rascunhos só você vê.</p>",
        botao("Cobrar uma turma inteira", () => modalCobrancaTurma()),
        colunasPagamento({
          chave: "pagamentos", editavel: true, acoes: [acaoEnviar],
          campos: [["alunoId", "Aluno", "aluno"], ...CAMPOS.mensalidade, ["status", "Status", ["Rascunho", "Pendente", "Pago"]]],
          novo: () => {
            const a = db.ler("alunos")[0];
            if (!a) { alert("Cadastre um aluno antes (aba “Cadastro de alunos”)."); return null; }
            return { alunoId: a.id, descricao: "Mensalidade", valor: 0, vencimento: hoje, status: "Rascunho" };
          } }));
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

/* ===== Ajudantes da Direção: eventos, turmas, matrículas, grade ===== */
// Esvazia listas inteiras (vale também no Firebase, pois passa por db.salvar)
function apagarTudo(texto, chaves) {
  if (!confirm(texto + "\n\nNão dá para desfazer.")) return;
  chaves.forEach((c) => db.salvar(c, []));
  abrirAbaDoEndereco();
}

// Remove o evento INTEIRO: dados, sessões e ingressos vendidos
function removerEvento(ev) {
  const sessoes = db.ler("sessoes").filter((s) => s.eventoId === ev.id);
  const compras = db.ler("compras").filter((c) => c.eventoId === ev.id);
  const ingressos = compras.reduce((soma, c) => soma + Number(c.quantidade), 0);
  const aviso = `Remover “${ev.titulo}” por completo?\n\nSerão apagados também ${sessoes.length} sessão(ões)`
    + (compras.length ? ` e ${compras.length} compra(s) de ingresso (${ingressos} ingresso(s)); os compradores perdem esses ingressos na conta deles` : "")
    + ".\nNão dá para desfazer.";
  if (!confirm(aviso)) return;
  db.salvar("compras", db.ler("compras").filter((c) => c.eventoId !== ev.id));
  db.salvar("sessoes", db.ler("sessoes").filter((s) => s.eventoId !== ev.id));
  db.salvar("eventos", db.ler("eventos").filter((e) => e.id !== ev.id));
  estado.abertos.delete("evento-" + ev.id); estado.abertos.delete("-evento-" + ev.id);
  abrirAbaDoEndereco();
}

const minutos = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const deMinutos = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// Busca que esconde linhas de tabela e cartões (abas Cadastro de alunos e Docentes)
function ligarBuscaLinhas(input) {
  const aplicar = () => {
    const termo = input.value.trim().toLowerCase();
    conteudo.querySelectorAll("[data-busca]").forEach((el) => { el.hidden = !!termo && !el.dataset.busca.includes(termo); });
  };
  input.addEventListener("input", aplicar);
  window.aposDesenhar = aplicar;
}

// Arrastar uma aula na grade: muda dia e hora, mantém a duração
function moverAula(aula, dia, hora) {
  const duracao = minutos(aula.fim) - minutos(aula.inicio);
  const inicio = hora * 60 + (minutos(aula.inicio) % 60);
  if (inicio + duracao > 24 * 60) return alert("A aula passaria da meia-noite nesse horário.");
  const lista = db.ler("grade");
  Object.assign(lista.find((g) => g.id === aula.id), { dia, inicio: deMinutos(inicio), fim: deMinutos(inicio + duracao) });
  db.salvar("grade", lista);
  abrirAbaDoEndereco();
}

// Modal para criar ou editar uma aula (duplo clique na grade)
function modalAula({ aula = null, dia = 1, inicio = "19:00", cursoId = null }) {
  const cursos = db.ler("cursos");
  if (!cursos.length) return alert("Cadastre um curso antes (aba “Cursos e matérias”).");
  let escolhido = aula?.cursoId ?? cursoId ?? cursos[0].id;
  const modal = abrirModal(`
    <h2>${aula ? "Editar aula" : "Nova aula"}</h2>
    <div class="form-modal">
      <label>Curso <select id="a-curso">${cursos.map((c) => `<option value="${c.id}">${escapar(c.nome)}</option>`).join("")}</select></label>
      <label>Matéria <select id="a-materia"></select></label>
      <label>Dia da semana <select id="a-dia">${DIAS.map((d, i) => `<option value="${i}">${d}</option>`).join("")}</select></label>
      <label>Início <input type="time" id="a-inicio" value="${aula?.inicio || inicio}"></label>
      <label>Duração (horas) <input type="number" id="a-dur" min="0.5" max="12" step="0.5"
        value="${aula ? (minutos(aula.fim) - minutos(aula.inicio)) / 60 : 1}"></label>
      <label>Sala <input type="text" id="a-sala" value="${escapar(aula?.sala || "")}"></label>
    </div>
    <p class="login-aviso" id="a-erro" hidden></p>
    <div class="modal-acoes">
      ${aula ? `<button type="button" class="botao-texto" data-remover>Remover aula</button>` : ""}
      <span class="espaco"></span>
      <button type="button" class="botao-texto" data-cancelar>Cancelar</button>
      <button type="button" class="botao botao-destaque" data-salvar>Salvar</button>
    </div>`);

  const campo = (id) => modal.querySelector("#" + id);
  function materiasDoCurso(valorAtual) {
    const c = curso(Number(campo("a-curso").value));
    const opcoes = c?.temMaterias === "Sim"
      ? db.ler("materias").filter((m) => m.cursoId === c.id).map((m) => [m.id, m.nome])
      : [[0, "Curso inteiro"]];
    campo("a-materia").innerHTML = opcoes.map(([v, t]) => `<option value="${v}" ${v === valorAtual ? "selected" : ""}>${escapar(t)}</option>`).join("");
  }
  campo("a-curso").value = escolhido;
  campo("a-dia").value = aula?.dia ?? dia;
  materiasDoCurso(aula?.materiaId);
  campo("a-curso").addEventListener("change", () => materiasDoCurso());

  modal.querySelector("[data-cancelar]").addEventListener("click", () => modal.close());
  modal.querySelector("[data-remover]")?.addEventListener("click", () => {
    if (!confirm("Remover esta aula da grade?")) return;
    db.salvar("grade", db.ler("grade").filter((g) => g.id !== aula.id));
    modal.close(); abrirAbaDoEndereco();
  });
  modal.querySelector("[data-salvar]").addEventListener("click", () => {
    const ini = minutos(campo("a-inicio").value || "00:00"), dur = Math.round(Number(campo("a-dur").value) * 60);
    const erro = modal.querySelector("#a-erro");
    if (!dur || dur < 30) { erro.textContent = "Informe uma duração de pelo menos meia hora."; erro.hidden = false; return; }
    if (ini + dur > 24 * 60) { erro.textContent = "A aula passaria da meia-noite."; erro.hidden = false; return; }
    const dados = { cursoId: Number(campo("a-curso").value), materiaId: Number(campo("a-materia").value), dia: Number(campo("a-dia").value),
      inicio: deMinutos(ini), fim: deMinutos(ini + dur), sala: campo("a-sala").value.trim() };
    const lista = db.ler("grade");
    if (aula) Object.assign(lista.find((g) => g.id === aula.id), dados);
    else lista.push({ id: db.novoId(lista), ...dados });
    db.salvar("grade", lista);
    modal.close(); abrirAbaDoEndereco();
  });
}

// Cria ou renomeia uma turma
function modalTurma(cursoId, turma = null) {
  const modal = abrirModal(`
    <h2>${turma ? "Renomear turma" : "Nova turma"} – ${escapar(nomeDe("curso", cursoId))}</h2>
    <div class="form-modal"><label>Nome da turma <input type="text" id="t-nome" value="${escapar(turma?.nome || "")}" placeholder="Ex.: Turma 2027.1 – Manhã"></label></div>
    <div class="modal-acoes"><span class="espaco"></span>
      <button type="button" class="botao-texto" data-cancelar>Cancelar</button>
      <button type="button" class="botao botao-destaque" data-salvar>Salvar</button></div>`);
  modal.querySelector("[data-cancelar]").addEventListener("click", () => modal.close());
  modal.querySelector("[data-salvar]").addEventListener("click", () => {
    const nome = modal.querySelector("#t-nome").value.trim();
    if (!nome) return;
    const lista = db.ler("turmas");
    if (turma) lista.find((t) => t.id === turma.id).nome = nome;
    else { const id = db.novoId(lista); lista.push({ id, cursoId, nome }); estado.turmaDoCurso[cursoId] = id; }
    db.salvar("turmas", lista);
    modal.close(); abrirAbaDoEndereco();
  });
}

function excluirTurma(turma) {
  const alunos = db.ler("matriculas").filter((m) => m.turmaId === turma.id).length;
  const aviso = alunos ? `A turma tem ${alunos} aluno(s). Eles ficarão “sem turma”. Remover mesmo assim?` : "Remover esta turma?";
  if (!confirm(aviso)) return;
  db.salvar("matriculas", db.ler("matriculas").map((m) => (m.turmaId === turma.id ? { ...m, turmaId: 0 } : m)));
  db.salvar("turmas", db.ler("turmas").filter((t) => t.id !== turma.id));
  delete estado.turmaDoCurso[turma.cursoId];
  abrirAbaDoEndereco();
}

// Matricular um aluno do cadastro numa turma (ou editar modalidade, matérias e turma)
function modalMatricula({ cursoId, turmaId = 0, matricula = null }) {
  const c = curso(cursoId);
  const matriculas = db.ler("matriculas");
  const jaNoCurso = matriculas.filter((m) => m.cursoId === cursoId && m.status === "Ativa" && m.id !== matricula?.id).map((m) => m.alunoId);
  const alunos = matricula ? db.ler("alunos").filter((a) => a.id === matricula.alunoId) : db.ler("alunos").filter((a) => !jaNoCurso.includes(a.id));
  const planos = db.ler("planos").filter((p) => p.cursoId === cursoId);
  const turmas = db.ler("turmas").filter((t) => t.cursoId === cursoId);
  const materias = c.temMaterias === "Sim" ? db.ler("materias").filter((m) => m.cursoId === cursoId && m.disponivel === "Sim") : [];
  const f = { alunoId: matricula?.alunoId ?? alunos[0]?.id, planoId: matricula?.planoId ?? planos[0]?.id, turmaId: matricula?.turmaId ?? turmaId, materias: [...(matricula?.materias || [])] };

  const modal = abrirModal("");
  function desenhar() {
    const plano = planos.find((p) => p.id === f.planoId);
    const limite = plano?.materias ? Math.min(plano.materias, materias.length) : materias.length;
    f.materias = f.materias.filter((id) => materias.some((m) => m.id === id)).slice(0, limite);
    modal.innerHTML = `
      <h2>${matricula ? "Editar matrícula" : "Adicionar aluno"} – ${escapar(c.nome)}</h2>
      ${alunos.length ? `<div class="form-modal">
        <label>Aluno <select id="m-aluno" ${matricula ? "disabled" : ""}>${alunos.map((a) => `<option value="${a.id}" ${a.id === f.alunoId ? "selected" : ""}>${escapar(a.nome)}</option>`).join("")}</select></label>
        <label>Modalidade <select id="m-plano">${planos.map((p) => `<option value="${p.id}" ${p.id === f.planoId ? "selected" : ""}>${escapar(p.nome)}</option>`).join("")}</select></label>
        <label>Turma <select id="m-turma"><option value="0">Sem turma</option>${turmas.map((t) => `<option value="${t.id}" ${t.id === f.turmaId ? "selected" : ""}>${escapar(t.nome)}</option>`).join("")}</select></label>
      </div>
      ${materias.length ? `<fieldset class="opcoes"><legend>Matérias ${plano?.materias ? `(escolha ${limite})` : "(quantas quiser)"}</legend>
        ${materias.map((m) => { const on = f.materias.includes(m.id), bloq = !on && f.materias.length >= limite;
          return `<label class="${bloq ? "bloqueada" : ""}"><input type="checkbox" value="${m.id}" ${on ? "checked" : ""} ${bloq ? "disabled" : ""}> ${escapar(m.nome)}</label>`; }).join("")}</fieldset>` : ""}
      <p class="login-aviso" id="m-erro" hidden></p>` : `<p>Todos os alunos cadastrados já estão neste curso. Cadastre novos na aba “Cadastro de alunos”.</p>`}
      <div class="modal-acoes"><span class="espaco"></span>
        <button type="button" class="botao-texto" data-cancelar>Cancelar</button>
        ${alunos.length ? `<button type="button" class="botao botao-destaque" data-salvar>Salvar</button>` : ""}</div>`;
    const sel = (id) => modal.querySelector("#" + id);
    sel("m-aluno")?.addEventListener("change", (e) => (f.alunoId = Number(e.target.value)));
    sel("m-turma")?.addEventListener("change", (e) => (f.turmaId = Number(e.target.value)));
    sel("m-plano")?.addEventListener("change", (e) => { f.planoId = Number(e.target.value); desenhar(); });
    modal.querySelectorAll('input[type="checkbox"]').forEach((cb) => cb.addEventListener("change", () => {
      const id = Number(cb.value);
      f.materias = cb.checked ? [...f.materias, id] : f.materias.filter((x) => x !== id);
      desenhar();
    }));
    modal.querySelector("[data-cancelar]").addEventListener("click", () => modal.close());
    modal.querySelector("[data-salvar]")?.addEventListener("click", () => {
      const exigido = plano?.materias ? limite : Math.min(1, materias.length);
      if (f.materias.length < exigido) {
        const erro = sel("m-erro"); erro.textContent = `Escolha ${exigido} matéria(s).`; erro.hidden = false; return;
      }
      const lista = db.ler("matriculas");
      if (matricula) Object.assign(lista.find((m) => m.id === matricula.id), { planoId: f.planoId, turmaId: f.turmaId, materias: f.materias });
      else lista.push({ id: db.novoId(lista), alunoId: f.alunoId, cursoId, turmaId: f.turmaId, planoId: f.planoId, materias: f.materias,
        nota: "", faltas: 0, inicio: hoje, status: "Ativa" });
      db.salvar("matriculas", lista);
      modal.close(); abrirAbaDoEndereco();
    });
  }
  desenhar();
}

// Gera uma cobrança em rascunho para cada aluno ativo de uma turma
function modalCobrancaTurma() {
  const turmas = db.ler("turmas");
  if (!turmas.length) return alert("Crie uma turma antes (aba “Turmas”).");
  const modal = abrirModal(`
    <h2>Cobrar uma turma inteira</h2>
    <div class="form-modal">
      <label>Turma <select id="c-turma">${turmas.map((t) => `<option value="${t.id}">${escapar(nomeDe("curso", t.cursoId))} – ${escapar(t.nome)}</option>`).join("")}</select></label>
      <label>Descrição <input type="text" id="c-desc" value="Mensalidade"></label>
      <label>Valor (R$) <input type="number" id="c-valor" min="0" step="any" value="0"></label>
      <label>Vencimento <input type="date" id="c-venc" value="${hoje}"></label>
    </div>
    <p class="modal-dica">As cobranças são criadas como rascunho. Depois você envia ao aluno.</p>
    <div class="modal-acoes"><span class="espaco"></span>
      <button type="button" class="botao-texto" data-cancelar>Cancelar</button>
      <button type="button" class="botao botao-destaque" data-salvar>Criar cobranças</button></div>`);
  modal.querySelector("[data-cancelar]").addEventListener("click", () => modal.close());
  modal.querySelector("[data-salvar]").addEventListener("click", () => {
    const turmaId = Number(modal.querySelector("#c-turma").value);
    const alunos = [...new Set(db.ler("matriculas").filter((m) => m.turmaId === turmaId && m.status === "Ativa").map((m) => m.alunoId))];
    const lista = db.ler("pagamentos");
    alunos.forEach((alunoId) => lista.push({ id: db.novoId(lista), alunoId, descricao: modal.querySelector("#c-desc").value.trim() || "Cobrança",
      valor: Number(modal.querySelector("#c-valor").value) || 0, vencimento: modal.querySelector("#c-venc").value || hoje, status: "Rascunho" }));
    db.salvar("pagamentos", lista);
    modal.close(); abrirAbaDoEndereco();
  });
}

// Resultado da busca de aluno: mostra onde ele está e leva até a turma
function resultadosBusca(termo) {
  const caixa = document.createElement("div");
  caixa.innerHTML = "<h2>Resultados da busca</h2>";
  caixa.append(tabela({ chave: "matriculas", ordenar: porNomeAluno, textoVazio: "Nenhum aluno encontrado.",
    filtro: (m) => nomeAluno(m.alunoId).toLowerCase().includes(termo),
    campos: [["alunoId", "Aluno", "aluno"], ["cursoId", "Curso", "curso"], ["turmaId", "Turma", "turma"], ["status", "Situação"]],
    acoes: [{ rotulo: "Ir para a turma", fazer(m) {
      estado.turmaDoCurso[m.cursoId] = m.turmaId; estado.abertos.add("turma-curso-" + m.cursoId); estado.busca = ""; 
    } }] }));
  return caixa;
}

// Um card por curso, com dropdown de turmas
function cardsDosCursos() {
  const matriculas = db.ler("matriculas"), turmasTodas = db.ler("turmas");
  return db.ler("cursos").map((c) => {
    const turmas = turmasTodas.filter((t) => t.cursoId === c.id);
    const ids = new Set(turmas.map((t) => t.id));
    const doCurso = matriculas.filter((m) => m.cursoId === c.id);
    const semTurma = doCurso.filter((m) => !ids.has(m.turmaId));
    const opcoes = turmas.map((t) => [t.id, t.nome]);
    if (semTurma.length) opcoes.push([0, `Sem turma (${semTurma.length})`]);
    const sel = valorValido(estado.turmaDoCurso[c.id], opcoes);
    estado.turmaDoCurso[c.id] = sel;
    const turma = turmas.find((t) => t.id === sel);
    const resumo = `${turmas.length} turma(s) · ${doCurso.filter((m) => m.status === "Ativa").length} aluno(s) ativo(s)`;

    const conteudoCard = [
      `<div class="turma-barra"></div>`,
    ];
    const barra = document.createElement("div");
    barra.className = "turma-barra";
    if (opcoes.length) barra.append(dropdown("Turma", opcoes, sel, (v) => (estado.turmaDoCurso[c.id] = v)));
    barra.append(botao("Nova turma", () => modalTurma(c.id), "botao botao-pequeno"));
    if (turma) {
      barra.append(botao("Renomear", () => modalTurma(c.id, turma), "botao-texto"));
      barra.append(botao("Excluir turma", () => excluirTurma(turma), "botao-texto"));
    }

    const planos = db.ler("planos").filter((p) => p.cursoId === c.id);
    const lista = sel === undefined ? "<p class='vazio'>Nenhuma turma ainda. Crie a primeira com “Nova turma”.</p>" : [
      tabela({ chave: "matriculas", editavel: true, excluir: true, ordenar: porNomeAluno, textoVazio: "Nenhum aluno nesta turma.",
        filtro: (m) => m.cursoId === c.id && (sel === 0 ? !ids.has(m.turmaId) : m.turmaId === sel),
        campos: [["alunoId", "Aluno", "aluno", true], ["planoId", "Modalidade", planos.map((p) => [p.id, p.nome])],
          ["materias", "Matérias", "materias"], ["turmaId", "Turma", [[0, "Sem turma"], ...turmas.map((t) => [t.id, t.nome])]],
          ["nota", "Nota", "number"], ["faltas", "Faltas", "number"], ["status", "Situação", ["Ativa", "Trancada", "Concluída"]]],
        acoes: c.temMaterias === "Sim" ? [{ rotulo: "Matérias", fazer: (m) => modalMatricula({ cursoId: c.id, matricula: m }) }] : [] }),
      botao("Adicionar aluno à turma", () => modalMatricula({ cursoId: c.id, turmaId: sel || 0 })),
    ];
    return colapsavel("turma-curso-" + c.id, `${escapar(c.nome)} <span class="resumo">${resumo}</span>`, [barra, lista], true);
  });
}


/* ===== 5. MENU LATERAL ===== */
const menuConta = document.getElementById("conta-menu");
const minhasAbas = ABAS.filter((a) => a.tipos.includes(usuario.tipo));
const grupos = [...new Set(minhasAbas.map((a) => a.grupo))];

menuConta.innerHTML = `
  <div class="conta-menu-fixo">
    <nav>${grupos.map((g) => `
      <p class="conta-tipo">${g}</p>
      ${minhasAbas.filter((a) => a.grupo === g).map((a) => `<a href="#${a.id}">${a.titulo}</a>`).join("")}`).join("")}
    </nav>
    <label class="conta-menu-celular"><span>Ir para</span>
      <select>${grupos.map((g) => `<optgroup label="${g}">${minhasAbas.filter((a) => a.grupo === g)
        .map((a) => `<option value="${a.id}">${a.titulo}</option>`).join("")}</optgroup>`).join("")}</select>
    </label>
    <div class="conta-menu-rodape">
      ${usuario.tipo === "direcao" ? `<button class="botao-texto" id="restaurar">Apagar todos os dados</button>` : ""}
      <button class="botao-texto" id="sair">Sair</button>
    </div>
  </div>`;

function abrirAbaDoEndereco() {
  const atual = minhasAbas.find((a) => "#" + a.id === location.hash) || minhasAbas[0];
  menuConta.querySelectorAll("a").forEach((l) => l.classList.toggle("ativo", l.hash === "#" + atual.id));
  menuConta.querySelector(".conta-menu-celular select").value = atual.id;
  const rolagem = window.scrollY;
  window.aposDesenhar = null;
  atual.abrir();
  window.scrollTo(0, rolagem); // redesenhar não faz a página pular
}

menuConta.querySelector(".conta-menu-celular select").addEventListener("change", (e) => { location.hash = e.target.value; });
window.recarregar = abrirAbaDoEndereco;
window.addEventListener("hashchange", () => { abrirAbaDoEndereco(); window.scrollTo(0, 0); });
document.getElementById("sair").addEventListener("click", auth.sair);
document.getElementById("restaurar")?.addEventListener("click", () => {
  if (confirm("Apagar TODOS os dados cadastrados (cursos, alunos, eventos, pagamentos…)? Os logins continuam.")) { db.restaurar(); abrirAbaDoEndereco(); }
});
abrirAbaDoEndereco();
