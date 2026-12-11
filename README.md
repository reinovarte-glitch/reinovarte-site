# Teatro-Escola (Re)InovArte

Site estático (HTML + CSS + JS), pronto para o GitHub Pages. Abra o `index.html` direto no navegador para testar.

## Páginas
`index.html` · `ingressos.html` (lista de eventos) · `evento.html?id=N` (sinopse, sessões, assentos e compra)
`matricula.html` · `login.html` · `cadastro.html` · `conta.html` (portais) · `cantina.html` · `portfolio.html`

## Arquivos
- `partials/header.js` e `partials/footer.js`: header e footer GLOBAIS (edite só aqui). Aparecem na hora, sem esperar o banco de dados
- `css/style.css`: todos os estilos (inclui a versão para celular no fim)
- `js/dados.js`: formato de cada lista, "banco" local (localStorage) e login temporário. As listas começam vazias; só os logins de teste existem. Cada lista = uma tabela do futuro MySQL (alunos, turmas, matriculas, pagamentos, eventos, sessoes, grade...)
- `js/componentes.js`: peças reaproveitadas: tabela editável, modal, recorte de foto, pagamento, editor livre de mapas de sala (retângulos arrastáveis, palco dimensionável, cadeiras posicionáveis e encaixe em grade configurável) e grade semanal (com arrastar)
- `js/site.js`: páginas públicas (cursos, carrossel, eventos, compra, matrícula, login, cadastro); a página do evento exibe capa, mapa e fotos de divulgação
- `js/conta.js`: portais (Minha conta, Aluno, Professor, Direção e Cantina), com galeria recolhível de fotos de divulgação na edição de eventos

## Logins de teste (senha: senha1234)
visitante@ / aluno@ / professor@ / direcao@reinovarte.com

## Cantina e InfinitePay (sem Blaze)
A Direção cadastra produtos e concede acesso à equipe na aba **Cantina**. A conta da Cantina vê somente essa área do portal; pode editar o cardápio, acompanhar pedidos, filtrar pagos e pendentes, confirmar dinheiro e remover pedidos. Contas já cadastradas recebem o acesso pelo e-mail, e a revogação restaura o perfil anterior. Links online ainda ativos não podem ser removidos. A página `cantina.html` exige uma conta autenticada, mostra uma lista compacta e permite pedidos para retirada no balcão. O desconto é reconhecido pelo perfil do Firebase e recalculado pelo Worker; o navegador não define preços. Pix e cartão usam o checkout hospedado da InfinitePay e são confirmados pelo servidor via `/payment_check`, nunca pelo navegador ou webhook sozinho.

O site mantém Firebase Auth e Firestore para os dados escolares e o catálogo; as regras permitem leitura pública dos produtos e escrita somente à Direção ou ao perfil Cantina. Um Cloudflare Worker gratuito valida os perfis, calcula preços e descontos, faz o checkout e confirma os pagamentos; D1 armazena os pedidos e os valores registrados no momento da compra. Não é necessário Blaze nem manter um computador ligado. A chave da InfinitePay fica como segredo do Worker, não no site. A InfinitePay não oferece sandbox: Pix ou cartão gera uma cobrança real.

Configuração inicial:
1. Na conta InfinitePay, ative o Checkout Integrado e obtenha a InfiniteTag (handle) e a API Key. Não compartilhe nem coloque a API Key no código.
2. Crie uma conta gratuita na Cloudflare, instale Node.js e autentique o Wrangler com `npx.cmd wrangler login` no PowerShell do Windows. Execute os comandos abaixo na raiz do repositório, onde está `index.html`; neste computador: `Set-Location T:\reinovarte-site`.
3. Crie um banco D1 chamado `reinovarte-cantina` no painel da Cloudflare. Copie o ID do banco para `database_id` em `cloudflare/cantina/wrangler.jsonc`, substituindo o UUID zerado.
4. Ajuste `SITE_URL` nesse arquivo para a URL pública exata do site. A configuração inicial aponta para o GitHub Pages atual.
5. Prepare o banco D1 e publique o Worker:
   - Banco novo: execute `npx.cmd wrangler d1 execute reinovarte-cantina --remote --file=cloudflare/cantina/schema.sql --config cloudflare/cantina/wrangler.jsonc`.
   - Banco existente: não execute `schema.sql` para tentar atualizá-lo. Se ainda usa a antiga restrição do preço de teste, aplique `0002` uma vez com `npx.cmd wrangler d1 execute reinovarte-cantina --remote --file=cloudflare/cantina/migrations/0002-hamburguer-preco-1-centavo.sql --config cloudflare/cantina/wrangler.jsonc`; depois aplique `0003` uma única vez. Se `0002` já foi aplicada, não a repita: execute somente `0003`. Esses comandos preservam pedidos existentes.
   - Comando para aplicar `0003` uma vez: `npx.cmd wrangler d1 execute reinovarte-cantina --remote --file=cloudflare/cantina/migrations/0003-catalogo-descontos.sql --config cloudflare/cantina/wrangler.jsonc`
   - `npx.cmd wrangler deploy --config cloudflare/cantina/wrangler.jsonc`
