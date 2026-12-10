/* =========================================================
   COMPONENTES REUTILIZÁVEIS
   1. Rótulos   2. Modal   3. Recorte de foto   4. Pagamento
   5. Mapa de assentos   6. Grade semanal   7. Tabela genérica
   ========================================================= */

/* ===== 1. RÓTULOS: transforma um id no nome que aparece na tela ===== */
const REFERENCIAS = {
  curso: "cursos", docente: "docentes", materia: "materias",
  matricula: "matriculas", evento: "eventos", sessao: "sessoes", plano: "planos",
  aluno: "alunos", turma: "turmas",
};

function rotulo(item) {
  if (!item) return "—";
  if (item.data && item.inicio) return `${formatar.data(item.data)}, ${item.inicio}`; // sessão
  return item.nome ?? item.titulo ?? "—";
}

function nomeDe(tipo, id) {
  if (tipo === "curso" && Number(id) === 0) return "Geral";
  return rotulo(db.ler(REFERENCIAS[tipo]).find((x) => x.id === Number(id)));
}

function nomesMaterias(ids = []) {
  const todas = db.ler("materias");
  return ids.map((id) => todas.find((m) => m.id === id)?.nome).filter(Boolean).join(", ") || "Curso completo";
}

function precoPlano(plano) {
  if (!plano?.valor) return "Valor a consultar";
  return formatar.dinheiro(plano.valor) + (plano.unidade ? ` por ${plano.unidade}` : "");
}

const escapar = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);


/* ===== 2. MODAL ===== */
function abrirModal(html) {
  const modal = document.createElement("dialog");
  modal.className = "modal";
  modal.innerHTML = html;
  document.body.append(modal);
  modal.addEventListener("close", () => modal.remove());
  modal.showModal();
  return modal;
}


/* ===== 3. RECORTE DE FOTO =====
   Abre o seletor de arquivos e depois um modal para arrastar e dar zoom.
   proporcao: largura/altura (ex.: 16/9). Retorna a imagem pronta (data URL) ou null. */
function escolherFoto(proporcao, larguraFinal = 1280) {
  return new Promise((resolver) => {
    const seletor = document.createElement("input");
    seletor.type = "file";
    seletor.accept = "image/*";
    seletor.addEventListener("change", () => {
      const arquivo = seletor.files[0];
      if (!arquivo) return resolver(null);
      const img = new Image();
      img.onload = () => recortar(img, proporcao, larguraFinal).then(resolver);
      img.src = URL.createObjectURL(arquivo);
    });
    seletor.click();
  });
}

function recortar(img, proporcao, larguraFinal) {
  return new Promise((resolver) => {
    const largura = Math.min(560, window.innerWidth - 64);
    const altura = Math.round(largura / proporcao);
    const modal = abrirModal(`
      <h2>Ajustar foto</h2>
      <p class="modal-dica">Arraste para posicionar e use o controle para aproximar.</p>
      <canvas class="recorte-tela" width="${largura}" height="${altura}"></canvas>
      <label class="recorte-zoom">Zoom <input type="range" min="1" max="3" step="0.01" value="1"></label>
      <div class="modal-acoes">
        <button class="botao-texto" data-cancelar>Cancelar</button>
        <button class="botao botao-destaque" data-usar>Usar foto</button>
      </div>`);

    const tela = modal.querySelector("canvas");
    const ctx = tela.getContext("2d");
    const escalaMinima = Math.max(largura / img.width, altura / img.height); // a foto sempre cobre o quadro
    let zoom = 1, x = 0, y = 0;

    function limitar() {
      const l = img.width * escalaMinima * zoom, a = img.height * escalaMinima * zoom;
      x = Math.min(0, Math.max(largura - l, x));
      y = Math.min(0, Math.max(altura - a, y));
    }
    function desenhar(contexto = ctx, fator = 1) {
      const e = escalaMinima * zoom * fator;
      contexto.drawImage(img, x * fator, y * fator, img.width * e, img.height * e);
    }
    // começa centralizada
    x = (largura - img.width * escalaMinima) / 2;
    y = (altura - img.height * escalaMinima) / 2;
    desenhar();

    // arrastar (mouse e toque)
    let arrastando = null;
    tela.addEventListener("pointerdown", (e) => { arrastando = { px: e.clientX, py: e.clientY, x, y }; tela.setPointerCapture(e.pointerId); });
    tela.addEventListener("pointermove", (e) => {
      if (!arrastando) return;
      x = arrastando.x + e.clientX - arrastando.px;
      y = arrastando.y + e.clientY - arrastando.py;
      limitar(); desenhar();
    });
    tela.addEventListener("pointerup", () => { arrastando = null; });

    // zoom mantendo o centro do quadro
    modal.querySelector('input[type="range"]').addEventListener("input", (e) => {
      const novo = Number(e.target.value), r = novo / zoom;
      x = largura / 2 - (largura / 2 - x) * r;
      y = altura / 2 - (altura / 2 - y) * r;
      zoom = novo; limitar(); desenhar();
    });

    let resultado = null;
    modal.querySelector("[data-cancelar]").addEventListener("click", () => modal.close());
    modal.querySelector("[data-usar]").addEventListener("click", () => {
      const final = document.createElement("canvas");
      final.width = larguraFinal;
      final.height = Math.round(larguraFinal / proporcao);
      desenhar(final.getContext("2d"), larguraFinal / largura);
      resultado = final.toDataURL("image/jpeg", 0.85);
      modal.close();
    });
    modal.addEventListener("close", () => resolver(resultado));
  });
}


