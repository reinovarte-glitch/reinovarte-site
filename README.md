# Teatro-Escola (Re)InovArte

Site estático (HTML + CSS + JS), pronto para o GitHub Pages.

## Estrutura
- `partials/header.html` e `partials/footer.html`: header e footer GLOBAIS (edite só aqui)
- `index.html`, `ingressos.html`, `compra.html`, `portfolio.html`, `login.html`, `cadastro.html`, `conta.html` (portais)
- `css/style.css`: todos os estilos
- `js/dados.js`: dados de teste + "banco" local (localStorage) + login temporário
- `js/layout.js`: insere header e footer em todas as páginas
- `js/site.js`: cursos, carrossel, ingressos, compra (simulada, função `pagar()` = ponto da InfinitePay), login e cadastro
- `js/conta.js`: portais (Visitante, Aluno, Professor, Direção)

## Logins de teste (senha: senha1234)
visitante@ / aluno@ / professor@ / direcao@reinovarte.com

## Rodar no computador
O header/footer são carregados com `fetch`, que não funciona abrindo o arquivo direto (file://).
Use a extensão Live Server do VS Code ou `python -m http.server`. No GitHub Pages funciona normalmente.

## Publicar
Settings → Pages → branch `main`, pasta `/ (root)`.
