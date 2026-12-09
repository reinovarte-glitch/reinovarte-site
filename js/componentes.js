/* =========================================================
   COMPONENTES REUTILIZÁVEIS
   1. Rótulos   2. Modal   3. Recorte de foto   4. Pagamento
   5. Grade semanal   6. Tabela genérica
   ========================================================= */

/* ===== 1. RÓTULOS: transforma um id no nome que aparece na tela ===== */
const REFERENCIAS = {
  curso: "cursos", docente: "docentes", materia: "materias",
  matricula: "matriculas", evento: "eventos", sessao: "sessoes", plano: "planos",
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


/* ===== 5. GRADE SEMANAL (domingo a sábado, por hora) ===== */
function gradeSemanal(aulas) {
  const hora = (t) => { const [h, m] = t.split(":").map(Number); return h + m / 60; };
  const inicio = Math.min(14, ...aulas.map((a) => Math.floor(hora(a.inicio))));
  const fim = Math.max(22, ...aulas.map((a) => Math.ceil(hora(a.fim))));
  const ocupado = new Set();

  let linhas = "";
  for (let h = inicio; h < fim; h++) {
    linhas += `<tr><th>${String(h).padStart(2, "0")}h</th>`;
    for (let dia = 0; dia < 7; dia++) {
      if (ocupado.has(`${dia}-${h}`)) continue;
      const aqui = aulas.filter((a) => a.dia === dia && Math.floor(hora(a.inicio)) === h);
      if (!aqui.length) { linhas += "<td></td>"; continue; }
      const duracao = Math.max(...aqui.map((a) => Math.ceil(hora(a.fim)) - h));
      for (let k = 1; k < duracao; k++) ocupado.add(`${dia}-${h + k}`);
      linhas += `<td rowspan="${duracao}">${aqui.map((a) => `
        <div class="aula" style="--matiz:${(a.cursoId * 67) % 360}">
          <strong>${a.materiaId ? nomeDe("materia", a.materiaId) : nomeDe("curso", a.cursoId)}</strong>
          <span>${a.inicio}–${a.fim}${a.sala ? ` · ${escapar(a.sala)}` : ""}</span>
        </div>`).join("")}</td>`;
    }
    linhas += "</tr>";
  }

  const caixa = document.createElement("div");
  caixa.className = "grade-rolagem";
  caixa.innerHTML = `
    <table class="grade-semanal">
      <thead><tr><th></th>${DIAS.map((d) => `<th>${d}</th>`).join("")}</tr></thead>
      <tbody>${linhas}</tbody>
    </table>`;
  return caixa;
}


/* ===== 6. TABELA GENÉRICA =====
   Cada campo é [chave, rótulo, tipo, fixo?]. Tipos:
   "text" | "textarea" | "number" | "date" | "time" | "curso" | "docente" | "materia" | ...
   ["A", "B"] ou [[valor, texto], ...] para listas | "foto:16/9" para foto com recorte
   "materias" mostra a lista de matérias. fixo = só leitura mesmo em tabela editável.
   Opções: chave, campos, filtro, editavel, excluir, novo(), cartoes, acoes, textoVazio, ordenar */
function celula(item, [chave, , tipo, fixo], editavel) {
  const valor = item[chave] ?? "";
  if (tipo === "materias") return escapar(nomesMaterias(valor));
  if (String(tipo).startsWith("foto")) {
    return `<div class="campo-foto"><img src="${escapar(valor)}" alt="">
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
      : [...(tipo === "curso" ? [[0, "Geral"]] : []), ...db.ler(REFERENCIAS[tipo]).map((x) => [x.id, rotulo(x)])];
    return `<select data-campo="${chave}">${opcoes.map(([v, t]) =>
      `<option value="${escapar(v)}" ${String(v) === String(valor) ? "selected" : ""}>${escapar(t)}</option>`).join("")}</select>`;
  }
  if (tipo === "textarea") return `<textarea data-campo="${chave}" rows="3">${escapar(valor)}</textarea>`;
  return `<input type="${tipo === "dinheiro" ? "number" : tipo}" data-campo="${chave}" value="${escapar(valor)}" ${["number", "dinheiro"].includes(tipo) ? 'step="any"' : ""}>`;
}

function tabela({ chave, campos, filtro = () => true, editavel = false, excluir = false, novo = null,
                  cartoes = false, acoes = [], textoVazio = "Nada por aqui ainda.", ordenar = null }) {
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
        <div class="cartao" data-id="${item.id}" data-busca="${escapar((item.nome || item.titulo || "").toLowerCase())}">
          ${campos.map((c) => `<label><span>${c[1]}</span>${celula(item, c, editavel)}</label>`).join("")}
          ${botoesAcao(item) ? `<div class="cartao-acoes">${botoesAcao(item)}</div>` : ""}
        </div>`).join("") || `<p class="vazio">${textoVazio}</p>`}</div>${botaoNovo}`;
    } else {
      const temAcoes = excluir || acoes.length;
      caixa.innerHTML = `
        <div class="tabela-rolagem"><table class="tabela">
          <thead><tr>${campos.map((c) => `<th>${c[1]}</th>`).join("")}${temAcoes ? "<th></th>" : ""}</tr></thead>
          <tbody>${itens.map((item) => `
            <tr data-id="${item.id}" data-busca="${escapar((item.nome || item.titulo || "").toLowerCase())}">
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
    if (botao.dataset.acao) {
      const item = lista.find((x) => x.id === idDe(botao));
      await acoes[botao.dataset.acao].fazer(item);
      return window.recarregar ? window.recarregar() : desenhar();
    }
    if (botao.hasAttribute("data-excluir")) {
      if (!confirm("Remover este item?")) return;
      lista = lista.filter((x) => x.id !== idDe(botao));
    } else if (botao.hasAttribute("data-adicionar")) {
      lista.push({ id: db.novoId(lista), ...novo() });
    } else return;
    db.salvar(chave, lista);
    desenhar();
  });

  desenhar();
  return caixa;
}