/* ===== 4. PAGAMENTO (simulado) =====
   Ponto de integração com a InfinitePay: trocar o clique de "Pagar" pela chamada à API.
   Retorna a forma de pagamento escolhida, ou null se a pessoa cancelar. */
function pagar(descricao, valor) {
  return new Promise((resolver) => {
    const modal = abrirModal(`
      <h2>Pagamento</h2>
      <p>${escapar(descricao)}</p>
      <p class="compra-total">${formatar.dinheiro(valor)}</p>
      <fieldset class="opcoes">
        <legend>Forma de pagamento</legend>
        <label><input type="radio" name="forma" value="Pix" checked> Pix</label>
        <label><input type="radio" name="forma" value="Cartão de crédito"> Cartão de crédito</label>
        <label><input type="radio" name="forma" value="Cartão de débito"> Cartão de débito</label>
      </fieldset>
      <p class="modal-dica">Pagamento de teste: nenhum valor é cobrado.</p>
      <div class="modal-acoes">
        <button class="botao-texto" data-cancelar>Cancelar</button>
        <button class="botao botao-destaque" data-pagar>Pagar com InfinitePay</button>
      </div>`);
    let forma = null;
    modal.querySelector("[data-cancelar]").addEventListener("click", () => modal.close());
    modal.querySelector("[data-pagar]").addEventListener("click", () => {
      forma = modal.querySelector('input[name="forma"]:checked').value;
      modal.close();
    });
    modal.addEventListener("close", () => resolver(forma));
  });
}

// Guarda o pagamento no histórico da conta
function registrarTransacao(email, descricao, valor, forma) {
  const lista = db.ler("transacoes");
  lista.push({ id: db.novoId(lista), email, data: hoje, descricao, forma, valor });
  db.salvar("transacoes", lista);
}


/* ===== 5. MAPA DE ASSENTOS =====
   O mapa é uma grade { cols, rows, seats: [[coluna, linha], ...] } montada pela Direção.
   A numeração é automática: fileira = letra (de cima para baixo), número = ordem na fileira. */
function letraFileira(i) {
  const l = String.fromCharCode(65 + (i % 26));
  return i < 26 ? l : letraFileira(Math.floor(i / 26) - 1) + l;
}

function rotulosMapa(mapa) {
  const rotulos = {};
  const linhas = [...new Set(mapa.seats.map(([, r]) => r))].sort((a, b) => a - b);
  linhas.forEach((r, i) => {
    mapa.seats.filter(([, rr]) => rr === r).sort((a, b) => a[0] - b[0])
      .forEach(([c], n) => { rotulos[`${c},${r}`] = letraFileira(i) + (n + 1); });
  });
  return rotulos;
}

