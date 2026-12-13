/* =========================================================
   MINHA CONTA / PORTAIS
   1. Sessão e estado   2. Ajudantes de tela   3. Cálculos
   4. Abas: Minha conta, Aluno, Professor, Direção   5. Menu lateral
   ========================================================= */

/* ===== 1. SESSÃO E ESTADO ===== */
// visitante que a Direção já matriculou também vira aluno ao entrar
const sessao = auth.usuario();
if (sessao?.tipo === "visitante") {
  const eu = db.ler("alunos").find((a) => a.email === sessao.email);
  if (eu && db.ler("matriculas").some((m) => m.alunoId === eu.id && m.status === "Ativa")) {
    numerarAlunos();
    auth.atualizar({ tipo: "aluno" });
  }
}
const usuario = auth.usuario();
if (!usuario) location.href = "login.html";

const conteudo = document.getElementById("conta-conteudo");

// Escolhas da tela que precisam sobreviver quando a aba é redesenhada
const estado = {
  matriculaAluno: null, turmaProfessor: null, cursoGrade: 0,
  tipoPagamento: "alunos", busca: "", abertos: new Set(), turmaSelecionada: null, cursoSemTurmaSelecionado: null,
  buscaDocente: "", buscaAlunos: "", ordenacaoAlunos: "matricula-asc",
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

function editorFotosDivulgacao(evento) {
  const maxFotos = 3;
  const fotos = Array.isArray(evento.fotosDivulgacao) ? evento.fotosDivulgacao : [];
  const secao = document.createElement("details");
  secao.className = "fotos-divulgacao";
  const chaveEstado = `fotos-divulgacao-${evento.id}`;
  secao.open = estado.abertos.has(chaveEstado);
  secao.addEventListener("toggle", () => {
    estado.abertos.delete(chaveEstado);
    estado.abertos.delete("-" + chaveEstado);
    estado.abertos.add(secao.open ? chaveEstado : "-" + chaveEstado);
  });
  secao.innerHTML = `
    <summary>Fotos de divulgação <span>${fotos.length}/${maxFotos}</span></summary>
    <div class="fotos-divulgacao-corpo">
      <p>Imagens horizontais 16:9; elas aparecem na página do evento.</p>
      ${fotos.length ? `<div class="fotos-divulgacao-grade">${fotos.map((foto, i) => `
        <figure>
          <img src="${escapar(foto)}" alt="Foto de divulgação ${i + 1}">
          <button type="button" class="botao-texto" data-foto-remover="${i}" aria-label="Remover foto ${i + 1}">Remover</button>
        </figure>`).join("")}</div>` : `<p class="vazio">Nenhuma foto adicionada.</p>`}
      ${fotos.length < maxFotos ? `<button type="button" class="botao botao-pequeno" data-foto-adicionar>Adicionar foto</button>` : `<p class="dica">Limite de ${maxFotos} fotos por evento.</p>`}
    </div>`;

  secao.addEventListener("click", async (e) => {
    const adicionar = e.target.closest("[data-foto-adicionar]");
    const remover = e.target.closest("[data-foto-remover]");
    if (!adicionar && !remover) return;
    if (adicionar) adicionar.disabled = true;

    const lista = db.ler("eventos");
    const atual = lista.find((x) => x.id === evento.id);
    if (!atual) throw new Error(`Evento ${evento.id} não encontrado ao editar fotos.`);
    const atuais = Array.isArray(atual.fotosDivulgacao) ? atual.fotosDivulgacao : [];
    if (adicionar) {
      if (atuais.length >= maxFotos) {
        adicionar.disabled = false;
        alert(`O limite é de ${maxFotos} fotos de divulgação por evento.`);
        return;
      }
      const foto = await escolherFoto(16 / 9, 480);
      if (!foto) { adicionar.disabled = false; return; }
      atual.fotosDivulgacao = [...atuais, foto];
    } else {
      atuais.splice(Number(remover.dataset.fotoRemover), 1);
      atual.fotosDivulgacao = atuais;
    }

    try {
      await db.salvar("eventos", lista);
    } catch (erro) {
      if (erro?.name === "QuotaExceededError" || erro?.code === 22) {
        if (adicionar) adicionar.disabled = false;
        alert("Não há espaço suficiente para salvar esta imagem. Remova outra foto ou escolha uma menor.");
        return;
      }
      throw erro;
    }
    abrirAbaDoEndereco();
  });
  return secao;
}

function botao(texto, aoClicar, classe = "botao botao-destaque") {
  const b = document.createElement("button");
  b.className = classe;
  b.textContent = texto;
  b.addEventListener("click", aoClicar);
  return b;
}

function botaoIconeTurma(icone, rotulo, aoClicar) {
  const caminhos = {
    abrir: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    editar: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z"/>',
    excluir: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/>',
  };
  const b = botao("", aoClicar, "botao-icone");
  b.type = "button";
  b.title = rotulo;
  b.setAttribute("aria-label", rotulo);
  b.classList.add(`turma-acao-${icone}`);
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${caminhos[icone]}</svg>`;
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
/* ===== Boletim semestral: nota média e notasPorDocente; id 0 = curso sem matérias ===== */
const semestreAtual = () => `${hoje.slice(0, 4)}.${Number(hoje.slice(5, 7)) <= 6 ? 1 : 2}`;
const nomeSemestre = (s) => `${s.split(".")[1]}º semestre de ${s.split(".")[0]}`;

// Semestres entre o início e o fim da turma, mais os que já têm lançamento
function semestresDe(matriculas, turmaId) {
  const t = db.ler("turmas").find((x) => x.id === turmaId);
  const lista = new Set(matriculas.flatMap((m) => [
    ...Object.keys(m.boletim || {}),
    ...Object.keys(m.professoresPorSemestre || {}),
  ]));
  [t?.semestres, t?.professores, t?.equipe].forEach((porSemestre) =>
    Object.keys(porSemestre || {}).forEach((sem) => lista.add(sem)));
  let s = t?.inicio || semestreAtual();
  const fim = t?.fim || s;
  while (s <= fim) {
    lista.add(s);
    const [ano, n] = s.split(".").map(Number);
    s = n === 1 ? `${ano}.2` : `${ano + 1}.1`;
  }
  return [...lista].sort();
}
const semestreSugerido = (sems) => [...sems].reverse().find((s) => s <= semestreAtual()) ?? sems[0];

function materiasDaMatricula(m) {
  const todas = db.ler("materias");
  const minhas = (m.materias || []).map((id) => todas.find((x) => x.id === id)).filter(Boolean);
  const lista = minhas.length ? minhas : temMaterias(m.cursoId) ? [] : [{ id: 0, nome: "Curso completo" }];
  return lista;
}

// Notas antigas (sem semestre) aparecem no 1º semestre da turma
function registro(m, sem, mat, primeiro) {
  const antigo = m.notas?.[mat] ?? (mat === 0 ? { nota: m.nota, faltas: m.faltas } : {});
  return m.boletim?.[sem]?.[mat] ?? (sem === primeiro ? antigo : {});
}

const notaPreenchida = (valor) => valor !== "" && valor != null && Number.isFinite(Number(valor));
const notaMedia = (r) => {
  const notas = Object.values(r.notasPorDocente || {}).filter(notaPreenchida).map(Number);
  if (notas.length) return notas.reduce((soma, nota) => soma + nota, 0) / notas.length;
  return notaPreenchida(r.nota) ? Number(r.nota) : "";
};
const textoNota = (nota) => nota === "" ? "—" : Number(nota).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });

function docentesDaMateriaNoSemestre(m, sem, materia) {
  const individual = professorIndividualDoAluno(m, sem, materia.id);
  const equipe = individual ? [individual]
    : professoresNaTurma(db.ler("turmas").find((t) => t.id === m.turmaId), sem, materia);
  const idsValidos = new Set(db.ler("docentes").map((d) => Number(d.id)));
  return [...new Set((Array.isArray(equipe) ? equipe : [equipe]).map(Number)
    .filter((id) => Number.isInteger(id) && id > 0 && idsValidos.has(id)))];
}

function notaDoDocente(r, docenteId, docentesAtribuidos) {
  const nota = r.notasPorDocente?.[docenteId];
  if (notaPreenchida(nota)) return nota;
  if (!Object.keys(r.notasPorDocente || {}).length && notaPreenchida(r.nota)
    && (Number(r.docenteId) === docenteId || (docentesAtribuidos.length === 1 && docentesAtribuidos[0] === docenteId))) {
    return r.nota;
  }
  return "";
}

function docentesVisiveisNoRegistro(r, docentesAtribuidos, docenteId = 0) {
  if (docenteId) return docentesAtribuidos.filter((id) => id === Number(docenteId));
  const idsSalvos = Object.keys(r.notasPorDocente || {}).map(Number);
  if (!idsSalvos.length && notaPreenchida(r.nota) && Number(r.docenteId) > 0) idsSalvos.push(Number(r.docenteId));
  return [...new Set([...docentesAtribuidos, ...idsSalvos])]
    .filter((id) => db.ler("docentes").some((d) => d.id === id));
}

function resumoNotasDocentes(r, docenteIds) {
  const notas = docenteIds.map((id) => notaDoDocente(r, id, docenteIds)).filter(notaPreenchida).map(Number);
  const media = notas.length ? notas.reduce((soma, nota) => soma + nota, 0) / notas.length : "";
  return `Média (${notas.length}/${docenteIds.length}): ${textoNota(media)}`;
}

function tabelaSemestre(m, sem, primeiro, editavel, docenteId, materiaId = null) {
  const materias = materiasNoSemestre(m, sem, docenteId)
    .filter((mat) => materiaId === null || mat.id === materiaId);
  const linhas = materias.map((mat) => {
    const r = registro(m, sem, mat.id, primeiro);
    const docentesAtribuidos = docentesDaMateriaNoSemestre(m, sem, mat);
    const docentesVisiveis = docentesVisiveisNoRegistro(r, docentesAtribuidos, docenteId);
    const campo = (c, rotulo) => {
      const v = escapar(String(r[c] ?? ""));
      return `<td data-rotulo="${rotulo}">${editavel
        ? `<input type="number" min="0" ${c === "nota" ? 'max="10" step="0.1"' : 'step="1"'} value="${v}" data-mat="${mat.id}" data-c="${c}" aria-label="${rotulo} em ${escapar(mat.nome)}">`
        : v || "—"}</td>`;
    };
    const nota = docentesVisiveis.length ? `<td data-rotulo="Nota"><div class="notas-por-docente">
      ${docentesVisiveis.map((id) => `<label class="nota-docente"><span>${escapar(nomeDe("docente", id))}</span>
        <input type="number" min="0" max="10" step="0.1" value="${escapar(String(notaDoDocente(r, id, docentesAtribuidos)))}"
          data-mat="${mat.id}" data-c="nota" data-docente-id="${id}" aria-label="Nota de ${escapar(nomeDe("docente", id))} em ${escapar(mat.nome)}">
      </label>`).join("")}
      ${!docenteId && docentesVisiveis.length > 1 ? `<small class="nota-media" data-media="${mat.id}">${resumoNotasDocentes(r, docentesVisiveis)}</small>` : ""}
    </div></td>` : campo("nota", "Nota");
    return `<tr><td data-rotulo="Matéria">${escapar(mat.nome)}</td>${nota}${campo("presenca", "Presença")}<td data-rotulo="Horas" data-horas="${mat.id}">${horasDe(m.cursoId, mat.id, r)}</td></tr>`;
  });
  return linhas.length
    ? `<div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Matéria</th><th>Nota</th><th>Presença</th><th>Horas</th></tr></thead><tbody>${linhas.join("")}</tbody></table></div>`
    : "<p class='vazio'>Nenhuma matéria para mostrar.</p>";
}

const botaoNotas = (m) => ` <button type="button" class="botao botao-pequeno" data-notas="${m.id}">Notas</button>`;
// Horas = presença × horas por aula (da matéria; se vazio, a do curso)
const horasAula = (cursoId, matId) => Number(db.ler("materias").find((x) => x.id === Number(matId))?.horasAula || curso(cursoId)?.horasAula) || 0;
// "comp" (horas complementares) continua digitada
const horasDe = (cursoId, matId, r) => matId === "comp" ? Number(r.horas) || 0 : (Number(r.presenca) || 0) * horasAula(cursoId, matId);

function totalHoras(m) {
  const sems = semestresDe([m], m.turmaId);
  const ids = [...(materiasDe(m.cursoId).length ? materiasDe(m.cursoId).map((x) => x.id) : [0]), "comp"];
  return sems.reduce((t, s) => t + ids.reduce((u, id) => u + horasDe(m.cursoId, id, registro(m, s, id, sems[0])), 0), 0);
}

// Matérias do aluno no semestre: ajuste individual > turma > matrícula > todas do curso
function materiasNoSemestre(m, sem, docenteId = 0) {
  const doCurso = materiasDe(m.cursoId);
  const idsBase = m.porSemestre?.[sem] ?? db.ler("turmas").find((t) => t.id === m.turmaId)?.semestres?.[sem]
    ?? (m.materias?.length ? m.materias : doCurso.map((x) => x.id));
  const turma = db.ler("turmas").find((t) => t.id === m.turmaId);
  const ids = docenteId ? [...new Set([...idsBase,
  ...Object.keys(m.professoresPorSemestre?.[sem] || {}).map(Number),
  ...Object.keys(turma?.equipe?.[sem] || {}).map(Number),
  ...Object.keys(turma?.professores?.[sem] || {}).map(Number),
  ])] : idsBase;
  const lista = doCurso.length ? doCurso.filter((x) => ids.includes(x.id)) : [{ id: 0, nome: "Curso completo" }];
  return docenteId ? lista.filter((x) => {
    return docentesDaMateriaNoSemestre(m, sem, x).includes(Number(docenteId));
  }) : lista;
}

// Caixas para marcar as matérias só deste aluno
function escolhaMaterias(m, sem) {
  const marcadas = materiasNoSemestre(m, sem).map((x) => x.id);
  const doCurso = materiasDe(m.cursoId);
  return doCurso.length ? `<details class="materias-aluno"><summary>Editar matérias deste aluno no semestre</summary>${doCurso.map((x) =>
    `<p><label><input type="checkbox" data-aluno-mat="${x.id}" ${marcadas.includes(x.id) ? "checked" : ""}> ${escapar(x.nome)}</label></p>`).join("")}
    <button type="button" class="botao-texto" data-matricula>Alterar modalidade ou turma</button></details>` : "";
}

function professorIndividualDoAluno(m, sem, materiaId) {
  return Number(m.professoresPorSemestre?.[sem]?.[materiaId]) || 0;
}

function docenteAtribuidoIndividualmente(m, docenteId) {
  return docentesIndividuaisNaMatricula(m).includes(Number(docenteId));
}

function escolhaProfessorAluno(m, sem) {
  if (!m.turmaId) return "<p class='dica'>Para atribuir um professor individualmente, coloque o aluno em uma turma.</p>";
  const materias = materiasNoSemestre(m, sem);
  const docentes = db.ler("docentes");
  return materias.length ? `<details class="professores-aluno">
    <summary>Professores deste aluno</summary>
    <p class="dica">A escolha substitui a equipe da turma apenas para este aluno e semestre.</p>
    ${materias.map((materia) => `<label class="professor-aluno-linha">
      <span>${escapar(materia.nome)}</span>
      <select data-professor-aluno="${materia.id}" aria-label="Professor de ${escapar(materia.nome)} para este aluno">
        <option value="">Usar professor da turma</option>
        ${docentes.map((d) => `<option value="${d.id}" ${professorIndividualDoAluno(m, sem, materia.id) === d.id ? "selected" : ""}>${escapar(d.nome)}</option>`).join("")}
      </select>
    </label>`).join("")}
  </details>` : "";
}

function modalMateriasSemestre(turma, inicial) {
  const materias = materiasDe(curso(turma.cursoId));
  const sems = semestresDe(db.ler("matriculas").filter((m) => m.turmaId === turma.id), turma.id);
  let sem = inicial || semestreSugerido(sems);
  const modal = abrirModal(`<h2>Matérias e professores – ${escapar(turma.nome)}</h2><p class="dica">A equipe escolhida vale só para esta turma e semestre.</p>${seletorSemestre(sems, sem)}<div data-corpo></div>
    <div class="modal-acoes"><span class="modal-dica">Salvo automaticamente.</span><span class="espaco"></span><button type="button" class="botao botao-destaque" data-fechar>Fechar</button></div>`);
  const desenhar = () => {
    const t = db.ler("turmas").find((x) => x.id === turma.id);
    const marcadas = t.semestres?.[sem];
    modal.querySelector("[data-corpo]").innerHTML = materias.map((x) => {
      const equipe = professoresNaTurma(t, sem, x);
      return `<div class="linha-materia bloco-curso" data-mat="${x.id}"><label><input type="checkbox" data-ofertada ${!marcadas || marcadas.includes(x.id) ? "checked" : ""}><strong>${escapar(x.nome)}</strong></label>
        <div class="pilulas">${db.ler("docentes").map((d) => `<label class="pilula"><input type="checkbox" value="${d.id}" ${equipe.includes(d.id) ? "checked" : ""}><span>${escapar(d.nome)}</span></label>`).join("") || "Cadastre docentes."}</div></div>`;
    }).join("") || "<p class='vazio'>Este curso não tem matérias cadastradas.</p>";
  };
  modal.addEventListener("change", (e) => {
    if (e.target.matches("[data-semestre]")) { sem = e.target.value; return desenhar(); }
    const linhas = [...modal.querySelectorAll("[data-mat]")];
    const lista = db.ler("turmas"), t = lista.find((x) => x.id === turma.id);
    t.semestres = { ...t.semestres, [sem]: linhas.filter((p) => p.querySelector("[data-ofertada]").checked).map((p) => Number(p.dataset.mat)) };
    const marcados = (p) => [...p.querySelectorAll(".pilula input:checked")].map((i) => Number(i.value));
    t.equipe = { ...t.equipe, [sem]: Object.fromEntries(linhas.map((p) => [p.dataset.mat, marcados(p)])) };
    t.professores = { ...t.professores, [sem]: Object.fromEntries(linhas.map((p) => [p.dataset.mat, marcados(p)[0] || 0])) };
    db.salvar("turmas", lista);
  });
  modal.querySelector("[data-fechar]").addEventListener("click", () => modal.close());
  desenhar();
}

function seletorSemestre(sems, sel) {
  return `<div class="semestres" role="radiogroup" aria-label="Semestre">${sems.map((s) =>
    `<label><input type="radio" name="semestre" data-semestre value="${s}" ${s === sel ? "checked" : ""}><span>${s}</span></label>`).join("")}</div>`;
}

function modalNotas(id, docenteId = 0) {
  const ler = () => db.ler("matriculas").find((m) => m.id === id);
  const todosSemestres = semestresDe([ler()], ler().turmaId);
  const sems = docenteId
    ? todosSemestres.filter((s) => materiasNoSemestre(ler(), s, docenteId).length)
    : todosSemestres;
  let sem = semestreSugerido(sems) || todosSemestres[0];
  let materiaSelecionada = null;
  const modal = abrirModal(`<h2>${escapar(nomeAluno(ler().alunoId))}</h2>${sems.length ? seletorSemestre(sems, sem) : ""}<div data-corpo></div>
    <div class="modal-acoes"><span class="modal-dica">Salvo automaticamente.</span><span class="espaco"></span><button type="button" class="botao botao-destaque" data-fechar>Fechar</button></div>`);
  const desenhar = () => {
    const materias = docenteId && sem ? materiasNoSemestre(ler(), sem, docenteId) : [];
    if (docenteId && !materias.some((m) => m.id === materiaSelecionada)) materiaSelecionada = materias[0]?.id ?? null;
    const seletorMateria = docenteId && materias.length ? `
      <label class="dropdown seletor-materia"><span>Matéria para lançar</span><select data-materia>
        ${materias.map((m) => `<option value="${m.id}" ${m.id === materiaSelecionada ? "selected" : ""}>${escapar(m.nome)}</option>`).join("")}
      </select></label>` : "";
    modal.querySelector("[data-corpo]").innerHTML = seletorMateria
      + (docenteId && !materias.length ? "<p class='vazio'>Nenhuma matéria atribuída a você neste semestre.</p>" : "")
      + (docenteId && !materias.length ? "" : tabelaSemestre(ler(), sem, sems[0], true, docenteId, docenteId ? materiaSelecionada : null))
      + (docenteId ? "" : escolhaMaterias(ler(), sem) + escolhaProfessorAluno(ler(), sem)
        + `<p><label>Horas complementares <input type="number" min="0" data-mat="comp" data-c="horas" value="${escapar(String(ler().boletim?.[sem]?.comp?.horas ?? ""))}"></label></p>`);
  };
  modal.addEventListener("change", (e) => {
    if (e.target.matches("[data-semestre]")) { sem = e.target.value; materiaSelecionada = null; return desenhar(); }
    if (e.target.matches("[data-materia]")) { materiaSelecionada = Number(e.target.value); return desenhar(); }
    if (e.target.matches("[data-professor-aluno]")) {
      const lista = db.ler("matriculas"), m = lista.find((x) => x.id === id);
      const porSemestre = { ...m.professoresPorSemestre };
      const porMateria = { ...porSemestre[sem] };
      const materiaId = e.target.dataset.professorAluno;
      if (e.target.value) porMateria[materiaId] = Number(e.target.value);
      else delete porMateria[materiaId];
      if (Object.keys(porMateria).length) porSemestre[sem] = porMateria;
      else delete porSemestre[sem];
      m.professoresPorSemestre = porSemestre;
      db.salvar("matriculas", lista);
      return;
    }
    if (e.target.dataset.alunoMat) {
      const lista = db.ler("matriculas");
      lista.find((x) => x.id === id).porSemestre = { ...ler().porSemestre, [sem]: [...modal.querySelectorAll("[data-aluno-mat]:checked")].map((i) => Number(i.dataset.alunoMat)) };
      db.salvar("matriculas", lista);
      desenhar();
      return (modal.querySelector(".materias-aluno").open = true);
    }
    const { mat, c } = e.target.dataset;
    if (!c) return;
    const lista = db.ler("matriculas"), m = lista.find((x) => x.id === id);
    if (c === "nota" && e.target.dataset.docenteId) {
      const materia = db.ler("materias").find((x) => x.id === Number(mat)) || { id: Number(mat) };
      const docentes = docentesDaMateriaNoSemestre(m, sem, materia);
      const idDocente = Number(e.target.dataset.docenteId);
      if (docenteId && (Number(docenteId) !== idDocente || !docentes.includes(idDocente))) return;
      const atual = registro(m, sem, Number(mat), sems[0]);
      const notasPorDocente = { ...atual.notasPorDocente };
      if (!Object.keys(notasPorDocente).length && notaPreenchida(atual.nota)) {
        const docenteAnterior = Number(atual.docenteId);
        if (Number.isInteger(docenteAnterior) && docenteAnterior > 0) notasPorDocente[docenteAnterior] = atual.nota;
        else if (docentes.length === 1) notasPorDocente[docentes[0]] = atual.nota;
      }
      if (e.target.value === "") delete notasPorDocente[idDocente];
      else notasPorDocente[idDocente] = Number(e.target.value);
      const notas = Object.values(notasPorDocente).filter(notaPreenchida).map(Number);
      const novaNota = notas.length ? notas.reduce((soma, valor) => soma + valor, 0) / notas.length : "";
      const novoRegistro = { ...atual, nota: novaNota, docenteId: idDocente };
      if (Object.keys(notasPorDocente).length) novoRegistro.notasPorDocente = notasPorDocente;
      else delete novoRegistro.notasPorDocente;
      m.boletim = { ...m.boletim, [sem]: { ...m.boletim?.[sem], [mat]: novoRegistro } };
      db.salvar("matriculas", lista);
      const media = modal.querySelector(`[data-media="${mat}"]`);
      if (media) media.textContent = resumoNotasDocentes(novoRegistro, docentesVisiveisNoRegistro(novoRegistro, docentes));
      return;
    }
    const antes = mat === "comp" ? {} : { ...registro(m, sem, Number(mat), sems[0]), docenteId: docenteId || professorDe(m, sem, Number(mat)) };
    m.boletim = { ...m.boletim, [sem]: { ...m.boletim?.[sem], [mat]: { ...antes, [c]: e.target.value === "" ? "" : Number(e.target.value) } } };
    db.salvar("matriculas", lista);
    const celulaHoras = modal.querySelector(`[data-horas="${mat}"]`);
    if (celulaHoras) celulaHoras.textContent = horasDe(m.cursoId, Number(mat), m.boletim[sem][mat]);
  });
  modal.addEventListener("click", (e) => {
    if (!e.target.matches("[data-matricula]")) return;
    modal.close();
    modalMatricula({ cursoId: ler().cursoId, matricula: ler() });
  });
  modal.querySelector("[data-fechar]").addEventListener("click", () => modal.close());
  modal.addEventListener("close", () => abrirAbaDoEndereco()); // atualiza "Horas totais"
  desenhar();
}

// Mantém no histórico o professor que lançou a nota; sem esse dado, usa a equipe atual da turma.
function professorDe(m, sem, matId) {
  const turma = db.ler("turmas").find((t) => t.id === m.turmaId);
  const materia = db.ler("materias").find((x) => x.id === matId);
  const daTurma = professoresNaTurma(turma, sem, materia || { id: matId });
  const ids = new Set(db.ler("docentes").map((d) => Number(d.id)));
  const candidatos = [professorIndividualDoAluno(m, sem, matId), m.boletim?.[sem]?.[matId]?.docenteId,
  ...(Array.isArray(daTurma) ? daTurma : [daTurma])];
  return candidatos.map(Number).find((id) => Number.isInteger(id) && id > 0 && ids.has(id)) || 0;
}

function professoresDoSemestre(m, sem, matId, r) {
  if (r.nota === "" || r.nota == null) return [];
  const docentes = new Set(db.ler("docentes").map((d) => Number(d.id)));
  const individual = professorIndividualDoAluno(m, sem, matId);
  const turma = db.ler("turmas").find((t) => t.id === m.turmaId);
  const equipe = turma?.equipe?.[sem];
  const legado = turma?.professores?.[sem];
  const valor = Number.isInteger(individual) && individual > 0 && docentes.has(individual) ? [individual]
    : equipe && Object.prototype.hasOwnProperty.call(equipe, matId)
      ? equipe[matId]
      : legado && Object.prototype.hasOwnProperty.call(legado, matId) ? legado[matId] : [];
  const atribuidos = [...new Set((Array.isArray(valor) ? valor : [valor]).map(Number)
    .filter((id) => Number.isInteger(id) && id > 0 && docentes.has(id)))];
  const registrado = Number(r.docenteId);
  const lancado = Number.isInteger(registrado) && registrado > 0 && docentes.has(registrado)
    ? [registrado] : [];
  const notasLancadas = Object.entries(r.notasPorDocente || {})
    .filter(([, nota]) => notaPreenchida(nota))
    .map(([id]) => Number(id))
    .filter((id) => Number.isInteger(id) && id > 0 && docentes.has(id));
  return [...new Set([...atribuidos, ...lancado, ...notasLancadas])];
}

// Boletim do aluno: um módulo por semestre da turma
function htmlBoletim(m) {
  const sems = semestresDe([m], m.turmaId);
  const doCurso = materiasDe(m.cursoId);
  const lista = doCurso.length ? doCurso : [{ id: 0, nome: "Curso completo" }];
  const num = (v) => (v === "" || v == null ? "" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 }));
  let total = 0;
  const linha = (nome, id) => {
    let horas = 0;
    const profs = new Set();
    const celulas = sems.map((s, i) => {
      const r = registro(m, s, id, sems[0]);
      horas += horasDe(m.cursoId, id, r);
      const docentes = id !== "comp" ? professoresDoSemestre(m, s, id, r) : [];
      if (docentes.length > 1) profs.add(`${i + 1}º: Professores diversos`);
      else if (docentes.length === 1) profs.add(`${i + 1}º: ${nomeDe("docente", docentes[0])}`);
      return `<td>${num(notaMedia(r))}</td><td>${escapar(String(r.presenca ?? ""))}</td>`;
    }).join("");
    total += horas;
    return `<tr><td>${escapar(nome)}${profs.size ? `<small>${escapar([...profs].join(" · "))}</small>` : ""}</td>${celulas}<td>${horas}</td></tr>`;
  };
  const linhas = lista.map((x) => linha(x.nome, x.id)).join("") + linha("Horas complementares", "comp");
  return `<div class="boletim"><table>
    <thead><tr><th rowspan="2">DISCIPLINA</th>${sems.map((s, i) => `<th colspan="2" title="${nomeSemestre(s)}">${i + 1}º MÓDULO<small>${s}</small></th>`).join("")}<th>TOTAL GERAL</th></tr>
    <tr>${sems.map(() => "<th class='sub'>NOTA</th><th class='sub'>PRESENÇA</th>").join("")}<th class="sub">HORAS</th></tr></thead>
    <tbody>${linhas}<tr><td colspan="${sems.length * 2 + 1}">TOTAL CARGA HORÁRIA</td><td>${total}</td></tr></tbody></table>
    <p><b>De 8,00 a 10</b> - quando é capaz de desempenhar com destaque todas as competências exigidas pelo perfil profissional de conclusão;</p>
    <p><b>De 6,5 a 7,50</b> - quando é capaz de desempenhar a contento, todas as competências exigidas pelo perfil profissional de conclusão;</p>
    <p><b>De 5,00 a 6,00</b> - quando é capaz de desempenhar o mínimo das competências essenciais exigidas pelo perfil profissional de conclusão, porém precisa de reavaliação;</p>
    <p><b>De 0,0 a 4,5</b> - quando não é capaz de desempenhar o mínimo das competências essenciais exigidas pelo perfil profissional de conclusão;</p></div>`;
}

const CSS_BOLETIM = `.boletim{overflow-x:auto;background:#fff;color:#111;font:14px Arial,sans-serif;padding:4px}
.boletim table{border-collapse:collapse;width:100%}.boletim th,.boletim td{border:1px solid #000;padding:3px 6px;text-align:center}
.boletim th{background:#14147a;color:#fff;border-color:#fff}.boletim th.sub{background:#e8923a;font-weight:400;font-size:12px}
.boletim td:first-child{text-align:left}.boletim tbody tr:nth-child(even){background:#fbe5ce}.boletim small{display:block;font-size:10px;font-weight:400}
.boletim p{font-size:12px}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}`;
document.head.insertAdjacentHTML("beforeend", `<style>${CSS_BOLETIM}</style>`);

function imprimirBoletim(m) {
  const j = window.open("", "_blank");
  if (!j) return alert("Permita pop-ups para imprimir.");
  const turma = m.turmaId ? ` – ${nomeDe("turma", m.turmaId)}` : "";
  j.document.write(`<meta charset="utf-8"><title>Boletim – ${escapar(nomeAluno(m.alunoId))}</title><style>@page{size:landscape;margin:10mm}${CSS_BOLETIM}</style>
    <h2>(Re)InovArte – ${escapar(nomeAluno(m.alunoId))}</h2><p>${escapar(nomeDe("curso", m.cursoId) + turma)}</p>${htmlBoletim(m)}`);
  j.document.close(); j.focus(); j.print();
}

function modalBoletim(id) {
  const m = db.ler("matriculas").find((x) => x.id === id);
  const modal = abrirModal(`<h2>Boletim – ${escapar(nomeAluno(m.alunoId))}</h2>${htmlBoletim(m)}
    <div class="modal-acoes"><span class="espaco"></span><button type="button" class="botao-texto" data-fechar>Fechar</button>
    <button type="button" class="botao botao-destaque" data-imprimir>Imprimir / PDF</button></div>`);
  modal.classList.add("modal-largo");
  modal.querySelector("[data-fechar]").addEventListener("click", () => modal.close());
  modal.querySelector("[data-imprimir]").addEventListener("click", () => imprimirBoletim(m));
}

const curso = (id) => db.ler("cursos").find((c) => c.id === id);
const alunoLogado = () => db.ler("alunos").find((a) => usuario.alunoId ? a.id === usuario.alunoId : a.email === usuario.email);
const minhasMatriculas = () => {
  const eu = alunoLogado();
  return eu ? db.ler("matriculas").filter((m) => m.alunoId === eu.id && m.status === "Ativa") : [];
};
const todasMatriculas = () => {
  const eu = alunoLogado();
  return eu ? db.ler("matriculas").filter((m) => m.alunoId === eu.id) : [];
};

// Curso longo termina no fim de um semestre (junho ou dezembro): o da turma ou o calculado pela duração
function fimDoCurso(m, semanas) {
  if (semanas < 9) return new Date(new Date(m.inicio).getTime() + semanas * 6048e5);
  const t = db.ler("turmas").find((x) => x.id === m.turmaId);
  const inicio = t?.inicio || `${m.inicio.slice(0, 4)}.${Number(m.inicio.slice(5, 7)) < 6 ? 1 : 2}`;
  let [ano, n] = inicio.split(".").map(Number);
  if (t?.fim > inicio) [ano, n] = t.fim.split(".").map(Number);
  else {
    const ultimo = ano * 2 + n - 1 + Math.ceil(semanas / 26 - 0.05) - 1;
    [ano, n] = [Math.floor(ultimo / 2), (ultimo % 2) + 1];
  }
  return n === 1 ? new Date(ano, 5, 30) : new Date(ano, 11, 31);
}

// Mantém o histórico e marca a matrícula como cancelada.
async function cancelarMatricula(id) {
  const lista = db.ler("matriculas"), m = lista.find((x) => x.id === id);
  if (!m) return alert("Não foi possível localizar esta matrícula.");
  if (!confirm(`Cancelar a matrícula em ${nomeDe("curso", m.cursoId)}?`)) return;
  if (!confirm("Tem certeza? Você deixa de participar da turma. Notas e histórico ficam guardados, e para voltar é preciso falar com a direção.")) return;
  try {
    if (typeof db.cancelarMatricula === "function") await db.cancelarMatricula(id, hoje);
    else {
      Object.assign(m, { status: "Cancelada", canceladaEm: hoje });
      await db.salvar("matriculas", lista);
    }
    abrirAbaDoEndereco();
  } catch (e) {
    console.error("Cancelar matrícula:", e);
    alert(e.code === "permission-denied"
      ? "O Firebase bloqueou o cancelamento. A Direção precisa publicar as regras atualizadas."
      : "Não foi possível cancelar a matrícula. Tente novamente ou fale com a Direção.");
  }
}

// Contatos que o próprio aluno escolhe mostrar aos colegas (links montados aqui, nunca livres)
function linksContato(c = {}) {
  const insta = (c.instagram || "").replace(/^.*instagram\.com\/|[^\w.]/g, "");
  const zap = (c.whatsapp || "").replace(/\D/g, "");
  const link = (url, texto) => `<a href="${escapar(url)}" target="_blank" rel="noopener">${texto}</a>`;
  return [insta && link("https://instagram.com/" + insta, "Instagram"),
  zap && link("https://wa.me/" + (zap.length <= 11 ? "55" : "") + zap, "WhatsApp"),
  /^https:\/\//.test(c.link || "") && link(c.link, "Outro link")].filter(Boolean).join(" · ");
}

function formContato() {
  const eu = alunoLogado(), caixa = document.createElement("div");
  caixa.className = "form-contato";
  caixa.innerHTML = `<h2>Como seus colegas veem você</h2><p>Seu nome de exibição e os contatos preenchidos ficam visíveis aos colegas da turma. Tudo é opcional e salva automaticamente ao sair do campo; deixe em branco para usar seu nome cadastrado e ocultar um contato.</p>
    <label>Nome de exibição <input type="text" data-nome-exibicao maxlength="40" placeholder="${escapar(eu.nome)}" value="${escapar(eu.nomeExibicao || "")}"></label>
    ${[["instagram", "Instagram", "@seuusuario"], ["whatsapp", "WhatsApp", "(11) 90000-0000"], ["link", "Outro link", "https://"]].map(([k, r, ex]) =>
    `<label>${r} <input type="text" data-contato="${k}"${k === "whatsapp" ? ' data-mascara="telefone" inputmode="tel"' : ""} placeholder="${ex}" value="${escapar(eu.contato?.[k] || "")}"></label>`).join("")}`;
  aplicarMascaras(caixa);
  caixa.addEventListener("change", (e) => {
    if (!e.target.matches("[data-contato], [data-nome-exibicao]")) return;
    const lista = db.ler("alunos"), a = lista.find((x) => x.id === eu.id);
    if (e.target.matches("[data-nome-exibicao]")) a.nomeExibicao = e.target.value.trim();
    else a.contato = { ...a.contato, [e.target.dataset.contato]: e.target.value.trim() };
    db.salvar("alunos", lista);
    if (e.target.matches("[data-nome-exibicao]")) {
      conteudo.querySelectorAll(`[data-nome-aluno="${eu.id}"]`).forEach((el) => {
        el.textContent = a.nomeExibicao || a.nome;
      });
    }
  });
  return caixa;
}

const porNomeAluno = (a, b) => nomeDe("aluno", a.alunoId).localeCompare(nomeDe("aluno", b.alunoId));
const nomeAluno = (id) => nomeDe("aluno", id);
const nomeExibicaoAluno = (id) => {
  const aluno = db.ler("alunos").find((a) => a.id === id);
  return aluno?.nomeExibicao?.trim() || nomeAluno(id);
};

// Aulas da semana de uma matrícula (só as matérias escolhidas, se o curso tiver matérias)
function aulasDaMatricula(m) {
  return db.ler("grade").filter((g) => g.dia !== 0 && g.cursoId === m.cursoId
    && (!temMaterias(m.cursoId) || g.materiaId === 0 || (m.materias || []).includes(g.materiaId)));
}

// O professor vê os cursos onde leciona alguma matéria.
function cursosDoProfessor() {
  const turmas = db.ler("turmas");
  const materias = db.ler("materias"), matriculas = db.ler("matriculas");
  return db.ler("cursos").filter((c) => turmas.some((t) => t.cursoId === c.id && turmaDoDocente(t, usuario.docenteId, materias))
    || matriculas.some((m) => m.cursoId === c.id && docenteAtribuidoIndividualmente(m, usuario.docenteId)));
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
  {
    id: "eventos", grupo: "Minha conta", titulo: "Eventos", tipos: ["visitante", "aluno", "professor", "direcao"], abrir() {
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
    }
  },

  {
    id: "transacoes", grupo: "Minha conta", titulo: "Transações", tipos: ["visitante", "aluno", "professor", "direcao"], abrir() {
      const minhas = db.ler("transacoes").filter((t) => t.email === usuario.email);
      aba("Transações realizadas",
        `<p>${minhas.length} transação(ões), total de ${formatar.dinheiro(minhas.reduce((s, t) => s + t.valor, 0))}.</p>`,
        tabela({
          chave: "transacoes", filtro: (t) => t.email === usuario.email, ordenar: (a, b) => b.data.localeCompare(a.data),
          campos: [["data", "Data", "date"], ["descricao", "Descrição"], ["forma", "Forma"], ["valor", "Valor", "dinheiro"]],
          textoVazio: "Você ainda não fez nenhuma transação."
        }));
    }
  },

  /* ---------- Portal do Aluno ---------- */
  {
    id: "curso", grupo: "Portal do Aluno", titulo: "Meus cursos", tipos: ["aluno"], abrir() {
      const planos = db.ler("planos"), sem = semestreAtual();
      const cards = todasMatriculas().map((m) => {
        const ativa = m.status === "Ativa";
        const c = curso(m.cursoId), aulas = aulasDaMatricula(m);
        const dias = [...new Set(aulas.map((a) => a.dia))].sort().map((d) => DIAS[d]);
        const semanas = duracaoEmSemanas(c);
        const fimCurso = fimDoCurso(m, semanas);
        const restantes = Math.ceil(Math.max(0, (fimCurso - new Date(hoje)) / 6048e5) * aulas.length);
        const termino = semanas < 9 ? fimCurso.toLocaleDateString("pt-BR") : fimCurso.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
        const noSemestre = ativa && semestresDe([m], m.turmaId).includes(sem) ? materiasNoSemestre(m, sem) : [];
        const listaMaterias = noSemestre.map((x) => {
          const prof = x.id && professorDe(m, sem, x.id);
          return `<li>${escapar(x.nome)}${prof ? ` <span>com ${escapar(nomeDe("docente", prof))}</span>` : ""}</li>`;
        }).join("") || "<li>Nenhuma matéria neste semestre.</li>";
        const el = document.createElement("div");
        el.innerHTML = `
          <article class="meu-curso">
            <h2>${escapar(c.nome)}</h2>
            <p>${escapar(c.descricao)}</p>
            <div class="meu-curso-dados">
              <div><span>Turma</span><strong>${m.turmaId ? escapar(nomeDe("turma", m.turmaId)) : "A definir"}</strong></div>
              <div><span>Modalidade</span><strong>${escapar(planos.find((p) => p.id === m.planoId)?.nome || "Sem modalidade")}</strong></div>
              <div><span>Dias</span><strong>${dias.join(", ") || "A definir"}</strong></div>
              <div><span>Duração</span><strong>${semanas ? `${textoDuracao(c)} (até ${termino})` : "A definir"}</strong></div>
            </div>
            ${ativa ? `<h3>Matérias de ${nomeSemestre(sem)}</h3><ul class="lista-materias">${listaMaterias}</ul>` : `<p><strong>Matrícula ${escapar(m.status.toLowerCase())}.</strong> Seu histórico continua guardado.</p>`}
          </article>`;
        if (ativa) el.firstElementChild.append(botao("Cancelar matrícula", () => cancelarMatricula(m.id), "botao-texto"));
        return el;
      });
      aba("Meus cursos", cards.length ? cards : semMatricula());
    }
  },

  {
    id: "colegas", grupo: "Portal do Aluno", titulo: "Minha turma", tipos: ["aluno"], abrir() {
      const alunos = db.ler("alunos"), matriculas = db.ler("matriculas");
      const turmas = [...new Map(minhasMatriculas().filter((m) => Number(m.turmaId))
        .map((m) => [Number(m.turmaId), m])).values()].map((m) => `<section class="cartao-turma">
        <h2>${escapar(nomeDe("curso", m.cursoId))} <span>${escapar(nomeDe("turma", m.turmaId))}</span></h2>
        <ul class="lista-colegas">${[...new Map(matriculas.filter((x) => Number(x.turmaId) === Number(m.turmaId) && x.status === "Ativa")
          .map((x) => [Number(x.alunoId), x])).values()].sort(porNomeAluno).map((x) => {
            const colega = alunos.find((a) => a.id === x.alunoId);
            return `<li><strong data-nome-aluno="${x.alunoId}">${escapar(nomeExibicaoAluno(x.alunoId))}</strong>
            <span class="colega-contatos">${linksContato(colega?.contato) || "<span class='sem-contato'>Sem contato compartilhado</span>"}</span></li>`;
          }).join("")}</ul>
      </section>`);
      aba("Minha turma", turmas.length ? turmas : "<p>Você ainda não está em uma turma.</p>", alunoLogado() && formContato());
    }
  },

  {
    id: "grade", grupo: "Portal do Aluno", titulo: "Grade horária", tipos: ["aluno"], abrir() {
      const opcoes = minhasMatriculas().map((m) => [m.id, nomeDe("curso", m.cursoId)]);
      if (!opcoes.length) return aba("Grade horária", semMatricula());
      estado.matriculaAluno = valorValido(estado.matriculaAluno, opcoes);
      const m = minhasMatriculas().find((x) => x.id === estado.matriculaAluno);
      aba("Grade horária", dropdown("Curso", opcoes, m.id, (v) => (estado.matriculaAluno = v)), gradeSemanal(aulasDaMatricula(m)));
    }
  },

  {
    id: "notas", grupo: "Portal do Aluno", titulo: "Boletim", tipos: ["aluno"], abrir() {
      const opcoes = todasMatriculas().map((m) => [m.id, nomeDe("curso", m.cursoId)]);
      if (!opcoes.length) return aba("Boletim", semMatricula());
      estado.matriculaAluno = valorValido(estado.matriculaAluno, opcoes);
      aba("Boletim",
        dropdown("Curso", opcoes, estado.matriculaAluno, (v) => (estado.matriculaAluno = v)),
        (() => {
          const m = db.ler("matriculas").find((x) => x.id === estado.matriculaAluno);
          const sems = semestresDe([m], m.turmaId);
          const caixa = document.createElement("div");
          caixa.innerHTML = htmlBoletim(m);
          return [caixa, botao("Imprimir / PDF", () => imprimirBoletim(m))];
        })());
    }
  },

  {
    id: "avisos-aluno", grupo: "Portal do Aluno", titulo: "Avisos", tipos: ["aluno"], abrir() {
      const meusCursos = minhasMatriculas().map((m) => m.cursoId);
      const ordem = (a, b) => b.data.localeCompare(a.data);
      aba("Avisos",
        "<h2>Da instituição</h2>",
        tabela({ chave: "avisos", campos: [["data", "Data", "date"], ["texto", "Aviso"]], filtro: (a) => a.cursoId === 0, ordenar: ordem }),
        "<h2>Dos professores</h2>",
        tabela({ chave: "avisos", campos: CAMPOS.avisos, filtro: (a) => meusCursos.includes(a.cursoId), ordenar: ordem }));
    }
  },

  {
    id: "mensalidades", grupo: "Portal do Aluno", titulo: "Mensalidades", tipos: ["aluno"], abrir() {
      const eu = alunoLogado();
      aba("Mensalidades", colunasPagamento({
        chave: "pagamentos", campos: CAMPOS.mensalidade, acoes: [acaoPagar("pagamentos", () => usuario.email)],
        filtro: (p) => p.alunoId === eu?.id && p.status !== "Rascunho",   // rascunhos ainda não foram enviados
      }));
    }
  },

  /* ---------- Portal do Professor ---------- */
  {
    id: "turmas", grupo: "Portal do Professor", titulo: "Minhas turmas", tipos: ["professor"], abrir() {
      const meusCursos = cursosDoProfessor().map((c) => c.id);
      const turmas = db.ler("turmas"), matriculas = db.ler("matriculas"), materias = db.ler("materias");
      const opcoes = turmas.filter((t) => meusCursos.includes(t.cursoId) && (
        turmaDoDocente(t, usuario.docenteId, materias)
        || matriculas.some((m) => m.turmaId === t.id && m.status === "Ativa" && docenteAtribuidoIndividualmente(m, usuario.docenteId))
      )).map((t) => [t.id, `${nomeDe("curso", t.cursoId)} – ${t.nome}`]);
      if (!opcoes.length) return aba("Minhas turmas", "<p>Nenhuma turma atribuída a você.</p>");
      estado.turmaProfessor = valorValido(estado.turmaProfessor, opcoes);
      aba("Minhas turmas",
        dropdown("Turma", opcoes, estado.turmaProfessor, (v) => (estado.turmaProfessor = v)),
        "<p>Notas e faltas das matérias que você leciona. Clique em “Notas” ao lado do nome para lançar.</p>",
        (() => {
          const caixa = document.createElement("div");
          caixa.className = "lista-alunos-professor";
          const turma = turmas.find((t) => t.id === estado.turmaProfessor);
          const acessoTurma = turmaDoDocente(turma, usuario.docenteId, materias);
          const alunos = matriculas.filter((m) => m.turmaId === estado.turmaProfessor && m.status === "Ativa"
            && (acessoTurma || docenteAtribuidoIndividualmente(m, usuario.docenteId))).sort(porNomeAluno);
          caixa.innerHTML = alunos.map((m) => `<div><strong>${escapar(nomeAluno(m.alunoId))}</strong>${botaoNotas(m)}</div>`).join("") || "<p class='vazio'>Nenhum aluno nesta turma.</p>";
          caixa.addEventListener("click", (e) => { const b = e.target.closest("[data-notas]"); if (b) modalNotas(Number(b.dataset.notas), usuario.docenteId); });
          return caixa;
        })());
    }
  },

  {
    id: "avisos-prof", grupo: "Portal do Professor", titulo: "Avisos", tipos: ["professor"], abrir() {
      const meus = cursosDoProfessor().map((c) => c.id);
      aba("Avisos",
        "<h2>Das minhas turmas</h2>",
        tabela({
          chave: "avisos", campos: [["data", "Data", "date"], ["cursoId", "Turma", meus.map((id) => [id, nomeDe("curso", id)])], ["texto", "Aviso", "textarea"]],
          editavel: true, excluir: true, filtro: (a) => meus.includes(a.cursoId),
          novo: () => ({ cursoId: meus[0], data: hoje, texto: "" })
        }),
        "<h2>Da instituição</h2>",
        tabela({ chave: "avisos", campos: [["data", "Data", "date"], ["texto", "Aviso"]], filtro: (a) => a.cursoId === 0 }));
    }
  },

  {
    id: "salarios", grupo: "Portal do Professor", titulo: "Salários", tipos: ["professor"], abrir() {
      aba("Meus salários", colunasPagamento({ chave: "salarios", campos: CAMPOS.mensalidade, filtro: (p) => p.docenteId === usuario.docenteId }));
    }
  },

  /* ---------- Direção ---------- */
  {
    id: "dir-eventos", grupo: "Direção", titulo: "Ingressos e eventos", tipos: ["direcao"], abrir() {
      const todasSessoes = db.ler("sessoes"), compras = db.ler("compras");
      const novoEvento = botao("Novo evento", () => {
        const eventos = db.ler("eventos"), sessoes = db.ler("sessoes");
        const id = db.novoId(eventos);
        eventos.push({ id, titulo: "Novo evento", sinopse: "", preco: 0, lugarMarcado: "Não", mapa: { version: 2, width: 10, height: 7, seatSize: .45, areas: [], seats: [] }, fotosDivulgacao: [], foto: "img/espetaculo-1.jpg" });
        sessoes.push({ id: db.novoId(sessoes), eventoId: id, data: hoje, inicio: "20:00", fim: "22:00" });
        db.salvar("eventos", eventos); db.salvar("sessoes", sessoes);
        estado.abertos.add("evento-" + id);
        abrirAbaDoEndereco();
      });

      const checkin = estado.visaoEventos === "checkin";
      const alternar = document.createElement("div");
      alternar.className = "barra-ferramentas alternar-eventos";
      alternar.setAttribute("role", "group");
      alternar.setAttribute("aria-label", "Área de eventos");
      [["editar", "Editar eventos"], ["checkin", "Ingressos e check-in"]].forEach(([v, texto]) => {
        const ativo = (v === "checkin") === checkin;
        const escolha = botao(texto, () => { estado.visaoEventos = v; abrirAbaDoEndereco(); },
          ativo ? "botao botao-destaque" : "botao-texto");
        escolha.setAttribute("aria-pressed", String(ativo));
        alternar.append(escolha);
      });
      const blocos = db.ler("eventos").map((ev) => {
        const doEvento = compras.filter((c) => c.eventoId === ev.id);
        const vendidos = doEvento.reduce((s, c) => s + Number(c.quantidade), 0);
        const confirmados = doEvento.filter((c) => c.presenca === "Confirmada").reduce((s, c) => s + Number(c.quantidade), 0);
        const opcoesSessao = todasSessoes.filter((s) => s.eventoId === ev.id).map((s) => [s.id, rotulo(s)]);
        return colapsavel("evento-" + ev.id, `${escapar(ev.titulo)} <span class="resumo">${vendidos} vendido(s) · ${confirmados} confirmado(s)</span>`, [
          ...(checkin ? [] : ["<h3>Dados do evento</h3>",
            tabela({
              chave: "eventos", cartoes: true, editavel: true, filtro: (e) => e.id === ev.id,
              campos: [["foto", "Capa (16:9)", "foto:16/9"], ["titulo", "Título", "text"], ["sinopse", "Sinopse", "textarea"],
              ["preco", "Preço", "dinheiro"], ["lugarMarcado", "Lugar marcado?", ["Sim", "Não"]],
              ...(ev.lugarMarcado === "Sim" ? [["mapa", "Mapa da sala", "mapa"]] : [])]
            }),
            editorFotosDivulgacao(ev),
            "<h3>Datas e horários</h3>",
            tabela({
              chave: "sessoes", editavel: true, excluir: true, filtro: (s) => s.eventoId === ev.id,
              ordenar: (a, b) => a.data.localeCompare(b.data),
              campos: [["data", "Data", "date"], ["inicio", "Início", "time"], ["fim", "Término", "time"]],
              novo: () => ({ eventoId: ev.id, data: hoje, inicio: "20:00", fim: "22:00" })
            }),
          ]), ...(checkin ? ["<h3>Público</h3>",
            tabela({
              chave: "compras", editavel: true, excluir: true, filtro: (c) => c.eventoId === ev.id,
              ordenar: (a, b) => a.nome.localeCompare(b.nome), textoVazio: "Nenhum ingresso vendido ainda.",
              campos: [["nome", "Nome", "text", true], ["email", "E-mail", "text", true], ["sessaoId", "Sessão", opcoesSessao],
              ...(ev.lugarMarcado === "Sim" ? [["assentos", "Assentos", "text"]] : [["quantidade", "Qtd.", "number"]]),
              ["presenca", "Presença", ["Pendente", "Confirmada"]]],
              acoes: [{
                rotulo: "Confirmar presença", quando: (c) => c.presenca !== "Confirmada", fazer(item) {
                  const lista = db.ler("compras");
                  lista.find((x) => x.id === item.id).presenca = "Confirmada";
                  db.salvar("compras", lista);
                }
              }]
            }),
          ] : [`<hr class="separador">`, botao("Remover evento", () => removerEvento(ev), "botao-texto botao-perigo")]),
        ]);
      });
      aba("Ingressos e eventos", alternar, checkin ? "" : novoEvento, blocos.length ? blocos : `<p class="vazio">Nenhum evento cadastrado. Use “Novo evento”.</p>`);
      if (new URLSearchParams(location.search).get("novo") === "evento") { // veio do botão + dos ingressos
        history.replaceState(null, "", "conta.html#dir-eventos");
        novoEvento.click();
      }
    }
  },

  {
    id: "dir-cantina", grupo: "Cantina", titulo: "Pedidos", tipos: ["direcao", "cantina"], abrir() {
      const painel = document.createElement("section");
      painel.className = "cantina-pedidos-admin";
      painel.innerHTML = `
        <p class="cantina-pedidos-status" role="status" aria-live="polite">Carregando pedidos...</p>
        <div class="cantina-lista"></div>`;
      const statusPedidos = painel.querySelector(".cantina-pedidos-status");
      const quadro = painel.querySelector(".cantina-lista");
      // entra no preparo o que já foi pago ou será pago na retirada
      const noPreparo = (p) => p.status === "pago" || p.status === "aguardando_pagamento_no_balcao";
      const dia = (p) => new Date(p.created_at).toLocaleDateString("pt-BR");
      const abertos = new Set();

      const cartaoPedido = (pedido) => {
        const itens = (pedido.items || []).map((item) =>
          `<li><b>${item.quantidade}×</b> ${escapar(item.nome)}<span>${formatar.dinheiro(item.totalCentavos / 100)}</span></li>`).join("");
        const forma = pedido.method === "gratuito" ? "Coberto pelo desconto"
          : pedido.method === "dinheiro" ? "Dinheiro no balcão" : "Pix ou cartão";
        const confirmar = pedido.method === "dinheiro" && pedido.status === "aguardando_pagamento_no_balcao"
          ? `<button class="botao botao-pequeno" type="button" data-confirmar-pedido="${escapar(pedido.id)}">Confirmar dinheiro recebido</button>`
          : "";
        const validade = Date.parse(pedido.expires_at || "");
        const linkAtivo = pedido.method === "online" && pedido.status === "aguardando_pagamento"
          && (!Number.isFinite(validade) || validade > Date.now());
        const preparo = noPreparo(pedido)
          ? `<button class="botao botao-pequeno" type="button" data-pronto="${escapar(pedido.id)}" data-valor="${pedido.ready_at ? "" : "1"}">${pedido.ready_at ? "Voltar para o preparo" : "Marcar como pronto"}</button>`
          : "";
        const pagamento = pedido.status === "pago" ? "Pago"
          : pedido.status.startsWith("aguardando_") ? "A receber" : "Falha no pagamento";
        return `<article class="cantina-pedido-admin">
          <div class="cantina-pedido-topo">
            <h3>${escapar(pedido.customer_name)}</h3>
            <time datetime="${escapar(pedido.created_at)}">${new Date(pedido.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</time>
          </div>
          <ul>${itens}</ul>
          ${pedido.observations ? `<p class="cantina-obs">${escapar(pedido.observations)}</p>` : ""}
          <p class="cantina-pedido-total"><span>${pagamento}, ${forma.toLowerCase()}</span><strong>${formatar.dinheiro(pedido.amount_cents / 100)}</strong></p>
          <div class="cantina-pedido-acoes">
            ${preparo}
            ${confirmar}
            <button class="botao-texto botao-perigo" type="button" data-remover-pedido="${escapar(pedido.id)}" ${linkAtivo ? 'disabled title="Aguarde a validade do link de pagamento terminar."' : ""}>${linkAtivo ? "Link ativo" : "Remover"}</button>
          </div>
        </article>`;
      };

      let ultimo = "";
      const desenharPedidos = (pedidos, erro) => {
        if (!painel.isConnected) return;
        if (pedidos) {
          statusPedidos.textContent = `Atualizado às ${new Date().toLocaleTimeString("pt-BR")}. A lista se renova sozinha.`;
          const chave = new Date().toDateString() + JSON.stringify(pedidos);
          if (chave === ultimo) return;
          ultimo = chave;
          const hoje = new Date().toLocaleDateString("pt-BR");
          const deHoje = pedidos.filter((p) => dia(p) === hoje);
          // a fila sai por ordem de chegada
          const fila = deHoje.filter(noPreparo).reverse();
          const coluna = (classe, titulo, lista) => `<section class="cantina-coluna ${classe}">
              <h2>${titulo} <span>${lista.length}</span></h2>
              ${lista.map(cartaoPedido).join("") || '<p class="vazio">Nenhum pedido.</p>'}
            </section>`;
          const gaveta = (chave, titulo, lista) => !lista.length ? "" : `<details data-gaveta="${chave}" ${abertos.has(chave) ? "open" : ""}>
              <summary>${titulo} (${lista.length})</summary>
              <div class="cantina-quadro">${lista.map(cartaoPedido).join("")}</div>
            </details>`;
          const anteriores = pedidos.filter((p) => dia(p) !== hoje);
          const dias = [...new Set(anteriores.map(dia))];
          quadro.innerHTML = `<div class="cantina-quadro">
              ${coluna("preparo", "Pedidos sendo feitos", fila.filter((p) => !p.ready_at))}
              ${coluna("prontos", "Pedidos prontos", fila.filter((p) => p.ready_at))}
            </div>
            ${gaveta("sem-pagamento", "Hoje: aguardando pagamento online ou com falha", deHoje.filter((p) => !noPreparo(p)))}
            <h2>Pedidos anteriores</h2>
            ${dias.map((d) => gaveta(d, d, anteriores.filter((p) => dia(p) === d))).join("") || '<p class="vazio">Nenhum pedido de outros dias.</p>'}`;
        } else {
          statusPedidos.textContent = erro.message || "Não foi possível carregar os pedidos.";
        }
      };
      window.desenharPedidosCantina = desenharPedidos;
      const atualizarPedidos = () => window.cantinaAoVivo?.buscar();
      // lembra quais dias estão abertos quando a lista se renova
      painel.addEventListener("toggle", (e) => {
        const chave = e.target.dataset?.gaveta;
        if (chave) e.target.open ? abertos.add(chave) : abertos.delete(chave);
      }, true);
      painel.addEventListener("click", async (evento) => {
        const botaoPronto = evento.target.closest("[data-pronto]");
        if (botaoPronto) {
          botaoPronto.disabled = true;
          try {
            await db.marcarPedidoProntoCantina(botaoPronto.dataset.pronto, botaoPronto.dataset.valor === "1");
            await atualizarPedidos();
          } catch (erro) {
            console.error("Preparo do pedido da Cantina:", erro);
            statusPedidos.textContent = erro.message || "Não foi possível marcar o pedido.";
            botaoPronto.disabled = false;
          }
          return;
        }
        const botaoConfirmar = evento.target.closest("[data-confirmar-pedido]");
        const botaoRemover = evento.target.closest("[data-remover-pedido]");
        if (botaoConfirmar) {
          botaoConfirmar.disabled = true;
          try {
            await db.confirmarPagamentoDinheiroCantina(botaoConfirmar.dataset.confirmarPedido);
            await atualizarPedidos();
          } catch (erro) {
            console.error("Confirmação do pagamento da Cantina:", erro);
            statusPedidos.textContent = erro.message || "Não foi possível confirmar o pagamento.";
            botaoConfirmar.disabled = false;
          }
          return;
        }
        if (botaoRemover) {
          if (!confirm("Remover este pedido? Esta ação não pode ser desfeita.")) return;
          botaoRemover.disabled = true;
          try {
            await db.removerPedidoCantina(botaoRemover.dataset.removerPedido);
            await atualizarPedidos();
          } catch (erro) {
            console.error("Remoção do pedido da Cantina:", erro);
            statusPedidos.textContent = erro.message || "Não foi possível remover o pedido.";
            botaoRemover.disabled = false;
          }
        }
      });
      const acoes = [botao("Atualizar agora", atualizarPedidos)];
      if ("Notification" in window && Notification.permission !== "granted") {
        const ativar = botao("Ativar notificações", async () => {
          if (await window.cantinaAoVivo?.ativar() === "granted") ativar.remove();
          else alert("O navegador bloqueou as notificações. Libere nas configurações do site e tente de novo.");
        });
        acoes.unshift(ativar);
      }
      aba("Pedidos", ...acoes, painel);
      atualizarPedidos();
    }
  },

  {
    id: "cantina-cardapio", grupo: "Cantina", titulo: "Cardápio", tipos: ["direcao", "cantina"], abrir() {
      const antigos = db.ler("produtosCantina");
      const convertiveis = (p) => p.precoAluno === undefined && Number(p.descontoAluno || 0) < 100;
      if (antigos.some(convertiveis)) {
        db.salvar("produtosCantina", antigos.map((p) => {
          if (!convertiveis(p)) return p;
          const desconto = Number(p.descontoAluno || 0);
          return { ...p, precoAluno: desconto > 0 ? Math.round(Number(p.preco) * (100 - desconto)) / 100 : 0 };
        }));
      }
      const tabelaProdutos = tabela({
        chave: "produtosCantina",
        cartoes: true,
        editavel: true,
        excluir: true,
        textoVazio: "Nenhum produto cadastrado. Adicione o primeiro produto.",
        campos: [
          ["foto", "Foto", "foto:1/1"],
          ["nome", "Nome", "text"],
          ["descricao", "Descrição", "textarea"],
          ["preco", "Preço", "dinheiro"],
          ["etapa", "Monte seu macarrão", [["", "Não faz parte"], ["massa", "Passo 1: massa"], ["molho", "Passo 2: molho"], ["proteina", "Passo 3: proteína"]]],
          ["precoAluno", "Preço para aluno (0 = sem desconto)", "dinheiro"],
          ["categoriaId", "Categoria", [[0, "Sem categoria"], ...db.ler("categoriasCantina").map((c) => [c.id, c.nome])]],
        ],
        confirmarAlteracao(item, campo, valor) {
          if (campo === "nome" && (String(valor).trim().length < 2 || String(valor).length > 100)) {
            alert("O nome do produto precisa ter entre 2 e 100 caracteres.");
            return false;
          }
          if (campo === "descricao" && String(valor).length > 1000) {
            alert("A descrição pode ter no máximo 1.000 caracteres.");
            return false;
          }
          // molho e proteína podem estar inclusos no preço da massa (R$ 0,00)
          const podeSerZero = (etapa) => etapa === "molho" || etapa === "proteina";
          if (campo === "etapa" && !podeSerZero(valor) && !(Number(item.preco) > 0)) {
            alert("Coloque um preço maior que zero antes de mudar este produto.");
            return false;
          }
          if (campo === "preco" && !(podeSerZero(item.etapa) && Number(valor) === 0) && (!Number.isFinite(Number(valor))
            || !Number.isSafeInteger(Math.round(Number(valor) * 100))
            || Math.round(Number(valor) * 100) < 1)) {
            alert("O preço precisa ser de pelo menos R$ 0,01.");
            return false;
          }
          if (campo === "precoAluno"
            && (!Number.isFinite(Number(valor)) || Number(valor) < 0 || Number(valor) > Number(item.preco))) {
            alert("O preço para aluno não pode ser negativo nem maior que o preço normal.");
            return false;
          }
          return true;
        },
        novo: () => ({ nome: "Novo produto", foto: "", descricao: "", preco: 0.01, precoAluno: 0, categoriaId: 0 }),
      });
      tabelaProdutos.classList.add("cantina-admin-produtos");

      // ao criar, renomear ou remover categoria, redesenha para atualizar as opções dos produtos
      const nomesAtuais = () => JSON.stringify(db.ler("categoriasCantina"));
      const nomesAntes = nomesAtuais();
      const tabelaCategorias = tabela({
        chave: "categoriasCantina",
        editavel: true,
        excluir: true,
        textoVazio: "Nenhuma categoria ainda.",
        campos: [["nome", "Nome da categoria", "text"]],
        novo: () => ({ nome: "Nova categoria" }),
        aoDesenhar: () => { if (nomesAtuais() !== nomesAntes) setTimeout(window.recarregar); },
      });
      tabelaCategorias.addEventListener("change", () => setTimeout(window.recarregar));
      aba("Cardápio", "<h2>Categorias</h2>", tabelaCategorias, "<h2>Produtos</h2>", tabelaProdutos);
    }
  },

  {
    id: "cantina-acessos", grupo: "Cantina", titulo: "Acessos", tipos: ["direcao"], abrir() {
      const painelAcesso = document.createElement("section");
      painelAcesso.className = "cantina-acessos";
      painelAcesso.innerHTML = `
        <h2>Acesso ao portal da Cantina</h2>
        <p>Digite o e-mail de uma conta já cadastrada para liberar a Cantina. A pessoa continua sendo aluno, professor etc.</p>
        <form class="cantina-acesso-form">
          <label for="cantina-acesso-email">E-mail da conta</label>
          <input id="cantina-acesso-email" type="email" required>
          <button class="botao botao-pequeno" type="submit">Conceder acesso</button>
        </form>
        <p class="cantina-acesso-status" role="status" aria-live="polite"></p>
        <div class="cantina-acesso-lista"></div>`;
      const formAcesso = painelAcesso.querySelector(".cantina-acesso-form");
      const emailAcesso = painelAcesso.querySelector("#cantina-acesso-email");
      const statusAcesso = painelAcesso.querySelector(".cantina-acesso-status");
      const listaAcesso = painelAcesso.querySelector(".cantina-acesso-lista");
      const atualizarAcessos = async () => {
        try {
          const contasCantina = (await db.contas()).filter((conta) => conta.acessoCantina || conta.tipo === "cantina");
          listaAcesso.innerHTML = contasCantina.length
            ? contasCantina.map((conta) => `<div class="cantina-acesso-item">
                <span><strong>${escapar(conta.nome || conta.email)}</strong><small>${escapar(conta.email || "")}</small></span>
                <button class="botao-texto botao-perigo" type="button" data-revogar-cantina="${escapar(conta.uid)}">Revogar</button>
              </div>`).join("")
            : "<p class='vazio'>Nenhuma conta da Cantina liberada.</p>";
        } catch (erro) {
          console.error("Contas da Cantina:", erro);
          statusAcesso.textContent = erro.message || "Não foi possível carregar as contas.";
        }
      };
      formAcesso.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        const email = emailAcesso.value.trim().toLowerCase();
        try {
          const conta = (await db.contas()).find((item) => (item.email || "").toLowerCase() === email);
          if (!conta) {
            statusAcesso.textContent = "Essa conta ainda não está cadastrada. Peça para a pessoa criar a conta primeiro.";
            return;
          }
          await db.alterarAcessoCantina(conta.uid, true);
          statusAcesso.textContent = `Acesso concedido a ${email}.`;
          formAcesso.reset();
          await atualizarAcessos();
        } catch (erro) {
          console.error("Concessão de acesso à Cantina:", erro);
          statusAcesso.textContent = erro.message || "Não foi possível conceder o acesso.";
        }
      });
      painelAcesso.addEventListener("click", async (evento) => {
        const botaoRevogar = evento.target.closest("[data-revogar-cantina]");
        if (!botaoRevogar || !confirm("Revogar o acesso ao portal da Cantina?")) return;
        botaoRevogar.disabled = true;
        try {
          await db.alterarAcessoCantina(botaoRevogar.dataset.revogarCantina, false);
          statusAcesso.textContent = "Acesso revogado.";
          await atualizarAcessos();
        } catch (erro) {
          console.error("Revogação de acesso à Cantina:", erro);
          statusAcesso.textContent = erro.message || "Não foi possível revogar o acesso.";
          botaoRevogar.disabled = false;
        }
      });
      aba("Acessos da Cantina", painelAcesso);
      atualizarAcessos();
    }
  },

  {
    id: "dir-cursos", grupo: "Direção", titulo: "Cursos e matérias", tipos: ["direcao"], abrir() {
      const novoCurso = botao("Novo curso", () => {
        const cursos = db.ler("cursos"), id = novoIdCurso();
        cursos.push({ id, nome: "Novo curso", descricao: "", horario: "", duracao: 6, duracaoUnidade: "mês" });
        db.salvar("cursos", cursos);
        estado.abertos.add("curso-" + id);
        abrirAbaDoEndereco();
        document.querySelector(`[data-chave="curso-${id}"]`)?.scrollIntoView({ block: "center" });
      });
      const colunaCurso = (titulo, conteudos) => {
        const coluna = document.createElement("section");
        coluna.className = "curso-editor-coluna";
        const tituloColuna = document.createElement("h3");
        tituloColuna.textContent = titulo;
        coluna.append(tituloColuna, ...conteudos);
        return coluna;
      };
      const blocos = db.ler("cursos").map((c) => {
        const card = colapsavel("curso-" + c.id, escapar(c.nome), [
          // 1) dados principais
          tabela({
            chave: "cursos", cartoes: true, editavel: true, filtro: (x) => x.id === c.id,
            campos: [["nome", "Título do curso", "text"], ["descricao", "Descrição", "textarea"], ["horario", "Horário", "text"],
            ["horasAula", "Horas por aula", "number"], ["duracao", "Duração", "number"],
            ["duracaoUnidade", "Duração em", UNIDADES_DURACAO], ["oculto", "Ocultar da página inicial", "caixa"]]
          }),
          '<h3 class="titulo-bloco">Matérias</h3>',
          tabela({
            chave: "materias", editavel: true, excluir: true, filtro: (m) => m.cursoId === c.id, textoVazio: "Nenhuma matéria cadastrada.",
            campos: [["nome", "Nome", "text"], ["disponivel", "Disponível?", "caixa"],
            ["horasAula", "HPA", "number", false, null, "Horas por aula"]],
            novo: () => ({ cursoId: c.id, nome: "Nova matéria", disponivel: "Sim", horasAula: "" })
          }),
          '<h3 class="titulo-bloco">Modalidades (opcional)</h3>',
          "<p class='dica'>Nº de matérias = quantas o aluno escolhe nessa modalidade (0 = sem limite).</p>",
          tabela({
            chave: "planos", cartoes: true, editavel: true, excluir: true, filtro: (p) => p.cursoId === c.id,
            campos: [["nome", "Modalidade", "text"], ["valor", "Valor", "dinheiro"], ["unidade", "Cobrança", [["mês", "mês"], ["parcela", "parcela"], ["", "—"]]],
            ["parcelas", "Nº de parcelas", "integer"], ["materias", "Nº de matérias", "number"]],
            novo: () => ({ cursoId: c.id, nome: "Nova modalidade", valor: 0, unidade: "mês", parcelas: 1, materias: 1 })
          }),
          `<hr class="separador">`,
          botao("Remover curso", () => removerCurso(c), "botao-texto botao-perigo"),
        ]);
        const corpo = card.querySelector(".colapsavel-corpo");
        const [dados, , materiasLista, , modalidadesDica, modalidadesLista, , remover] = [...corpo.children];
        const atualizarCamposParcelas = () => {
          modalidadesLista.querySelectorAll(".cartao").forEach((modalidade) => {
            const unidade = modalidade.querySelector('[data-campo="unidade"]')?.value;
            const campoParcelas = modalidade.querySelector('[data-campo="parcelas"]')?.closest("label");
            if (campoParcelas) campoParcelas.hidden = unidade !== "parcela";
          });
        };
        atualizarCamposParcelas();
        modalidadesLista.addEventListener("change", (e) => {
          if (e.target.matches('[data-campo="unidade"]')) atualizarCamposParcelas();
        });
        modalidadesLista.addEventListener("click", (e) => {
          if (e.target.closest("[data-adicionar], [data-excluir]")) atualizarCamposParcelas();
        });
        const horasAulaCurso = dados.querySelector('[data-campo="horasAula"]');
        const atualizarHorasAulaCurso = () => {
          const temMaterias = db.ler("materias").some((materia) => materia.cursoId === c.id);
          horasAulaCurso.disabled = temMaterias;
          horasAulaCurso.title = temMaterias ? "Defina as horas por aula em cada matéria." : "";
        };
        atualizarHorasAulaCurso();
        materiasLista.addEventListener("click", (e) => {
          if (e.target.closest("[data-adicionar], [data-excluir]")) atualizarHorasAulaCurso();
        });
        const grade = document.createElement("div");
        grade.className = "curso-editor-grade";
        grade.append(
          colunaCurso("Dados do curso", [dados]),
          colunaCurso("Modalidades", [modalidadesDica, modalidadesLista]),
          colunaCurso("Matérias", [materiasLista]),
        );
        const rodape = document.createElement("div");
        rodape.className = "curso-editor-rodape";
        rodape.append(remover);
        corpo.replaceChildren(grade, rodape);
        card.classList.add("curso-admin-card");
        return card;
      });
      aba("Cursos e matérias", novoCurso, avisoOrfaos(), blocos.length ? blocos : `<p class="vazio">Nenhum curso cadastrado. Use “Novo curso”.</p>`);
    }
  },

  {
    id: "dir-docentes", grupo: "Direção", titulo: "Docentes", tipos: ["direcao"], abrir() {
      const docentesAtuais = ordenarDocentes(db.ler("docentes"));
      const indiceInicial = new Map(docentesAtuais.map((d, i) => [d.id, i]));
      const ordemDe = (d) => d.ordem !== undefined && d.ordem !== null && d.ordem !== ""
        && Number.isInteger(Number(d.ordem)) ? Number(d.ordem) : indiceInicial.get(d.id) ?? 0;
      const proximaOrdem = () => Math.max(-1, ...ordenarDocentes(db.ler("docentes")).map(ordemDe)) + 1;
      const reordenarDocentes = (idArrastado, idAlvo, depois) => {
        const lista = ordenarDocentes(db.ler("docentes"));
        const origem = lista.findIndex((d) => d.id === idArrastado);
        const indiceAlvo = lista.findIndex((d) => d.id === idAlvo);
        if (origem < 0 || indiceAlvo < 0) return;
        const [docente] = lista.splice(origem, 1);
        let destino = lista.findIndex((d) => d.id === idAlvo);
        if (depois) destino++;
        lista.splice(destino, 0, docente);
        db.salvar("docentes", lista.map((d, ordem) => ({ ...d, ordem })));
      };
      const busca = document.createElement("input");
      busca.type = "search"; busca.className = "busca"; busca.placeholder = "Buscar docente por nome ou área…";
      busca.value = estado.buscaDocente;
      busca.addEventListener("input", () => { estado.buscaDocente = busca.value; });
      ligarBuscaLinhas(busca);

      aba("Docentes", busca, "<p class='dica'>Arraste as linhas para ordenar o carrossel inicial. Isso não altera as matérias ou cursos lecionados.</p>",
        tabela({
          chave: "docentes", editavel: true, excluir: true,
          buscaDe: (d) => `${d.nome} ${d.area}`, textoVazio: "Nenhum docente cadastrado.",
          ordenar: (a, b) => ordemDe(a) - ordemDe(b), aoReordenar: reordenarDocentes,
          confirmarAlteracao: (docente, campo, valor) => campo !== "acessoDirecao" || confirm(
            valor === "Sim"
              ? `Autorizar ${docente.nome} como Direção? Esta conta terá acesso administrativo completo.`
              : `Revogar o acesso à Direção de ${docente.nome}?`
          ),
          campos: [["foto", "Foto", "foto:5/7"], ["nome", "Nome", "text"], ["email", "E-mail de acesso", "text"], ["acessoDirecao", "Autorizar como Direção", "caixa"], ["area", "Área", "text"], ["rede", "Rede social (link)", "text"], ["oculto", "Ocultar da página inicial", "caixa"]],
          novo: () => ({ nome: "Novo docente", area: "", foto: "img/docente.jpg", rede: "", ordem: proximaOrdem(), acessoDirecao: "Não" })
        }));
      busca.dispatchEvent(new Event("input"));
    }
  },

  {
    id: "dir-grade", grupo: "Direção", titulo: "Grade horária", tipos: ["direcao"], abrir() {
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
    }
  },

  {
    id: "dir-turmas", grupo: "Direção", titulo: "Turmas", tipos: ["direcao"], abrir() {
      if (estado.turmaSelecionada) {
        const turma = db.ler("turmas").find((t) => t.id === estado.turmaSelecionada);
        if (turma) {
          const c = curso(turma.cursoId);
          if (c) {
            const planos = db.ler("planos").filter((p) => p.cursoId === c.id);
            const voltar = botao("← Todas as turmas", () => {
              estado.turmaSelecionada = null;
              abrirAbaDoEndereco();
            }, "botao-texto");
            return aba(escapar(turma.nome), voltar, `<p class="dica">Curso: ${escapar(c.nome)}</p>`,
              painelTurma(c, turma), tabelaAlunosTurma(c, turma, planos),
              botao("+ Adicionar aluno", () => modalMatricula({ cursoId: c.id, turmaId: turma.id }), "botao botao-pequeno"));
          }
        }
        estado.turmaSelecionada = null;
      }
      if (estado.cursoSemTurmaSelecionado) {
        const c = curso(estado.cursoSemTurmaSelecionado);
        if (c) {
          const voltar = botao("← Todas as turmas", () => {
            estado.cursoSemTurmaSelecionado = null;
            abrirAbaDoEndereco();
          }, "botao-texto");
          return aba("Alunos sem turma", voltar, `<p class="dica">Curso: ${escapar(c.nome)}</p>`,
            tabelaAlunosSemTurma(c, db.ler("turmas").filter((t) => t.cursoId === c.id),
              db.ler("planos").filter((p) => p.cursoId === c.id)));
        }
        estado.cursoSemTurmaSelecionado = null;
      }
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
    }
  },

  {
    id: "dir-alunos", grupo: "Direção", titulo: "Cadastro de alunos", tipos: ["direcao"], abrir() {
      const busca = document.createElement("input");
      busca.type = "search"; busca.className = "busca"; busca.placeholder = "Buscar aluno pelo nome…";
      busca.value = estado.buscaAlunos;
      busca.addEventListener("input", () => { estado.buscaAlunos = busca.value; });
      const statusSalvamento = document.createElement("p");
      statusSalvamento.className = "dica";
      statusSalvamento.dataset.salvamentoAlunos = "";
      statusSalvamento.textContent = "As alterações são salvas automaticamente.";
      ligarBuscaLinhas(busca);
      const ordenar = dropdown("Ordenar", [
        ["matricula-asc", "Matrícula crescente"], ["matricula-desc", "Matrícula decrescente"],
        ["nome-asc", "Nome A–Z"], ["nome-desc", "Nome Z–A"],
      ], estado.ordenacaoAlunos, (valor) => { estado.ordenacaoAlunos = valor; });
      const barra = document.createElement("div");
      barra.className = "barra-ferramentas";
      barra.append(busca, ordenar);
      const compararAlunos = (a, b) => {
        const crescente = estado.ordenacaoAlunos.endsWith("asc");
        const comparar = estado.ordenacaoAlunos.startsWith("matricula")
          ? (Number(a.numero) || 0) - (Number(b.numero) || 0)
          : String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR", { sensitivity: "base" });
        return crescente ? comparar : -comparar;
      };
      carregarRascunho();
      const cadastro = tabela({
        chave: "rascunho", editavel: true, excluir: true, ordenar: compararAlunos,
        campos: [["numero", "Matrícula", "text"], ["nome", "Nome", "text"], ["cpf", "CPF", "text"], ["email", "E-mail de acesso", "email"], ["telefone", "Telefone", "text"]],
        novo: () => ({ nome: "Novo aluno", email: "", telefone: "" }),
        aoExcluir(aluno) {
          const vinculado = db.ler("matriculas").some((m) => m.alunoId === aluno.id) || db.ler("pagamentos").some((p) => p.alunoId === aluno.id);
          if (vinculado) alert(`${aluno.nome} tem matrícula ou cobrança. Remova esses vínculos antes de apagar o cadastro.`);
          return !vinculado;
        }
      });
      aba("Cadastro de alunos",
        statusSalvamento, barra, cadastro);
      conteudo.append(botao("Apagar todos os alunos", () => {
        if (temRascunhoPendente() || salvandoRascunho) {
          alert("Aguarde o salvamento automático antes de apagar os alunos.");
          return;
        }
        apagarTudo("Apagar TODOS os alunos?\nIsso apaga também as matrículas e as cobranças de alunos.",
          ["alunos", "matriculas", "pagamentos"]);
      }, "botao-texto botao-perigo"));
      busca.dispatchEvent(new Event("input"));
    }
  },

  {
    id: "dir-pagamentos", grupo: "Direção", titulo: "Pagamentos", tipos: ["direcao"], abrir() {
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
          }
        }));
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
          }
        }));
    }
  },

  {
    id: "dir-avisos", grupo: "Direção", titulo: "Avisos", tipos: ["direcao"], abrir() {
      const ordem = (a, b) => b.data.localeCompare(a.data);
      aba("Avisos",
        "<h2>Da instituição</h2>",
        tabela({
          chave: "avisos", campos: [["data", "Data", "date"], ["texto", "Aviso", "textarea"]], editavel: true, excluir: true,
          filtro: (a) => a.cursoId === 0, ordenar: ordem, novo: () => ({ cursoId: 0, data: hoje, texto: "" })
        }),
        "<h2>Dos professores</h2>",
        tabela({ chave: "avisos", campos: CAMPOS.avisos, editavel: true, excluir: true, filtro: (a) => a.cursoId !== 0, ordenar: ordem }));
    }
  },
];

/* ===== Ajudantes da Direção: cursos ===== */
// Tudo que "pertence" a um curso (guarda cursoId)
const DO_CURSO = [["planos", "modalidade(s)"], ["materias", "matéria(s)"], ["grade", "aula(s) da grade"],
["turmas", "turma(s)"], ["avisos", "aviso(s)"], ["matriculas", "matrícula(s) de alunos"]];

// Id novo que NUNCA coincide com o de um curso antigo: sem isso, um curso novo herdaria
// as modalidades, matérias e matrículas que ficaram para trás de um curso apagado
function novoIdCurso() {
  const usados = [...db.ler("cursos").map((c) => c.id), ...DO_CURSO.flatMap(([k]) => db.ler(k).map((x) => x.cursoId || 0))];
  return Math.max(0, ...usados) + 1;
}

// Remove o curso INTEIRO, com modalidades, matérias, grade, turmas, avisos e matrículas
function removerCurso(c) {
  const partes = DO_CURSO.map(([k, rotulo]) => [db.ler(k).filter((x) => x.cursoId === c.id).length, rotulo])
    .filter(([n]) => n).map(([n, rotulo]) => `${n} ${rotulo}`);
  const aviso = `Remover o curso “${c.nome}” por completo?`
    + (partes.length ? `\n\nSerão apagados junto: ${partes.join(", ")}.` : "")
    + (db.ler("matriculas").some((m) => m.cursoId === c.id) ? "\nOs alunos continuam cadastrados e os pagamentos continuam no histórico." : "")
    + "\nNão dá para desfazer.";
  if (!confirm(aviso)) return;
  DO_CURSO.forEach(([k]) => db.salvar(k, db.ler(k).filter((x) => x.cursoId !== c.id)));
  db.salvar("cursos", db.ler("cursos").filter((x) => x.id !== c.id));
  estado.abertos.delete("curso-" + c.id); estado.abertos.delete("-curso-" + c.id);
  abrirAbaDoEndereco();
}

// Avisa (e limpa, se a Direção quiser) o que sobrou de cursos que não existem mais, ex.: cursos apagados direto no Firebase
function avisoOrfaos() {
  const existentes = new Set(db.ler("cursos").map((c) => c.id));
  const orfao = (x) => x.cursoId && !existentes.has(x.cursoId);
  const partes = DO_CURSO.map(([k, rotulo]) => [db.ler(k).filter(orfao).length, rotulo]).filter(([n]) => n).map(([n, rotulo]) => `${n} ${rotulo}`);
  if (!partes.length) return "";
  const caixa = document.createElement("div");
  caixa.className = "aviso-limpeza";
  caixa.innerHTML = `<p><strong>Sobraram dados de cursos que não existem mais:</strong> ${partes.join(", ")}. Limpe para não grudarem em cursos novos.</p>`;
  caixa.append(botao("Limpar agora", () => {
    if (!confirm("Apagar esses dados que sobraram? Não dá para desfazer.")) return;
    DO_CURSO.forEach(([k]) => db.salvar(k, db.ler(k).filter((x) => !orfao(x))));
    abrirAbaDoEndereco();
  }));
  return caixa;
}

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
      <label>Dia da semana <select id="a-dia">${DIAS.slice(1).map((d, i) => `<option value="${i + 1}">${d}</option>`).join("")}</select></label>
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
    const opcoes = c && temMaterias(c)
      ? materiasDe(c).map((m) => [m.id, m.nome])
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
    const dados = {
      cursoId: Number(campo("a-curso").value), materiaId: Number(campo("a-materia").value), dia: Number(campo("a-dia").value),
      inicio: deMinutos(ini), fim: deMinutos(ini + dur), sala: campo("a-sala").value.trim()
    };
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
    <h2>${turma ? "Editar turma" : "Nova turma"} – ${escapar(nomeDe("curso", cursoId))}</h2>
    <div class="form-modal"><label>Nome da turma <input type="text" id="t-nome" value="${escapar(turma?.nome || "")}" placeholder="Ex.: Turma 2027.1 – Manhã"></label>
      ${[["inicio", "Início"], ["fim", "Término"]].map(([k, r]) => {
    const [ano, n] = (turma?.[k] || semestreAtual()).split(".").map(Number);
    const opcoes = (lista, sel, texto) => lista.map((v) => `<option value="${v}" ${v === sel ? "selected" : ""}>${texto(v)}</option>`).join("");
    return `<fieldset><legend>${r}</legend>
          <select id="t-${k}-n" aria-label="Semestre">${opcoes([1, 2], n, (v) => `${v}º semestre`)}</select>
          <select id="t-${k}-a" aria-label="Ano">${opcoes(Array.from({ length: 30 }, (_, i) => 2021 + i), ano, String)}</select></fieldset>`;
  }).join("")}</div>
    <div class="modal-acoes"><span class="espaco"></span>
      <button type="button" class="botao-texto" data-cancelar>Cancelar</button>
      <button type="button" class="botao botao-destaque" data-salvar>Salvar</button></div>`);
  modal.querySelector("[data-cancelar]").addEventListener("click", () => modal.close());
  modal.querySelector("[data-salvar]").addEventListener("click", () => {
    const nome = modal.querySelector("#t-nome").value.trim();
    if (!nome) return;
    const [inicio, fim] = ["inicio", "fim"].map((k) => `${modal.querySelector(`#t-${k}-a`).value}.${modal.querySelector(`#t-${k}-n`).value}`);
    if (fim < inicio) return alert("O término não pode ser antes do início.");
    const lista = db.ler("turmas");
    if (turma) Object.assign(lista.find((t) => t.id === turma.id), { nome, inicio, fim });
    else {
      const id = db.novoId(lista);
      lista.push({ id, cursoId, nome, inicio, fim });
      estado.turmaSelecionada = id;
      estado.cursoSemTurmaSelecionado = null;
    }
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
  estado.abertos.delete("turma-" + turma.id);
  if (estado.turmaSelecionada === turma.id) estado.turmaSelecionada = null;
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
  const materias = materiasDe(c, true);
  const f = { alunoId: matricula?.alunoId ?? alunos[0]?.id, planoId: matricula?.planoId ?? planos[0]?.id ?? 0, turmaId: matricula?.turmaId ?? turmaId, materias: [...(matricula?.materias || [])] };

  const modal = abrirModal("");
  function desenhar() {
    const plano = planos.find((p) => p.id === f.planoId);
    // a Direção escolhe quantas matérias quiser, sem o limite da modalidade
    f.materias = f.materias.filter((id) => materias.some((m) => m.id === id));
    modal.innerHTML = `
      <h2>${matricula ? "Editar matrícula" : "Adicionar aluno"} – ${escapar(c.nome)}</h2>
      ${alunos.length ? `<div class="form-modal">
        <label>Aluno <select id="m-aluno" ${matricula ? "disabled" : ""}>${alunos.map((a) => `<option value="${a.id}" ${a.id === f.alunoId ? "selected" : ""}>${escapar(a.nome)}</option>`).join("")}</select></label>
        ${planos.length ? `<label>Modalidade <select id="m-plano">${planos.map((p) => `<option value="${p.id}" ${p.id === f.planoId ? "selected" : ""}>${escapar(p.nome)}</option>`).join("")}</select></label>`
          : "<p class='matricula-sem-modalidade'>Este curso não usa modalidade.</p>"}
        <label>Turma <select id="m-turma"><option value="0">Sem turma</option>${turmas.map((t) => `<option value="${t.id}" ${t.id === f.turmaId ? "selected" : ""}>${escapar(t.nome)}</option>`).join("")}</select></label>
      </div>
      ${materias.length ? `<fieldset class="opcoes"><legend>Matérias (quantas quiser)</legend>
        ${materias.map((m) => {
            const on = f.materias.includes(m.id);
            return `<label><input type="checkbox" value="${m.id}" ${on ? "checked" : ""}> ${escapar(m.nome)}</label>`;
          }).join("")}</fieldset>` : ""}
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
      const lista = db.ler("matriculas");
      if (matricula) Object.assign(lista.find((m) => m.id === matricula.id), { planoId: f.planoId, turmaId: f.turmaId, materias: f.materias });
      else lista.push({
        id: db.novoId(lista), alunoId: f.alunoId, cursoId, turmaId: f.turmaId, planoId: f.planoId, materias: f.materias,
        nota: "", faltas: 0, inicio: hoje, status: "Ativa"
      });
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
    alunos.forEach((alunoId) => lista.push({
      id: db.novoId(lista), alunoId, descricao: modal.querySelector("#c-desc").value.trim() || "Cobrança",
      valor: Number(modal.querySelector("#c-valor").value) || 0, vencimento: modal.querySelector("#c-venc").value || hoje, status: "Rascunho"
    }));
    db.salvar("pagamentos", lista);
    modal.close(); abrirAbaDoEndereco();
  });
}

// Resultado da busca de aluno: abre a turma em que ele está
function resultadosBusca(termo) {
  const caixa = document.createElement("div");
  caixa.innerHTML = "<h2>Resultados da busca</h2>";
  caixa.append(tabela({
    chave: "matriculas", ordenar: porNomeAluno, textoVazio: "Nenhum aluno encontrado.",
    filtro: (m) => `${nomeAluno(m.alunoId)} ${nomeExibicaoAluno(m.alunoId)}`.toLowerCase().includes(termo),
    campos: [["alunoId", "Aluno", "aluno"], ["cursoId", "Curso", "curso"], ["turmaId", "Turma", "turma"], ["status", "Situação"]],
    acoes: [{
      rotulo: "Ir para a turma", fazer(m) {
        estado.abertos.add("turma-curso-" + m.cursoId);
        estado.turmaSelecionada = m.turmaId || null;
        estado.cursoSemTurmaSelecionado = m.turmaId ? null : m.cursoId;
        estado.busca = "";
      }
    }]
  }));
  return caixa;
}

function linhaTurma({ titulo, resumo = "", abrir, editar = null, excluir = null }) {
  const linha = document.createElement("div");
  linha.className = "turma-linha";
  const nome = document.createElement("div");
  nome.className = "turma-item-nome";
  nome.innerHTML = `<strong>${escapar(titulo)}</strong>${resumo ? `<span>${escapar(resumo)}</span>` : ""}`;
  const acoes = document.createElement("div");
  acoes.className = "turma-item-acoes";
  acoes.append(botaoIconeTurma("abrir", `Abrir ${titulo}`, abrir));
  if (editar) acoes.append(botaoIconeTurma("editar", `Editar ${titulo}`, editar));
  if (excluir) acoes.append(botaoIconeTurma("excluir", `Excluir ${titulo}`, excluir));
  linha.append(nome, acoes);
  return linha;
}

function tabelaAlunosTurma(cursoAtual, turma, planos) {
  return tabela({
    chave: "matriculas", editavel: true, excluir: true, ordenar: porNomeAluno,
    textoVazio: "Nenhum aluno nesta turma.",
    filtro: (m) => m.cursoId === cursoAtual.id && m.turmaId === turma.id,
    campos: [["alunoId", "Aluno", "aluno", true],
    ...(planos.length ? [["planoId", "Modalidade", planos.map((p) => [p.id, p.nome])]] : []),
    ["horas", "Horas totais", "text", true, totalHoras],
    ["status", "Situação", ["Ativa", "Trancada", "Concluída", "Cancelada"]]],
    acoes: [{ rotulo: "Notas", fazer: (m) => modalNotas(m.id) }, { rotulo: "Boletim", fazer: (m) => modalBoletim(m.id) }],
  });
}

function tabelaAlunosSemTurma(cursoAtual, turmas, planos) {
  const ids = new Set(turmas.map((t) => t.id));
  return tabela({
    chave: "matriculas", editavel: true, excluir: true, ordenar: porNomeAluno,
    textoVazio: "Nenhum aluno sem turma.",
    filtro: (m) => m.cursoId === cursoAtual.id && !ids.has(m.turmaId),
    campos: [["alunoId", "Aluno", "aluno", true],
    ...(planos.length ? [["planoId", "Modalidade", planos.map((p) => [p.id, p.nome])]] : []),
    ["horas", "Horas totais", "text", true, totalHoras],
    ["turmaId", "Turma", [[0, "Sem turma"], ...turmas.map((t) => [t.id, t.nome])]],
    ["status", "Situação", ["Ativa", "Trancada", "Concluída", "Cancelada"]]],
    acoes: [{ rotulo: "Notas", fazer: (m) => modalNotas(m.id) }, { rotulo: "Boletim", fazer: (m) => modalBoletim(m.id) }],
  });
}

// Uma lista compacta por curso; os botões de abrir levam à tela dedicada da turma.
function cardsDosCursos() {
  const matriculas = db.ler("matriculas"), turmasTodas = db.ler("turmas");
  return db.ler("cursos").map((c) => {
    const turmas = turmasTodas.filter((t) => t.cursoId === c.id);
    const ids = new Set(turmas.map((t) => t.id));
    const doCurso = matriculas.filter((m) => m.cursoId === c.id);
    const semTurma = doCurso.filter((m) => !ids.has(m.turmaId));
    const resumo = `${turmas.length} turma(s) · ${doCurso.filter((m) => m.status === "Ativa").length} aluno(s) ativo(s)`;
    const lista = document.createElement("div");
    lista.className = "turmas-lista";
    turmas.forEach((turma) => {
      lista.append(linhaTurma({
        titulo: turma.nome,
        resumo: `${matriculas.filter((m) => m.turmaId === turma.id && m.status === "Ativa").length} aluno(s) ativo(s)`,
        abrir: () => {
          estado.turmaSelecionada = turma.id;
          estado.cursoSemTurmaSelecionado = null;
          abrirAbaDoEndereco();
        },
        editar: () => modalTurma(c.id, turma), excluir: () => excluirTurma(turma),
      }));
    });
    if (semTurma.length) {
      lista.append(linhaTurma({
        titulo: "Alunos sem turma",
        resumo: `${semTurma.length} aluno(s)`,
        abrir: () => {
          estado.cursoSemTurmaSelecionado = c.id;
          estado.turmaSelecionada = null;
          abrirAbaDoEndereco();
        },
      }));
    }
    if (!turmas.length && !semTurma.length) lista.innerHTML = "<p class='vazio'>Nenhuma turma cadastrada.</p>";
    lista.append(botao("+ Nova turma", () => modalTurma(c.id), "botao botao-adicionar-turma"));
    const card = colapsavel("turma-curso-" + c.id, `${escapar(c.nome)} <span class="resumo">${resumo}</span>`, lista);
    return card;
  });
}


/* --- Turma: edição interna e configuração por semestre --- */
function painelTurma(c, turma) {
  const caixa = document.createElement("div");
  caixa.className = "painel-dados-turma";
  caixa.append(botao("Editar dados da turma", () => modalTurma(c.id, turma), "botao botao-pequeno"),
    botao("Configurar matérias e professores", () => {
      modalMateriasSemestre(turma);
      [...document.querySelectorAll("dialog.modal")].pop().addEventListener("close", abrirAbaDoEndereco);
    }, "botao botao-destaque botao-pequeno"));
  return caixa;
}


/* --- Cadastro de alunos: mantém um rascunho local e salva cada edição automaticamente --- */
let rascunho = [], revisaoRascunho = 0, revisaoSalva = 0, salvandoRascunho = false;
const navegacoesAguardandoSalvamento = [];
const lerBase = db.ler.bind(db), salvarBase = db.salvar;
db.ler = (chave) => (chave === "rascunho" ? structuredClone(rascunho) : lerBase(chave));
db.salvar = (chave, lista) => {
  if (chave !== "rascunho") return salvarBase(chave, lista);
  let ultimo = Math.max(105, ...db.ler("alunos").map((a) => Number(a.numero) || 0),
    ...lista.map((a) => Number(a.numero) || 0));
  lista.forEach((a) => {
    if (!String(a.numero || "").trim()) a.numero = String(++ultimo);
    a.email = String(a.email || "").trim().toLowerCase();
  });
  rascunho = structuredClone(lista);
  revisaoRascunho++;
  mostrarStatusSalvamento("Salvando automaticamente…");
  void salvarRascunhoAutomaticamente();
};

function carregarRascunho() {
  if (revisaoRascunho > revisaoSalva) return;
  numerarAlunos();
  const cpfs = db.ler("cpfs");
  rascunho = db.ler("alunos").map((a) => ({ ...a, cpf: cpfs.find((c) => c.id === a.id)?.cpf || "" }));
}

function mostrarStatusSalvamento(texto) {
  const status = document.querySelector("[data-salvamento-alunos]");
  if (status) status.textContent = texto;
}

async function salvarRascunhoAutomaticamente() {
  if (salvandoRascunho) return;
  salvandoRascunho = true;
  while (revisaoSalva < revisaoRascunho) {
    const revisao = revisaoRascunho;
    const snapshot = structuredClone(rascunho);
    const resultado = await salvarAlunos(snapshot);
    if (resultado?.salvo) {
      revisaoSalva = revisao;
      resultado.falhasEmail.forEach((falha) => {
        const aluno = rascunho.find((a) => a.id === falha.id);
        if (aluno && String(aluno.email || "").trim().toLowerCase() === falha.emailSolicitado) {
          aluno.email = falha.emailAnterior;
        }
        const linha = [...document.querySelectorAll(".tabela-caixa [data-id]")]
          .find((el) => el.dataset.id === String(falha.id));
        const campoEmail = linha?.querySelector('[data-campo="email"]');
        if (campoEmail && campoEmail.value.trim().toLowerCase() === falha.emailSolicitado) {
          campoEmail.value = falha.emailAnterior;
        }
      });
      if (revisao === revisaoRascunho) {
        if (resultado.falhasEmail.length) {
          const nomes = resultado.falhasEmail.map((falha) => falha.nome).join(", ");
          mostrarStatusSalvamento(`Cadastro salvo; não foi possível alterar o e-mail de acesso de ${nomes}: ${resultado.falhasEmail[0].mensagem}`);
        } else {
          mostrarStatusSalvamento("Todas as alterações foram salvas.");
        }
      }
    } else if (revisao === revisaoRascunho) {
      mostrarStatusSalvamento("Há alterações que ainda não foram salvas.");
      break;
    }
  }
  salvandoRascunho = false;
  if (revisaoSalva === revisaoRascunho) {
    const aguardando = navegacoesAguardandoSalvamento.splice(0);
    aguardando.forEach((seguir) => seguir());
  }
}

function mensagemErroEmail(e) {
  const mensagens = {
    "functions/not-found": "A função de alteração de e-mail ainda não foi publicada no Firebase.",
    "functions/permission-denied": "Somente a Direção pode alterar o e-mail de acesso.",
    "functions/failed-precondition": e.message,
    "functions/already-exists": "Este e-mail já pertence a outra conta.",
    "functions/invalid-argument": "Informe um e-mail válido.",
    "functions/unavailable": "Não foi possível conectar ao serviço de alteração de e-mail.",
    "functions/internal": "A função de alteração de e-mail não respondeu. Confirme se ela foi publicada no Firebase.",
  };
  return mensagens[e.code] || e.message || "Não foi possível alterar o e-mail de acesso.";
}

async function salvarAlunos(alunos) {
  const digitos = (a) => String(a.cpf || "").replace(/\D/g, "");
  const normalizarEmail = (a) => String(a.email || "").trim().toLowerCase();
  const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const ruim = alunos.find((a) => digitos(a) && digitos(a).length !== 11);
  if (ruim) { alert(`O CPF de ${ruim.nome} precisa ter 11 números.`); return { salvo: false, falhasEmail: [] }; }
  const numeros = alunos.map((a) => String(a.numero || "").trim()).filter(Boolean);
  if (new Set(numeros).size !== numeros.length) { alert("Há dois alunos com o mesmo número de matrícula."); return { salvo: false, falhasEmail: [] }; }
  const emailRuim = alunos.find((a) => normalizarEmail(a) && !emailValido.test(normalizarEmail(a)));
  if (emailRuim) { alert(`O e-mail de ${emailRuim.nome} não parece válido.`); return { salvo: false, falhasEmail: [] }; }

  let ultimo = Math.max(105, ...numeros.map((n) => Number(n) || 0));
  alunos.forEach((a) => { if (!String(a.numero || "").trim()) a.numero = String(++ultimo); });
  try {
    const atuais = new Map(db.ler("alunos").map((a) => [a.id, a]));
    const falhasEmail = [];
    alunos.forEach((a) => {
      const atual = atuais.get(a.id);
      if (a.uid && !normalizarEmail(a) && normalizarEmail(atual || {})) a.email = atual.email;
    });
    const emailsAlterados = alunos.filter((a) => a.uid
      && normalizarEmail(a) && normalizarEmail(a) !== normalizarEmail(atuais.get(a.id) || {}));
    for (const aluno of emailsAlterados) {
      try {
        if (typeof db.alterarEmailAluno !== "function") {
          throw new Error("A alteração do e-mail de acesso exige a função segura do Firebase.");
        }
        await db.alterarEmailAluno(aluno.id, normalizarEmail(aluno));
      } catch (e) {
        console.error(e);
        const emailAnterior = normalizarEmail(atuais.get(aluno.id) || {});
        falhasEmail.push({
          id: aluno.id,
          nome: aluno.nome,
          emailSolicitado: normalizarEmail(aluno),
          emailAnterior,
          mensagem: mensagemErroEmail(e),
        });
        aluno.email = emailAnterior;
      }
    }
    alunos.forEach((a) => { a.email = normalizarEmail(a); });
    const antigos = db.ler("cpfs"), cpfs = [];
    for (const a of alunos.filter(digitos)) {
      const codigo = await codigoVinculo(a.numero, a.cpf, a.nome);
      await db.salvarVinculo(codigo, { alunoId: a.id });
      cpfs.push({ id: a.id, cpf: a.cpf, codigo });
    }
    // códigos de dados que mudaram ou de alunos removidos deixam de valer
    for (const v of antigos.filter((v) => !cpfs.some((c) => c.codigo === v.codigo))) await db.salvarVinculo(v.codigo, { alunoId: 0 });
    await db.salvar("cpfs", cpfs); // lista separada, que só a Direção lê
    await db.salvar("alunos", alunos.map(({ cpf, ...a }) => a));
    return { salvo: true, falhasEmail };
  } catch (e) {
    console.error(e);
    alert(mensagemErroEmail(e) || "Não foi possível salvar. Confira se o Firestore está configurado.");
    return { salvo: false, falhasEmail: [] };
  }
}

// Se a rede ainda não confirmou o autosalvamento, evita perder alterações ao sair.
const temRascunhoPendente = () => revisaoSalva < revisaoRascunho;
window.addEventListener("beforeunload", (e) => {
  if (temRascunhoPendente()) { e.preventDefault(); e.returnValue = ""; }
});
document.addEventListener("click", (e) => {
  const alvo = e.target.closest("a[href], #sair");
  if (!temRascunhoPendente() || !alvo) return;
  e.preventDefault(); e.stopPropagation();
  confirmarSaida(() => {
    if (alvo.id === "sair") auth.sair();
    else location.href = alvo.href;
  });
}, true);
document.addEventListener("change", (e) => {
  const sel = e.target;
  if (!temRascunhoPendente() || !sel.closest(".conta-menu-celular")) return;
  e.stopPropagation();
  const destino = sel.value;
  sel.value = "dir-alunos";
  confirmarSaida(() => { location.hash = destino; });
}, true);

function confirmarSaida(seguir) {
  const m = document.createElement("dialog");
  m.className = "modal";
  m.innerHTML = `<h2>Salvando alterações</h2><p>O cadastro é salvo automaticamente. Você pode aguardar a confirmação ou sair agora.</p>
    <div class="modal-acoes"><button class="botao-texto" data-r="ficar">Continuar editando</button>
    <button class="botao-texto botao-perigo" data-r="sair">Sair sem aguardar</button>
    <button class="botao botao-destaque" data-r="aguardar">Aguardar salvamento</button></div>`;
  document.body.append(m);
  m.showModal();
  m.addEventListener("close", () => m.remove());
  m.addEventListener("click", (e) => {
    const r = e.target.dataset.r;
    if (!r) return;
    m.close();
    if (r === "sair") seguir();
    if (r === "aguardar") {
      navegacoesAguardandoSalvamento.push(seguir);
      void salvarRascunhoAutomaticamente();
    }
  });
}


/* ===== 5. MENU LATERAL ===== */
const menuConta = document.getElementById("conta-menu");
const temCantina = usuario.acessoCantina === true;
const minhasAbas = ABAS.filter((a) => a.tipos.includes(usuario.tipo) || (temCantina && a.tipos.includes("cantina")));
// o portal do cargo vem primeiro (e abre por padrão); "Minha conta" fica no fim
minhasAbas.sort((a, b) => (a.grupo === "Minha conta") - (b.grupo === "Minha conta"));
const grupos = [...new Set(minhasAbas.map((a) => a.grupo))];
const CARGOS = { visitante: "Visitante", aluno: "Aluno", professor: "Professor", direcao: "Direção", cantina: "Cantina" };
const meuNumero = usuario.tipo === "aluno" && db.ler("alunos").find((a) => usuario.alunoId ? a.id === usuario.alunoId : a.email === usuario.email)?.numero;
menuConta.dataset.tipo = usuario.tipo;

const CHAVE_FECHADOS = "reinovarte:menu-fechados";
let gruposFechados = new Set();
try { gruposFechados = new Set(JSON.parse(localStorage.getItem(CHAVE_FECHADOS)) || []); } catch { }

menuConta.innerHTML = `
  <div class="conta-menu-fixo">
    <div class="conta-perfil">
      <strong>${escapar(usuario.nome)}</strong>
      <span>${CARGOS[usuario.tipo]}${temCantina ? " + Cantina" : ""}${meuNumero ? `, matrícula ${meuNumero}` : ""}</span>
    </div>
    <nav>${grupos.map((g) => `
      <details class="conta-grupo" data-grupo="${g}" ${gruposFechados.has(g) ? "" : "open"}>
        <summary class="conta-tipo">${g}</summary>
        <div>${minhasAbas.filter((a) => a.grupo === g).map((a) => `<a href="#${a.id}">${a.titulo}</a>`).join("")}</div>
      </details>`).join("")}
    </nav>
    <label class="conta-menu-celular"><span>Ir para</span>
      <select>${grupos.map((g) => `<optgroup label="${g}">${minhasAbas.filter((a) => a.grupo === g)
  .map((a) => `<option value="${a.id}">${a.titulo}</option>`).join("")}</optgroup>`).join("")}</select>
    </label>
    <div class="conta-menu-rodape">
      <button class="botao-texto" id="sair">Sair</button>
    </div>
  </div>`;

menuConta.addEventListener("toggle", (e) => {
  const grupo = e.target.dataset?.grupo;
  if (!grupo) return;
  e.target.open ? gruposFechados.delete(grupo) : gruposFechados.add(grupo);
  localStorage.setItem(CHAVE_FECHADOS, JSON.stringify([...gruposFechados]));
}, true);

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
window.addEventListener("hashchange", () => { abrirAbaDoEndereco(); menuConta.querySelector("a.ativo")?.closest("details").setAttribute("open", ""); window.scrollTo(0, 0); });
document.getElementById("sair").addEventListener("click", auth.sair);
abrirAbaDoEndereco();
