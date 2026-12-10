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

// Matérias cadastradas num curso (só as disponíveis no semestre, se pedido). Curso "tem matérias" =
// alguma matéria foi cadastrada nele.
function materiasDe(c, soDisponiveis = false) {
  const id = typeof c === "object" ? c.id : Number(c);
  return db.ler("materias").filter((m) => m.cursoId === id && (!soDisponiveis || m.disponivel === "Sim"));
}
const temMaterias = (c) => materiasDe(c).length > 0;

// Docentes de um curso = os docentes das matérias dele que estão disponíveis no semestre
function docentesDoCurso(c) {
  const docentes = db.ler("docentes");
  const ids = [...new Set(materiasDe(c, true).flatMap(professoresDaMateria))];
  return ids.map((id) => docentes.find((d) => d.id === id)).filter(Boolean);
}

function ordenarDocentes(docentes) {
  return docentes.map((docente, indice) => ({
    docente,
    indice,
    ordem: docente.ordem !== undefined && docente.ordem !== null && docente.ordem !== ""
      && Number.isInteger(Number(docente.ordem)) ? Number(docente.ordem) : indice,
  })).sort((a, b) => a.ordem - b.ordem || a.indice - b.indice).map(({ docente }) => docente);
}

// Duração do curso: número + unidade (dia, semana ou mês). Cursos antigos só tinham "duracaoSemanas".
const UNIDADES_DURACAO = [["dia", "dia(s)"], ["semana", "semana(s)"], ["mês", "mês(es)"]];
const duracaoDe = (c) => Number(c.duracao ?? c.duracaoSemanas ?? 0);
function duracaoEmSemanas(c) {
  const n = duracaoDe(c);
  return c.duracaoUnidade === "dia" ? n / 7 : c.duracaoUnidade === "mês" ? (n * 52) / 12 : n;
}
function textoDuracao(c) {
  const n = duracaoDe(c);
  if (!n) return "";
  const [um, varios] = { dia: ["dia", "dias"], semana: ["semana", "semanas"], "mês": ["mês", "meses"] }[c.duracaoUnidade || "semana"];
  return `${n} ${n === 1 ? um : varios}`;
}

function nomesMaterias(ids = []) {
  const todas = db.ler("materias");
  return ids.map((id) => todas.find((m) => m.id === id)?.nome).filter(Boolean).join(", ") || "Curso completo";
}

function precoPlano(plano) {
  if (!plano?.valor) return "Valor a consultar";
  const parcelas = Number(plano.parcelas);
  const unidade = plano.unidade === "parcela" && Number.isInteger(parcelas) && parcelas > 0
    ? ` por parcela · ${parcelas} ${parcelas === 1 ? "parcela" : "parcelas"}`
    : plano.unidade ? ` por ${plano.unidade}` : "";
  return formatar.dinheiro(plano.valor) + unidade;
}

const escapar = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function formatarCpf(valor) {
  const digitos = String(valor || "").replace(/\D/g, "").slice(0, 11);
  return digitos.slice(0, 3)
    + (digitos.length > 3 ? `.${digitos.slice(3, 6)}` : "")
    + (digitos.length > 6 ? `.${digitos.slice(6, 9)}` : "")
    + (digitos.length > 9 ? `-${digitos.slice(9)}` : "");
}

function formatarTelefone(valor) {
  let digitos = String(valor || "").replace(/\D/g, "");
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith("55")) digitos = digitos.slice(2);
  digitos = digitos.slice(0, 11);
  if (digitos.length < 2) return digitos ? `(${digitos}` : "";
  const ddd = digitos.slice(0, 2), numero = digitos.slice(2);
  if (digitos.length === 2) return `(${ddd})`;
  if (digitos.length <= 6) return `(${ddd})${numero}`;
  if (digitos.length <= 10) return `(${ddd})${digitos.slice(2, 6)}-${digitos.slice(6)}`;
  return `(${ddd})${digitos.slice(2, 7)}-${digitos.slice(7)}`;
}

function mascararEntrada(input, preservarCursor = true) {
  const campo = input.dataset.mascara || input.dataset.campo;
  if (!["cpf", "telefone"].includes(campo)) return;
  const valor = input.value, posicao = input.selectionStart ?? valor.length;
  const digitosAntes = valor.slice(0, posicao).replace(/\D/g, "").length;
  const formatado = campo === "cpf" ? formatarCpf(valor) : formatarTelefone(valor);
  input.value = formatado;
  if (!preservarCursor) return;
  let cursor = 0, encontrados = 0;
  while (cursor < formatado.length && encontrados < digitosAntes) {
    if (/\d/.test(formatado[cursor])) encontrados++;
    cursor++;
  }
  if (!digitosAntes && campo === "telefone" && formatado.startsWith("(")) cursor = 1;
  if (digitosAntes >= valor.replace(/\D/g, "").length) cursor = formatado.length;
  input.setSelectionRange(cursor, cursor);
}

function aplicarMascaras(raiz = document) {
  raiz.querySelectorAll("input[data-mascara], input[data-campo='cpf'], input[data-campo='telefone']")
    .forEach((input) => mascararEntrada(input, false));
}

document.addEventListener("input", (e) => {
  if (e.target instanceof HTMLInputElement) mascararEntrada(e.target);
});
aplicarMascaras();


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

