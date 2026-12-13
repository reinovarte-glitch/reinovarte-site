/* =========================================================
   FIREBASE (Authentication + Firestore)
   Projeto: reinovarte. Com apiKey vazia, o site volta ao modo
   local (localStorage).
   O localStorage vira só um cache: db.ler continua igual.
   ========================================================= */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAITdXI461P5vqmelWwPxg1W6YdCk7d3RE",
  authDomain: "reinovarte.firebaseapp.com",
  projectId: "reinovarte",
  storageBucket: "reinovarte.firebasestorage.app",
  messagingSenderId: "874681277747",
  appId: "1:874681277747:web:d8db77be384261d2d1b246",
  measurementId: "G-508B0FFMQK",
};
const CANTINA_API_URL = "https://reinovarte-cantina.reinovarte.workers.dev";

(async () => {
  // scripts da página: só rodam depois que os dados chegarem
  const depois = document.currentScript.dataset.depois.split(",");
  // baixa todos ao mesmo tempo, mas executa na ordem da lista (async = false)
  const carregarTodos = (srcs) => Promise.all(srcs.map((src) => new Promise((ok, falha) => {
    const s = document.createElement("script");
    s.src = src; s.async = false; s.onload = ok; s.onerror = falha;
    document.body.appendChild(s);
  })));

  // enquanto os dados chegam, as áreas de conteúdo mostram um aviso em vez de ficarem em branco
  document.querySelectorAll("#conta-conteudo, #lista-ingressos, #evento, #matricula, #lista-cursos, #cantina-carregando")
    .forEach((el) => { el.innerHTML = '<p class="vazio">Carregando…</p>'; });

  // páginas como início e cantina pedem só as coleções que mostram
  const colecoes = document.currentScript.dataset.colecoes?.split(",");

  // os scripts da página já são baixados agora (cache), mas só EXECUTAM depois que os dados chegarem
  depois.forEach((src) => {
    const l = document.createElement("link");
    l.rel = "preload"; l.as = "script"; l.href = src;
    document.head.appendChild(l);
  });

  try {
    if (FIREBASE_CONFIG.apiKey) await conectar(carregarTodos, colecoes);
  } catch (e) {
    console.error(e);
    alert("Não foi possível conectar ao banco de dados. Recarregue a página.");
    return;
  }
  await carregarTodos(["js/avisos.js", ...depois]);
  db.sincronizarEmSegundoPlano?.();
  // sem servidor de confirmação, não há pagamento online
  if (FIREBASE_CONFIG.apiKey) db.pagarTeste = window.pagar; // janela de pagamento fictício
  if (FIREBASE_CONFIG.apiKey) window.pagar = async () => { alert("Pagamento online ainda indisponível. Fale com a Direção."); return null; };
})();

