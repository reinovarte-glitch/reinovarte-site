/* =========================================================
   HEADER E FOOTER GLOBAIS
   Editar só em partials/header.html e partials/footer.html.
   ========================================================= */

async function inserirParcial(idDestino, arquivo) {
  const resposta = await fetch(arquivo);
  document.getElementById(idDestino).outerHTML = await resposta.text();
}

const layoutPronto = Promise.all([
  inserirParcial("header-global", "partials/header.html"),
  inserirParcial("footer-global", "partials/footer.html"),
]).then(() => {
  // Menu mobile
  const botao = document.querySelector(".menu-botao");
  const menu = document.querySelector(".menu");
  botao.addEventListener("click", () => {
    botao.setAttribute("aria-expanded", menu.classList.toggle("aberto"));
  });

  // Se estiver logado, "Login" vira "Minha conta"
  if (auth.usuario()) {
    const link = document.getElementById("link-conta");
    link.textContent = "Minha conta";
    link.href = "conta.html";
  }
});
