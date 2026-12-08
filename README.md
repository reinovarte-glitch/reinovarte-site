# Teatro-Escola (Re)InovArte

Site estático (HTML + CSS + JS), pronto para o GitHub Pages.

## Estrutura
- `partials/header.js` e `partials/footer.js`: header e footer GLOBAIS (edite só aqui)
- `index.html`, `ingressos.html`, `compra.html`, `portfolio.html`, `matricula.html`, `login.html`, `cadastro.html`, `conta.html` (portais)
- `css/style.css`: todos os estilos
- `js/dados.js`: dados de teste + "banco" local (localStorage) + login temporário
- `js/layout.js`: insere header e footer em todas as páginas
- `js/site.js`: cursos, carrossel, ingressos, compra (simulada, função `pagar()` = ponto da InfinitePay), matrícula, login e cadastro
- `js/conta.js`: portais (Visitante, Aluno, Professor, Direção); janela "Pagar agora" (função `pagarConta()` = ponto da InfinitePay); `recortarFoto()` = escolher foto do dispositivo e recortar na proporção do site; telas próprias da Direção (eventos, cursos, grade, turmas)

## Como os dados se ligam
- `ingressos`: `sinopse`, `lugarMarcado` ("Sim" abre o mapa de assentos), `fileiras`, `colunas` e `sessoes` (uma linha por data: `data`, `inicio`, `fim`, `ocupados` = lugares vendidos fora do site naquela data).
- `compras`: `sessaoId` (a data escolhida), `nome`, `assentos`, `confirmado` (a Direção confirmou a vinda).
- `cursos`: `multiplasMaterias` (true = o curso tem várias matérias, cada uma com seu `docenteId`; false = um só docente no curso).
- `materias`: `descricao`, `aulas` (aulas restantes) e `docenteId`. Dias e horários ficam em `grade` (uma linha por aula; `materiaId` 0 = curso inteiro).
- `alunos`: cada linha é uma matrícula numa turma. O `email` liga a linha à conta; um aluno em dois cursos tem duas linhas, e `materias` guarda as matérias escolhidas.

## Logins de teste (senha: senha1234)
visitante@ / aluno@ / professor@ / direcao@reinovarte.com

## Rodar no computador
É só abrir o `index.html` no navegador.

## Publicar
Settings → Pages → branch `main`, pasta `/ (root)`.