// HTML do mapa para quem compra. classeDe(rótulo) devolve "", "escolhido" ou "ocupado".
function mapaHtml(mapa, classeDe = () => "") {
  if (!mapa?.seats?.length) return "";
  const rot = rotulosMapa(mapa);
  const cs = mapa.seats.map((x) => x[0]), rs = mapa.seats.map((x) => x[1]);
  const [c0, c1, r0, r1] = [Math.min(...cs), Math.max(...cs), Math.min(...rs), Math.max(...rs)];
  let html = `<div class="assentos" style="--colunas:${c1 - c0 + 1}">`;
  for (let r = r0; r <= r1; r++) {
    const daLinha = mapa.seats.filter(([, rr]) => rr === r).sort((a, b) => a[0] - b[0]);
    html += `<span class="fileira">${daLinha.length ? rot[`${daLinha[0][0]},${r}`].match(/^[A-Z]+/)[0] : ""}</span>`;
    for (let c = c0; c <= c1; c++) {
      const lugar = rot[`${c},${r}`];
      if (!lugar) { html += "<span></span>"; continue; }
      const estado = classeDe(lugar);
      html += `<button class="assento ${estado}" data-assento="${lugar}" ${estado === "ocupado" ? "disabled" : ""} aria-label="Assento ${lugar}">${lugar.replace(/^[A-Z]+/, "")}</button>`;
    }
  }
  return html + "</div>";
}

// Editor visual: devolve o mapa novo, ou null se cancelar
function editarMapa(inicial, avisoVendidos = false) {
  return new Promise((resolver) => {
    let cols = inicial?.cols || 24, rows = inicial?.rows || 14, modo = "desenhar", pintando = false, resultado = null;
    const seats = new Set((inicial?.seats || []).map(([c, r]) => `${c},${r}`));

    const modal = abrirModal(`
      <h2>Montar mapa da sala</h2>
      ${avisoVendidos ? `<p class="login-aviso">Já há ingressos vendidos. Mudar o mapa pode alterar a numeração dos assentos.</p>` : ""}
      <p class="modal-dica">Escolha uma ferramenta e clique ou arraste sobre a grade. Deixe espaços vazios para os corredores. A numeração (A1, A2…) é automática.</p>
      <div class="mapa-barra">
        <div class="mapa-ferramentas">
          <button type="button" class="botao botao-pequeno ativo" data-modo="desenhar">Desenhar assentos</button>
          <button type="button" class="botao botao-pequeno" data-modo="apagar">Apagar</button>
        </div>
        <label>Colunas <input type="number" id="m-cols" min="4" max="40" value="${cols}"></label>
        <label>Linhas <input type="number" id="m-rows" min="3" max="30" value="${rows}"></label>
      </div>
      <details class="mapa-rapido">
        <summary>Gerar uma plateia pronta</summary>
        <div class="mapa-barra">
          <label>Fileiras <input type="number" id="g-f" min="1" max="30" value="8"></label>
          <label>Assentos por fileira <input type="number" id="g-a" min="1" max="40" value="12"></label>
          <button type="button" class="botao botao-pequeno" id="g-gerar">Gerar (substitui o desenho)</button>
        </div>
      </details>
      <p class="mapa-contador"></p>
      <div class="mapa-rolagem"><div class="mapa-palco">PALCO</div><div class="mapa-grade"></div></div>
      <div class="modal-acoes">
        <button type="button" class="botao-texto" data-limpar>Limpar tudo</button>
        <span class="espaco"></span>
        <button type="button" class="botao-texto" data-cancelar>Cancelar</button>
        <button type="button" class="botao botao-destaque" data-salvar>Salvar mapa</button>
      </div>`);
    modal.classList.add("modal-largo");

    const grade = modal.querySelector(".mapa-grade");
    function desenhar() {
      const rot = rotulosMapa({ seats: [...seats].map((k) => k.split(",").map(Number)) });
      grade.style.gridTemplateColumns = `repeat(${cols}, var(--cel))`;
      let h = "";
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const k = `${c},${r}`;
        h += `<button type="button" tabindex="-1" class="cel ${seats.has(k) ? "tem" : ""}" data-k="${k}">${rot[k] || ""}</button>`;
      }
      grade.innerHTML = h;
      modal.querySelector(".mapa-contador").textContent = `${seats.size} assento(s)`;
    }

    const aplicar = (el) => {
      const k = el?.dataset?.k;
      if (!k) return;
      if (modo === "desenhar") seats.add(k); else seats.delete(k);
      el.classList.toggle("tem", modo === "desenhar");
    };
    grade.addEventListener("pointerdown", (e) => { pintando = true; aplicar(e.target.closest(".cel")); e.preventDefault(); });
    grade.addEventListener("pointermove", (e) => { if (pintando) aplicar(document.elementFromPoint(e.clientX, e.clientY)?.closest(".cel")); });
    modal.addEventListener("pointerup", () => { if (pintando) { pintando = false; desenhar(); } });

    modal.querySelectorAll("[data-modo]").forEach((b) => b.addEventListener("click", () => {
      modo = b.dataset.modo;
      modal.querySelectorAll("[data-modo]").forEach((x) => x.classList.toggle("ativo", x === b));
    }));

    function redimensionar() {
      cols = Math.min(40, Math.max(4, Number(modal.querySelector("#m-cols").value) || cols));
      rows = Math.min(30, Math.max(3, Number(modal.querySelector("#m-rows").value) || rows));
      [...seats].forEach((k) => { const [c, r] = k.split(",").map(Number); if (c >= cols || r >= rows) seats.delete(k); });
      desenhar();
    }
    modal.querySelector("#m-cols").addEventListener("change", redimensionar);
    modal.querySelector("#m-rows").addEventListener("change", redimensionar);

    modal.querySelector("#g-gerar").addEventListener("click", () => {
      const f = Number(modal.querySelector("#g-f").value) || 1, a = Number(modal.querySelector("#g-a").value) || 1;
      cols = Math.min(40, Math.max(cols, a + 2)); rows = Math.min(30, Math.max(rows, f + 1));
      modal.querySelector("#m-cols").value = cols; modal.querySelector("#m-rows").value = rows;
      seats.clear();
      const ini = Math.floor((cols - a) / 2);
      for (let r = 0; r < f; r++) for (let c = 0; c < a; c++) seats.add(`${ini + c},${r}`);
      desenhar();
    });
    modal.querySelector("[data-limpar]").addEventListener("click", () => { seats.clear(); desenhar(); });
    modal.querySelector("[data-cancelar]").addEventListener("click", () => modal.close());
    modal.querySelector("[data-salvar]").addEventListener("click", () => {
      resultado = { cols, rows, seats: [...seats].map((k) => k.split(",").map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]) };
      modal.close();
    });
    modal.addEventListener("close", () => resolver(resultado));
    desenhar();
  });
}


