/* =========================================================
   MINHA CONTA / PORTAIS
   1. Sessão   2. Tabela genérica   3. Abas de cada portal   4. Menu lateral
   ========================================================= */

/* ===== 1. SESSÃO ===== */
const usuario = auth.usuario();
if (!usuario) location.href = "login.html";

const conteudo = document.getElementById("conta-conteudo");
const hoje = new Date().toISOString().slice(0, 10);


/* ===== 2. TABELA GENÉRICA =====
   Usada por todos os portais. Cada campo é [chave, rótulo, tipo, fixo?] (fixo = só leitura mesmo em tabela editável):
   "text" | "number" | "date" | "time" | "curso" | "docente" | "aluno" | ["opção A", "opção B"] */
const REFERENCIAS = { curso: "cursos", docente: "docentes", aluno: "alunos" };

function nomeDe(tipo, id) {
  const item = db.ler(REFERENCIAS[tipo]).find((x) => x.id === Number(id));
  return item ? item.nome : (tipo === "curso" ? "Geral" : "—");
}

function celula(item, [chave, , tipo, fixo], editavel) {
  const valor = item[chave] ?? "";
  if (!editavel || fixo) {
    if (REFERENCIAS[tipo]) return nomeDe(tipo, valor);
    if (tipo === "date") return formatar.data(valor);
    return valor;
  }
  if (REFERENCIAS[tipo] || Array.isArray(tipo)) {
    const opcoes = Array.isArray(tipo)
      ? tipo.map((o) => [o, o])
      : [...(tipo === "curso" ? [[0, "Geral"]] : []), ...db.ler(REFERENCIAS[tipo]).map((x) => [x.id, x.nome])];
    return `<select data-campo="${chave}">${opcoes.map(([v, t]) =>
      `<option value="${v}" ${String(v) === String(valor) ? "selected" : ""}>${t}</option>`).join("")}</select>`;
  }
  return `<input type="${tipo}" data-campo="${chave}" value="${valor}" ${tipo === "number" ? 'step="any"' : ""}>`;
}

function tabela({ chave, campos, filtro = () => true, editavel = false, excluir = false, novo = null, cartoes = false }) {
  const caixa = document.createElement("div");
  caixa.className = "tabela-caixa";

  function desenhar() {
    const itens = db.ler(chave).filter(filtro);
    const botaoNovo = novo ? `<button class="botao botao-destaque" data-adicionar>Adicionar</button>` : "";

    // Modo cartões: um bloco por item (usado nas colunas de pagamentos)
    if (cartoes) {
      caixa.innerHTML = (itens.map((item) => `
        <div class="cartao" data-id="${item.id}">
          ${campos.map((c) => `<label><span>${c[1]}</span>${celula(item, c, editavel)}</label>`).join("")}
          ${excluir ? `<button class="botao-texto" data-excluir>Remover</button>` : ""}
        </div>`).join("") || `<p class="vazio">Nada por aqui.</p>`) + botaoNovo;
      return;
    }

    caixa.innerHTML = `
      <div class="tabela-rolagem"><table>
        <thead><tr>${campos.map((c) => `<th>${c[1]}</th>`).join("")}${excluir ? "<th></th>" : ""}</tr></thead>
        <tbody>${itens.map((item) => `
          <tr data-id="${item.id}">
            ${campos.map((c) => `<td>${celula(item, c, editavel)}</td>`).join("")}
            ${excluir ? `<td><button class="botao-texto" data-excluir>Remover</button></td>` : ""}
          </tr>`).join("") || `<tr><td colspan="${campos.length + 1}">Nada por aqui ainda.</td></tr>`}
        </tbody>
      </table></div>
      ${botaoNovo}`;
  }

  // Editar um campo: salva na hora
  caixa.addEventListener("change", (e) => {
    const campo = e.target.dataset.campo;
    if (!campo) return;
    const lista = db.ler(chave);
    const item = lista.find((x) => x.id === Number(e.target.closest("[data-id]").dataset.id));
    const numerico = e.target.type === "number" || e.target.tagName === "SELECT" && !isNaN(e.target.value) && e.target.value !== "";
    item[campo] = numerico ? Number(e.target.value) : e.target.value;
    db.salvar(chave, lista);
    if (e.target.tagName === "SELECT") abrirAbaDoEndereco(); // ex.: status mudou de Pendente para Pago
  });

  // Remover e adicionar
  caixa.addEventListener("click", (e) => {
    let lista = db.ler(chave);
    if (e.target.hasAttribute("data-excluir")) {
      const id = Number(e.target.closest("[data-id]").dataset.id);
      lista = lista.filter((x) => x.id !== id);
    } else if (e.target.hasAttribute("data-adicionar")) {
      lista.push({ id: db.novoId(lista), ...novo() });
    } else return;
    db.salvar(chave, lista);
    desenhar();
  });

  desenhar();
  return caixa;
}

