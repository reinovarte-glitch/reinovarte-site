/* HEADER GLOBAL — edite só aqui; ele aparece em todas as páginas.
   Roda assim que é carregado (logo depois do <div id="header-global">), sem esperar o banco de dados. */
(() => {
  const alvo = document.getElementById("header-global");
  if (!alvo) return;

  // "Login" vira "Minha conta" se houver sessão guardada (lida direto, sem depender de outros scripts)
  let logado = false;
  try { logado = !!JSON.parse(localStorage.getItem("reinovarte:sessao")); } catch {}

  alvo.outerHTML = `
  <header class="header">
    <div class="header-conteudo">
      <a href="index.html" class="logo"><img src="img/logo.svg" alt="Teatro-Escola (Re)InovArte"></a>
      <button class="menu-botao" aria-label="Abrir menu" aria-expanded="false">☰</button>
      <nav class="menu">
        <a href="index.html">Início</a>
        <a href="index.html#sobre">Sobre</a>
        <a href="ingressos.html">Ingressos</a>
        <a href="portfolio.html">Portfólio</a>
        <a href="${logado ? "conta.html" : "login.html"}" class="menu-login" id="link-conta">${logado ? "Minha conta" : "Login"}</a>
      </nav>
    </div>
  </header>`;

  // Menu do celular
  const botao = document.querySelector(".menu-botao"), menu = document.querySelector(".menu");
  botao.addEventListener("click", () => botao.setAttribute("aria-expanded", menu.classList.toggle("aberto")));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) { menu.classList.remove("aberto"); botao.setAttribute("aria-expanded", "false"); } });
})();