/* ===== 6. GRADE SEMANAL (domingo a sábado) =====
   Cada hora tem duas linhas (meia em meia hora). Aulas no mesmo horário ficam lado a lado.
   Com editavel: duplo clique cria/edita aula e dá para arrastar uma aula para outro dia/horário.
   opcoes: { editavel, aoCelula({dia, hora}), aoAula(aula), aoMover(aula, dia, hora) } */
function gradeSemanal(aulas, { editavel = false, aoCelula, aoAula, aoMover } = {}) {
  const min = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const inicio = Math.min(14, ...aulas.map((a) => Math.floor(min(a.inicio) / 60)));
  const fim = Math.max(22, ...aulas.map((a) => Math.ceil(min(a.fim) / 60)));

  // divide a largura da coluna entre aulas que se sobrepõem no mesmo dia
  const layout = new Map();
  for (let dia = 0; dia < 7; dia++) {
    const doDia = aulas.filter((a) => a.dia === dia).sort((a, b) => min(a.inicio) - min(b.inicio));
    let grupo = [], fimGrupo = 0, colunas = [];
    const fechar = () => grupo.forEach((a) => (layout.get(a.id).n = colunas.length));
    doDia.forEach((a) => {
      if (grupo.length && min(a.inicio) >= fimGrupo) { fechar(); grupo = []; colunas = []; fimGrupo = 0; }
      let col = colunas.findIndex((f) => f <= min(a.inicio));
      if (col < 0) col = colunas.length;
      colunas[col] = min(a.fim);
      layout.set(a.id, { col, n: 1 });
      grupo.push(a); fimGrupo = Math.max(fimGrupo, min(a.fim));
    });
    fechar();
  }

  let celulas = "";
  for (let h = inicio; h < fim; h++) {
    const linha = 2 + (h - inicio) * 2;
    celulas += `<div class="gh-hora" style="grid-row:${linha} / span 2">${String(h).padStart(2, "0")}h</div>`;
    for (let dia = 0; dia < 7; dia++) celulas += `<div class="gc" data-dia="${dia}" data-hora="${h}" style="grid-row:${linha} / span 2; grid-column:${dia + 2}"></div>`;
  }
  const blocos = aulas.map((a) => {
    const { col, n } = layout.get(a.id);
    const r0 = 2 + Math.round((min(a.inicio) - inicio * 60) / 30), r1 = 2 + Math.ceil((min(a.fim) - inicio * 60) / 30);
    const nomeAula = a.materiaId ? nomeDe("materia", a.materiaId) : nomeDe("curso", a.cursoId);
    return `<div class="aula" data-id="${a.id}" title="${escapar(nomeAula)}, ${a.inicio}–${a.fim}" ${editavel ? 'draggable="true"' : ""}
      style="grid-column:${a.dia + 2}; grid-row:${r0} / ${r1}; width:calc(100% / ${n}); margin-left:calc(100% / ${n} * ${col}); --matiz:${(a.cursoId * 67) % 360}">
      <strong>${a.materiaId ? nomeDe("materia", a.materiaId) : nomeDe("curso", a.cursoId)}</strong>
      <span>${a.inicio}–${a.fim}${a.sala ? ` · ${escapar(a.sala)}` : ""}</span>
    </div>`;
  }).join("");

  const caixa = document.createElement("div");
  caixa.className = "grade-rolagem" + (editavel ? " grade-editavel" : "");
  caixa.innerHTML = `<div class="grade-semanal" style="--horas:${(fim - inicio) * 2}">
    <div class="gh"></div>${DIAS.map((d) => `<div class="gh">${d}</div>`).join("")}${celulas}${blocos}</div>`;
  if (!editavel) return caixa;

  const limpar = () => { caixa.classList.remove("arrastando-algo"); caixa.querySelectorAll(".alvo, .arrastando").forEach((x) => x.classList.remove("alvo", "arrastando")); };

  caixa.addEventListener("dblclick", (e) => {
    const bloco = e.target.closest(".aula");
    if (bloco) return aoAula?.(aulas.find((a) => a.id === Number(bloco.dataset.id)));
    const cel = e.target.closest(".gc");
    if (cel) aoCelula?.({ dia: Number(cel.dataset.dia), hora: Number(cel.dataset.hora) });
  });
  caixa.addEventListener("dragstart", (e) => {
    const bloco = e.target.closest(".aula");
    if (!bloco) return;
    e.dataTransfer.setData("text/plain", bloco.dataset.id);
    e.dataTransfer.effectAllowed = "move";
    // durante o arraste as aulas deixam de "pegar" o mouse, para a célula de baixo receber o drop
    setTimeout(() => { bloco.classList.add("arrastando"); caixa.classList.add("arrastando-algo"); }, 0);
  });
  caixa.addEventListener("dragover", (e) => {
    e.preventDefault();
    caixa.querySelectorAll(".alvo").forEach((x) => x.classList.remove("alvo"));
    e.target.closest(".gc")?.classList.add("alvo");
  });
  caixa.addEventListener("dragend", limpar);
  caixa.addEventListener("drop", (e) => {
    e.preventDefault();
    const aula = aulas.find((a) => a.id === Number(e.dataTransfer.getData("text/plain")));
    const cel = e.target.closest(".gc");
    limpar();
    if (aula && cel) aoMover?.(aula, Number(cel.dataset.dia), Number(cel.dataset.hora));
  });
  return caixa;
}


