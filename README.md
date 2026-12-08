# Teatro-Escola (Re)InovArte

Site estático (HTML + CSS + JS), pronto para o GitHub Pages.

## Estrutura
- `partials/header.js` e `partials/footer.js`: header e footer GLOBAIS (edite só aqui)
- `index.html`, `ingressos.html`, `compra.html`, `portfolio.html`, `matricula.html`, `login.html`, `cadastro.html`, `conta.html` (portais)
- `css/style.css`: todos os estilos
- `js/dados.js`: dados de teste + "banco" local (localStorage) + login temporário
- `js/layout.js`: insere header e footer em todas as páginas
- `js/site.js`: cursos, carrossel, ingressos, compra (simulada, função `pagar()` = ponto da InfinitePay), matrícula, login e cadastro
- `js/conta.js`: portais (Visitante, Aluno, Professor, Direção)

## Logins de teste (senha: senha1234)
visitante@ / aluno@ / professor@ / direcao@reinovarte.com

## Rodar no computador
É só abrir o `index.html` no navegador.

## Publicar
Settings → Pages → branch `main`, pasta `/ (root)`.