function limitarMapa(valor, minimo, maximo, padrao) {
  const numero = Number(valor);
  return Math.min(maximo, Math.max(minimo, Number.isFinite(numero) ? numero : padrao));
}

function normalizarMapaEditavel(mapa = {}) {
  const largura = limitarMapa(mapa.width, 2, 50, 10);
  const altura = limitarMapa(mapa.height, 2, 50, 7);
  const tamanhoPadrao = limitarMapa(mapa.seatSize, .2, 1.2, .45);
  const intervaloGrade = [.25, .5, 1].includes(Number(mapa.gridStep)) ? Number(mapa.gridStep) : .25;
  const snap = mapa.snap !== false;

  if (mapa.version === 2 || Array.isArray(mapa.areas)) {
    const areas = (Array.isArray(mapa.areas) ? mapa.areas : [])
      .filter((a) => a && ["room", "stage"].includes(a.type))
      .map((a, i) => {
        const w = limitarMapa(a.width, .2, largura, largura / 2);
        const h = limitarMapa(a.height, .2, altura, altura / 2);
        return {
          id: String(a.id || `${a.type}-${i + 1}`), type: a.type,
          x: limitarMapa(a.x, 0, largura - w, 0),
          y: limitarMapa(a.y, 0, altura - h, 0),
          width: w, height: h,
        };
      });
    const seats = (Array.isArray(mapa.seats) ? mapa.seats : [])
      .filter((s) => s && Number.isFinite(Number(s.x)) && Number.isFinite(Number(s.y)))
      .map((s, i) => {
        const size = limitarMapa(s.size, .2, 1.2, tamanhoPadrao);
        return {
          id: String(s.id || `A${i + 1}`), size,
          x: limitarMapa(s.x, size / 2, largura - size / 2, largura / 2),
          y: limitarMapa(s.y, size / 2, altura - size / 2, altura / 2),
        };
      });
    return { version: 2, width: largura, height: altura, seatSize: tamanhoPadrao, gridStep: intervaloGrade, snap, areas, seats };
  }

  const cols = Math.min(40, Math.max(4, Number(mapa.cols) || 24));
  const rows = Math.min(30, Math.max(3, Number(mapa.rows) || 14));
  const step = .5;
  const seatsAntigos = (Array.isArray(mapa.seats) ? mapa.seats : [])
    .filter((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isInteger)
      && p[0] >= 0 && p[0] < cols && p[1] >= 0 && p[1] < rows);
  const piso = new Set();
  if (Array.isArray(mapa.floor)) {
    mapa.floor.forEach(([c, r]) => {
      if (Number.isInteger(c) && Number.isInteger(r) && c >= 0 && c < cols && r >= 0 && r < rows) piso.add(`${c},${r}`);
    });
  } else if (seatsAntigos.length) {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) piso.add(`${c},${r}`);
  }

  const areas = [], ativos = new Map();
  let proximoNumeroArea = 1;
  for (let r = 0; r < rows; r++) {
    const corridas = [];
    for (let c = 0; c < cols;) {
      if (!piso.has(`${c},${r}`)) { c++; continue; }
      const inicio = c;
      while (c < cols && piso.has(`${c},${r}`)) c++;
      corridas.push([inicio, c]);
    }
    const proximos = new Map();
    corridas.forEach(([inicio, fim]) => {
      const chave = `${inicio}:${fim}`;
      const area = ativos.get(chave) || {
        id: `room-${proximoNumeroArea++}`, type: "room",
        x: inicio * step, y: r * step, width: (fim - inicio) * step, height: step,
      };
      if (ativos.has(chave)) area.height += step;
      proximos.set(chave, area);
    });
    ativos.forEach((area, chave) => { if (!proximos.has(chave)) areas.push(area); });
    ativos.clear();
    proximos.forEach((area, chave) => ativos.set(chave, area));
  }
  ativos.forEach((area) => areas.push(area));

  const rotulos = rotulosMapa({ seats: seatsAntigos });
  const tamanho = limitarMapa(Number(mapa.seatSize) / 40 * step, .2, 1.2, .375);
  const seats = seatsAntigos.map(([c, r]) => ({
    id: rotulos[`${c},${r}`], x: (c + .5) * step, y: (r + .5) * step, size: tamanho,
  }));
  return { version: 2, width: cols * step, height: rows * step, seatSize: tamanho, gridStep: intervaloGrade, snap, areas, seats };
}