// Monta uma aba: título + blocos (texto HTML ou tabelas)
function aba(titulo, ...blocos) {
  conteudo.innerHTML = `<h1>${titulo}</h1>`;
  blocos.flat(Infinity).forEach((b) => {
    if (typeof b === "string") conteudo.insertAdjacentHTML("beforeend", b);
    else conteudo.append(b);
  });
}


// Pagamentos em duas colunas: Pendentes | Realizados
function colunasPagamento(opcoes) {
  const grade = document.createElement("div");
  grade.className = "colunas-pagamento";
  [["Pendentes", "Pendente"], ["Realizados", "Pago"]].forEach(([titulo, status]) => {
    const coluna = document.createElement("div");
    coluna.innerHTML = `<h2>${titulo}</h2>`;
    const pendente = status === "Pendente";
    coluna.append(tabela({
      ...opcoes, cartoes: true,
      editavel: opcoes.editavel && pendente,   // realizados só são mostrados
      excluir: opcoes.excluir && pendente,
      filtro: (p) => p.status === status && (opcoes.filtro || (() => true))(p),
      novo: opcoes.novo && status === "Pendente" ? opcoes.novo : null,
    }));
    grade.append(coluna);
  });
  return grade;
}

// Uma seção por turma (curso)
function porTurma(cursoIds, montar) {
  return cursoIds.map((id) => [`<h2>${nomeDe("curso", id)}</h2>`, montar(id)]);
}

let tipoPagamento = "alunos"; // dropdown da Direção


/* ===== 3. ABAS DE CADA PORTAL ===== */
const aluno = db.ler("alunos").find((a) => a.id === usuario.alunoId);
const meusCursos = db.ler("cursos").filter((c) => c.docenteId === usuario.docenteId).map((c) => c.id);

const CAMPOS = {
  grade:      [["cursoId", "Curso", "curso"], ["dia", "Dia", "text"], ["horario", "Horário", "text"], ["sala", "Sala", "text"]],
  avisos:     [["data", "Data", "date"], ["cursoId", "Curso", "curso"], ["texto", "Aviso", "text"]],
  pagamentos: [["alunoId", "Aluno", "aluno"], ["descricao", "Descrição", "text"], ["valor", "Valor (R$)", "number"],
               ["vencimento", "Vencimento", "date"], ["status", "Status", ["Pendente", "Pago"]]],
  matriculas: [["nome", "Nome"], ["data", "Data", "date"], ["cursoId", "Curso", "curso"], ["plano", "Modalidade"], ["materias", "Matérias"]],
  salarios:   [["docenteId", "Professor", "docente"], ["descricao", "Descrição", "text"], ["valor", "Valor (R$)", "number"],
               ["vencimento", "Vencimento", "date"], ["status", "Status", ["Pendente", "Pago"]]],
};

