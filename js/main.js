/* =========================================================
   Teatro-Escola (Re)InovArte — scripts
   1. Menu mobile   2. Carrossel de docentes   3. Login (provisório)
   ========================================================= */

/* ===== 1. MENU MOBILE ===== */
const menuBotao = document.querySelector(".menu-botao");
const menu = document.querySelector(".menu");

menuBotao.addEventListener("click", () => {
  const aberto = menu.classList.toggle("aberto");
  menuBotao.setAttribute("aria-expanded", aberto);
});


/* ===== 2. CARROSSEL DE DOCENTES =====
   Para adicionar ou retirar um docente, basta editar esta lista.
   (Mais tarde ela pode vir do banco de dados MySQL.) */
const docentes = [
  { nome: "Docente 1",  area: "Interpretação", foto: "img/docente.jpg" },
  { nome: "Docente 2",  area: "Voz",           foto: "img/docente.jpg" },
  { nome: "Docente 3",  area: "Corpo",         foto: "img/docente.jpg" },
  { nome: "Docente 4",  area: "Dramaturgia",   foto: "img/docente.jpg" },
  { nome: "Docente 5",  area: "Musical",       foto: "img/docente.jpg" },
  { nome: "Docente 6",  area: "Improviso",     foto: "img/docente.jpg" },
  { nome: "Docente 7",  area: "Direção",       foto: "img/docente.jpg" },
  { nome: "Docente 8",  area: "Cinema e TV",   foto: "img/docente.jpg" },
  { nome: "Docente 9",  area: "Dublagem",      foto: "img/docente.jpg" },
  { nome: "Docente 10", area: "Dança",         foto: "img/docente.jpg" },
];

const trilho = document.getElementById("docentes-trilho");

if (trilho) {
  // Cria um card para cada docente da lista
  trilho.innerHTML = docentes.map((d) => `
    <div class="docente-card">
      <img src="${d.foto}" alt="Foto de ${d.nome}">
      <h3>${d.nome}</h3>
      <p>${d.area}</p>
    </div>
  `).join("");

  const cards = trilho.querySelectorAll(".docente-card");

  // Destaca o card que está no centro do carrossel
  function destacarCentro() {
    const centro = trilho.scrollLeft + trilho.clientWidth / 2;
    let maisPerto = cards[0];
    cards.forEach((card) => {
      const meio = card.offsetLeft + card.offsetWidth / 2;
      const atual = maisPerto.offsetLeft + maisPerto.offsetWidth / 2;
      if (Math.abs(meio - centro) < Math.abs(atual - centro)) maisPerto = card;
    });
    cards.forEach((card) => card.classList.toggle("ativo", card === maisPerto));
  }

  trilho.addEventListener("scroll", destacarCentro);
  window.addEventListener("resize", destacarCentro);
  destacarCentro();

  // Setas: andam um card por clique
  const passo = () => cards[0].offsetWidth + 16; // largura do card + gap
  document.querySelector(".carrossel-seta.anterior").addEventListener("click", () => trilho.scrollBy({ left: -passo() }));
  document.querySelector(".carrossel-seta.proxima").addEventListener("click", () => trilho.scrollBy({ left: passo() }));
}


/* ===== 3. LOGIN (ainda não funciona) ===== */
const formLogin = document.getElementById("form-login");

if (formLogin) {
  formLogin.addEventListener("submit", (evento) => {
    evento.preventDefault();
    document.getElementById("login-aviso").hidden = false;
  });
}