function mapaHtmlLegado(mapa, classeDe) {
  const rot = rotulosMapa(mapa);
  const temPiso = Array.isArray(mapa.floor);
  const piso = new Set((mapa.floor || []).map(([c, r]) => `${c},${r}`));
  const cs = mapa.seats.map((x) => x[0]), rs = mapa.seats.map((x) => x[1]);
  const [c0, c1, r0, r1] = temPiso
    ? [0, Math.max(0, Number(mapa.cols) - 1), 0, Math.max(0, Number(mapa.rows) - 1)]
    : [Math.min(...cs), Math.max(...cs), Math.min(...rs), Math.max(...rs)];
  const tamanho = Math.min(42, Math.max(20, Number(mapa.seatSize) || 30));
  let html = `<div class="assentos-rolagem"><div class="assentos" style="--colunas:${c1 - c0 + 1};--tamanho-assento:${tamanho}px">`;
  for (let r = r0; r <= r1; r++) {
    const daLinha = mapa.seats.filter(([, rr]) => rr === r).sort((a, b) => a[0] - b[0]);
    html += `<span class="fileira">${daLinha.length ? rot[`${daLinha[0][0]},${r}`].match(/^[A-Z]+/)[0] : ""}</span>`;
    for (let c = c0; c <= c1; c++) {
      const chave = `${c},${r}`, lugar = rot[chave];
      if (!lugar) {
        html += temPiso && piso.has(chave) ? '<span class="mapa-cel mapa-piso" aria-hidden="true"></span>' : "<span></span>";
        continue;
      }
      const estado = classeDe(lugar);
      html += `<button class="assento ${estado}" data-assento="${lugar}" ${estado === "ocupado" ? "disabled" : ""} aria-label="Assento ${lugar}">${lugar.replace(/^[A-Z]+/, "")}</button>`;
    }
  }
  return html + "</div></div>";
}

// HTML do mapa para quem compra. classeDe(rótulo) devolve "", "escolhido" ou "ocupado".
function mapaHtml(mapa, classeDe = () => "") {
  if (!mapa?.seats?.length) return "";
  if (mapa.version !== 2 && !Array.isArray(mapa.areas)) return mapaHtmlLegado(mapa, classeDe);
  const layout = normalizarMapaEditavel(mapa);
  const estilo = (x, y, w, h) =>
    `left:${x / layout.width * 100}%;top:${y / layout.height * 100}%;width:${w / layout.width * 100}%;height:${h / layout.height * 100}%`;
  const areas = [...layout.areas].sort((a, b) => (a.type === "stage") - (b.type === "stage")).map((a) =>
    `<div class="mapa-livre-area ${a.type === "stage" ? "mapa-livre-palco" : "mapa-livre-sala"}" style="${estilo(a.x, a.y, a.width, a.height)}" aria-hidden="true">${a.type === "stage" ? "PALCO" : ""}</div>`).join("");
  const seats = layout.seats.map((s) => {
    const estado = classeDe(s.id);
    return `<button class="assento mapa-livre-assento ${estado}" data-assento="${escapar(s.id)}" style="${estilo(s.x, s.y, s.size, s.size)}" ${estado === "ocupado" ? "disabled" : ""} aria-label="Assento ${escapar(s.id)}">${escapar(s.id)}</button>`;
  }).join("");
  return `<div class="mapa-livre" style="aspect-ratio:${layout.width} / ${layout.height}" aria-label="Mapa de assentos">${areas}${seats}</div>`;
}