const ABAS = [
  /* --- Todos os tipos de conta --- */
  { id: "conta", titulo: "Minha conta", tipos: ["visitante", "aluno", "professor", "direcao"], abrir() {
      const minhas = db.ler("compras").filter((c) => c.email === usuario.email);
      const futuras = (c) => c.data >= hoje;
      aba(`Olá, ${usuario.nome}`,
        "<h2>Próximos eventos</h2>",
        tabela({ chave: "compras", campos: [["titulo", "Evento"], ["data", "Data", "date"]], filtro: (c) => c.email === usuario.email && futuras(c) }),
        "<h2>Eventos que já foram</h2>",
        tabela({ chave: "compras", campos: [["titulo", "Evento"], ["data", "Data", "date"]], filtro: (c) => c.email === usuario.email && !futuras(c) }),
        "<h2>Transações recentes</h2>",
        `<p>${minhas.length} compra(s), total de ${formatar.dinheiro(minhas.reduce((s, c) => s + c.valor, 0))}.</p>`,
        tabela({ chave: "compras", campos: [["data", "Data", "date"], ["titulo", "Item"], ["quantidade", "Qtd."], ["valor", "Valor (R$)"]], filtro: (c) => c.email === usuario.email }),
        "<h2>Minhas matrículas</h2>",
        tabela({ chave: "matriculas", campos: CAMPOS.matriculas.slice(1), filtro: (m) => m.email === usuario.email }));
  } },

  /* --- Portal do Aluno --- */
  { id: "curso", titulo: "Meu curso", tipos: ["aluno"], abrir() {
      const c = db.ler("cursos").find((x) => x.id === aluno.cursoId);
      aba("Meu curso", `<div class="curso-card"><h3>${c.nome}</h3><p>${c.descricao}</p><p>Docente: ${nomeDe("docente", c.docenteId)}</p></div>`);
  } },
  { id: "grade", titulo: "Grade horária", tipos: ["aluno"], abrir() {
      aba("Grade horária", tabela({ chave: "grade", campos: CAMPOS.grade, filtro: (g) => g.cursoId === aluno.cursoId }));
  } },
  { id: "notas", titulo: "Notas e faltas", tipos: ["aluno"], abrir() {
      aba("Notas e faltas", tabela({ chave: "alunos", campos: [["cursoId", "Curso", "curso"], ["nota", "Nota"], ["faltas", "Faltas"]], filtro: (a) => a.id === aluno.id }));
  } },
  { id: "avisos-aluno", titulo: "Avisos", tipos: ["aluno"], abrir() {
      aba("Avisos",
        "<h2>Da instituição</h2>",
        tabela({ chave: "avisos", campos: [["data", "Data", "date"], ["texto", "Aviso"]], filtro: (a) => a.cursoId === 0 }),
        "<h2>Dos professores</h2>",
        tabela({ chave: "avisos", campos: CAMPOS.avisos, filtro: (a) => a.cursoId === aluno.cursoId }));
  } },
  { id: "pagamentos-aluno", titulo: "Pagamentos", tipos: ["aluno"], abrir() {
      aba("Pagamentos", colunasPagamento({ chave: "pagamentos", campos: CAMPOS.pagamentos.slice(1, 4), filtro: (p) => p.alunoId === aluno.id }));
  } },

  /* --- Portal do Professor --- */
  { id: "turmas", titulo: "Minhas turmas", tipos: ["professor"], abrir() {
      aba("Minhas turmas", "<p>Edite notas e faltas direto na tabela; tudo é salvo automaticamente.</p>",
        porTurma(meusCursos, (cursoId) => tabela({ chave: "alunos", editavel: true, filtro: (a) => a.cursoId === cursoId,
          campos: [["nome", "Aluno", "text", true], ["nota", "Nota", "number"], ["faltas", "Faltas", "number"]] })));
  } },
  { id: "avisos-prof", titulo: "Avisos", tipos: ["professor"], abrir() {
      aba("Avisos das minhas turmas",
        tabela({ chave: "avisos", campos: CAMPOS.avisos, editavel: true, excluir: true,
          filtro: (a) => meusCursos.includes(a.cursoId), novo: () => ({ cursoId: meusCursos[0], data: hoje, texto: "" }) }),
        "<h2>Avisos gerais da instituição</h2>",
        tabela({ chave: "avisos", campos: CAMPOS.avisos, filtro: (a) => a.cursoId === 0 }));
  } },
  { id: "pagamentos-prof", titulo: "Salários", tipos: ["professor"], abrir() {
      aba("Meus salários", colunasPagamento({ chave: "salarios", campos: CAMPOS.salarios.slice(1, 4), filtro: (p) => p.docenteId === usuario.docenteId }));
  } },

  /* --- Dashboard da Direção (edita tudo) --- */
  ...[
    ["ingressos", "Ingressos e eventos", [["titulo", "Título", "text"], ["data", "Data", "date"], ["hora", "Hora", "time"], ["preco", "Preço (R$)", "number"], ["foto", "Foto (caminho)", "text"]],
      () => ({ titulo: "Novo evento", data: hoje, hora: "20:00", preco: 0, foto: "img/espetaculo-1.jpg" })],
    ["cursos", "Cursos", [["nome", "Nome", "text"], ["descricao", "Descrição", "text"], ["horario", "Horário", "text"], ["docenteId", "Docente", "docente"]],
      () => ({ nome: "Novo curso", descricao: "", horario: "", docenteId: 1 })],
    ["docentes", "Docentes", [["nome", "Nome", "text"], ["area", "Área", "text"], ["foto", "Foto (caminho)", "text"], ["rede", "Rede social (link)", "text"]],
      () => ({ nome: "Novo docente", area: "", foto: "img/docente.jpg", rede: "" })],
    ["grade", "Grade horária", CAMPOS.grade, () => ({ cursoId: 1, dia: "Segunda", horario: "", sala: "" })],
  ].map(([chave, titulo, campos, novo]) => ({
    id: "dir-" + chave, titulo, tipos: ["direcao"],
    abrir: () => aba(titulo, tabela({ chave, campos, novo, editavel: true, excluir: true })),
  })),

  { id: "dir-materias", titulo: "Modalidades e matérias", tipos: ["direcao"], abrir() {
      aba("Modalidades e matérias",
        "<p>Marque como disponíveis as matérias do semestre. Na matrícula, cada modalidade só deixa escolher o número de matérias definido aqui (0 = escolha livre).</p>",
        porTurma(db.ler("cursos").map((c) => c.id), (cursoId) => [
          "<h3>Modalidades</h3>",
          tabela({ chave: "planos", editavel: true, excluir: true, filtro: (p) => p.cursoId === cursoId,
            campos: [["nome", "Modalidade", "text"], ["valor", "Valor (R$)", "number"], ["unidade", "Por", ["mês", "parcela", ""]], ["materias", "Nº de matérias", "number"]],
            novo: () => ({ cursoId, nome: "Nova modalidade", valor: 0, unidade: "mês", materias: 1 }) }),
          "<h3>Matérias</h3>",
          tabela({ chave: "materias", editavel: true, excluir: true, filtro: (m) => m.cursoId === cursoId,
            campos: [["nome", "Matéria", "text"], ["disponivel", "Disponível no semestre", ["Sim", "Não"]]],
            novo: () => ({ cursoId, nome: "Nova matéria", disponivel: "Sim" }) }),
        ]));
  } },

  { id: "dir-matriculas", titulo: "Matrículas", tipos: ["direcao"], abrir() {
      aba("Matrículas", tabela({ chave: "matriculas", campos: CAMPOS.matriculas, excluir: true }));
  } },

  { id: "dir-turmas", titulo: "Turmas, notas e faltas", tipos: ["direcao"], abrir() {
      aba("Turmas, notas e faltas", "<p>Para trocar um aluno de turma, mude o curso dele.</p>",
        porTurma(db.ler("cursos").map((c) => c.id), (cursoId) => tabela({
          chave: "alunos", editavel: true, excluir: true, filtro: (a) => a.cursoId === cursoId,
          campos: [["nome", "Nome", "text"], ["cursoId", "Curso", "curso"], ["nota", "Nota", "number"], ["faltas", "Faltas", "number"]],
          novo: () => ({ nome: "Novo aluno", cursoId, nota: 0, faltas: 0 }) })));
  } },

  { id: "dir-pagamentos", titulo: "Pagamentos", tipos: ["direcao"], abrir() {
      const deAlunos = tipoPagamento === "alunos";
      const seletor = document.createElement("select");
      seletor.className = "seletor-pagamento";
      seletor.innerHTML = `<option value="alunos">Alunos → instituição</option><option value="professores">Instituição → professores</option>`;
      seletor.value = tipoPagamento;
      seletor.addEventListener("change", () => { tipoPagamento = seletor.value; abrirAbaDoEndereco(); });

      aba("Pagamentos", "<p>Compras de ingressos não entram aqui.</p>", seletor,
        colunasPagamento(deAlunos
          ? { chave: "pagamentos", campos: CAMPOS.pagamentos, editavel: true, excluir: true,
              novo: () => ({ alunoId: 1, descricao: "Mensalidade", valor: 0, vencimento: hoje, status: "Pendente" }) }
          : { chave: "salarios", campos: CAMPOS.salarios, editavel: true, excluir: true,
              novo: () => ({ docenteId: 1, descricao: "Salário", valor: 0, vencimento: hoje, status: "Pendente" }) }));
  } },

  { id: "dir-avisos", titulo: "Avisos", tipos: ["direcao"], abrir() {
      aba("Avisos",
        "<h2>Da instituição</h2>",
        tabela({ chave: "avisos", campos: [["data", "Data", "date"], ["texto", "Aviso", "text"]], editavel: true, excluir: true,
          filtro: (a) => a.cursoId === 0, novo: () => ({ cursoId: 0, data: hoje, texto: "" }) }),
        "<h2>Dos professores</h2>",
        tabela({ chave: "avisos", campos: CAMPOS.avisos, editavel: true, excluir: true, filtro: (a) => a.cursoId !== 0 }));
  } },
];