6. Cadastre os segredos (o Wrangler solicitará os valores no terminal):
   - `npx.cmd wrangler secret put INFINITEPAY_API_KEY --config cloudflare/cantina/wrangler.jsonc`
   - `npx.cmd wrangler secret put INFINITEPAY_HANDLE --config cloudflare/cantina/wrangler.jsonc`
7. Copie a URL `workers.dev` exibida no deploy e cole em `CANTINA_API_URL` no início de `js/firebase.js`; ela inclui o nome do Worker e o subdomínio da conta (`<worker>.<conta>.workers.dev`). Neste projeto, a URL é `https://reinovarte-cantina.reinovarte.workers.dev`; `https://reinovarte.workers.dev` sozinho é apenas o subdomínio da conta. Depois, publique o site normalmente.

A função antiga `alterarEmailAluno`, usada apenas para trocar o e-mail de acesso de um aluno, ainda está em Cloud Functions e continua dependendo do Blaze para ser publicada. Ela não é usada pela Cantina. Antes de aceitar pedidos reais, publique as regras atualizadas do Firestore, aplique a migração D1 apropriada e publique o Worker e o site. Verifique o handle e a API Key da InfinitePay; compras de teste online também são cobranças reais.

## Publicar
Settings → Pages → branch `main`, pasta `/ (root)`.

## Firebase
1. console.firebase.google.com → criar projeto → adicionar app Web → colar o `firebaseConfig` em `js/firebase.js`.
2. Authentication → ativar **E-mail/senha**. Firestore Database → criar.
3. Firestore → Regras → colar `firestore.rules` → Publicar. As regras permitem ao aluno cancelar somente a própria matrícula ativa, ao professor aprovado pela Direção atualizar seu acesso e à equipe Cantina editar somente `produtosCantina`.
4. Criar sua conta pelo site; no console, em `usuarios/<uid>`, mudar `tipo` para `direcao`.
5. Para cadastrar um docente, a Direção abre **Docentes**, preenche o e-mail de acesso e salva. O site cria o convite; o docente cria a própria conta com esse e-mail, confirma o endereço e recarrega a página para acessar o portal. A Direção pode marcar **Autorizar como Direção** para conceder acesso administrativo completo; desmarcar revoga esse acesso e retorna a conta ao portal de professor. Publique `firestore.rules` para aplicar essa permissão. O cadastro de alunos salva as alterações automaticamente, permite ordenar por matrícula ou nome e formata CPF e telefone durante a edição. Para vincular alunos já cadastrados, em `usuarios/<uid>` definir `tipo: "aluno"` e `alunoId` (número). Recarregar após mudanças de turma ou matrícula.
6. Para permitir que a Direção altere o e-mail de acesso de um aluno já vinculado, instale o Firebase CLI (`npm install -g firebase-tools`), entre (`firebase login`), instale as dependências (`npm --prefix functions install`) e publique a função segura (`firebase deploy --only functions:alterarEmailAluno --project reinovarte`). A implantação de Cloud Functions exige o plano Blaze.
7. Apagar as coleções antigas `dados` e `vinculos`.
8. Publique `firestore.rules` após confirmar que a regra de leitura pública de `produtosCantina` está aplicada; as gravações ficam restritas à Direção e à equipe Cantina.

**Pendências antes de dados reais:** validar a implantação da Cantina e o fluxo de pedidos na conta InfinitePay; aviso de privacidade e autorização dos responsáveis (LGPD); servidores para convites, matrícula online e compra de ingressos.

**Cursos e turmas (portal da Direção):** "Novo curso" cria e já abre o curso. Ordem do formulário: dados principais (nome, descrição, horário, duração em dias/semanas/meses) → **Matérias** (nome, disponibilidade no semestre e horas por aula) → **Modalidades** (opcionais). A atribuição de professores é feita por matéria e semestre dentro de cada turma, com uma exceção individual para alunos vinculados a uma turma no modal de notas. A aba **Turmas** organiza cada turma em uma linha compacta com ações para abrir, editar e excluir; abrir leva a uma tela própria, com alunos editáveis e opções para alterar a turma também por dentro. A seleção de matérias e equipe por semestre fica dentro da janela de configuração. O portal do professor identifica as turmas pela equipe selecionada pela Direção em cada matéria e semestre; lista os alunos ativos dessas turmas e libera apenas as matérias e semestres atribuídos a ele, inclusive atribuições individuais por aluno. Quando uma matéria tem vários docentes, cada um lança sua nota; o boletim do aluno mostra a média das notas enviadas e a Direção pode conferir cada nota e a média. Em "Minha turma", cada aluno pode escolher um nome de exibição e contatos opcionais, que ficam visíveis aos colegas. "Remover curso" apaga o curso com matérias, modalidades, grade, turmas, avisos e matrículas. Se sobrar dado de um curso apagado direto no Firebase, a aba avisa e tem o botão "Limpar agora". Documento vazio ou estragado no Firebase não derruba mais o site: vale como lista vazia.
