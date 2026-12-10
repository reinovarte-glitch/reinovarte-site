/* FOOTER GLOBAL — edite só aqui; ele aparece em todas as páginas.
   Roda assim que é carregado (logo depois do <div id="footer-global">), sem esperar o banco de dados. */
(() => {
  const alvo = document.getElementById("footer-global");
  if (!alvo) return;
  alvo.outerHTML = `
  <footer class="footer">
    <div class="footer-conteudo">
      <div class="footer-marca">
        <div class="logo"><img src="img/vetor.png" alt=""><span>(Re)InovArte</span></div>
        <p>Teatro-Escola (Re)InovArte - Resistência, Inovação e Arte.</p>
        <div class="footer-redes">
        <a href="#" aria-label="Instagram">
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>
        </a>
        <a href="#" aria-label="YouTube">
        <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M21.6 7.2a2.6 2.6 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.6 2.6 0 0 0 2.4 7.2 27 27 0 0 0 2 12a27 27 0 0 0 .4 4.8 2.6 2.6 0 0 0 1.8 1.8c1.6.4 7.8.4 7.8.4s6.2 0 7.8-.4a2.6 2.6 0 0 0 1.8-1.8A27 27 0 0 0 22 12a27 27 0 0 0-.4-4.8zM10 15V9l5.2 3z"/></svg>
        </a>
        </div>
        </div>
        <div class="footer-bloco">
        <h3>Contato</h3>
        <p>(11) 97014-5450</p>
        <p>teatroescolaria@gmail.com</p>
        <p>CNPJ: 46.274.196/0001-03</p>
      </div>
      <div class="footer-bloco">
        <h3>Endereço</h3>
        <p>R. Dr. Albuquerque Lins, 229 - Santa Cecilia,</p>
        <p>São Paulo – SP, 12300-001</p>
        <p>Seg a sáb, 10h às 22h</p>
      </div>
    </div>
    <p class="footer-copy">© 2026 Teatro-Escola (Re)InovArte. Todos os direitos reservados.</p>
  </footer>
`;
})();
