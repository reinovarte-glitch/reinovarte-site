/* =========================================================
   MINHA CONTA / PORTAIS
   1. Sessão   2. Tabela genérica   3. Abas de cada portal   4. Menu lateral
   ========================================================= */

/* ===== 1. SESSÃO ===== */
const usuario = auth.usuario();
if (!usuario) location.href = "login.html";

const conteudo = document.getElementById("conta-conteudo");
const hoje = hojeLocal();

// Escapa texto digitado pelo usuário antes de colocá-lo em HTML
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));


/* ===== 2. TABELA GENÉRICA =====
   Usada por todos os portais. Cada campo é [chave, rótulo, tipo, fixo?] (fixo = só leitura mesmo em tabela editável):
   "text" | "number" | "date" | "time" | "curso" | "docente" | "aluno" | ["opção A", "opção B"] */
const REFERENCIAS = { curso: "cursos", docente: "docentes", aluno: "alunos", materia: "materias" };

// Texto de um item referenciado (aluno e matéria mostram também o curso, porque os nomes se repetem)
function rotulo(tipo, item) {
  return tipo === "aluno" || tipo === "materia" ? `${item.nome} (${nomeDe("curso", item.cursoId)})` : item.nome;
}

function nomeDe(tipo, id) {
  const item = db.ler(REFERENCIAS[tipo]).find((x) => x.id === Number(id));
  if (item) return rotulo(tipo, item);
  return tipo === "curso" ? "Geral" : tipo === "materia" ? "Curso inteiro" : "—";
}

function celula(item, [chave, , tipo, fixo], editavel) {
  const valor = item[chave] ?? "";
  // Foto: miniatura + botão que abre o recorte ("foto:razão:largura", ex.: "foto:16/9:1280")
  if (typeof tipo === "string" && tipo.startsWith("foto")) {
    const [, razao = "16/9", larg = "1280"] = tipo.split(":");
    const [w, h] = razao.split("/");
    const miniatura = `<img class="foto-mini" style="aspect-ratio: ${w} / ${h}" src="${esc(valor)}" alt="">`;
    return !editavel || fixo ? miniatura : `<div class="foto-campo">${miniatura}
      <button type="button" class="botao-texto" data-foto data-campo-foto="${chave}" data-proporcao="${razao}" data-largura="${larg}" data-rotulo="${w}:${h}">Trocar foto</button></div>`;
  }
  if (!editavel || fixo) {
    if (tipo === "cursoDoAluno") return nomeDe("curso", db.ler("alunos").find((a) => a.id === Number(valor))?.cursoId);
    if (REFERENCIAS[tipo]) return nomeDe(tipo, valor);
    if (tipo === "date") return formatar.data(valor);
    return valor;
  }
  if (REFERENCIAS[tipo] || Array.isArray(tipo)) {
    const opcoes = Array.isArray(tipo)
      ? tipo.map((o) => [o, o])
      : [...(tipo === "curso" ? [[0, "Geral"]] : tipo === "materia" ? [[0, "Curso inteiro"]] : []),
         ...db.ler(REFERENCIAS[tipo]).map((x) => [x.id, rotulo(tipo, x)])];
    return `<select data-campo="${chave}">${opcoes.map(([v, t]) =>
      `<option value="${v}" ${String(v) === String(valor) ? "selected" : ""}>${t}</option>`).join("")}</select>`;
  }
  return `<input type="${tipo}" data-campo="${chave}" value="${valor}" ${tipo === "number" ? 'step="any"' : ""}>`;
}

// aoSalvar(info): chamada depois de salvar, remover ou adicionar (info.digitando = edição de texto/número, que não deve redesenhar)
function tabela({ chave, campos, filtro = () => true, editavel = false, excluir = false, novo = null, cartoes = false, pagar = false, aoSalvar = null }) {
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
          ${pagar && item.status === "Pendente" ? `<button class="botao botao-destaque cartao-pagar" data-pagar>Pagar agora</button>` : ""}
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
    const digitando = e.target.tagName !== "SELECT";
    if (aoSalvar) aoSalvar({ digitando });
    else if (!digitando) abrirAbaDoEndereco(); // ex.: status mudou de Pendente para Pago
  });

  // Remover e adicionar
  caixa.addEventListener("click", (e) => {
    // Trocar foto: escolhe do dispositivo e abre o recorte na proporção do campo
    const botaoFoto = e.target.closest("[data-foto]");
    if (botaoFoto) {
      const [w, h] = botaoFoto.dataset.proporcao.split("/").map(Number);
      const itemId = Number(botaoFoto.closest("[data-id]").dataset.id);
      recortarFoto({ proporcao: w / h, largura: Number(botaoFoto.dataset.largura), rotulo: botaoFoto.dataset.rotulo }).then((url) => {
        if (!url) return;
        const lista = db.ler(chave);
        lista.find((x) => x.id === itemId)[botaoFoto.dataset.campoFoto] = url;
        if (db.salvar(chave, lista)) { desenhar(); aoSalvar?.({ digitando: false }); }
      });
      return;
    }
    if (e.target.hasAttribute("data-pagar")) {
      abrirPagamento(chave, Number(e.target.closest("[data-id]").dataset.id));
      return;
    }
    let lista = db.ler(chave);
    if (e.target.hasAttribute("data-excluir")) {
      const id = Number(e.target.closest("[data-id]").dataset.id);
      lista = lista.filter((x) => x.id !== id);
    } else if (e.target.hasAttribute("data-adicionar")) {
      lista.push({ id: db.novoId(lista), ...novo() });
    } else return;
    db.salvar(chave, lista);
    desenhar();
    aoSalvar?.({ digitando: false });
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
      pagar: opcoes.pagar && pendente,         // botão "Pagar agora" só nos pendentes
      editavel: opcoes.editavel && pendente,   // realizados só são mostrados
      excluir: opcoes.excluir && pendente,
      filtro: (p) => p.status === status && (opcoes.filtro || (() => true))(p),
      novo: opcoes.novo && status === "Pendente" ? opcoes.novo : null,
    }));
    grade.append(coluna);
  });
  return grade;
}

// Caixa com um dropdown ("Curso", "Turma"...). aoMudar recebe o número escolhido.
function seletor(rotuloTexto, opcoes, atual, aoMudar) {
  const caixa = document.createElement("label");
  caixa.className = "seletor-barra";
  caixa.innerHTML = `<span>${rotuloTexto}</span><select>${opcoes.map(([v, t]) =>
    `<option value="${v}" ${String(v) === String(atual) ? "selected" : ""}>${t}</option>`).join("")}</select>`;
  caixa.querySelector("select").addEventListener("change", (e) => aoMudar(Number(e.target.value)));
  return caixa;
}


/* ===== PAGAR AGORA =====
   Janela de pagamento usada nos pendentes. Pagamento SIMULADO:
   depois, trocar a função pagarConta() pela integração com a InfinitePay. */
function pagarConta(chave, id, forma) {
  const lista = db.ler(chave);
  const item = lista.find((x) => x.id === id);
  item.status = "Pago";
  item.forma = forma;
  item.pagoEm = hoje;
  db.salvar(chave, lista);
  return Promise.resolve();
}

function abrirPagamento(chave, id) {
  const item = db.ler(chave).find((x) => x.id === id);
  if (!item) return;
  let pago = false;

  const janela = document.createElement("dialog");
  janela.className = "janela-pagamento";
  janela.innerHTML = `
    <form class="pagamento-form">
      <h2>Pagar agora</h2>
      <p>${item.descricao}</p>
      <p class="pagamento-valor">${formatar.dinheiro(item.valor)}</p>
      <p class="login-rodape">Vencimento em ${formatar.data(item.vencimento)}</p>
      <fieldset class="compra-formas">
        <legend>Forma de pagamento</legend>
        <label><input type="radio" name="forma" value="Pix" checked> Pix</label>
        <label><input type="radio" name="forma" value="Cartão de crédito"> Cartão de crédito</label>
        <label><input type="radio" name="forma" value="Cartão de débito"> Cartão de débito</label>
      </fieldset>
      <div class="pagamento-acoes">
        <button type="button" class="botao-texto" data-cancelar>Cancelar</button>
        <button type="submit" class="botao botao-destaque">Pagar com InfinitePay</button>
      </div>
      <p class="login-rodape">Pagamento de teste: nenhum valor é cobrado.</p>
    </form>`;

  janela.addEventListener("click", (e) => { if (e.target === janela || e.target.hasAttribute("data-cancelar")) janela.close(); });
  janela.addEventListener("close", () => { janela.remove(); if (pago) abrirAbaDoEndereco(); });
  janela.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    await pagarConta(chave, id, new FormData(e.target).get("forma"));
    pago = true;
    janela.innerHTML = `
      <div class="pagamento-form pagamento-ok">
        <h2>Pagamento confirmado</h2>
        <p>${item.descricao}: ${formatar.dinheiro(item.valor)}</p>
        <button type="button" class="botao botao-destaque" data-cancelar>Fechar</button>
      </div>`;
    janela.querySelector("[data-cancelar]").focus();
  });

  document.body.append(janela);
  janela.showModal();
}


/* ===== RECORTAR FOTO =====
   Escolhe uma imagem do dispositivo e abre uma janela para posicionar (arrastar) e redimensionar (zoom)
   na proporção em que ela aparece no site. Devolve a foto já recortada (JPEG em data URL) ou null. */
