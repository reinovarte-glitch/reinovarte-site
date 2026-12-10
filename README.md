# Teatro-Escola (Re)InovArte

Site estático (HTML + CSS + JS), pronto para o GitHub Pages. Abra o `index.html` direto no navegador para testar.

## Páginas
`index.html` · `ingressos.html` (lista de eventos) · `evento.html?id=N` (sinopse, sessões, assentos e compra)
`matricula.html` · `login.html` · `cadastro.html` · `conta.html` (portais) · `portfolio.html`

## Arquivos
- `partials/header.js` e `partials/footer.js`: header e footer GLOBAIS (edite só aqui). Aparecem na hora, sem esperar o banco de dados
- `css/style.css`: todos os estilos (inclui a versão para celular no fim)
- `js/dados.js`: formato de cada lista, "banco" local (localStorage) e login temporário. As listas começam vazias; só os logins de teste existem. Cada lista = uma tabela do futuro MySQL (alunos, turmas, matriculas, pagamentos, eventos, sessoes, grade...)
- `js/componentes.js`: peças reaproveitadas: tabela editável, modal, recorte de foto, pagamento, mapa de assentos (renderizador e editor) e grade semanal (com arrastar)
- `js/site.js`: páginas públicas (cursos, carrossel, eventos, compra, matrícula, login, cadastro)
- `js/conta.js`: portais (Minha conta, Aluno, Professor, Direção)

## Logins de teste (senha: senha1234)
visitante@ / aluno@ / professor@ / direcao@reinovarte.com

## InfinitePay
Todo pagamento passa pela função `pagar()` em `js/componentes.js`. Hoje ela só simula; é ali que entra a integração.

## Publicar
Settings → Pages → branch `main`, pasta `/ (root)`.

## Firebase
1. console.firebase.google.com → criar projeto → adicionar app Web → colar o `firebaseConfig` em `js/firebase.js`.
2. Authentication → ativar **E-mail/senha**. Firestore Database → criar.
3. Firestore → Regras → colar `firestore.rules` → Publicar.
4. Criar sua conta pelo site; no Firestore, em `usuarios/<seu uid>`, mudar `tipo` para `direcao`. Entrar de novo cria as listas vazias que ainda não existirem. Professor: `tipo: "professor"` e `docenteId` (número).

**Só para teste:** cada lista é um documento único, então qualquer usuário logado lê e altera dados dos outros. Antes de usar dados reais, separar um documento por registro. Limite de 1 MB por documento (atenção às fotos).

**Zerar o banco:** no console do Firestore, apague os documentos da coleção `dados` (não mexa em `usuarios`). Na próxima vez que a Direção entrar, as listas são recriadas vazias.