function editarMapa(inicial, avisoVendidos = false) {
  return new Promise((resolver) => {
    const mapa = normalizarMapaEditavel(inicial);
    let ferramenta = "select", selecionadoId = null, desenho = null, movimento = null, resultado = null;
    let tamanhoCadeira = mapa.seatSize;
    let intervaloGrade = mapa.gridStep, snap = mapa.snap;
    const modal = abrirModal(`
      <h2>Editor do mapa da sala</h2>
      ${avisoVendidos ? `<p class="login-aviso">Já há ingressos vendidos. Os rótulos atuais dos assentos serão preservados, mas confira o mapa antes de salvar.</p>` : ""}
      <p class="modal-dica">Desenhe a sala e o palco arrastando no quadro. Selecione e arraste objetos para movê-los; o encaixe na grade começa em 0,25 m e pode ser ajustado ou desligado.</p>
      <div class="mapa-editor-ferramentas" role="group" aria-label="Ferramentas do mapa">
        <button type="button" class="botao botao-pequeno ativo" data-ferramenta="select" aria-pressed="true">Selecionar / mover</button>
        <button type="button" class="botao botao-pequeno" data-ferramenta="room" aria-pressed="false">Retângulo de sala</button>
        <button type="button" class="botao botao-pequeno" data-ferramenta="stage" aria-pressed="false">Retângulo de palco</button>
        <button type="button" class="botao botao-pequeno" data-ferramenta="seat" aria-pressed="false">Adicionar cadeira</button>
        <button type="button" class="botao botao-pequeno" data-ferramenta="erase" aria-pressed="false">Apagar objeto</button>
      </div>
      <div class="mapa-editor-config">
        <label>Mapa largura (m)<input type="number" id="mapa-largura" min="2" max="50" step="0.1"></label>
        <label>Mapa profundidade (m)<input type="number" id="mapa-altura" min="2" max="50" step="0.1"></label>
        <label>Cadeira (m)<input type="number" id="mapa-tamanho-cadeira" min="0.2" max="1.2" step="0.05"></label>
        <label>Grade (m)<select id="mapa-intervalo-grade">
          <option value="0.25" ${intervaloGrade === .25 ? "selected" : ""}>0,25</option>
          <option value="0.5" ${intervaloGrade === .5 ? "selected" : ""}>0,5</option>
          <option value="1" ${intervaloGrade === 1 ? "selected" : ""}>1</option>
        </select></label>
        <label class="mapa-snap-toggle"><input type="checkbox" id="mapa-snap" ${snap ? "checked" : ""}> Encaixar na grade</label>
        <label>Largura (m)<input type="number" id="mapa-largura-item" min="0.2" step="0.1"></label>
        <label>Profundidade (m)<input type="number" id="mapa-altura-item" min="0.2" step="0.1"></label>
        <button type="button" class="botao-texto" data-excluir-selecionado disabled>Excluir selecionado</button>
      </div>
      <p class="mapa-editor-status" aria-live="polite">${snap ? `Encaixe de ${intervaloGrade.toLocaleString("pt-BR")} m ativado.` : "Encaixe desativado."} Desenhe a sala arrastando no quadro.</p>
      <div class="mapa-editor-rolagem"><div class="mapa-editor-canvas" role="region" aria-label="Prancheta do mapa da sala"></div></div>
      <div class="modal-acoes">
        <button type="button" class="botao-texto" data-limpar>Limpar mapa</button>
        <span class="espaco"></span>
        <button type="button" class="botao-texto" data-cancelar>Cancelar</button>
        <button type="button" class="botao botao-destaque" data-salvar>Salvar mapa</button>
      </div>`);
    modal.classList.add("modal-largo");
    const canvas = modal.querySelector(".mapa-editor-canvas");
    const status = modal.querySelector(".mapa-editor-status");
    const limitar = (valor, min, max) => Math.min(max, Math.max(min, valor));
    const areaSelecionada = () => mapa.areas.find((a) => a.id === selecionadoId);
    const cadeiraSelecionada = () => mapa.seats.find((s) => s.id === selecionadoId);
    const itemPorId = (id) => mapa.areas.find((a) => a.id === id) || mapa.seats.find((s) => s.id === id);
    const quantizar = (valor) => snap ? Math.round(valor / intervaloGrade) * intervaloGrade : valor;
    const pontoDoEvento = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: limitar(quantizar((e.clientX - r.left) / r.width * mapa.width), 0, mapa.width),
        y: limitar(quantizar((e.clientY - r.top) / r.height * mapa.height), 0, mapa.height),
      };
    };
    const dentroDe = (x, y, a) => x >= a.x && x <= a.x + a.width && y >= a.y && y <= a.y + a.height;
    const dentroDaSala = (x, y) => mapa.areas.some((a) => a.type === "room" && dentroDe(x, y, a))
      && !mapa.areas.some((a) => a.type === "stage" && dentroDe(x, y, a));
    const proximoId = (tipo) => {
      let n = 1;
      while (mapa.areas.some((a) => a.id === `${tipo}-${n}`)) n++;
      return `${tipo}-${n}`;
    };
    const proximaEtiqueta = (y) => {
      const prefixo = letraFileira(Math.max(0, Math.floor(y / .65)));
      let n = 1;
      while (mapa.seats.some((s) => s.id === `${prefixo}${n}`)) n++;
      return `${prefixo}${n}`;
    };
    function desenhar() {
      const viewport = canvas.parentElement;
      const maxW = Math.max(160, viewport.clientWidth - 24);
      const maxH = Math.max(140, Math.min(window.innerHeight * .55, 620) - 24);
      const escala = Math.min(maxW / mapa.width, maxH / mapa.height);
      canvas.style.width = `${mapa.width * escala}px`;
      canvas.style.height = `${mapa.height * escala}px`;
      const tamanhoGrade = `${intervaloGrade * escala}px`;
      canvas.style.backgroundSize = `${tamanhoGrade} ${tamanhoGrade}`;
      const areas = [...mapa.areas].sort((a, b) => (a.type === "stage") - (b.type === "stage"));
      const htmlAreas = areas.map((a) => `
        <div class="mapa-editor-area ${a.type === "stage" ? "mapa-editor-palco" : "mapa-editor-sala"} ${a.id === selecionadoId ? "selecionado" : ""}"
          data-obj-id="${escapar(a.id)}" style="left:${a.x / mapa.width * 100}%;top:${a.y / mapa.height * 100}%;width:${a.width / mapa.width * 100}%;height:${a.height / mapa.height * 100}%">
          ${a.type === "stage" ? "PALCO" : "SALA"}
        </div>`).join("");
      const htmlCadeiras = mapa.seats.map((s) => `
        <button type="button" class="mapa-editor-cadeira ${s.id === selecionadoId ? "selecionado" : ""}" data-obj-id="${escapar(s.id)}"
          style="left:${s.x / mapa.width * 100}%;top:${s.y / mapa.height * 100}%;width:${s.size / mapa.width * 100}%;height:${s.size / mapa.height * 100}%"
          aria-label="Cadeira ${escapar(s.id)}">${escapar(s.id)}</button>`).join("");
      let rascunho = "";
      if (desenho) {
        const x = Math.min(desenho.inicio.x, desenho.atual.x), y = Math.min(desenho.inicio.y, desenho.atual.y);
        const w = Math.max(.1, Math.abs(desenho.atual.x - desenho.inicio.x));
        const h = Math.max(.1, Math.abs(desenho.atual.y - desenho.inicio.y));
        rascunho = `<div class="mapa-editor-area mapa-editor-rascunho ${desenho.type === "stage" ? "mapa-editor-palco" : "mapa-editor-sala"}"
          style="left:${x / mapa.width * 100}%;top:${y / mapa.height * 100}%;width:${w / mapa.width * 100}%;height:${h / mapa.height * 100}%"></div>`;
      }
      canvas.innerHTML = htmlAreas + htmlCadeiras + rascunho;
      modal.querySelector("#mapa-largura").value = mapa.width.toFixed(1);
      modal.querySelector("#mapa-altura").value = mapa.height.toFixed(1);
      modal.querySelector("#mapa-tamanho-cadeira").value = tamanhoCadeira.toFixed(2);
      const area = areaSelecionada();
      const campoLargura = modal.querySelector("#mapa-largura-item");
      const campoAltura = modal.querySelector("#mapa-altura-item");
      campoLargura.disabled = !area;
      campoAltura.disabled = !area;
      campoLargura.value = area ? area.width.toFixed(1) : "";
      campoAltura.value = area ? area.height.toFixed(1) : "";
      modal.querySelector("[data-excluir-selecionado]").disabled = !itemPorId(selecionadoId);
    }
    function definirTamanhoArea(chave, valor) {
      const area = areaSelecionada();
      if (!area) return;
      const maximo = chave === "width" ? mapa.width : mapa.height;
      area[chave] = limitar(quantizar(Number(valor) || .2), .2, maximo);
      area.x = limitar(area.x, 0, mapa.width - area.width);
      area.y = limitar(area.y, 0, mapa.height - area.height);
      desenhar();
    }
    function adicionarCadeira(p) {
      if (!dentroDaSala(p.x, p.y)) {
        status.textContent = "Coloque as cadeiras dentro da sala e fora do palco.";
        return;
      }
      if (mapa.seats.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < Math.max(s.size, tamanhoCadeira) * .8)) {
        status.textContent = "Esse espaço já está ocupado por outra cadeira.";
        return;
      }
      const id = proximaEtiqueta(p.y);
      mapa.seats.push({ id, x: p.x, y: p.y, size: tamanhoCadeira });
      selecionadoId = id;
      status.textContent = `Cadeira ${id} adicionada.`;
      desenhar();
    }

    modal.querySelectorAll("[data-ferramenta]").forEach((b) => b.addEventListener("click", () => {
      ferramenta = b.dataset.ferramenta;
      modal.querySelectorAll("[data-ferramenta]").forEach((x) => {
        x.classList.toggle("ativo", x === b);
        x.setAttribute("aria-pressed", String(x === b));
      });
      status.textContent = ferramenta === "select" ? "Selecione e arraste objetos para movê-los."
        : ferramenta === "room" || ferramenta === "stage" ? "Arraste no quadro para desenhar um retângulo."
          : ferramenta === "seat" ? "Clique dentro da sala para colocar uma cadeira."
            : "Clique em um objeto para apagá-lo.";
    }));

    canvas.addEventListener("pointerdown", (e) => {
      const p = pontoDoEvento(e), item = e.target.closest("[data-obj-id]");
      if (ferramenta === "room" || ferramenta === "stage") {
        desenho = { type: ferramenta, inicio: p, atual: p };
        canvas.setPointerCapture(e.pointerId);
        e.preventDefault();
        return;
      }
      if (ferramenta === "seat") { adicionarCadeira(p); return; }
      if (ferramenta === "erase") {
        if (!item) return;
        const id = item.dataset.objId;
        mapa.areas = mapa.areas.filter((a) => a.id !== id);
        mapa.seats = mapa.seats.filter((s) => s.id !== id);
        if (selecionadoId === id) selecionadoId = null;
        status.textContent = "Objeto removido.";
        desenhar();
        return;
      }
      selecionadoId = item?.dataset?.objId || null;
      const selecionado = itemPorId(selecionadoId);
      movimento = selecionado ? {
        id: selecionadoId, inicio: p, x: selecionado.x, y: selecionado.y,
      } : null;
      if (movimento) canvas.setPointerCapture(e.pointerId);
      desenhar();
      e.preventDefault();
    });

    canvas.addEventListener("pointermove", (e) => {
      const p = pontoDoEvento(e);
      if (desenho) {
        desenho.atual = p;
        desenhar();
      } else if (movimento) {
        const item = itemPorId(movimento.id);
        if (!item) return;
        const tamanho = item.size || 0;
        const maxX = item.width ? mapa.width - item.width : mapa.width - tamanho / 2;
        const maxY = item.height ? mapa.height - item.height : mapa.height - tamanho / 2;
        item.x = limitar(quantizar(movimento.x + p.x - movimento.inicio.x), item.width ? 0 : tamanho / 2, maxX);
        item.y = limitar(quantizar(movimento.y + p.y - movimento.inicio.y), item.height ? 0 : tamanho / 2, maxY);
        desenhar();
      }
    });

    const finalizarInteracao = () => {
      if (desenho) {
        const { type, inicio, atual } = desenho;
        const x = Math.min(inicio.x, atual.x), y = Math.min(inicio.y, atual.y);
        const width = Math.abs(atual.x - inicio.x), height = Math.abs(atual.y - inicio.y);
        if (width >= .2 && height >= .2) {
          const id = proximoId(type);
          mapa.areas.push({ id, type, x, y, width, height });
          selecionadoId = id;
          status.textContent = type === "stage" ? "Palco criado. Ajuste largura e profundidade nos campos." : "Sala criada.";
        } else status.textContent = "Arraste para definir a largura e a profundidade do retângulo.";
        desenho = null;
      }
      if (movimento) {
        const cadeira = cadeiraSelecionada();
        if (cadeira && !dentroDaSala(cadeira.x, cadeira.y)) {
          cadeira.x = movimento.x;
          cadeira.y = movimento.y;
          status.textContent = "A cadeira precisa ficar dentro da sala e fora do palco.";
        }
        movimento = null;
      }
      desenhar();
    };
    canvas.addEventListener("pointerup", finalizarInteracao);
    canvas.addEventListener("pointercancel", finalizarInteracao);

    modal.querySelector("#mapa-largura").addEventListener("change", (e) => {
      mapa.width = limitar(quantizar(Number(e.target.value) || mapa.width), 2, 50);
      mapa.areas.forEach((a) => { a.width = Math.min(a.width, mapa.width); a.x = limitar(a.x, 0, mapa.width - a.width); });
      mapa.seats.forEach((s) => { s.x = limitar(s.x, s.size / 2, mapa.width - s.size / 2); });
      desenhar();
    });
    modal.querySelector("#mapa-altura").addEventListener("change", (e) => {
      mapa.height = limitar(quantizar(Number(e.target.value) || mapa.height), 2, 50);
      mapa.areas.forEach((a) => { a.height = Math.min(a.height, mapa.height); a.y = limitar(a.y, 0, mapa.height - a.height); });
      mapa.seats.forEach((s) => { s.y = limitar(s.y, s.size / 2, mapa.height - s.size / 2); });
      desenhar();
    });
    modal.querySelector("#mapa-tamanho-cadeira").addEventListener("change", (e) => {
      tamanhoCadeira = limitar(Number(e.target.value) || tamanhoCadeira, .2, 1.2);
      const cadeira = cadeiraSelecionada();
      if (cadeira) cadeira.size = tamanhoCadeira;
      desenhar();
    });
    modal.querySelector("#mapa-intervalo-grade").addEventListener("change", (e) => {
      intervaloGrade = Number(e.target.value);
      mapa.gridStep = intervaloGrade;
      desenhar();
    });
    modal.querySelector("#mapa-snap").addEventListener("change", (e) => {
      snap = e.target.checked;
      mapa.snap = snap;
      status.textContent = snap ? `Encaixe de ${intervaloGrade.toLocaleString("pt-BR")} m ativado.` : "Encaixe desativado.";
      desenhar();
    });
    modal.querySelector("#mapa-largura-item").addEventListener("change", (e) => definirTamanhoArea("width", e.target.value));
    modal.querySelector("#mapa-altura-item").addEventListener("change", (e) => definirTamanhoArea("height", e.target.value));
    modal.querySelector("[data-excluir-selecionado]").addEventListener("click", () => {
      mapa.areas = mapa.areas.filter((a) => a.id !== selecionadoId);
      mapa.seats = mapa.seats.filter((s) => s.id !== selecionadoId);
      selecionadoId = null;
      desenhar();
    });
    modal.querySelector("[data-limpar]").addEventListener("click", () => {
      mapa.areas = [];
      mapa.seats = [];
      selecionadoId = null;
      status.textContent = "Mapa limpo. Desenhe a sala para começar.";
      desenhar();
    });
    modal.querySelector("[data-cancelar]").addEventListener("click", () => modal.close());
    modal.querySelector("[data-salvar]").addEventListener("click", () => {
      resultado = { ...mapa, seatSize: tamanhoCadeira, gridStep: intervaloGrade, snap };
      modal.close();
    });
    const aoRedimensionar = () => desenhar();
    window.addEventListener("resize", aoRedimensionar);
    modal.addEventListener("close", () => {
      window.removeEventListener("resize", aoRedimensionar);
      resolver(resultado);
    });
    desenhar();
  });
}


