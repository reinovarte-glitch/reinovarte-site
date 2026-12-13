/* HEADER GLOBAL — edite só aqui; ele aparece em todas as páginas.
   Roda assim que é carregado (logo depois do <div id="header-global">), sem esperar o banco de dados. */
(() => {
  const alvo = document.getElementById("header-global");
  if (!alvo) return;

  // "Login" vira "Minha conta" se houver sessão guardada (lida direto, sem depender de outros scripts)
  let logado = false, tipo = "";
  try { const s = JSON.parse(localStorage.getItem("reinovarte:sessao")); logado = !!s; tipo = s?.tipo; } catch {}

  const portal = { aluno: "Portal do aluno", professor: "Portal do professor", direcao: "Portal da direção" }[tipo];

  // fonte do header (carregada aqui para valer em todas as páginas)
  document.head.insertAdjacentHTML("beforeend", '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Work+Sans:wght@300;700&display=swap">');

  alvo.outerHTML = `
  <header class="header">
    <div class="header-conteudo">
      <a href="index.html" class="logo" aria-label="Teatro-Escola (Re)InovArte, início"><img src="img/vetor.png" alt=""></a>
      <button class="menu-botao" aria-label="Abrir menu" aria-expanded="false">☰</button>
      <nav class="menu">
        <a href="index.html">Início</a>
        <a href="index.html#sobre">Sobre</a>
        <a href="ingressos.html">Ingressos</a>
        <a href="cantina.html">Cantina</a>
        <!--${portal ? `<a href="acervo.html">Acervo</a>` : ""}-->
        <a href="portfolio.html">Portfólio</a>
        <a href="${logado ? "conta.html" : "login.html"}" class="menu-login" id="link-conta">${logado ? portal || "Minha conta" : "Login"}</a>
      </nav>
    </div>
  </header>`;

  // destaca a página atual
  const pagina = location.pathname.split("/").pop() || "index.html";
  document.querySelector(`.menu a[href="${pagina}"]:not(.menu-login)`)?.setAttribute("aria-current", "page");

  // App instalável (PWA)
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch((e) => console.error("App:", e));
  }
  window.addEventListener("beforeinstallprompt", (evento) => {
    evento.preventDefault();
    document.querySelector(".menu-instalar")?.remove();
    const instalar = document.createElement("button");
    instalar.type = "button";
    instalar.className = "menu-instalar";
    instalar.textContent = "Instalar app";
    instalar.addEventListener("click", async () => { await evento.prompt(); instalar.remove(); });
    document.querySelector(".menu").append(instalar);
  });

  // Menu do celular
  const botao = document.querySelector(".menu-botao"), menu = document.querySelector(".menu");
  botao.addEventListener("click", () => botao.setAttribute("aria-expanded", menu.classList.toggle("aberto")));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) { menu.classList.remove("aberto"); botao.setAttribute("aria-expanded", "false"); } });
})();