async function conectar(carregar, colecoes) {
  const parcial = !!colecoes;
  const base = "https://www.gstatic.com/firebasejs/10.12.2/firebase-";
  await carregar(["app", "auth", "firestore", ...(parcial ? [] : ["functions"])].map((m) => `${base}${m}-compat.js`));
  firebase.initializeApp(FIREBASE_CONFIG);
  const login = firebase.auth(), banco = firebase.firestore();
  const funcoes = parcial ? null : firebase.app().functions("us-central1");
  db.alterarEmailAluno = async (alunoId, email) => {
    await funcoes.httpsCallable("alterarEmailAluno")({ alunoId, email });
  };
  const chamarApiCantina = async (caminho, dados) => {
    if (!CANTINA_API_URL) {
      throw new Error("A API da Cantina ainda não foi publicada/configurada.");
    }
    if (!login.currentUser) {
      throw new Error("Entre na sua conta para continuar.");
    }
    const token = await login.currentUser.getIdToken();
    let resposta;
    try {
      resposta = await fetch(`${CANTINA_API_URL.replace(/\/+$/, "")}${caminho}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(dados),
      });
    } catch (error) {
      console.error("API da Cantina indisponível:", error);
      throw new Error("Não foi possível conectar ao serviço de pedidos da Cantina.");
    }
    const resultado = await resposta.json().catch(() => null);
    if (!resposta.ok || !resultado) {
      throw new Error(resultado?.error || "O serviço da Cantina não conseguiu processar o pedido.");
    }
    return resultado;
  };
  const consultarApiCantina = async (caminho) => {
    if (!CANTINA_API_URL) {
      throw new Error("A API da Cantina ainda não foi publicada/configurada.");
    }
    if (!login.currentUser) throw new Error("Entre com uma conta da equipe da Cantina para continuar.");
    const token = await login.currentUser.getIdToken();
    let resposta;
    try {
      resposta = await fetch(`${CANTINA_API_URL.replace(/\/+$/, "")}${caminho}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (error) {
      console.error("API da Cantina indisponível:", error);
      throw new Error("Não foi possível conectar ao serviço de pedidos da Cantina.");
    }
    const resultado = await resposta.json().catch(() => null);
    if (!resposta.ok || !resultado) {
      throw new Error(resultado?.error || "O serviço da Cantina não conseguiu processar o pedido.");
    }
    return resultado;
  };
  db.criarPedidoCantina = (pedido) => chamarApiCantina("/api/cantina/orders", pedido);
  db.confirmarPagamentoCantina = (dados) => chamarApiCantina("/api/cantina/verify", dados);
  db.confirmarPagamentoDinheiroCantina = (pedidoId) =>
    chamarApiCantina("/api/cantina/cash/confirm", { pedidoId });
  db.listarPedidosCantina = () => consultarApiCantina("/api/cantina/admin/orders");
  db.marcarPedidoProntoCantina = (pedidoId, pronto) =>
    chamarApiCantina("/api/cantina/admin/orders/ready", { pedidoId, pronto });
  db.removerPedidoCantina = (pedidoId) =>
    chamarApiCantina("/api/cantina/admin/orders/delete", { pedidoId });
  const SESSAO = "reinovarte:sessao";
  const chaves = Object.keys(DADOS_INICIAIS).filter((c) => c !== "usuarios");
  const PUBLICAS = ["docentes", "cursos", "planos", "materias", "grade", "eventos", "sessoes", "produtosCantina", "categoriasCantina"];
  const erroAoSalvar = (e) => { console.error(e); alert("Não foi possível salvar no banco de dados."); };
  const guardarSessao = (u) => localStorage.setItem(SESSAO, JSON.stringify(u));

  async function perfil(user) {
    let doc = await banco.doc("usuarios/" + user.uid).get();
    if (["visitante", "aluno"].includes(doc.data()?.tipo)) {
      try {
        const convite = (await banco.doc("convites/" + user.email).get()).data();
        if (convite) {
          await user.reload();
          if (login.currentUser.emailVerified) {
            await user.getIdToken(true);
            await doc.ref.update({ tipo: "professor", docenteId: convite.docenteId });
            doc = await doc.ref.get();
          } else if (!sessionStorage.getItem("reinovarte:confirmar")) {
            sessionStorage.setItem("reinovarte:confirmar", "1");
            await user.sendEmailVerification();
            alert("Enviamos um link para o seu e-mail. Confirme e recarregue o site para abrir o portal do professor.");
          }
        }
      } catch (e) { console.error("Convite:", e); }
    }
    const dadosConta = doc.data();
    if (dadosConta?.tipo === "professor" && Number.isInteger(dadosConta.docenteId)) {
      const docente = (await banco.doc(`docentes/${dadosConta.docenteId}`).get()).data();
      if (docente?.acessoDirecao === "Sim") {
        await doc.ref.update({ tipo: "direcao", direcaoPorDocente: true });
        doc = await doc.ref.get();
      }
    }
    const u = { nome: user.email, tipo: "visitante", ...doc.data(), email: user.email };
    guardarSessao(u);
    return u;
  }

  // sessão atual
  const user = await new Promise((ok) => { const parar = login.onAuthStateChanged((u) => { parar(); ok(u); }); });
  if (!user) localStorage.removeItem(SESSAO);

  // um documento por registro; cada tipo de conta consulta só o que as regras liberam
  const atual = user ? await perfil(user) : null;
  const tipo = atual?.tipo, uid = user?.uid;
  // visitantes reaproveitam o catálogo público por 5 min; quem edita sempre busca de novo
  const equipe = tipo === "direcao" || tipo === "cantina" || atual?.acessoCantina === true;
  const recente = (c) => parcial && !equipe && PUBLICAS.includes(c)
    && localStorage.getItem("reinovarte:" + c) !== null
    && Date.now() - Number(localStorage.getItem("reinovarte:t:" + c)) < 5 * 60 * 1000;
  const buscar = (colecoes || chaves).filter((c) => !recente(c));
  (parcial ? buscar : chaves).forEach((c) => localStorage.removeItem("reinovarte:" + c));
  const docs = async (q) => (await q.get()).docs.map((d) => d.data());
  const col = (c) => banco.collection(c);
  const guardar = (c, lista) => localStorage.setItem("reinovarte:" + c, JSON.stringify(lista.sort((x, y) => x.id - y.id)));
  const turmas = atual?.turmas || [];
  let turmasAluno = turmas.map(String);

  async function consultar(c) {
    // conta sem o número do cadastro (ou digitado como texto): não consulta, em vez de quebrar a página
    const semNumero = (tipo === "aluno" && ["matriculas", "pagamentos"].includes(c) && !Number.isInteger(atual.alunoId))
      || (tipo === "professor" && ["salarios", "matriculas"].includes(c) && !Number.isInteger(atual.docenteId));
    if (semNumero) { console.warn(`usuarios/${uid}: falta alunoId/docenteId do tipo número`); return []; }
    if (PUBLICAS.includes(c) || tipo === "direcao") return docs(col(c));
    if (!user) return [];
    if (c === "compras" || c === "transacoes") return docs(col(c).where("uid", "==", uid));
    if ((c === "turmas" || c === "avisos") && (tipo === "aluno" || tipo === "professor")) return docs(col(c));
    if (tipo === "aluno" && c === "alunos") return docs(col(c).where("uid", "==", uid));
    if (tipo === "aluno" && c === "matriculas") return docs(col(c).where("alunoId", "==", atual.alunoId));
    if (tipo === "aluno" && c === "pagamentos") return docs(col(c).where("alunoId", "==", atual.alunoId).where("status", "in", ["Pendente", "Pago"]));
    if (tipo === "professor" && c === "salarios") return docs(col(c).where("docenteId", "==", atual.docenteId));
    if (tipo === "professor" && c === "matriculas") {
      const porTurma = (await Promise.all(turmas.map((t) => docs(col(c).where("turmaId", "==", Number(t)))))).flat();
      const individuais = await docs(col(c).where("docentesIds", "array-contains", atual.docenteId));
      return [...new Map([...porTurma, ...individuais].map((m) => [m.id, m])).values()];
    }
    return [];
  }
  const consultarBase = consultar;
  consultar = async (c) => {
    const lista = await consultarBase(c);
    if (c !== "docentes" || tipo !== "direcao") return lista;
    const emails = await docs(col("docentesEmails"));
    return lista.map((d) => ({ ...d, email: emails.find((e) => e.id === d.id)?.email || "" }));
  };
  await Promise.all(buscar.map(async (c) => {
    try {
      guardar(c, await consultar(c));
      localStorage.setItem("reinovarte:t:" + c, Date.now());
    } catch (e) {
      console.error("Consulta recusada:", c, e.code, e.message);
      localStorage.removeItem("reinovarte:t:" + c);
      guardar(c, []);
    }
  }));

  // colegas: só nome e contatos. As matrículas deles são marcadores locais (id negativo), nunca gravados
  if (!parcial && (tipo === "aluno" || tipo === "professor")) {
    const alunos = db.ler("alunos"), matriculas = db.ler("matriculas");
    // Matrículas ativas também recuperam turmas de perfis antigos sem a lista `turmas`.
    if (tipo === "aluno") turmasAluno = [...new Set([...turmasAluno, ...matriculas
        .filter((m) => m.status === "Ativa" && Number(m.turmaId))
        .map((m) => String(Number(m.turmaId)))])];
    const turmasColegas = tipo === "aluno" ? turmasAluno : turmas.map(String);
    for (const t of turmasColegas) {
      for (const c of await docs(col(`turmas/${t}/colegas`)).catch((e) => { console.error("Colegas:", t, e.code); return []; })) {
        if (!alunos.some((a) => a.id === c.id)) alunos.push({ id: c.id, nome: c.nome, nomeExibicao: c.nomeExibicao, contato: c.contato });
        if (tipo === "aluno" && Number(c.id) !== Number(atual.alunoId)
          && !matriculas.some((m) => m.status === "Ativa" && Number(m.alunoId) === Number(c.id) && Number(m.turmaId) === Number(t))) {
          matriculas.push({ id: -(c.id * 100000 + Number(t)), alunoId: c.id, turmaId: Number(t), cursoId: c.cursoId, status: "Ativa" });
        }
      }
    }
    guardar("alunos", alunos); guardar("matriculas", matriculas);
  }

  const gravar = async (ops) => {
    for (let i = 0; i < ops.length; i += 400) {
      const lote = banco.batch();
      ops.slice(i, i + 400).forEach(([ref, dados]) => (dados ? lote.set(ref, dados) : lote.delete(ref)));
      await lote.commit();
    }
  };

  // Direção: propaga vínculos de conta (usuarios.alunoId / docenteId) para os registros e permissões
  async function sincronizar() {
    numerarAlunos(); // quem se matriculou pelo site ganha número
    const registros = (await col("usuarios").get()).docs;
    const docentes = db.ler("docentes"), convites = new Map();
    docentes.forEach((d) => { const e = (d.email || "").trim().toLowerCase(); if (e) convites.set(e, d.id); });
    (await col("convites").get()).docs.forEach((d) => { if (!convites.has(d.id)) d.ref.delete(); });
    for (const [email, docenteId] of convites) await col("convites").doc(email).set({ docenteId });
    // quem perdeu o e-mail no cadastro volta a visitante
    const contas = registros.map((d) => {
      let u = d.data();
      const docente = docentes.find((x) => Number(x.id) === Number(u.docenteId));
      const perdeu = u.tipo === "professor" && docente && (docente.email || "").trim().toLowerCase() !== (u.email || "").toLowerCase();
      if (perdeu) u = { ...u, tipo: u.alunoId ? "aluno" : "visitante" };
      if (u.tipo === "professor" && docente?.acessoDirecao === "Sim") {
        u = { ...u, tipo: "direcao", direcaoPorDocente: true };
      } else if (u.tipo === "direcao" && u.direcaoPorDocente && docente?.acessoDirecao !== "Sim") {
        u = { ...u, tipo: "professor", direcaoPorDocente: false };
      }
      // contas do modelo antigo (cargo "cantina") recuperam o tipo e ganham o adicional
      if (u.tipo === "cantina") {
        const { tipoAntesCantina, ...resto } = u;
        u = { ...resto, tipo: ["aluno", "professor"].includes(tipoAntesCantina) ? tipoAntesCantina : "visitante", acessoCantina: true };
      }
      return { id: d.id, ref: d.ref, data: () => u };
    });
    for (const v of (await col("vinculos").get()).docs) {
      const { usadoPor, alunoId } = v.data();
      if (usadoPor && !contas.some((d) => d.id === usadoPor && ["aluno", "professor"].includes(d.data().tipo) && d.data().alunoId === alunoId)) {
        await v.ref.update({ usadoPor: firebase.firestore.FieldValue.delete() });
      }
    }
    const uidDe = (id) => contas.find((d) => ["aluno", "professor"].includes(d.data().tipo) && d.data().alunoId === id)?.id || "";
    const ativas = db.ler("matriculas").filter((m) => m.status === "Ativa" && m.turmaId);
    db.salvar("alunos", db.ler("alunos").map((a) => ({ ...a, uid: uidDe(a.id), email: contas.find((d) => d.id === uidDe(a.id))?.data().email || a.email })));
    for (const c of ["matriculas", "pagamentos"]) db.salvar(c, db.ler(c).map((x) => ({
      ...x,
      alunoUid: uidDe(x.alunoId),
      ...(c === "matriculas" ? {
        docentesIds: x.status === "Ativa" ? docentesComAcessoNaMatricula(x) : [],
      } : {}),
    })));
    const ops = contas.map((d) => {
      const u = d.data();
      const minhas = u.tipo === "aluno" ? db.ler("turmas").filter((t) => ativas.some((m) => m.alunoId === u.alunoId && m.turmaId === t.id))
        : u.tipo === "professor" ? db.ler("turmas").filter((t) => turmaDoDocente(t, u.docenteId, db.ler("materias"))
          || ativas.some((m) => m.turmaId === t.id && docentesIndividuaisNaMatricula(m).includes(Number(u.docenteId)))) : [];
      return [d.ref, { ...u, turmas: minhas.map((t) => String(t.id)), turmasNum: minhas.map((t) => t.id), cursos: [...new Set(minhas.map((t) => t.cursoId))] }];
    });
    const novos = new Map();
    ativas.forEach((m) => {
      const a = db.ler("alunos").find((x) => x.id === m.alunoId);
      if (a)       novos.set(`turmas/${m.turmaId}/colegas/${a.id}`, { id: a.id, nome: a.nome, nomeExibicao: a.nomeExibicao || "", contato: a.contato || {}, cursoId: m.cursoId });
    });
    (await banco.collectionGroup("colegas").get()).docs.forEach((d) => { if (!novos.has(d.ref.path)) ops.push([d.ref, null]); });
    novos.forEach((dados, caminho) => ops.push([banco.doc(caminho), dados]));
    await gravar(ops);
  }

  // grava só os registros que mudaram
  const salvarLocal = db.salvar;
  db.salvar = (chave, lista) => {
    const antes = new Map(db.ler(chave).map((x) => [x.id, JSON.stringify(x)]));
    salvarLocal(chave, lista);
    const ops = [];
    lista.forEach((x) => {
      if (x.id > 0 && antes.get(x.id) !== JSON.stringify(x)) {
        const dados = JSON.parse(JSON.stringify(x));
        if (chave === "docentes") {
          ops.push([col("docentesEmails").doc(String(x.id)), { id: x.id, email: (x.email || "").trim().toLowerCase() }]);
          delete dados.email;
        }
        if (tipo === "direcao" && chave === "matriculas") {
          dados.docentesIds = x.status === "Ativa" ? docentesComAcessoNaMatricula(x) : [];
        }
        ops.push([col(chave).doc(String(x.id)), dados]);
        if (tipo === "aluno" && chave === "alunos" && x.id === atual.alunoId) {
          turmasAluno.forEach((t) => banco.doc(`turmas/${t}/colegas/${x.id}`).update({
            nomeExibicao: x.nomeExibicao || "", contato: x.contato || {},
          }).catch(erroAoSalvar));
        }
      }
      antes.delete(x.id);
    });
    antes.forEach((_, id) => { if (id > 0) ops.push([col(chave).doc(String(id)), null]); });
    const feito = gravar(ops).catch(erroAoSalvar);
    // mudou turma, matéria ou matrícula: atualiza as permissões
    if (tipo === "direcao" && ops.length && ["turmas", "materias", "matriculas", "docentes"].includes(chave)) {
      feito.then(sincronizar).catch(erroAoSalvar);
    }
    return feito;
  };
  db.cancelarMatricula = async (id, canceladaEm) => {
    const lista = db.ler("matriculas");
    const matricula = lista.find((x) => Number(x.id) === Number(id));
    if (!matricula || Number(matricula.alunoId) !== Number(atual.alunoId) || matricula.status !== "Ativa") {
      throw new Error("A matrícula não está ativa ou não pertence a esta conta.");
    }
    await col("matriculas").doc(String(matricula.id)).update({ status: "Cancelada", canceladaEm });
    Object.assign(matricula, { status: "Cancelada", canceladaEm });
    salvarLocal("matriculas", lista);
  };
  db.restaurar = () => alert("Com o Firebase, apague os registros direto no console do Firestore.");
  const CODIGO = "reinovarte:codigo";
  db.lerVinculo = async (codigo) => {
    sessionStorage.setItem(CODIGO, codigo);
    return (await banco.doc("vinculos/" + codigo).get()).data();
  };
  // merge: salvar o cadastro de novo não libera um código já usado
  // matrícula de teste: tudo num lote só (ou grava tudo, ou nada)
  db.matricularTeste = async ({ cursoId, materias }, plano, forma) => {
    const eu = login.currentUser, conta = banco.doc("usuarios/" + eu.uid);
    const dados = (await conta.get()).data();
    const novo = dados.tipo === "visitante";
    if (!novo && !(dados.tipo === "aluno" && Number.isInteger(dados.alunoId))) throw new Error("Use uma conta de visitante ou de aluno vinculado.");
    const id = Math.floor(Date.now() / 1000), alunoId = novo ? id : dados.alunoId;
    const dia = new Date().toISOString().slice(0, 10), lote = banco.batch();
    const por = (c, d) => lote.set(banco.doc(`${c}/${d.id}`), d);
    if (novo) {
      lote.update(conta, { tipo: "aluno", alunoId });
      por("alunos", { id: alunoId, uid: eu.uid, nome: dados.nome, email: eu.email, telefone: "", nascimento: "" });
    }
    por("matriculas", { id, alunoId, alunoUid: eu.uid, cursoId, turmaId: 0, planoId: plano.id, materias, nota: "", faltas: 0, inicio: dia, status: "Ativa" });
    if (plano.valor) {
      const descricao = `${plano.nome}: 1º pagamento (teste)`, valor = plano.valor;
      por("pagamentos", { id, alunoId, alunoUid: eu.uid, descricao, valor, vencimento: dia, status: "Pago", teste: true });
      por("transacoes", { id, uid: eu.uid, email: eu.email, data: dia, descricao, forma, valor });
    }
    await lote.commit();
    await perfil(eu);
  };
  db.salvarVinculo = (codigo, dados) => banco.doc("vinculos/" + codigo).set(dados, { merge: true });
  db.vincular = async (alunoId) => {
    const codigo = sessionStorage.getItem(CODIGO), eu = login.currentUser;
    const conta = banco.doc("usuarios/" + eu.uid);
    const dados = (await conta.get()).data();
    if (dados.tipo === "visitante") {
      const lote = banco.batch();
      lote.update(conta, { tipo: "aluno", alunoId, codigo });
      lote.update(banco.doc("vinculos/" + codigo), { usadoPor: eu.uid });
      await lote.commit().catch(() => { throw new Error("Este código já foi usado por outra conta. Peça à Direção para conferir."); });
    } else if (dados.tipo !== "aluno" || dados.alunoId !== alunoId) throw new Error("conta já vinculada");
    await banco.doc("alunos/" + alunoId).update({ uid: eu.uid, email: eu.email, vinculado: true })
      .catch(() => { throw new Error("Este cadastro já está ligado a outra conta. Peça à Direção para conferir."); });
    await perfil(eu);
  };
  if (tipo === "direcao") {
    db.contas = async () => (await col("usuarios").get()).docs.map((d) => ({ ...d.data(), uid: d.id }));
    db.alterarAcessoCantina = async (uid, habilitar) => {
      const referencia = col("usuarios").doc(uid);
      const documento = await referencia.get();
      if (!documento.exists) throw new Error("Essa conta não foi encontrada.");
      const perfilConta = documento.data();
      const excluir = firebase.firestore.FieldValue.delete();
      const mudancas = { acessoCantina: habilitar ? true : excluir };
      if (perfilConta.tipo === "cantina") {
        mudancas.tipo = ["aluno", "professor"].includes(perfilConta.tipoAntesCantina) ? perfilConta.tipoAntesCantina : "visitante";
        mudancas.tipoAntesCantina = excluir;
      }
      await referencia.update(mudancas);
    };
    // a sincronização é pesada: roda depois que o portal já apareceu
    if (!parcial) db.sincronizarEmSegundoPlano = () => sincronizar().catch(erroAoSalvar);
  }

  auth.entrar = async (email, senha) => {
    try {
      return await perfil((await login.signInWithEmailAndPassword(email, senha)).user);
    } catch (e) { console.error(e); return null; }
  };
  auth.entrarGoogle = async () => {
    const { user } = await login.signInWithPopup(new firebase.auth.GoogleAuthProvider());
    const ref = banco.doc("usuarios/" + user.uid);
    // 1º acesso: cria a conta como Visitante; quem já existe mantém o tipo
    if (!(await ref.get()).exists) await ref.set({ nome: user.displayName || user.email, email: user.email, tipo: "visitante" });
    return perfil(user);
  };
  auth.cadastrar = async (nome, email, senha) => {
    const { user } = await login.createUserWithEmailAndPassword(email, senha);
    const u = { nome, email: user.email, tipo: "visitante" };
    await banco.doc("usuarios/" + user.uid).set(u);
    guardarSessao(u);
  };
  auth.atualizar = ({ tipo: _ignorado, ...mudancas }) => {
    if (!Object.keys(mudancas).length) return Promise.resolve();
    guardarSessao({ ...auth.usuario(), ...mudancas });
    return banco.doc("usuarios/" + login.currentUser.uid).update(mudancas).catch(erroAoSalvar);
  };
  auth.sair = async () => {
    await login.signOut();
    chaves.forEach((c) => localStorage.removeItem("reinovarte:" + c));
    localStorage.removeItem(SESSAO);
    location.href = "index.html";
  };
}