/* ===== 6. GRADE SEMANAL (segunda a sábado) =====
   Cada hora tem duas linhas (meia em meia hora). Aulas no mesmo horário ficam lado a lado.
   Com editavel: duplo clique cria/edita aula e dá para arrastar uma aula para outro dia/horário.
   opcoes: { editavel, aoCelula({dia, hora}), aoAula(aula), aoMover(aula, dia, hora) } */
function gradeSemanal(aulas, { editavel = false, aoCelula, aoAula, aoMover } = {}) {
  const min = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const dias = [1, 2, 3, 4, 5, 6];
  const aulasDaSemana = aulas.filter((a) => dias.includes(Number(a.dia)));
  const inicio = Math.min(10, ...aulasDaSemana.map((a) => Math.floor(min(a.inicio) / 60)));
  const fim = Math.max(23, ...aulasDaSemana.map((a) => Math.ceil(min(a.fim) / 60)));

  // divide a largura da coluna entre aulas que se sobrepõem no mesmo dia
  const layout = new Map();
  dias.forEach((dia) => {
    const doDia = aulasDaSemana.filter((a) => Number(a.dia) === dia).sort((a, b) => min(a.inicio) - min(b.inicio));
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
  });

  let celulas = "";
  for (let h = inicio; h < fim; h++) {
    const linha = 2 + (h - inicio) * 2;
    celulas += `<div class="gh-hora" style="grid-row:${linha} / span 2">${String(h).padStart(2, "0")}h</div>`;
    dias.forEach((dia, coluna) => {
      celulas += `<div class="gc" data-dia="${dia}" data-hora="${h}" style="grid-row:${linha} / span 2; grid-column:${coluna + 2}"></div>`;
    });
  }
  const blocos = aulasDaSemana.map((a) => {
    const { col, n } = layout.get(a.id);
    const r0 = 2 + Math.round((min(a.inicio) - inicio * 60) / 30), r1 = 2 + Math.ceil((min(a.fim) - inicio * 60) / 30);
    const nomeAula = a.materiaId ? nomeDe("materia", a.materiaId) : nomeDe("curso", a.cursoId);
    return `<div class="aula" data-id="${a.id}" title="${escapar(nomeAula)}, ${a.inicio}–${a.fim}" ${editavel ? 'draggable="true"' : ""}
      style="grid-column:${dias.indexOf(Number(a.dia)) + 2}; grid-row:${r0} / ${r1}; width:calc(100% / ${n}); margin-left:calc(100% / ${n} * ${col}); --matiz:${(a.cursoId * 67) % 360}">
      <strong>${a.materiaId ? nomeDe("materia", a.materiaId) : nomeDe("curso", a.cursoId)}</strong>
      <span>${a.inicio}–${a.fim}${a.sala ? ` · ${escapar(a.sala)}` : ""}</span>
    </div>`;
  }).join("");

  const caixa = document.createElement("div");
  caixa.className = "grade-rolagem" + (editavel ? " grade-editavel" : "");
  caixa.innerHTML = `<div class="grade-semanal" style="--horas:${(fim - inicio) * 2}">
    <div class="gh"></div>${dias.map((d) => `<div class="gh">${DIAS[d]}</div>`).join("")}${celulas}${blocos}</div>`;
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
    const aula = aulasDaSemana.find((a) => a.id === Number(e.dataTransfer.getData("text/plain")));
    const cel = e.target.closest(".gc");
    limpar();
    if (aula && cel) aoMover?.(aula, Number(cel.dataset.dia), Number(cel.dataset.hora));
  });
  return caixa;
}


