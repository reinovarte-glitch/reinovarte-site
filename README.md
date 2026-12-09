# Teatro-Escola (Re)InovArte

Site estático (HTML + CSS + JS), pronto para o GitHub Pages. Abra o `index.html` direto no navegador para testar.

## Páginas
`index.html` · `ingressos.html` (lista de eventos) · `evento.html?id=N` (sinopse, sessões, assentos e compra)
`matricula.html` · `login.html` · `cadastro.html` · `conta.html` (portais) · `portfolio.html`

## Arquivos
- `partials/header.js` e `partials/footer.js`: header e footer GLOBAIS (edite só aqui)
- `css/style.css`: todos os estilos (inclui a versão para celular no fim)
- `js/dados.js`: dados de teste, "banco" local (localStorage) e login temporário. Cada lista = uma tabela do futuro MySQL (alunos, turmas, matriculas, pagamentos, eventos, sessoes, grade...)
- `js/componentes.js`: peças reaproveitadas: tabela editável, modal, recorte de foto, pagamento, mapa de assentos (renderizador e editor) e grade semanal (com arrastar)
- `js/layout.js`: insere header e footer
- `js/site.js`: páginas públicas (cursos, carrossel, eventos, compra, matrícula, login, cadastro)
- `js/conta.js`: portais (Minha conta, Aluno, Professor, Direção)

## Logins de teste (senha: senha1234)
visitante@ / aluno@ / professor@ / direcao@reinovarte.com

## InfinitePay
Todo pagamento passa pela função `pagar()` em `js/componentes.js`. Hoje ela só simula; é ali que entra a integração.

## Publicar
Settings → Pages → branch `main`, pasta `/ (root)`.
