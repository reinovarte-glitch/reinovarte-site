/* =========================================================
   HEADER E FOOTER GLOBAIS
   O conteúdo fica em partials/header.js e partials/footer.js.
   Funciona abrindo o arquivo direto, no Live Server e no GitHub Pages.
   ========================================================= */

document.getElementById("header-global").outerHTML = HEADER_GLOBAL;
document.getElementById("footer-global").outerHTML = FOOTER_GLOBAL;

// Menu mobile
const menuBotao = document.querySelector(".menu-botao");
const menuSite = document.querySelector(".menu");
menuBotao.addEventListener("click", () => {
  menuBotao.setAttribute("aria-expanded", menuSite.classList.toggle("aberto"));
});

// Se estiver logado, "Login" vira "Minha conta"
if (auth.usuario()) {
  const link = document.getElementById("link-conta");
  link.textContent = "Minha conta";
  link.href = "conta.html";
}