/* ===== 7. TABELA GENÉRICA =====
   Cada campo é [chave, rótulo, tipo, fixo?, renderizador?, dica?]. Tipos:
   "text" | "textarea" | "number" | "integer" | "date" | "time" | "curso" | "docente" | "materia" | ...
   ["A", "B"] ou [[valor, texto], ...] para listas | "foto:16/9" para foto com recorte
   "materias" mostra a lista de matérias. fixo = só leitura mesmo em tabela editável.
   Opções: chave, campos, filtro, editavel, excluir, novo(), cartoes, acoes, textoVazio, ordenar,
   aoExcluir(item) (devolva false para impedir), buscaDe(item) (texto usado na busca),
   aoReordenar(idArrastado, idAlvo, depois), aoDesenhar(caixa) após cada renderização,
   novo() pode devolver null para cancelar a criação */
function celula(item, [chave, , tipo, fixo, extra, dica], editavel) {
  const valor = item[chave] ?? "";
  const atributoDica = dica ? ` title="${escapar(dica)}"` : "";
  if (extra) return extra(item); // coluna calculada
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
    if (tipo === "caixa") return valor === "Sim" ? "Sim" : "Não";
    if (tipo === "date") return formatar.data(valor);
    if (Array.isArray(tipo)) { const op = tipo.find((o) => String(Array.isArray(o) ? o[0] : o) === String(valor)); return escapar(Array.isArray(op) ? op[1] : valor); }
    if (tipo === "dinheiro") return formatar.dinheiro(valor);
    return escapar(valor);
  }
  if (REFERENCIAS[tipo] || Array.isArray(tipo)) {
    const opcoes = Array.isArray(tipo)
      ? tipo.map((o) => (Array.isArray(o) ? o : [o, o]))
      : [...(tipo === "curso" ? [[0, "Geral"]] : []), ...(tipo === "docente" ? [[0, "— nenhum —"]] : []), ...db.ler(REFERENCIAS[tipo]).map((x) => [x.id, rotulo(x)])];
    return `<select${atributoDica} data-campo="${chave}">${opcoes.map(([v, t]) =>
      `<option value="${escapar(v)}" ${String(v) === String(valor) ? "selected" : ""}>${escapar(t)}</option>`).join("")}</select>`;
  }
  if (tipo === "caixa") return `<input type="checkbox"${atributoDica} data-campo="${chave}" ${valor === "Sim" ? "checked" : ""}>`; // guarda "Sim"/"Não"
  if (tipo === "textarea") return `<textarea${atributoDica} data-campo="${chave}" rows="3">${escapar(valor)}</textarea>`;
  if (tipo === "integer") return `<input type="number" min="1" step="1"${atributoDica} data-campo="${chave}" value="${escapar(valor)}">`;
  return `<input type="${tipo === "dinheiro" ? "number" : tipo}"${atributoDica} data-campo="${chave}" value="${escapar(valor)}" ${["number", "dinheiro"].includes(tipo) ? 'step="any"' : ""}>`;
}