function recortarFoto({ proporcao = 16 / 9, largura = 1280, rotulo = "16:9", titulo = "Ajustar foto" } = {}) {
  return new Promise((resolve) => {
    const entrada = document.createElement("input");
    entrada.type = "file";
    entrada.accept = "image/*";
    entrada.addEventListener("cancel", () => resolve(null));
    entrada.addEventListener("change", () => {
      const arquivo = entrada.files[0];
      if (!arquivo) return resolve(null);
      const url = URL.createObjectURL(arquivo);
      const img = new Image();
      img.onload = () => abrirRecorte(img, { proporcao, largura, rotulo, titulo }).then((foto) => { URL.revokeObjectURL(url); resolve(foto); });
      img.onerror = () => { URL.revokeObjectURL(url); alert("Não consegui abrir esse arquivo. Escolha uma imagem JPG, PNG ou WebP."); resolve(null); };
      img.src = url;
    });
    entrada.click();
  });
}

function abrirRecorte(img, { proporcao, largura, rotulo, titulo }) {
  return new Promise((resolve) => {
    const PW = 800, PH = Math.round(PW / proporcao);                    // tamanho da pré-visualização
    const base = Math.max(PW / img.naturalWidth, PH / img.naturalHeight); // zoom 1 = foto cobrindo toda a área
    let zoom = 1, ox = (PW - img.naturalWidth * base) / 2, oy = (PH - img.naturalHeight * base) / 2;
    let resultado = null, arrasto = null;

    const dialogo = document.createElement("dialog");
    dialogo.className = "janela-recorte";
    dialogo.innerHTML = `
      <div class="recorte">
        <h2>${titulo}</h2>
        <p class="recorte-dica">Arraste a foto para posicionar e use o zoom para redimensionar. A área abaixo é exatamente o que aparece no site (proporção ${rotulo}).</p>
        <div class="recorte-area" style="aspect-ratio: ${PW} / ${PH}">
          <canvas width="${PW}" height="${PH}" tabindex="0" aria-label="Área de recorte. Use as setas para mover e + ou - para o zoom."></canvas>
        </div>
        <label class="recorte-zoom"><span>Zoom</span><input type="range" min="1" max="4" step="0.01" value="1" aria-label="Zoom"></label>
        <div class="pagamento-acoes">
          <button type="button" class="botao-texto" data-cancelar>Cancelar</button>
          <button type="button" class="botao botao-destaque" data-usar>Usar foto</button>
        </div>
      </div>`;
    const tela = dialogo.querySelector("canvas");
    const ctx = tela.getContext("2d");
    const controle = dialogo.querySelector("input[type=range]");

    const ajustar = () => {
      const s = base * zoom;
      ox = Math.min(0, Math.max(PW - img.naturalWidth * s, ox));
      oy = Math.min(0, Math.max(PH - img.naturalHeight * s, oy));
    };
    const desenharRecorte = () => {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, PW, PH);
      const s = base * zoom;
      ctx.drawImage(img, ox, oy, img.naturalWidth * s, img.naturalHeight * s);
    };
    const zoomPara = (novo, cx = PW / 2, cy = PH / 2) => {
      const s0 = base * zoom, px = (cx - ox) / s0, py = (cy - oy) / s0; // ponto da foto sob o foco do zoom
      zoom = Math.min(4, Math.max(1, novo));
      const s1 = base * zoom;
      ox = cx - px * s1; oy = cy - py * s1;
      controle.value = zoom;
      ajustar(); desenharRecorte();
    };
    const fator = () => PW / tela.getBoundingClientRect().width;

    tela.addEventListener("pointerdown", (e) => { tela.setPointerCapture(e.pointerId); arrasto = { x: e.clientX, y: e.clientY, ox, oy }; });
    tela.addEventListener("pointermove", (e) => {
      if (!arrasto) return;
      ox = arrasto.ox + (e.clientX - arrasto.x) * fator();
      oy = arrasto.oy + (e.clientY - arrasto.y) * fator();
      ajustar(); desenharRecorte();
    });
    ["pointerup", "pointercancel"].forEach((ev) => tela.addEventListener(ev, () => { arrasto = null; }));
    tela.addEventListener("wheel", (e) => {
      e.preventDefault();
      const r = tela.getBoundingClientRect(), k = fator();
      zoomPara(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08), (e.clientX - r.left) * k, (e.clientY - r.top) * k);
    }, { passive: false });
    tela.addEventListener("keydown", (e) => {
      const passo = 20, mover = { ArrowLeft: [passo, 0], ArrowRight: [-passo, 0], ArrowUp: [0, passo], ArrowDown: [0, -passo] }[e.key];
      if (mover) { e.preventDefault(); ox += mover[0]; oy += mover[1]; ajustar(); desenharRecorte(); }
      else if (e.key === "+" || e.key === "=") zoomPara(zoom + 0.1);
      else if (e.key === "-") zoomPara(zoom - 0.1);
    });
    controle.addEventListener("input", () => zoomPara(Number(controle.value)));

    dialogo.querySelector("[data-cancelar]").addEventListener("click", () => dialogo.close());
    dialogo.querySelector("[data-usar]").addEventListener("click", () => {
      const OW = largura, OH = Math.round(largura / proporcao), k = OW / PW, s = base * zoom * k;
      const saida = document.createElement("canvas");
      saida.width = OW; saida.height = OH;
      const c = saida.getContext("2d");
      c.fillStyle = "#fff"; c.fillRect(0, 0, OW, OH);
      c.imageSmoothingQuality = "high";
      c.drawImage(img, ox * k, oy * k, img.naturalWidth * s, img.naturalHeight * s);
      resultado = saida.toDataURL("image/jpeg", 0.88);
      dialogo.close();
    });
    dialogo.addEventListener("close", () => { dialogo.remove(); resolve(resultado); });

    ajustar(); desenharRecorte();
    document.body.append(dialogo);
    dialogo.showModal();
  });
}


/* ===== JANELAS RECOLHÍVEIS QUE LEMBRAM SE ESTAVAM ABERTAS =====
   Cada janela tem um id (data-jid); abrir/fechar é guardado para não se perder quando a tela é redesenhada. */
const estadoJanelas = new Map();
const abertaJanela = (id, padrao = false) => (estadoJanelas.has(id) ? estadoJanelas.get(id) : padrao);
document.addEventListener("toggle", (e) => {
  const jid = e.target.dataset?.jid;
  if (jid && !e.target.dataset.forcada) estadoJanelas.set(jid, e.target.open);
}, true);

// Versão que recebe elementos (tabelas já montadas) em vez de HTML
function janelaDom(jid, titulo, contagem, filhos, { padrao = true, forcada = false, meta = "" } = {}) {
  const det = document.createElement("details");
  det.className = "janela";
  det.dataset.jid = jid;
  if (forcada) det.dataset.forcada = "1";
  det.open = forcada || abertaJanela(jid, padrao);
  det.innerHTML = `<summary><span class="janela-titulo">${esc(titulo)}</span>${meta ? `<span class="janela-meta">${esc(meta)}</span>` : ""}<span class="janela-contagem">${contagem}</span></summary><div class="janela-corpo"></div>`;
  det.querySelector(".janela-corpo").append(...[filhos].flat());
  return det;
}

