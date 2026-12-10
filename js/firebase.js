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
  document.querySelectorAll("#conta-conteudo, #lista-ingressos, #evento, #matricula, #lista-cursos")
    .forEach((el) => { el.innerHTML = '<p class="vazio">Carregando…</p>'; });

  // os scripts da página já são baixados agora (cache), mas só EXECUTAM depois que os dados chegarem
  depois.forEach((src) => {
    const l = document.createElement("link");
    l.rel = "preload"; l.as = "script"; l.href = src;
    document.head.appendChild(l);
  });

  try {
    if (FIREBASE_CONFIG.apiKey) await conectar(carregarTodos);
  } catch (e) {
    console.error(e);
    alert("Não foi possível conectar ao banco de dados. Recarregue a página.");
    return;
  }
  await carregarTodos(depois);
})();

async function conectar(carregar) {
  const base = "https://www.gstatic.com/firebasejs/10.12.2/firebase-";
  await carregar(["app", "auth", "firestore"].map((m) => `${base}${m}-compat.js`));
  firebase.initializeApp(FIREBASE_CONFIG);
  const login = firebase.auth(), banco = firebase.firestore();
  const SESSAO = "reinovarte:sessao";
  const chaves = Object.keys(DADOS_INICIAIS).filter((c) => c !== "usuarios");
  const erroAoSalvar = (e) => { console.error(e); alert("Não foi possível salvar no banco de dados."); };
  const guardarSessao = (u) => localStorage.setItem(SESSAO, JSON.stringify(u));

  async function perfil(user) {
    const doc = await banco.doc("usuarios/" + user.uid).get();
    const u = { nome: user.email, tipo: "visitante", ...doc.data(), email: user.email };
    guardarSessao(u);
    return u;
  }

  // sessão atual
  const user = await new Promise((ok) => { const parar = login.onAuthStateChanged((u) => { parar(); ok(u); }); });
  if (!user) localStorage.removeItem(SESSAO);

  // perfil e dados baixam ao mesmo tempo (cada lista = um documento em "dados")
  const faltando = [];
  const [atual] = await Promise.all([
    user ? perfil(user) : null,
    ...chaves.map(async (c) => {
      localStorage.removeItem("reinovarte:" + c);
      try {
        const doc = await banco.doc("dados/" + c).get();
        if (doc.exists) localStorage.setItem("reinovarte:" + c, doc.data().json);
        else faltando.push(c);
      } catch (e) {
        if (e.code !== "permission-denied") throw e;
      }
    }),
  ]);
  // 1º acesso da direção cria as listas que ainda não existem
  if (atual?.tipo === "direcao") {
    await Promise.all(faltando.map((c) => banco.doc("dados/" + c).set({ json: JSON.stringify(DADOS_INICIAIS[c]) })));
  }

  const salvarLocal = db.salvar;
  db.salvar = (chave, lista) => {
    salvarLocal(chave, lista);
    banco.doc("dados/" + chave).set({ json: JSON.stringify(lista) }).catch(erroAoSalvar);
  };
  db.restaurar = () => alert("Com o Firebase, apague os documentos da coleção \"dados\" direto no console do Firestore.");

  auth.entrar = async (email, senha) => {
    try {
      return await perfil((await login.signInWithEmailAndPassword(email, senha)).user);
    } catch (e) { console.error(e); return null; }
  };
  auth.cadastrar = async (nome, email, senha) => {
    const { user } = await login.createUserWithEmailAndPassword(email, senha);
    const u = { nome, email: user.email, tipo: "visitante" };
    await banco.doc("usuarios/" + user.uid).set(u);
    guardarSessao(u);
  };
  auth.atualizar = (mudancas) => {
    guardarSessao({ ...auth.usuario(), ...mudancas });
    banco.doc("usuarios/" + login.currentUser.uid).update(mudancas).catch(erroAoSalvar);
  };
  auth.sair = async () => {
    await login.signOut();
    localStorage.removeItem(SESSAO);
    location.href = "index.html";
  };
}