/* ===== 4. MENU LATERAL (aside) ===== */
const menuConta = document.getElementById("conta-menu");
const minhasAbas = ABAS.filter((a) => a.tipos.includes(usuario.tipo));
const NOMES_TIPO = { visitante: "Visitante", aluno: "Portal do Aluno", professor: "Portal do Professor", direcao: "Direção" };

menuConta.innerHTML = `
  <p class="conta-tipo">${NOMES_TIPO[usuario.tipo]}</p>
  <nav>${minhasAbas.map((a) => `<a href="#${a.id}">${a.titulo}</a>`).join("")}</nav>
  ${usuario.tipo === "direcao" ? `<button class="botao-texto" id="restaurar">Restaurar dados de teste</button>` : ""}
  <button class="botao-texto" id="sair">Sair</button>`;

function abrirAbaDoEndereco() {
  const atual = minhasAbas.find((a) => "#" + a.id === location.hash) || minhasAbas[0];
  menuConta.querySelectorAll("a").forEach((l) => l.classList.toggle("ativo", l.hash === "#" + atual.id));
  atual.abrir();
}

window.addEventListener("hashchange", abrirAbaDoEndereco);
document.getElementById("sair").addEventListener("click", auth.sair);
document.getElementById("restaurar")?.addEventListener("click", () => { db.restaurar(); abrirAbaDoEndereco(); });
abrirAbaDoEndereco();