function tabela({ chave, campos, filtro = () => true, editavel = false, excluir = false, novo = null,
                  cartoes = false, acoes = [], textoVazio = "Nada por aqui ainda.", ordenar = null, aoExcluir = null, buscaDe = null,
                  aoReordenar = null, aoDesenhar = null, confirmarAlteracao = null }) {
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
        <div class="cartao${aoReordenar ? " item-arrastavel" : ""}" data-id="${item.id}" data-busca="${escapar((buscaDe ? buscaDe(item) : item.nome || item.titulo || "").toLowerCase())}" ${aoReordenar ? 'draggable="true"' : ""}>
          ${campos.map((c) => `<label><span${c[5] ? ` title="${escapar(c[5])}"` : ""}>${c[1]}</span>${celula(item, c, editavel)}</label>`).join("")}
          ${botoesAcao(item) ? `<div class="cartao-acoes">${botoesAcao(item)}</div>` : ""}
        </div>`).join("") || `<p class="vazio">${textoVazio}</p>`}</div>${botaoNovo}`;
    } else {
      const temAcoes = excluir || acoes.length;
      caixa.innerHTML = `
        <div class="tabela-rolagem"><table class="tabela">
          <thead><tr>${campos.map((c) => `<th${c[5] ? ` title="${escapar(c[5])}"` : ""}>${c[1]}</th>`).join("")}${temAcoes ? "<th></th>" : ""}</tr></thead>
          <tbody>${itens.map((item) => `
            <tr${aoReordenar ? ' class="item-arrastavel" draggable="true"' : ""} data-id="${item.id}" data-busca="${escapar((buscaDe ? buscaDe(item) : item.nome || item.titulo || "").toLowerCase())}">
              ${campos.map((c) => `<td data-rotulo="${c[1]}"${c[5] ? ` title="${escapar(c[5])}"` : ""}>${celula(item, c, editavel)}</td>`).join("")}
              ${temAcoes ? `<td class="td-acoes"><div class="acoes">${botoesAcao(item)}</div></td>` : ""}
            </tr>`).join("") || `<tr><td colspan="${campos.length + 1}" class="vazio">${textoVazio}</td></tr>`}
          </tbody>
        </table></div>${botaoNovo}`;
    }
    aplicarMascaras(caixa);
    aoDesenhar?.(caixa);
    window.aposDesenhar?.();
  }

  const idDe = (el) => Number(el.closest("[data-id]").dataset.id);

  if (aoReordenar) {
    const seletorItem = cartoes ? ".cartao[data-id]" : "tr[data-id]";
    let idArrastado = null;
    const limparMarcacoes = () => caixa.querySelectorAll(".item-arrastando, .alvo-reordenacao")
      .forEach((el) => el.classList.remove("item-arrastando", "alvo-reordenacao"));

    caixa.addEventListener("dragstart", (e) => {
      const item = e.target.closest(seletorItem);
      if (!item || !caixa.contains(item)) return;
      if (e.target.closest("input, select, textarea, button, a")) { e.preventDefault(); return; }
      idArrastado = item.dataset.id;
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", idArrastado);
      item.classList.add("item-arrastando");
    });
    caixa.addEventListener("dragover", (e) => {
      if (!idArrastado) return;
      const alvo = e.target.closest(seletorItem);
      if (!alvo || alvo.dataset.id === idArrastado) return;
      e.preventDefault();
      caixa.querySelectorAll(".alvo-reordenacao").forEach((el) => el.classList.remove("alvo-reordenacao"));
      alvo.classList.add("alvo-reordenacao");
    });
    caixa.addEventListener("drop", (e) => {
      if (!idArrastado) return;
      const alvo = e.target.closest(seletorItem);
      if (!alvo || alvo.dataset.id === idArrastado) { limparMarcacoes(); return; }
      e.preventDefault();
      const caixaAlvo = alvo.getBoundingClientRect();
      aoReordenar(Number(idArrastado), Number(alvo.dataset.id), e.clientY >= caixaAlvo.top + caixaAlvo.height / 2);
      idArrastado = null;
      desenhar();
      limparMarcacoes();
    });
    caixa.addEventListener("dragend", () => { idArrastado = null; limparMarcacoes(); });
  }

  // Editar um campo: salva na hora
  caixa.addEventListener("change", (e) => {
    const campo = e.target.dataset.campo;
    if (!campo) return;
    const lista = db.ler(chave);
    const item = lista.find((x) => x.id === idDe(e.target));
    const v = e.target.value;
    const novoValor = e.target.type === "checkbox" ? (e.target.checked ? "Sim" : "Não") : v;
    if (confirmarAlteracao && confirmarAlteracao(item, campo, novoValor) === false) {
      desenhar();
      return;
    }
    if (chave === "planos" && campo === "parcelas") {
      const quantidade = Number(v);
      if (!Number.isInteger(quantidade) || quantidade < 1) {
        alert("Informe um número inteiro de parcelas maior que zero.");
        e.target.value = item.parcelas ?? "";
        return;
      }
    }
    if (e.target.type === "checkbox") item[campo] = e.target.checked ? "Sim" : "Não";
    else item[campo] = e.target.type === "number" || (e.target.tagName === "SELECT" && v !== "" && !isNaN(v)) ? Number(v) : v;
    db.salvar(chave, lista);
    // mantém o texto da busca em dia com o que acabou de ser editado
    const linha = e.target.closest("[data-busca]");
    if (linha) linha.dataset.busca = (buscaDe ? buscaDe(item) : item.nome || item.titulo || "").toLowerCase();
    if (chave === "cursos" && campo === "nome") {
      const titulo = caixa.closest(".curso-admin-card")?.querySelector("summary");
      if (titulo) titulo.textContent = String(v);
    }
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