// Campo de formulário que se edita direto (usado nos painéis da Direção). Atributos data-* dizem o que salvar.
function campoHtml({ ent, id, pai, chave, rotulo, valor, tipo = "text", opcoes, redesenhar = false, largo = false, extra = "" }) {
  const attrs = `data-ent="${ent}" data-id="${id}" ${pai !== undefined ? `data-pai="${pai}"` : ""} data-campo="${chave}" ${redesenhar ? "data-redesenhar" : ""} ${extra}`;
  let controle;
  if (opcoes) {
    const numerico = typeof opcoes[0]?.[0] === "number";
    controle = `<select ${attrs} ${numerico ? "data-num" : ""}>${opcoes.map(([v, t]) =>
      `<option value="${esc(v)}" ${String(v) === String(valor) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
  } else if (tipo === "textarea") {
    controle = `<textarea ${attrs} rows="3">${esc(valor)}</textarea>`;
  } else if (tipo === "checkbox") {
    return `<label class="alternar"><input type="checkbox" ${attrs} ${valor ? "checked" : ""}><span>${rotulo}</span></label>`;
  } else {
    controle = `<input type="${tipo}" ${attrs} value="${esc(valor)}" ${tipo === "number" ? 'step="any" min="0"' : ""}>`;
  }
  return `<label class="campo ${largo ? "campo-largo" : ""}"><span>${rotulo}</span>${controle}</label>`;
}

function valorDoCampo(el) {
  if (el.type === "checkbox") return el.checked;
  if (el.type === "number") return el.value === "" ? 0 : Number(el.value);
  if (el.hasAttribute("data-num")) return Number(el.value);
  return el.value;
}


// Janela que pode ser recolhida (usa <details>)
function janela(titulo, quantidade, corpo, aberta = true) {
  return `
    <details class="janela" ${aberta ? "open" : ""}>
      <summary><span>${titulo}</span><span class="janela-contagem">${quantidade}</span></summary>
      <div class="janela-corpo">${corpo}</div>
    </details>`;
}

const minutos = (hora) => { const [h, m] = hora.split(":").map(Number); return h * 60 + m; };
const duracaoTexto = (min) => {
  const h = Math.floor(min / 60), m = min % 60;
  return h ? (m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`) : `${m}min`;
};
const porHorario = (a, b) => DIAS_SEMANA.indexOf(a.dia) - DIAS_SEMANA.indexOf(b.dia) || minutos(a.inicio) - minutos(b.inicio);

let tipoPagamento = "alunos"; // dropdown da Direção


/* ===== 3. ABAS DE CADA PORTAL ===== */
// Curso de um só docente: o docente do curso. Curso com várias matérias: quem leciona alguma delas.
const meusCursos = db.ler("cursos").filter((c) => c.multiplasMaterias
  ? db.ler("materias").some((m) => m.cursoId === c.id && m.docenteId === usuario.docenteId)
  : c.docenteId === usuario.docenteId).map((c) => c.id);

// Aluno: cada linha da tabela "alunos" é uma matrícula numa turma; o e-mail liga a linha à conta
const linhasAluno = () => db.ler("alunos").filter((a) => a.email === usuario.email || a.id === usuario.alunoId);
let cursoAluno = 0; // curso escolhido nos dropdowns (0 = "Todos", só na grade)

function cursoEscolhido() {
  const ids = linhasAluno().map((l) => l.cursoId);
  return ids.includes(cursoAluno) ? cursoAluno : ids[0];
}

// Dropdown com os cursos em que o aluno está matriculado
function seletorCursos(comTodos) {
  const cursos = linhasAluno().map((l) => [l.cursoId, nomeDe("curso", l.cursoId)]);
  return seletor("Curso", comTodos ? [[0, "Todos os cursos"], ...cursos] : cursos,
    comTodos ? cursoAluno : cursoEscolhido(), (id) => { cursoAluno = id; abrirAbaDoEndereco(); });
}

// Matérias que o aluno escolheu num curso (sem escolha registrada: as disponíveis)
function materiasDoAluno(linha) {
  if (!cursoTemMaterias(linha.cursoId)) return [];
  const todas = db.ler("materias").filter((m) => m.cursoId === linha.cursoId);
  return linha.materias ? todas.filter((m) => linha.materias.includes(m.id)) : todas.filter((m) => m.disponivel === "Sim");
}

// Aulas da grade que valem para essa matrícula
function aulasDoAluno(linha) {
  const ids = materiasDoAluno(linha).map((m) => m.id);
  return db.ler("grade").filter((g) => g.cursoId === linha.cursoId && (!g.materiaId || ids.includes(g.materiaId)));
}

const semMatricula = (titulo) => aba(titulo, `<p class="vazio">Você ainda não está matriculado em nenhum curso.</p>`);

function cartoesMaterias(linha, curso) {
  const grade = db.ler("grade").filter((g) => g.cursoId === curso.id);
  const temMaterias = cursoTemMaterias(curso.id);
  const itens = temMaterias
    ? materiasDoAluno(linha).map((m) => ({ titulo: m.nome, descricao: m.descricao, docenteId: m.docenteId, aulas: m.aulas, sessoes: grade.filter((g) => g.materiaId === m.id) }))
    : [{ titulo: curso.nome, descricao: curso.descricao, docenteId: curso.docenteId, aulas: undefined, sessoes: grade.filter((g) => !g.materiaId) }];
  if (!itens.length) return `<p class="vazio">Nenhuma matéria escolhida neste curso.</p>`;

  return `<div class="materia-grid">${itens.map((m) => {
    const sessoes = [...m.sessoes].sort(porHorario);
    const porAula = sessoes.length ? duracaoTexto(minutos(sessoes[0].fim) - minutos(sessoes[0].inicio)) : null;
    const semanas = m.aulas !== undefined && sessoes.length ? Math.ceil(m.aulas / sessoes.length) : null;
    return `
      <article class="materia-card">
        <h3>${m.titulo}</h3>
        <p class="materia-desc">${m.descricao || ""}</p>
        ${m.docenteId ? `<p class="materia-docente">Docente: ${nomeDe("docente", m.docenteId)}</p>` : ""}
        <ul class="materia-dias">
          ${sessoes.map((g) => `<li><strong>${g.dia}</strong> ${g.inicio}–${g.fim}${g.sala ? `, ${g.sala}` : ""}</li>`).join("") || "<li>Dias a definir</li>"}
        </ul>
        <dl class="materia-numeros">
          ${m.aulas !== undefined ? `<div><dt>aulas restantes</dt><dd>${m.aulas}</dd></div>` : ""}
          ${semanas !== null ? `<div><dt>duração estimada</dt><dd>${semanas ? `≈ ${semanas} sem.` : "Concluída"}</dd></div>` : ""}
          ${porAula ? `<div><dt>por aula</dt><dd>${porAula}</dd></div>` : ""}
        </dl>
      </article>`;
  }).join("")}</div>`;
}

// Grade da semana: uma coluna por dia, de domingo a sábado
function tabelaSemana(aulas, linhas, mostrarCurso) {
  const hojeDia = new Date().getDay();
  const materias = db.ler("materias");
  const cursosAluno = linhas.map((l) => l.cursoId);

  const bloco = (g) => {
    const nome = g.materiaId ? materias.find((m) => m.id === g.materiaId)?.nome : nomeDe("curso", g.cursoId);
    const local = [mostrarCurso && g.materiaId ? nomeDe("curso", g.cursoId) : "", g.sala].filter(Boolean).join(", ");
    return `
      <div class="aula cor-${cursosAluno.indexOf(g.cursoId) % 4}">
        <span class="aula-hora">${g.inicio}–${g.fim}</span>
        <strong>${nome}</strong>
        ${local ? `<span class="aula-local">${local}</span>` : ""}
      </div>`;
  };

  return `
    <div class="tabela-rolagem">
      <table class="grade-semana">
        <thead><tr>${DIAS_SEMANA.map((d, i) => `<th scope="col" class="${i === hojeDia ? "hoje" : ""}">${d}${i === hojeDia ? ` <small>(hoje)</small>` : ""}</th>`).join("")}</tr></thead>
        <tbody><tr>${DIAS_SEMANA.map((dia, i) => {
          const doDia = aulas.filter((g) => g.dia === dia).sort(porHorario);
          return `<td class="${i === hojeDia ? "hoje" : ""}">${doDia.map(bloco).join("") || `<span class="dia-livre">Sem aula</span>`}</td>`;
        }).join("")}</tr></tbody>
      </table>
    </div>`;
}

let turmaProf = 0; // dropdown do professor

const CAMPOS = {
  grade:      [["cursoId", "Curso", "curso"], ["materiaId", "Matéria", "materia"], ["dia", "Dia", DIAS_SEMANA], ["inicio", "Início", "time"], ["fim", "Fim", "time"], ["sala", "Sala", "text"]],
  avisos:     [["data", "Data", "date"], ["cursoId", "Curso", "curso"], ["texto", "Aviso", "text"]],
  pagamentos: [["alunoId", "Aluno", "aluno"], ["descricao", "Descrição", "text"], ["valor", "Valor (R$)", "number"],
               ["vencimento", "Vencimento", "date"], ["status", "Status", ["Pendente", "Pago"]]],
  matriculas: [["nome", "Nome"], ["data", "Data", "date"], ["cursoId", "Curso", "curso"], ["plano", "Modalidade"], ["materias", "Matérias"]],
  salarios:   [["docenteId", "Professor", "docente"], ["descricao", "Descrição", "text"], ["valor", "Valor (R$)", "number"],
               ["vencimento", "Vencimento", "date"], ["status", "Status", ["Pendente", "Pago"]]],
};

/* =========================================================
   PORTAL DA DIREÇÃO: telas próprias
   Ingressos e eventos | Cursos (com matérias e modalidades) | Grade horária | Turmas
   ========================================================= */

/* ===== INGRESSOS E EVENTOS ===== */
const buscaComprador = {};   // texto da busca de cada evento
const filtroSessao = {};     // data escolhida no filtro de cada evento

const novoEvento = () => ({
  titulo: "Novo evento", preco: 0, foto: "img/espetaculo-1.jpg", sinopse: "", lugarMarcado: "Não", fileiras: 0, colunas: 0,
  sessoes: [{ id: 1, data: hoje, inicio: "20:00", fim: "22:00", ocupados: [] }],
});

// Mantém título e data das compras iguais aos do evento (a Direção pode mudar os dois)
function sincronizarCompras(ing) {
  const compras = db.ler("compras");
  let mudou = false;
  compras.forEach((c) => {
    if (c.ingressoId !== ing.id) return;
    const s = ing.sessoes.find((x) => x.id === c.sessaoId);
    if (c.titulo !== ing.titulo) { c.titulo = ing.titulo; mudou = true; }
    if (s && c.data !== s.data) { c.data = s.data; mudou = true; }
  });
  if (mudou) db.salvar("compras", compras);
}

const dataCurta = (iso) => new Date(iso + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");

function abrirIngressosDir() {
  const raiz = document.createElement("div");
  raiz.className = "painel";

  const comprasDe = (ingId) => db.ler("compras").filter((c) => c.ingressoId === ingId);
  const soma = (lista) => lista.reduce((t, c) => t + c.quantidade, 0);

  function cartaoEvento(ing) {
    const compras = comprasDe(ing.id);
    const sessoes = eventos.ordenadas(ing);
    const marcado = eventos.marcado(ing);
    const jid = "ev-" + ing.id;
    const cap = eventos.capacidade(ing);

    const linhaSessao = (s) => {
      const doSite = compras.filter((c) => c.sessaoId === s.id);
      const vendidos = soma(doSite);
      const fora = (s.ocupados || []).length;
      const info = marcado
        ? `${vendidos + fora} de ${cap} lugares vendidos${fora ? ` (${fora} fora do site)` : ""}`
        : `${vendidos} ingresso${vendidos === 1 ? "" : "s"} vendido${vendidos === 1 ? "" : "s"}`;
      const campo = (chave, rotulo, tipo) => campoHtml({ ent: "sessoes", id: s.id, pai: ing.id, chave, rotulo, valor: s[chave], tipo, redesenhar: chave === "data" });
      return `
        <div class="sessao-linha">
          ${campo("data", "Data", "date")}${campo("inicio", "Início", "time")}${campo("fim", "Término", "time")}
          <p class="sessao-info">${info}</p>
          <button type="button" class="botao-texto" data-acao="remover-sessao" data-id="${ing.id}" data-sessao="${s.id}">Remover data</button>
        </div>`;
    };

    const resumoDatas = sessoes.length ? `${sessoes.length} data${sessoes.length > 1 ? "s" : ""} · ${sessoes.map((s) => dataCurta(s.data)).slice(0, 3).join(", ")}${sessoes.length > 3 ? "…" : ""}` : "Sem datas";
    const campoEv = (chave, rotulo, tipo, extra = {}) => campoHtml({ ent: "ingressos", id: ing.id, chave, rotulo, valor: ing[chave], tipo, ...extra });

    return `
      <details class="janela evento-adm" data-jid="${jid}" ${abertaJanela(jid) ? "open" : ""}>
        <summary>
          <span class="janela-titulo">${esc(ing.titulo)}</span>
          <span class="janela-meta">${esc(resumoDatas)}</span>
          <span class="janela-contagem" title="Ingressos vendidos pelo site">${soma(compras)}</span>
        </summary>
        <div class="janela-corpo">
          <div class="estatisticas">
            <div><strong>${compras.length}</strong><span>compra${compras.length === 1 ? "" : "s"}</span></div>
            <div><strong>${soma(compras)}</strong><span>ingresso${soma(compras) === 1 ? "" : "s"} vendido${soma(compras) === 1 ? "" : "s"}</span></div>
            <div><strong>${soma(compras.filter((c) => c.confirmado))}</strong><span>com presença confirmada</span></div>
            <div><strong>${formatar.dinheiro(compras.reduce((t, c) => t + c.valor, 0))}</strong><span>arrecadado</span></div>
          </div>

          <h3>Dados do evento</h3>
          <div class="evento-form">
            <div class="foto-campo foto-campo-grande">
              <img class="foto-capa" src="${esc(ing.foto)}" alt="Capa do evento">
              <button type="button" class="botao botao-destaque" data-acao="trocar-foto" data-id="${ing.id}">Escolher foto</button>
              <small>Do seu dispositivo, recortada em 16:9</small>
            </div>
            <div class="form-grid">
              ${campoEv("titulo", "Título", "text", { largo: true, extra: 'data-resumo="titulo"' })}
              ${campoEv("preco", "Preço (R$)", "number")}
              ${campoEv("lugarMarcado", "Lugar marcado", "text", { opcoes: [["Sim", "Sim (mapa de assentos)"], ["Não", "Não (por quantidade)"]], redesenhar: true })}
              ${ing.lugarMarcado === "Sim" ? campoEv("fileiras", "Fileiras (até 26)", "number", { redesenhar: true }) + campoEv("colunas", "Poltronas por fileira", "number", { redesenhar: true }) : ""}
              ${campoEv("sinopse", "Sinopse", "textarea", { largo: true })}
            </div>
          </div>

          <h3>Datas e horários</h3>
          <div class="sessoes">${sessoes.map(linhaSessao).join("")}</div>
          <button type="button" class="botao botao-contorno" data-acao="nova-sessao" data-id="${ing.id}">+ Adicionar data</button>

          <h3>Quem comprou</h3>
          <div class="compradores-barra">
            <label class="busca"><span>Buscar comprador</span>
              <input type="search" data-busca="${ing.id}" placeholder="Nome ou e-mail…" autocomplete="off" value="${esc(buscaComprador[ing.id] || "")}"></label>
            <label class="campo"><span>Data</span>
              <select data-filtro-sessao="${ing.id}">
                <option value="0">Todas as datas</option>
                ${sessoes.map((s) => `<option value="${s.id}" ${filtroSessao[ing.id] === s.id ? "selected" : ""}>${formatar.data(s.data)} – ${eventos.horario(s)}</option>`).join("")}
              </select></label>
          </div>
          <div data-compradores="${ing.id}"></div>

          <div class="evento-rodape"><button type="button" class="botao-texto" data-acao="remover-evento" data-id="${ing.id}">Remover evento</button></div>
        </div>
      </details>`;
  }

  // Tabela de compradores (redesenhada sozinha a cada letra digitada na busca)
  function desenharCompradores(ingId) {
    const caixa = raiz.querySelector(`[data-compradores="${ingId}"]`);
    const ing = db.ler("ingressos").find((i) => i.id === ingId);
    if (!caixa || !ing) return;
    const termo = semAcento(buscaComprador[ingId]);
    const sf = filtroSessao[ingId] || 0;
    const lista = comprasDe(ingId)
      .filter((c) => (!sf || c.sessaoId === sf) && (!termo || semAcento(`${c.nome} ${c.email}`).includes(termo)))
      .sort((a, b) => a.data.localeCompare(b.data) || (a.nome || "").localeCompare(b.nome || ""));

    if (!lista.length) {
      caixa.innerHTML = `<p class="vazio">${termo || sf ? "Ninguém encontrado com esses filtros." : "Ninguém comprou ainda."}</p>`;
      return;
    }
    caixa.innerHTML = `
      <div class="tabela-rolagem"><table class="tabela-compradores">
        <thead><tr><th>Comprador</th><th>Data</th><th>Ingressos</th><th>Lugares</th><th>Valor</th><th>Presença</th><th></th></tr></thead>
        <tbody>${lista.map((c) => {
          const s = ing.sessoes.find((x) => x.id === c.sessaoId);
          return `
          <tr data-compra="${c.id}">
            <td><strong>${esc(c.nome || "Sem nome")}</strong><br><small>${esc(c.email)}</small></td>
            <td>${formatar.data(c.data)}${s ? `<br><small>${eventos.horario(s)}</small>` : ""}</td>
            <td>${c.quantidade}</td>
            <td>${c.assentos ? c.assentos.join(", ") : "—"}</td>
            <td>${formatar.dinheiro(c.valor)}<br><small>${esc(c.forma || "")}</small></td>
            <td><span class="selo ${c.confirmado ? "selo-pago" : "selo-espera"}">${c.confirmado ? "Confirmada" : "Aguardando"}</span></td>
            <td><div class="acoes">
              <button type="button" class="botao botao-pequeno ${c.confirmado ? "botao-contorno" : "botao-destaque"}" data-acao="confirmar" data-compra="${c.id}">${c.confirmado ? "Desfazer" : "Confirmar vinda"}</button>
              <button type="button" class="botao-texto" data-acao="rearranjar" data-compra="${c.id}">Rearranjar</button>
              <button type="button" class="botao-texto" data-acao="cancelar-compra" data-compra="${c.id}">Cancelar</button>
            </div></td>
          </tr>`;
        }).join("")}</tbody>
      </table></div>
      <p class="compradores-total">${lista.length} compra${lista.length === 1 ? "" : "s"}, ${soma(lista)} ingresso${soma(lista) === 1 ? "" : "s"}, ${soma(lista.filter((c) => c.confirmado))} com presença confirmada.</p>`;
  }

  function desenhar() {
    const lista = db.ler("ingressos");
    raiz.innerHTML = `
      <p>Edite o evento, as datas e horários e acompanhe quem comprou. Tudo é salvo automaticamente.</p>
      ${lista.map(cartaoEvento).join("") || `<p class="vazio">Nenhum evento cadastrado.</p>`}
      <button type="button" class="botao botao-destaque" data-acao="novo-evento">Adicionar evento</button>`;
    lista.forEach((i) => desenharCompradores(i.id));
  }

  /* --- edição dos campos --- */
  raiz.addEventListener("change", (e) => {
    const el = e.target;
    if (el.dataset.filtroSessao !== undefined) { filtroSessao[el.dataset.filtroSessao] = Number(el.value); desenharCompradores(Number(el.dataset.filtroSessao)); return; }
    if (!el.dataset.ent) return;

    const lista = db.ler("ingressos");
    const doEvento = el.dataset.ent === "sessoes";
    const ing = lista.find((x) => x.id === Number(doEvento ? el.dataset.pai : el.dataset.id));
    const alvo = doEvento ? ing.sessoes.find((s) => s.id === Number(el.dataset.id)) : ing;
    let valor = valorDoCampo(el);
    if (el.dataset.campo === "fileiras") valor = Math.min(26, Math.max(0, Math.round(valor)));
    if (el.dataset.campo === "colunas") valor = Math.min(40, Math.max(0, Math.round(valor)));
    alvo[el.dataset.campo] = valor;
    if (db.salvar("ingressos", lista)) sincronizarCompras(ing);

    if (el.hasAttribute("data-redesenhar")) desenhar();
    else if (el.dataset.resumo === "titulo") el.closest("details").querySelector(".janela-titulo").textContent = valor;
  });

  raiz.addEventListener("input", (e) => {
    if (e.target.dataset.busca === undefined) return;
    const ingId = Number(e.target.dataset.busca);
    buscaComprador[ingId] = e.target.value;
    desenharCompradores(ingId);
  });

  /* --- botões --- */
  raiz.addEventListener("click", (e) => {
    const botao = e.target.closest("[data-acao]");
    if (!botao) return;
    const acao = botao.dataset.acao;
    const ingId = Number(botao.dataset.id);
    const compraId = Number(botao.dataset.compra);
    const lista = db.ler("ingressos");
    const ing = lista.find((x) => x.id === ingId);

    if (acao === "trocar-foto") {
      recortarFoto({ proporcao: 16 / 9, largura: 1280, rotulo: "16:9", titulo: "Ajustar capa do evento" }).then((url) => {
        if (!url) return;
        const nova = db.ler("ingressos");
        nova.find((x) => x.id === ingId).foto = url;
        if (db.salvar("ingressos", nova)) desenhar();
      });
      return;
    }
    if (acao === "novo-evento") {
      const id = db.novoId(lista);
      lista.push({ id, ...novoEvento() });
      db.salvar("ingressos", lista);
      estadoJanelas.set("ev-" + id, true);
      desenhar();
    } else if (acao === "remover-evento") {
      if (comprasDe(ingId).length) return alert("Este evento já tem compras. Cancele ou rearranje as compras antes de removê-lo.");
      if (!confirm(`Remover o evento "${ing.titulo}"?`)) return;
      db.salvar("ingressos", lista.filter((x) => x.id !== ingId));
      desenhar();
    } else if (acao === "nova-sessao") {
      const ultima = eventos.ordenadas(ing).at(-1);
      const data = ultima ? new Date(new Date(ultima.data + "T12:00").getTime() + 7 * 864e5).toISOString().slice(0, 10) : hoje;
      ing.sessoes.push({ id: db.novoId(ing.sessoes), data, inicio: ultima?.inicio || "20:00", fim: ultima?.fim || "22:00", ocupados: [] });
      db.salvar("ingressos", lista);
      desenhar();
    } else if (acao === "remover-sessao") {
      const sessaoId = Number(botao.dataset.sessao);
      if (ing.sessoes.length === 1) return alert("O evento precisa ter pelo menos uma data.");
      if (comprasDe(ingId).some((c) => c.sessaoId === sessaoId)) return alert("Já há compras para esta data. Rearranje essas compras para outra data antes de removê-la.");
      ing.sessoes = ing.sessoes.filter((s) => s.id !== sessaoId);
      db.salvar("ingressos", lista);
      if (filtroSessao[ingId] === sessaoId) filtroSessao[ingId] = 0;
      desenhar();
    } else if (acao === "confirmar") {
      const compras = db.ler("compras");
      const c = compras.find((x) => x.id === compraId);
      c.confirmado = !c.confirmado;
      db.salvar("compras", compras);
      desenhar();
    } else if (acao === "cancelar-compra") {
      const c = db.ler("compras").find((x) => x.id === compraId);
      if (!confirm(`Cancelar a compra de ${c.nome || c.email} (${c.quantidade} ingresso${c.quantidade > 1 ? "s" : ""})? Os lugares voltam a ficar livres.`)) return;
      db.salvar("compras", db.ler("compras").filter((x) => x.id !== compraId));
      desenhar();
    } else if (acao === "rearranjar") {
      abrirRearranjo(compraId, desenhar);
    }
  });

  aba("Ingressos e eventos", raiz);
  desenhar();
}

// Janela para mudar a data e/ou os lugares de uma compra
function abrirRearranjo(compraId, aoFechar) {
  const compra = db.ler("compras").find((c) => c.id === compraId);
  const ing = db.ler("ingressos").find((i) => i.id === compra?.ingressoId);
  if (!compra || !ing) return alert("O evento desta compra não existe mais.");

  const marcado = eventos.marcado(ing);
  const sessoes = eventos.ordenadas(ing);
  let sessaoId = compra.sessaoId;
  let escolhidos = new Set(compra.assentos || []);
  let mensagem = "";

  const dialogo = document.createElement("dialog");
  dialogo.className = "janela-rearranjo";

  function desenharDialogo() {
    const ocupados = eventos.ocupados(ing, sessaoId, compra.id); // lugares dos outros compradores
    const completo = !marcado || escolhidos.size === compra.quantidade;
    dialogo.innerHTML = `
      <div class="pagamento-form">
        <h2>Rearranjar ingressos</h2>
        <p><strong>${esc(compra.nome || compra.email)}</strong>: ${compra.quantidade} ingresso${compra.quantidade > 1 ? "s" : ""} para ${esc(ing.titulo)}</p>
        <label class="campo"><span>Data</span>
          <select data-sessao>${sessoes.map((s) => `<option value="${s.id}" ${s.id === sessaoId ? "selected" : ""}>${formatar.data(s.data)} – ${eventos.horario(s)}</option>`).join("")}</select></label>
        ${marcado ? `
          <p class="compra-lugares">Escolha ${compra.quantidade} lugar${compra.quantidade > 1 ? "es" : ""}:
            <strong>${escolhidos.size ? eventos.ordenarLugares(escolhidos).join(", ") : "nenhum ainda"}</strong> (${escolhidos.size}/${compra.quantidade})</p>
          ${eventos.legendaHtml}
          ${eventos.mapaHtml(ing, ocupados, escolhidos)}` : `<p class="login-rodape">Este evento não tem lugar marcado: só a data muda.</p>`}
        <p class="login-aviso" role="alert" ${mensagem ? "" : "hidden"}>${esc(mensagem)}</p>
        <div class="pagamento-acoes">
          <button type="button" class="botao-texto" data-cancelar>Cancelar</button>
          <button type="button" class="botao botao-destaque" data-salvar ${completo ? "" : "disabled"}>Salvar</button>
        </div>
      </div>`;
  }

  dialogo.addEventListener("change", (e) => {
    if (!e.target.hasAttribute("data-sessao")) return;
    sessaoId = Number(e.target.value);
    escolhidos = new Set(sessaoId === compra.sessaoId ? compra.assentos || [] : []);
    mensagem = "";
    desenharDialogo();
  });

  dialogo.addEventListener("click", (e) => {
    if (e.target === dialogo || e.target.hasAttribute("data-cancelar")) return dialogo.close();
    const assento = e.target.closest("[data-assento]");
    if (assento && !assento.disabled) {
      const codigo = assento.dataset.assento;
      if (escolhidos.has(codigo)) { escolhidos.delete(codigo); mensagem = ""; }
      else if (escolhidos.size >= compra.quantidade) mensagem = `Esta compra tem ${compra.quantidade} ingresso${compra.quantidade > 1 ? "s" : ""}: desmarque um lugar antes de escolher outro.`;
      else { escolhidos.add(codigo); mensagem = ""; }
      desenharDialogo();
      return;
    }
    if (e.target.hasAttribute("data-salvar")) {
      if (marcado && eventos.ocupados(ing, sessaoId, compra.id).size && [...escolhidos].some((c) => eventos.ocupados(ing, sessaoId, compra.id).has(c))) {
        mensagem = "Algum desses lugares acabou de ser vendido. Escolha outros.";
        escolhidos = new Set([...escolhidos].filter((c) => !eventos.ocupados(ing, sessaoId, compra.id).has(c)));
        return desenharDialogo();
      }
      const compras = db.ler("compras");
      const c = compras.find((x) => x.id === compraId);
      c.sessaoId = sessaoId;
      c.data = sessoes.find((s) => s.id === sessaoId).data;
      if (marcado) c.assentos = eventos.ordenarLugares(escolhidos);
      db.salvar("compras", compras);
      dialogo.close();
    }
  });
  dialogo.addEventListener("close", () => { dialogo.remove(); aoFechar(); });

  desenharDialogo();
  document.body.append(dialogo);
  dialogo.showModal();
}


/* ===== CURSOS (modalidades, matérias e docentes juntos) ===== */
function abrirCursosDir() {
  const raiz = document.createElement("div");
  raiz.className = "painel";

  function desenhar() {
    const cursos = db.ler("cursos"), materias = db.ler("materias"), planos = db.ler("planos"), docentes = db.ler("docentes");
    const opcoesDocente = docentes.map((d) => [d.id, `${d.nome}${d.area ? ` (${d.area})` : ""}`]);
    const nomeDocente = (id) => docentes.find((d) => d.id === id)?.nome || "—";

    raiz.innerHTML = `
      <p>Cada curso reúne seus dados, matérias (com o docente de cada uma) e modalidades. Ative “mais de uma matéria” quando o curso tiver várias; sem isso, o curso tem um só docente. Tudo é salvo automaticamente.</p>
      ${cursos.map((c) => {
        const multi = !!c.multiplasMaterias;
        const mats = materias.filter((m) => m.cursoId === c.id);
        const pls = planos.filter((p) => p.cursoId === c.id);
        const jid = "curso-" + c.id;
        const f = (ent, item, chave, rotulo, tipo, extra = {}) => campoHtml({ ent, id: item.id, chave, rotulo, valor: item[chave], tipo, ...extra });

        return `
        <details class="janela curso-adm" data-jid="${jid}" ${abertaJanela(jid) ? "open" : ""}>
          <summary>
            <span class="janela-titulo">${esc(c.nome)}</span>
            <span class="janela-meta">${multi ? `${mats.length} matéria${mats.length === 1 ? "" : "s"}` : `Docente: ${esc(nomeDocente(c.docenteId))}`}</span>
            <span class="janela-contagem" title="Modalidades">${pls.length}</span>
          </summary>
          <div class="janela-corpo">
            <div class="form-grid">
              ${f("cursos", c, "nome", "Nome do curso", "text", { extra: 'data-resumo="titulo"' })}
              ${f("cursos", c, "horario", "Horário", "text")}
              ${f("cursos", c, "descricao", "Descrição", "text", { largo: true })}
            </div>

            ${f("cursos", c, "multiplasMaterias", "Este curso tem mais de uma matéria", "checkbox", { redesenhar: true })}

            ${multi ? `
              <h3>Matérias e docentes</h3>
              <div class="cards-grid">
                ${mats.map((m) => `
                  <div class="item-card">
                    ${f("materias", m, "nome", "Matéria", "text")}
                    ${f("materias", m, "docenteId", "Docente que leciona", "text", { opcoes: opcoesDocente })}
                    <div class="item-card-linha">
                      ${f("materias", m, "disponivel", "No semestre", "text", { opcoes: [["Sim", "Disponível"], ["Não", "Indisponível"]] })}
                      ${f("materias", m, "aulas", "Aulas restantes", "number")}
                    </div>
                    ${f("materias", m, "descricao", "Descrição", "textarea")}
                    <button type="button" class="botao-texto" data-acao="remover" data-ent="materias" data-id="${m.id}">Remover matéria</button>
                  </div>`).join("") || `<p class="vazio">Nenhuma matéria ainda.</p>`}
              </div>
              <button type="button" class="botao botao-contorno" data-acao="nova-materia" data-curso="${c.id}">+ Adicionar matéria</button>
              <p class="dica">Os dias e horários de cada matéria ficam em Grade horária.</p>`
            : `<div class="form-grid">${f("cursos", c, "docenteId", "Docente do curso", "text", { opcoes: opcoesDocente, redesenhar: true })}</div>`}

            <h3>Modalidades (planos)</h3>
            <div class="cards-grid cards-grid-estreito">
              ${pls.map((p) => `
                <div class="item-card">
                  ${f("planos", p, "nome", "Modalidade", "text")}
                  <div class="item-card-linha">
                    ${f("planos", p, "valor", "Valor (R$)", "number")}
                    ${f("planos", p, "unidade", "Por", "text", { opcoes: [["mês", "mês"], ["parcela", "parcela"], ["", "(sem unidade)"]] })}
                  </div>
                  ${multi ? f("planos", p, "materias", "Nº de matérias (0 = livre)", "number") : ""}
                  <button type="button" class="botao-texto" data-acao="remover" data-ent="planos" data-id="${p.id}">Remover modalidade</button>
                </div>`).join("") || `<p class="vazio">Nenhuma modalidade ainda.</p>`}
            </div>
            <button type="button" class="botao botao-contorno" data-acao="nova-modalidade" data-curso="${c.id}">+ Adicionar modalidade</button>

            <div class="evento-rodape"><button type="button" class="botao-texto" data-acao="remover-curso" data-curso="${c.id}">Remover curso</button></div>
          </div>
        </details>`;
      }).join("")}
      <button type="button" class="botao botao-destaque" data-acao="novo-curso">Adicionar curso</button>`;
  }

  raiz.addEventListener("change", (e) => {
    const el = e.target;
    if (!el.dataset.ent) return;
    const lista = db.ler(el.dataset.ent);
    const item = lista.find((x) => x.id === Number(el.dataset.id));
    item[el.dataset.campo] = valorDoCampo(el);
    db.salvar(el.dataset.ent, lista);
    if (el.hasAttribute("data-redesenhar")) desenhar();
    else if (el.dataset.resumo === "titulo") el.closest("details").querySelector(".janela-titulo").textContent = el.value;
  });

  raiz.addEventListener("click", (e) => {
    const botao = e.target.closest("[data-acao]");
    if (!botao) return;
    const acao = botao.dataset.acao;
    const cursoId = Number(botao.dataset.curso);

    const adicionar = (chave, novo) => { const l = db.ler(chave); l.push({ id: db.novoId(l), ...novo }); db.salvar(chave, l); desenhar(); };

    if (acao === "novo-curso") {
      const l = db.ler("cursos"), id = db.novoId(l);
      l.push({ id, nome: "Novo curso", descricao: "", horario: "", docenteId: db.ler("docentes")[0]?.id || 1, multiplasMaterias: false });
      db.salvar("cursos", l);
      estadoJanelas.set("curso-" + id, true);
      desenhar();
    } else if (acao === "nova-materia") {
      const docenteId = db.ler("cursos").find((c) => c.id === cursoId)?.docenteId || 1;
      adicionar("materias", { cursoId, nome: "Nova matéria", disponivel: "Sim", aulas: 0, descricao: "", docenteId });
    } else if (acao === "nova-modalidade") {
      adicionar("planos", { cursoId, nome: "Nova modalidade", valor: 0, unidade: "mês", materias: 1 });
    } else if (acao === "remover") {
      const chave = botao.dataset.ent;
      db.salvar(chave, db.ler(chave).filter((x) => x.id !== Number(botao.dataset.id)));
      desenhar();
    } else if (acao === "remover-curso") {
      const nome = db.ler("cursos").find((c) => c.id === cursoId)?.nome;
      if (!confirm(`Remover o curso "${nome}" junto com suas matérias, modalidades e horários na grade?`)) return;
      db.salvar("cursos", db.ler("cursos").filter((c) => c.id !== cursoId));
      ["materias", "planos", "grade"].forEach((k) => db.salvar(k, db.ler(k).filter((x) => x.cursoId !== cursoId)));
      desenhar();
    }
  });

  aba("Cursos", raiz);
  desenhar();
}


/* ===== GRADE HORÁRIA DA DIREÇÃO (domingo a sábado, 14h às 22h) ===== */
const GRADE_INI = 14 * 60, GRADE_FIM = 22 * 60, PX_HORA = 64;
let filtroGrade = { cursoId: 0, docenteId: 0 };

function abrirGradeDir() {
  const areaGrade = document.createElement("div");

  function desenharGrade() {
    const cursos = db.ler("cursos"), materias = db.ler("materias");
    const hojeDia = new Date().getDay();

    // quem leciona: a matéria (se o curso tem várias) ou o curso
    const docenteDe = (g) => {
      const c = cursos.find((x) => x.id === g.cursoId);
      const m = g.materiaId ? materias.find((x) => x.id === g.materiaId) : null;
      return c?.multiplasMaterias && m ? m.docenteId : c?.docenteId || 0;
    };
    const todas = db.ler("grade").map((g) => ({ ...g, ini: minutos(g.inicio), ate: minutos(g.fim), docenteId: docenteDe(g), conflitos: [] })) // ini/ate = minutos; inicio/fim continuam sendo o texto
      .filter((g) => g.ate > g.ini);

    // conflitos: duas aulas ao mesmo tempo na mesma sala ou com o mesmo docente
    todas.forEach((a, i) => todas.slice(i + 1).forEach((b) => {
      if (a.dia !== b.dia || a.ini >= b.ate || b.ini >= a.ate) return;
      if (a.sala && a.sala === b.sala) { a.conflitos.push(`${a.sala} ocupada também por outra aula`); b.conflitos.push(`${b.sala} ocupada também por outra aula`); }
      if (a.docenteId && a.docenteId === b.docenteId) { a.conflitos.push("docente com outra aula no mesmo horário"); b.conflitos.push("docente com outra aula no mesmo horário"); }
    }));

    const visiveis = todas.filter((g) => (!filtroGrade.cursoId || g.cursoId === filtroGrade.cursoId) && (!filtroGrade.docenteId || g.docenteId === filtroGrade.docenteId));
    const dentro = visiveis.filter((g) => Math.min(g.ate, GRADE_FIM) > Math.max(g.ini, GRADE_INI));
    const fora = visiveis.filter((g) => !dentro.includes(g));
    const nConflitos = new Set(visiveis.filter((g) => g.conflitos.length).map((g) => g.id)).size;

    // Aulas que se sobrepõem no mesmo dia ficam lado a lado
    const colunaDoDia = (dia) => {
      const aulas = dentro.filter((g) => g.dia === dia).map((g) => ({ g, ini: Math.max(g.ini, GRADE_INI), fim: Math.min(g.ate, GRADE_FIM) }))
        .sort((a, b) => a.ini - b.ini || a.fim - b.fim);
      let grupo = [], fimGrupo = 0;
      const fechar = () => { const n = Math.max(...grupo.map((a) => a.faixa)) + 1; grupo.forEach((a) => { a.faixas = n; }); grupo = []; fimGrupo = 0; };
      const pronto = [];
      aulas.forEach((a) => {
        if (grupo.length && a.ini >= fimGrupo) fechar();
        const usadas = grupo.filter((x) => x.fim > a.ini).map((x) => x.faixa);
        a.faixa = 0; while (usadas.includes(a.faixa)) a.faixa++;
        grupo.push(a); pronto.push(a); fimGrupo = Math.max(fimGrupo, a.fim);
      });
      if (grupo.length) fechar();
      return pronto;
    };

    const bloco = ({ g, ini, fim, faixa, faixas }) => {
      const m = g.materiaId ? materias.find((x) => x.id === g.materiaId) : null;
      const curso = nomeDe("curso", g.cursoId), docente = nomeDe("docente", g.docenteId);
      const titulo = m ? m.nome : curso;
      const cor = Math.max(0, cursos.findIndex((c) => c.id === g.cursoId)) % 4;
      const alto = (fim - ini) / 60 * PX_HORA;
      const dica = `${titulo} (${curso})\n${g.inicio}–${g.fim}${g.sala ? `, ${g.sala}` : ""}\nDocente: ${docente}${g.conflitos.length ? `\nAtenção: ${[...new Set(g.conflitos)].join("; ")}` : ""}`;
      return `
        <div class="aula-bloco cor-${cor} ${g.conflitos.length ? "conflito" : ""} ${alto < 50 ? "compacto" : ""}" title="${esc(dica)}"
             style="top: ${(ini - GRADE_INI) / 60 * PX_HORA}px; height: ${alto - 2}px; left: calc(${faixa / faixas * 100}% + 2px); width: calc(${100 / faixas}% - 4px)">
          <span class="aula-hora">${g.inicio}–${g.fim}${g.conflitos.length ? " ⚠" : ""}</span>
          <strong>${esc(titulo)}</strong>
          <span class="aula-local">${esc([m ? curso : "", g.sala].filter(Boolean).join(", "))}</span>
          <span class="aula-local">${esc(docente)}</span>
        </div>`;
    };

    const horas = Array.from({ length: (GRADE_FIM - GRADE_INI) / 60 + 1 }, (_, i) => GRADE_INI / 60 + i);
    areaGrade.innerHTML = `
      <ul class="grade-legenda">${cursos.map((c, i) => `<li><span class="legenda-cor cor-${i % 4}"></span>${esc(c.nome)}</li>`).join("")}</ul>
      ${nConflitos ? `<p class="grade-alerta" role="status">⚠ ${nConflitos} aula${nConflitos > 1 ? "s" : ""} com conflito de sala ou de docente. Passe o mouse sobre o bloco para ver o motivo.</p>` : ""}
      <div class="tabela-rolagem">
        <div class="grade-horas" aria-label="Grade horária da semana, das 14h às 22h">
          <div class="grade-horas-cab"><div></div>${DIAS_SEMANA.map((d, i) => `<div class="${i === hojeDia ? "hoje" : ""}">${d}${i === hojeDia ? " <small>(hoje)</small>" : ""}</div>`).join("")}</div>
          <div class="grade-horas-corpo">
            <div class="grade-horas-rotulos">${horas.map((h, i) => `<span style="top: ${i * PX_HORA}px">${h}h</span>`).join("")}</div>
            ${DIAS_SEMANA.map((dia, i) => `<div class="grade-horas-dia ${i === hojeDia ? "hoje" : ""}" style="height: ${(GRADE_FIM - GRADE_INI) / 60 * PX_HORA}px">${colunaDoDia(dia).map(bloco).join("")}</div>`).join("")}
          </div>
        </div>
      </div>
      ${fora.length ? `<p class="dica">Fora do intervalo de 14h às 22h (não aparecem na grade acima): ${fora.map((g) => esc(`${g.dia} ${g.inicio}–${g.fim}, ${nomeDe("curso", g.cursoId)}`)).join(" · ")}.</p>` : ""}
      ${!visiveis.length ? `<p class="vazio">Nenhuma aula com esses filtros.</p>` : ""}`;
  }

  const filtros = document.createElement("div");
  filtros.className = "filtros-barra";
  filtros.append(
    seletor("Curso", [[0, "Todos os cursos"], ...db.ler("cursos").map((c) => [c.id, c.nome])], filtroGrade.cursoId, (id) => { filtroGrade.cursoId = id; desenharGrade(); }),
    seletor("Docente", [[0, "Todos os docentes"], ...db.ler("docentes").map((d) => [d.id, d.nome])], filtroGrade.docenteId, (id) => { filtroGrade.docenteId = id; desenharGrade(); }),
  );

  const tab = tabela({
    chave: "grade", campos: CAMPOS.grade, editavel: true, excluir: true, aoSalvar: desenharGrade,
    novo: () => ({ cursoId: db.ler("cursos")[0]?.id || 1, materiaId: 0, dia: "Segunda", inicio: "19:00", fim: "22:00", sala: "" }),
  });

  aba("Grade horária",
    "<p>Veja a semana de domingo a sábado, das 14h às 22h: o que acontece em cada horário, com sala e docente. Para criar ou mudar aulas, use a tabela no fim da página.</p>",
    filtros, areaGrade,
    janelaDom("grade-tabela", "Editar aulas (tabela)", db.ler("grade").length, tab, { padrao: false }));
  desenharGrade();
}


/* ===== TURMAS (uma por curso, recolhíveis, com busca de aluno) ===== */
let buscaAluno = "";

function abrirTurmasDir() {
  const barra = document.createElement("div");
  barra.className = "busca-barra";
  barra.innerHTML = `
    <label class="busca"><span>Buscar aluno</span>
      <input type="search" placeholder="Digite o nome do aluno…" autocomplete="off" value="${esc(buscaAluno)}"></label>
    <span class="busca-resultado" aria-live="polite"></span>
    <span class="busca-botoes"><button type="button" class="botao-texto" data-todas="abrir">Abrir todas</button><button type="button" class="botao-texto" data-todas="fechar">Recolher todas</button></span>`;
  const lista = document.createElement("div");

  const bate = (a, termo) => semAcento(`${a.nome} ${a.email}`).includes(termo);

  function desenhar() {
    const termo = semAcento(buscaAluno);
    const alunos = db.ler("alunos");
    lista.replaceChildren();
    let achados = 0;

    db.ler("cursos").forEach((c) => {
      const daTurma = alunos.filter((a) => a.cursoId === c.id);
      const doFiltro = termo ? daTurma.filter((a) => bate(a, termo)) : daTurma;
      if (termo && !doFiltro.length) return; // com busca, só aparecem as turmas que têm o aluno
      achados += doFiltro.length;

      const tab = tabela({
        chave: "alunos", editavel: true, excluir: true,
        filtro: (a) => a.cursoId === c.id && (!termo || bate(a, termo)),
        campos: [["nome", "Nome", "text"], ["email", "E-mail da conta", "text"], ["cursoId", "Turma (curso)", "curso"], ["nota", "Nota", "number"], ["faltas", "Faltas", "number"]],
        novo: termo ? null : () => ({ nome: "Novo aluno", email: "", cursoId: c.id, nota: 0, faltas: 0 }),
        aoSalvar: ({ digitando }) => { if (!digitando) desenhar(); }, // mudar de turma, remover ou adicionar redesenha; digitar não
      });
      lista.append(janelaDom("turma-" + c.id, c.nome, termo ? `${doFiltro.length} de ${daTurma.length}` : daTurma.length, tab, { padrao: true, forcada: !!termo }));
    });

    if (!lista.children.length) lista.innerHTML = `<p class="vazio">${termo ? `Nenhum aluno encontrado para “${esc(buscaAluno)}”.` : "Nenhuma turma cadastrada."}</p>`;
    barra.querySelector(".busca-resultado").textContent = termo ? `${achados} aluno${achados === 1 ? "" : "s"} encontrado${achados === 1 ? "" : "s"}` : "";
  }

  barra.querySelector("input").addEventListener("input", (e) => { buscaAluno = e.target.value; desenhar(); }); // responde a cada letra
  barra.addEventListener("click", (e) => {
    const modo = e.target.dataset.todas;
    if (!modo) return;
    db.ler("cursos").forEach((c) => estadoJanelas.set("turma-" + c.id, modo === "abrir"));
    desenhar();
  });

  aba("Turmas", "<p>Uma turma por curso. Para trocar um aluno de turma, mude o curso dele. Notas e faltas são salvas automaticamente.</p>", barra, lista);
  desenhar();
}


const TODOS = ["visitante", "aluno", "professor", "direcao"];
const visitante = usuario.tipo === "visitante";

const ABAS = [
  /* --- Todos os tipos de conta (comum: vai para o fim do menu, exceto no Visitante) --- */
  { id: "eventos", titulo: "Eventos", comum: true, tipos: TODOS, abrir() {
      const hojeIso = hoje;
      const minhas = db.ler("compras").filter((c) => c.email === usuario.email);
      const ingressos = db.ler("ingressos");

      const cartao = (c, passado) => {
        const ing = ingressos.find((i) => i.id === c.ingressoId);
        const sessao = ing?.sessoes?.find((x) => x.id === c.sessaoId);
        const mes = new Date(c.data + "T12:00").toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
        return `
          <article class="evento-card ${passado ? "passado" : ""}">
            <div class="evento-capa" ${ing ? `style="background-image: url('${esc(ing.foto)}')"` : ""}>
              <div class="evento-data"><strong>${c.data.slice(8, 10)}</strong><span>${mes}</span></div>
            </div>
            <div class="evento-info">
              <h3>${c.titulo}</h3>
              <p>${formatar.data(c.data)}${sessao ? ` às ${eventos.horario(sessao)}` : ""}</p>
              <p>${c.quantidade} ingresso${c.quantidade > 1 ? "s" : ""}${c.assentos ? `, lugares ${c.assentos.join(", ")}` : ""}</p>
              ${c.confirmado ? `<p class="evento-confirmado">Presença confirmada</p>` : ""}
              <p class="evento-valor">${formatar.dinheiro(c.valor)}</p>
            </div>
          </article>`;
      };

      const proximos = minhas.filter((c) => c.data >= hojeIso).sort((a, b) => a.data.localeCompare(b.data));
      const passados = minhas.filter((c) => c.data < hojeIso).sort((a, b) => b.data.localeCompare(a.data));
      const grade = (lista, passado) => lista.length
        ? `<div class="evento-grid">${lista.map((c) => cartao(c, passado)).join("")}</div>`
        : `<p class="vazio">${passado ? "Nenhum evento anterior." : `Nenhum evento por vir. <a href="ingressos.html">Ver ingressos</a>`}</p>`;

      aba("Eventos",
        janela("Próximos eventos", proximos.length, grade(proximos, false)),
        janela("Eventos que já foram", passados.length, grade(passados, true)));
  } },

  { id: "compras", titulo: visitante ? "Pagamentos" : "Compras de ingressos", comum: true, tipos: TODOS, abrir() {
      const minhas = db.ler("compras").filter((c) => c.email === usuario.email)
        .sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
      const total = minhas.reduce((soma, c) => soma + c.valor, 0);
      aba(visitante ? "Pagamentos" : "Compras de ingressos",
        `<p>${minhas.length} transaç${minhas.length === 1 ? "ão" : "ões"}, total de ${formatar.dinheiro(total)}.</p>`,
        `<div class="tabela-rolagem"><table>
          <thead><tr><th>Data</th><th>Evento</th><th>Detalhes</th><th>Forma</th><th>Valor</th><th>Status</th></tr></thead>
          <tbody>${minhas.map((c) => `
            <tr>
              <td>${formatar.data(c.data)}</td>
              <td>${c.titulo}</td>
              <td>${c.quantidade}× ingresso${c.assentos ? `, lugares ${c.assentos.join(", ")}` : ""}</td>
              <td>${c.forma || "—"}</td>
              <td>${formatar.dinheiro(c.valor)}</td>
              <td><span class="selo selo-pago">Pago</span></td>
            </tr>`).join("") || `<tr><td colspan="6">Nenhuma transação ainda.</td></tr>`}
          </tbody></table></div>`);
  } },

  // Matrículas feitas pelo site: sempre no Visitante; nos outros, só se a pessoa tiver alguma
  { id: "matriculas-conta", titulo: "Matrículas", comum: true, tipos: TODOS,
    mostrar: () => visitante || db.ler("matriculas").some((m) => m.email === usuario.email),
    abrir() {
      aba("Matrículas", tabela({ chave: "matriculas", campos: CAMPOS.matriculas.slice(1), filtro: (m) => m.email === usuario.email }));
  } },

  /* --- Portal do Aluno --- */
  { id: "curso", titulo: "Meus cursos", tipos: ["aluno"], abrir() {
      const linhas = linhasAluno();
      if (!linhas.length) return semMatricula("Meus cursos");
      const linha = linhas.find((l) => l.cursoId === cursoEscolhido());
      const curso = db.ler("cursos").find((c) => c.id === linha.cursoId);
      aba("Meus cursos", seletorCursos(false),
        `<div class="curso-resumo"><h2>${curso.nome}</h2><p>${curso.descricao}</p>${curso.multiplasMaterias ? "" : `<p>Docente: ${nomeDe("docente", curso.docenteId)}</p>`}</div>`,
        cartoesMaterias(linha, curso));
  } },
  { id: "grade", titulo: "Grade horária", tipos: ["aluno"], abrir() {
      const linhas = linhasAluno();
      if (!linhas.length) return semMatricula("Grade horária");
      const alvo = cursoAluno ? linhas.filter((l) => l.cursoId === cursoEscolhido()) : linhas;
      aba("Grade horária", seletorCursos(true), tabelaSemana(alvo.flatMap(aulasDoAluno), linhas, !cursoAluno));
  } },
  { id: "notas", titulo: "Notas e faltas", tipos: ["aluno"], abrir() {
      const linhas = linhasAluno();
      if (!linhas.length) return semMatricula("Notas e faltas");
      const linha = linhas.find((l) => l.cursoId === cursoEscolhido());
      aba("Notas e faltas", seletorCursos(false),
        tabela({ chave: "alunos", campos: [["cursoId", "Curso", "curso"], ["nota", "Nota"], ["faltas", "Faltas"]], filtro: (a) => a.id === linha.id }));
  } },
  { id: "avisos-aluno", titulo: "Avisos", tipos: ["aluno"], abrir() {
      const cursos = linhasAluno().map((l) => l.cursoId);
      aba("Avisos",
        "<h2>Da instituição</h2>",
        tabela({ chave: "avisos", campos: [["data", "Data", "date"], ["texto", "Aviso"]], filtro: (a) => a.cursoId === 0 }),
        "<h2>Dos professores</h2>",
        tabela({ chave: "avisos", campos: CAMPOS.avisos, filtro: (a) => cursos.includes(a.cursoId) }));
  } },
  { id: "pagamentos-aluno", titulo: "Pagamentos", tipos: ["aluno"], abrir() {
      const ids = linhasAluno().map((l) => l.id);
      aba("Pagamentos", colunasPagamento({
        chave: "pagamentos", pagar: true, filtro: (p) => ids.includes(p.alunoId),
        campos: [["alunoId", "Curso", "cursoDoAluno", true], ...CAMPOS.pagamentos.slice(1, 4)],
      }));
  } },

  /* --- Portal do Professor --- */
  { id: "turmas", titulo: "Minhas turmas", tipos: ["professor"], abrir() {
      if (!meusCursos.length) return aba("Minhas turmas", `<p class="vazio">Você ainda não tem turmas.</p>`);
      const cursoId = meusCursos.includes(turmaProf) ? turmaProf : meusCursos[0];
      const total = db.ler("alunos").filter((a) => a.cursoId === cursoId).length;
      aba("Minhas turmas",
        "<p>Escolha a turma. Edite notas e faltas direto na tabela; tudo é salvo automaticamente.</p>",
        seletor("Turma", meusCursos.map((id) => [id, nomeDe("curso", id)]), cursoId, (id) => { turmaProf = id; abrirAbaDoEndereco(); }),
        `<h2>${nomeDe("curso", cursoId)}</h2><p>${total} aluno${total === 1 ? "" : "s"} nesta turma.</p>`,
        tabela({ chave: "alunos", editavel: true, filtro: (a) => a.cursoId === cursoId,
          campos: [["nome", "Aluno", "text", true], ["nota", "Nota", "number"], ["faltas", "Faltas", "number"]] }));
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

  /* --- Dashboard da Direção --- */
  { id: "dir-ingressos", titulo: "Ingressos e eventos", tipos: ["direcao"], abrir: abrirIngressosDir },
  { id: "dir-cursos", titulo: "Cursos", tipos: ["direcao"], abrir: abrirCursosDir },
  { id: "dir-docentes", titulo: "Docentes", tipos: ["direcao"], abrir: () => aba("Docentes", tabela({
      chave: "docentes", editavel: true, excluir: true,
      campos: [["nome", "Nome", "text"], ["area", "Área", "text"], ["foto", "Foto", "foto:5/7:600"], ["rede", "Rede social (link)", "text"]],
      novo: () => ({ nome: "Novo docente", area: "", foto: "img/docente.jpg", rede: "" }) })) },
  { id: "dir-grade", titulo: "Grade horária", tipos: ["direcao"], abrir: abrirGradeDir },

  { id: "dir-matriculas", titulo: "Matrículas", tipos: ["direcao"], abrir() {
      aba("Matrículas", tabela({ chave: "matriculas", campos: CAMPOS.matriculas, excluir: true }));
  } },

  { id: "dir-turmas", titulo: "Turmas", tipos: ["direcao"], abrir: abrirTurmasDir },

  { id: "dir-pagamentos", titulo: "Pagamentos", tipos: ["direcao"], abrir() {
      const deAlunos = tipoPagamento === "alunos";
      const seletor = document.createElement("select");
      seletor.className = "seletor-pagamento";
      seletor.innerHTML = `<option value="alunos">Alunos → instituição</option><option value="professores">Instituição → professores</option>`;
      seletor.value = tipoPagamento;
      seletor.addEventListener("change", () => { tipoPagamento = seletor.value; abrirAbaDoEndereco(); });

      aba("Pagamentos", "<p>Compras de ingressos não entram aqui.</p>", seletor,
        colunasPagamento(deAlunos
          ? { chave: "pagamentos", campos: CAMPOS.pagamentos, editavel: true, excluir: true, pagar: true, // "Pagar agora" só nos pendentes dos alunos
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
const visiveis = ABAS.filter((a) => a.tipos.includes(usuario.tipo) && (!a.mostrar || a.mostrar()));
const minhasAbas = visitante
  ? [...visiveis.filter((a) => a.comum), ...visiveis.filter((a) => !a.comum)]
  : [...visiveis.filter((a) => !a.comum), ...visiveis.filter((a) => a.comum)];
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