/* ===== 7. TABELA GENÉRICA =====
   Cada campo é [chave, rótulo, tipo, fixo?]. Tipos:
   "text" | "textarea" | "number" | "date" | "time" | "curso" | "docente" | "materia" | ...
   ["A", "B"] ou [[valor, texto], ...] para listas | "foto:16/9" para foto com recorte
   "materias" mostra a lista de matérias. fixo = só leitura mesmo em tabela editável.
   Opções: chave, campos, filtro, editavel, excluir, novo(), cartoes, acoes, textoVazio, ordenar,
   aoExcluir(item) (devolva false para impedir), buscaDe(item) (texto usado na busca),
   novo() pode devolver null para cancelar a criação */
function celula(item, [chave, , tipo, fixo], editavel) {
  const valor = item[chave] ?? "";
  if (tipo === "materias") return escapar(nomesMaterias(valor));
  if (tipo === "mapa") {
    return `<div class="campo-mapa"><span>${valor?.seats?.length || 0} assento(s)</span>
      ${editavel && !fixo ? `<button class="botao botao-pequeno" data-mapa="${chave}">Montar mapa da sala</button>` : ""}</div>`;
  }
  if (String(tipo).startsWith("foto")) {
    const [fa, fb] = tipo.split(":")[1].split("/").map(Number);
    return `<div class="campo-foto ${fa < fb ? "retrato" : ""}"><img src="${escapar(valor)}" alt="">
      ${editavel && !fixo ? `<button class="botao-texto" data-foto="${chave}" data-proporcao="${tipo.split(":")[1]}">Trocar foto</button>` : ""}</div>`;
  }
  if (!editavel || fixo) {
    if (REFERENCIAS[tipo]) return escapar(nomeDe(tipo, valor));
    if (tipo === "date") return formatar.data(valor);
    if (Array.isArray(tipo)) { const op = tipo.find((o) => String(Array.isArray(o) ? o[0] : o) === String(valor)); return escapar(Array.isArray(op) ? op[1] : valor); }
    if (tipo === "dinheiro") return formatar.dinheiro(valor);
    return escapar(valor);
  }
  if (REFERENCIAS[tipo] || Array.isArray(tipo)) {
    const opcoes = Array.isArray(tipo)
      ? tipo.map((o) => (Array.isArray(o) ? o : [o, o]))
      : [...(tipo === "curso" ? [[0, "Geral"]] : []), ...(tipo === "docente" ? [[0, "— nenhum —"]] : []), ...db.ler(REFERENCIAS[tipo]).map((x) => [x.id, rotulo(x)])];
    return `<select data-campo="${chave}">${opcoes.map(([v, t]) =>
      `<option value="${escapar(v)}" ${String(v) === String(valor) ? "selected" : ""}>${escapar(t)}</option>`).join("")}</select>`;
  }
  if (tipo === "textarea") return `<textarea data-campo="${chave}" rows="3">${escapar(valor)}</textarea>`;
  return `<input type="${tipo === "dinheiro" ? "number" : tipo}" data-campo="${chave}" value="${escapar(valor)}" ${["number", "dinheiro"].includes(tipo) ? 'step="any"' : ""}>`;
}

