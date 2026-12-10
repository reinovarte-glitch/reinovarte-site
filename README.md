# Teatro-Escola (Re)InovArte

Site estático (HTML + CSS + JS), pronto para o GitHub Pages. Abra o `index.html` direto no navegador para testar.

## Páginas
`index.html` · `ingressos.html` (lista de eventos) · `evento.html?id=N` (sinopse, sessões, assentos e compra)
`matricula.html` · `login.html` · `cadastro.html` · `conta.html` (portais) · `portfolio.html`

## Arquivos
- `partials/header.js` e `partials/footer.js`: header e footer GLOBAIS (edite só aqui). Aparecem na hora, sem esperar o banco de dados
- `css/style.css`: todos os estilos (inclui a versão para celular no fim)
- `js/dados.js`: formato de cada lista, "banco" local (localStorage) e login temporário. As listas começam vazias; só os logins de teste existem. Cada lista = uma tabela do futuro MySQL (alunos, turmas, matriculas, pagamentos, eventos, sessoes, grade...)
- `js/componentes.js`: peças reaproveitadas: tabela editável, modal, recorte de foto, pagamento, editor livre de mapas de sala (retângulos arrastáveis, palco dimensionável, cadeiras posicionáveis e encaixe em grade configurável) e grade semanal (com arrastar)
- `js/site.js`: páginas públicas (cursos, carrossel, eventos, compra, matrícula, login, cadastro); a página do evento exibe capa, mapa e fotos de divulgação
- `js/conta.js`: portais (Minha conta, Aluno, Professor, Direção), com galeria recolhível de fotos de divulgação na edição de eventos

## Logins de teste (senha: senha1234)
visitante@ / aluno@ / professor@ / direcao@reinovarte.com

## InfinitePay
Todo pagamento passa pela função `pagar()` em `js/componentes.js`. Hoje ela só simula; é ali que entra a integração.

## Publicar
Settings → Pages → branch `main`, pasta `/ (root)`.

## Firebase
1. console.firebase.google.com → criar projeto → adicionar app Web → colar o `firebaseConfig` em `js/firebase.js`.
2. Authentication → ativar **E-mail/senha**. Firestore Database → criar.
3. Firestore → Regras → colar `firestore.rules` → Publicar. As regras permitem ao aluno cancelar somente a própria matrícula ativa e ao professor aprovado pela Direção atualizar seu acesso.
4. Criar sua conta pelo site; no console, em `usuarios/<uid>`, mudar `tipo` para `direcao`.
5. Para cadastrar um docente, a Direção abre **Docentes**, preenche o e-mail de acesso e salva. O site cria o convite; o docente cria a própria conta com esse e-mail, confirma o endereço e recarrega a página para acessar o portal. A Direção pode marcar **Autorizar como Direção** para conceder acesso administrativo completo; desmarcar revoga esse acesso e retorna a conta ao portal de professor. Publique `firestore.rules` para aplicar essa permissão. O cadastro de alunos salva as alterações automaticamente, permite ordenar por matrícula ou nome e formata CPF e telefone durante a edição. Para vincular alunos já cadastrados, em `usuarios/<uid>` definir `tipo: "aluno"` e `alunoId` (número). Recarregar após mudanças de turma ou matrícula.
6. Para permitir que a Direção altere o e-mail de acesso de um aluno já vinculado, instale o Firebase CLI (`npm install -g firebase-tools`), entre (`firebase login`), instale as dependências (`npm --prefix functions install`) e publique a função segura (`firebase deploy --only functions:alterarEmailAluno --project reinovarte`). A implantação de Cloud Functions exige o plano Blaze.
7. Apagar as coleções antigas `dados` e `vinculos`.

**Pendências antes de dados reais:** testar as regras; aviso de privacidade e autorização dos responsáveis (LGPD); servidor para InfinitePay, convites, matrícula online e compra de ingressos.

**Cursos e turmas (portal da Direção):** "Novo curso" cria e já abre o curso. Ordem do formulário: dados principais (nome, descrição, horário, duração em dias/semanas/meses) → **Matérias** (nome, disponibilidade no semestre e horas por aula) → **Modalidades** (opcionais). A atribuição de professores é feita por matéria e semestre dentro de cada turma, com uma exceção individual para alunos vinculados a uma turma no modal de notas. A aba **Turmas** organiza cada turma em uma linha compacta com ações para abrir, editar e excluir; abrir leva a uma tela própria, com alunos editáveis e opções para alterar a turma também por dentro. A seleção de matérias e equipe por semestre fica dentro da janela de configuração. O portal do professor identifica as turmas pela equipe selecionada pela Direção em cada matéria e semestre; lista os alunos ativos dessas turmas e libera apenas as matérias e semestres atribuídos a ele, inclusive atribuições individuais por aluno. Quando uma matéria tem vários docentes, cada um lança sua nota; o boletim do aluno mostra a média das notas enviadas e a Direção pode conferir cada nota e a média. Em "Minha turma", cada aluno pode escolher um nome de exibição e contatos opcionais, que ficam visíveis aos colegas. "Remover curso" apaga o curso com matérias, modalidades, grade, turmas, avisos e matrículas. Se sobrar dado de um curso apagado direto no Firebase, a aba avisa e tem o botão "Limpar agora". Documento vazio ou estragado no Firebase não derruba mais o site: vale como lista vazia.
