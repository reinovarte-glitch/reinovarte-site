/* =========================================================
   DADOS TEMPORÁRIOS (substituir pelo MySQL depois)
   Cada lista abaixo equivale a uma tabela do banco. Tudo fica salvo
   no localStorage do navegador.
   ========================================================= */

/* Todas as listas começam VAZIAS (só os logins de teste existem). A Direção cadastra tudo pelo portal.
   Formato de cada registro, para referência:
   docentes   { id, nome, area, foto, rede }
   cursos     { id, nome, descricao, horario, docenteId, temMaterias: "Sim"|"Não", duracaoSemanas }
              docenteId só vale para curso SEM matérias; matérias não têm docente responsável
   planos     { id, cursoId, nome, valor, unidade, materias }   materias = quantas o plano deixa escolher (0 = sem limite)
   materias   { id, cursoId, nome, disponivel: "Sim"|"Não" }
   grade      { id, cursoId, materiaId, dia (0 = domingo ... 6), inicio, fim, sala }   materiaId 0 = curso inteiro
   alunos     { id, nome, email, telefone, nascimento }
   turmas     { id, cursoId, nome }
   matriculas { id, alunoId, cursoId, turmaId (0 = sem turma), planoId, materias: [ids], nota, faltas, inicio, status }
   avisos     { id, cursoId (0 = instituição), data, texto }
   pagamentos { id, alunoId, descricao, valor, vencimento, status: "Rascunho"|"Pendente"|"Pago" }
   salarios   { id, docenteId, descricao, valor, vencimento, status }
   eventos    { id, titulo, sinopse, preco, lugarMarcado: "Sim"|"Não", mapa: { cols, rows, seats: [[coluna, linha], ...] }, foto }
   sessoes    { id, eventoId, data, inicio, fim }
   compras    { id, email, nome, eventoId, sessaoId, quantidade, assentos, valor, presenca: "Pendente"|"Confirmada" }
   transacoes { id, email, data, descricao, forma, valor } */
const DADOS_INICIAIS = {
  usuarios: [
    { email: "visitante@reinovarte.com", senha: "senha1234", tipo: "visitante", nome: "Visitante Teste" },
    { email: "aluno@reinovarte.com",     senha: "senha1234", tipo: "aluno",     nome: "Aluno Teste" },
    { email: "professor@reinovarte.com", senha: "senha1234", tipo: "professor", nome: "Docente 1", docenteId: 1 },
    { email: "direcao@reinovarte.com",   senha: "senha1234", tipo: "direcao",   nome: "Direção" },
  ],
  docentes: [], cursos: [], planos: [], materias: [], grade: [],
  alunos: [], turmas: [], matriculas: [],
  avisos: [], pagamentos: [], salarios: [],
  eventos: [], sessoes: [], compras: [], transacoes: [],
};


/* ===== "Banco de dados" local ===== */
const db = {
  ler(chave) {
    const salvo = localStorage.getItem("reinovarte:" + chave);
    return salvo ? JSON.parse(salvo) : structuredClone(DADOS_INICIAIS[chave]);
  },
  salvar(chave, lista) {
    localStorage.setItem("reinovarte:" + chave, JSON.stringify(lista));
  },
  novoId(lista) {
    return lista.reduce((maior, item) => Math.max(maior, item.id), 0) + 1;
  },
  restaurar() {
    Object.keys(DADOS_INICIAIS).forEach((c) => localStorage.removeItem("reinovarte:" + c));
  },
};


// Quando a estrutura dos dados muda, os dados antigos salvos no navegador são descartados
const VERSAO_DADOS = 6;
if (localStorage.getItem("reinovarte:versao") !== String(VERSAO_DADOS)) {
  db.restaurar();
  localStorage.setItem("reinovarte:versao", VERSAO_DADOS);
}


/* ===== Login temporário ===== */
const auth = {
  entrar(email, senha) {
    const usuario = db.ler("usuarios").find((u) => u.email === email && u.senha === senha);
    if (usuario) localStorage.setItem("reinovarte:sessao", JSON.stringify(usuario));
    return usuario;
  },
  usuario() {
    return JSON.parse(localStorage.getItem("reinovarte:sessao"));
  },
  // Atualiza os dados da conta logada (ex.: visitante que virou aluno)
  atualizar(mudancas) {
    const usuarios = db.ler("usuarios");
    const u = usuarios.find((x) => x.email === this.usuario().email);
    Object.assign(u, mudancas);
    db.salvar("usuarios", usuarios);
    localStorage.setItem("reinovarte:sessao", JSON.stringify(u));
  },
  sair() {
    localStorage.removeItem("reinovarte:sessao");
    location.href = "index.html";
  },
};


/* ===== Formatação ===== */
const formatar = {
  dinheiro: (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
  data: (iso) => new Date(iso + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }),
};
const hoje = new Date().toISOString().slice(0, 10);
const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