function tabela({ chave, campos, filtro = () => true, editavel = false, excluir = false, novo = null,
                  cartoes = false, acoes = [], textoVazio = "Nada por aqui ainda.", ordenar = null, aoExcluir = null, buscaDe = null }) {
  const caixa = document.createElement("div");
  caixa.className = "tabela-caixa";

  const botoesAcao = (item) => [
    ...acoes.filter((a) => !a.quando || a.quando(item)).map((a, i) =>
      `<button class="botao botao-pequeno" data-acao="${acoes.indexOf(a)}">${a.rotulo}</button>`),
    excluir ? `<button class="botao-texto" data-excluir>Remover</button>` : "",
  ].join("");

  function desenhar() {
    const itens = db.ler(chave).filter(filtro);
    if (ordenar) itens.sort(ordenar);
    const botaoNovo = novo ? `<button class="botao botao-destaque" data-adicionar>Adicionar</button>` : "";

    if (cartoes) {
      caixa.innerHTML = `<div class="cartoes">${itens.map((item) => `
        <div class="cartao" data-id="${item.id}" data-busca="${escapar((buscaDe ? buscaDe(item) : item.nome || item.titulo || "").toLowerCase())}">
          ${campos.map((c) => `<label><span>${c[1]}</span>${celula(item, c, editavel)}</label>`).join("")}
          ${botoesAcao(item) ? `<div class="cartao-acoes">${botoesAcao(item)}</div>` : ""}
        </div>`).join("") || `<p class="vazio">${textoVazio}</p>`}</div>${botaoNovo}`;
    } else {
      const temAcoes = excluir || acoes.length;
      caixa.innerHTML = `
        <div class="tabela-rolagem"><table class="tabela">
          <thead><tr>${campos.map((c) => `<th>${c[1]}</th>`).join("")}${temAcoes ? "<th></th>" : ""}</tr></thead>
          <tbody>${itens.map((item) => `
            <tr data-id="${item.id}" data-busca="${escapar((buscaDe ? buscaDe(item) : item.nome || item.titulo || "").toLowerCase())}">
              ${campos.map((c) => `<td data-rotulo="${c[1]}">${celula(item, c, editavel)}</td>`).join("")}
              ${temAcoes ? `<td class="td-acoes"><div class="acoes">${botoesAcao(item)}</div></td>` : ""}
            </tr>`).join("") || `<tr><td colspan="${campos.length + 1}" class="vazio">${textoVazio}</td></tr>`}
          </tbody>
        </table></div>${botaoNovo}`;
    }
    window.aposDesenhar?.();
  }

  const idDe = (el) => Number(el.closest("[data-id]").dataset.id);

  // Editar um campo: salva na hora
  caixa.addEventListener("change", (e) => {
    const campo = e.target.dataset.campo;
    if (!campo) return;
    const lista = db.ler(chave);
    const item = lista.find((x) => x.id === idDe(e.target));
    const v = e.target.value;
    item[campo] = e.target.type === "number" || (e.target.tagName === "SELECT" && v !== "" && !isNaN(v)) ? Number(v) : v;
    db.salvar(chave, lista);
    // mantém o texto da busca em dia com o que acabou de ser editado
    const linha = e.target.closest("[data-busca]");
    if (linha) linha.dataset.busca = (buscaDe ? buscaDe(item) : item.nome || item.titulo || "").toLowerCase();
    if (e.target.tagName === "SELECT") window.recarregar?.(); // o item pode ter mudado de grupo
  });

  caixa.addEventListener("click", async (e) => {
    const botao = e.target.closest("button");
    if (!botao) return;
    let lista = db.ler(chave);

    if (botao.dataset.foto) {
      const id = idDe(botao);
      const [a, b] = botao.dataset.proporcao.split("/").map(Number);
      const foto = await escolherFoto(a / b, a >= b ? 1280 : 600);
      if (!foto) return;
      lista = db.ler(chave);
      lista.find((x) => x.id === id)[botao.dataset.foto] = foto;
      try { db.salvar(chave, lista); } catch { alert("Sem espaço no navegador para mais fotos. Remova alguma antes."); return; }
      return desenhar();
    }
    if (botao.dataset.mapa) {
      const id = idDe(botao), campo = botao.dataset.mapa;
      const item = lista.find((x) => x.id === id);
      const temVendas = chave === "eventos" && db.ler("compras").some((c) => c.eventoId === id);
      const novo = await editarMapa(item[campo], temVendas);
      if (!novo) return;
      lista = db.ler(chave);
      lista.find((x) => x.id === id)[campo] = novo;
      db.salvar(chave, lista);
      return desenhar();
    }
    if (botao.dataset.acao) {
      const item = lista.find((x) => x.id === idDe(botao));
      await acoes[botao.dataset.acao].fazer(item);
      return window.recarregar ? window.recarregar() : desenhar();
    }
    if (botao.hasAttribute("data-excluir")) {
      const item = lista.find((x) => x.id === idDe(botao));
      if (aoExcluir && aoExcluir(item) === false) return;
      if (!confirm("Remover este item?")) return;
      lista = lista.filter((x) => x.id !== item.id);
    } else if (botao.hasAttribute("data-adicionar")) {
      const dados = novo();
      if (!dados) return; // quem chamou desistiu (ex.: falta um cadastro necessário)
      lista.push({ id: db.novoId(lista), ...dados });
    } else return;
    db.salvar(chave, lista);
    desenhar();
  });

  desenhar();
  return caixa;
}
