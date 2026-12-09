/* =========================================================
   DADOS TEMPORÁRIOS (substituir pelo MySQL depois)
   Cada lista abaixo equivale a uma tabela do banco. Tudo fica salvo
   no localStorage do navegador.
   ========================================================= */

// Mapa de sala em formato de grade: gera uma plateia retangular (fileiras × assentos), centralizada
function mapaRetangular(fileiras, porFileira) {
  const cols = Math.max(24, porFileira + 4), rows = Math.max(14, fileiras + 2);
  const inicio = Math.floor((cols - porFileira) / 2), seats = [];
  for (let r = 0; r < fileiras; r++) for (let c = 0; c < porFileira; c++) seats.push([inicio + c, r]);
  return { cols, rows, seats };
}

const DADOS_INICIAIS = {
  usuarios: [
    { email: "visitante@reinovarte.com", senha: "senha1234", tipo: "visitante", nome: "Visitante Teste" },
    { email: "aluno@reinovarte.com",     senha: "senha1234", tipo: "aluno",     nome: "Aluno Teste" },
    { email: "professor@reinovarte.com", senha: "senha1234", tipo: "professor", nome: "Docente 1", docenteId: 1 },
    { email: "direcao@reinovarte.com",   senha: "senha1234", tipo: "direcao",   nome: "Direção" },
  ],

  docentes: [
    "Interpretação", "Voz", "Corpo", "Dramaturgia", "Musical",
    "Improviso", "Direção", "Cinema e TV", "Dublagem", "Dança",
  ].map((area, i) => ({
    id: i + 1, nome: `Docente ${i + 1}`, area, foto: "img/docente.jpg", rede: "https://instagram.com/",
  })),

  // temMaterias: "Sim" = o aluno escolhe matérias; "Não" = curso único.
  // duracaoSemanas: usada para calcular aulas restantes e previsão de término.
  cursos: [
    { id: 1, nome: "Teatro Profissionalizante", descricao: "Formação de ator com registro profissional (DRT).",
      horario: "Segunda a sexta, das 19h às 22h", docenteId: 1, temMaterias: "Sim", duracaoSemanas: 96 },
    { id: 2, nome: "Teatro Livre", descricao: "Para iniciantes, pessoas tímidas e profissionais que querem falar melhor em público.",
      horario: "Segunda a sexta, das 14h às 17h", docenteId: 6, temMaterias: "Sim", duracaoSemanas: 24 },
    { id: 3, nome: "Formação em Teatro Musical", descricao: "Canto, dança e interpretação para o palco musical.",
      horario: "Sábados, das 10h às 19h", docenteId: 5, temMaterias: "Não", duracaoSemanas: 48 },
    { id: 4, nome: "Formação em Dublagem", descricao: "Técnica de voz e interpretação em estúdio.",
      horario: "Dias e horários a definir", docenteId: 9, temMaterias: "Não", duracaoSemanas: 16 },
    { id: 5, nome: "Cursos Livres de Formação Artística", descricao: "Escolha as áreas que quer estudar.",
      horario: "Conforme a matéria", docenteId: 7, temMaterias: "Sim", duracaoSemanas: 24 },
  ],

  // "materias" = quantas matérias o plano deixa escolher (0 = sem limite)
  planos: [
    { id: 1, cursoId: 1, nome: "1x por semana",   valor: 257,   unidade: "mês",     materias: 1 },
    { id: 2, cursoId: 1, nome: "2x por semana",   valor: 309,   unidade: "mês",     materias: 2 },
    { id: 3, cursoId: 1, nome: "Todos os dias",   valor: 653,   unidade: "mês",     materias: 5 },
    { id: 4, cursoId: 2, nome: "2x por semana",   valor: 169,   unidade: "mês",     materias: 2 },
    { id: 5, cursoId: 2, nome: "3x por semana",   valor: 225,   unidade: "mês",     materias: 3 },
    { id: 6, cursoId: 2, nome: "Todos os dias",   valor: 338,   unidade: "mês",     materias: 5 },
    { id: 7, cursoId: 3, nome: "Mensalidade",     valor: 555.8, unidade: "mês",     materias: 0 },
    { id: 8, cursoId: 4, nome: "Parcelado em 4x", valor: 506,   unidade: "parcela", materias: 0 },
    { id: 9, cursoId: 5, nome: "Escolha livre",   valor: 0,     unidade: "",        materias: 0 },
  ],

  // Matérias de cada curso, com o docente que leciona e se está liberada no semestre
  materias: [
    [1, "Interpretação", 1], [1, "Voz e Dicção", 2], [1, "Expressão Corporal", 3], [1, "Improvisação", 6],
    [1, "Dramaturgia", 4], [1, "Interpretação para Câmera", 8],
    [2, "Oratória", 2], [2, "Expressão Corporal", 3], [2, "Jogos Teatrais", 6], [2, "Leitura Dramática", 4],
    [5, "Legislação Cultural", 7], [5, "Cenografia", 7], [5, "Figurino", 7], [5, "Maquiagem", 7], [5, "Canto", 5],
    [5, "Dança", 10], [5, "TV e Cinema", 8], [5, "História do Teatro", 4], [5, "Improvisação", 6],
  ].map(([cursoId, nome, docenteId], i) => ({ id: i + 1, cursoId, nome, docenteId, disponivel: "Sim" })),

  // Grade: dia 0 = domingo ... 6 = sábado. materiaId 0 = curso inteiro (cursos sem matérias)
  grade: [
    [1, 1, 1, "19:00", "22:00"], [1, 2, 2, "19:00", "22:00"], [1, 3, 3, "19:00", "22:00"], [1, 4, 4, "19:00", "22:00"],
    [1, 5, 5, "19:00", "20:00"], [1, 6, 5, "20:00", "22:00"],
    [2, 7, 1, "14:00", "17:00"], [2, 8, 2, "14:00", "17:00"], [2, 9, 3, "14:00", "17:00"], [2, 10, 4, "14:00", "17:00"], [2, 7, 5, "14:00", "17:00"],
    [3, 0, 6, "10:00", "19:00"],
    [5, 15, 1, "17:00", "19:00"], [5, 12, 2, "17:00", "19:00"], [5, 13, 3, "17:00", "19:00"], [5, 14, 4, "17:00", "19:00"],
    [5, 16, 5, "17:00", "19:00"], [5, 11, 6, "14:00", "16:00"], [5, 17, 6, "16:00", "18:00"], [5, 18, 0, "14:00", "16:00"], [5, 19, 0, "16:00", "18:00"],
  ].map(([cursoId, materiaId, dia, inicio, fim], i) => ({ id: i + 1, cursoId, materiaId, dia, inicio, fim, sala: "Sala " + (cursoId) })),

  // Cadastro de alunos (o "banco" de pessoas: turmas, matrículas e cobranças puxam daqui)
  alunos: [
    { id: 1, nome: "Aluno Teste",  email: "aluno@reinovarte.com", telefone: "(11) 90000-0001", nascimento: "2000-05-10" },
    { id: 2, nome: "Ana Souza",    email: "ana@exemplo.com",      telefone: "(11) 90000-0002", nascimento: "1998-03-22" },
    { id: 3, nome: "Bruno Lima",   email: "bruno@exemplo.com",    telefone: "(11) 90000-0003", nascimento: "1995-11-02" },
    { id: 4, nome: "Carla Mendes", email: "carla@exemplo.com",    telefone: "(11) 90000-0004", nascimento: "2002-07-30" },
    { id: 5, nome: "Davi Rocha",   email: "davi@exemplo.com",     telefone: "(11) 90000-0005", nascimento: "2004-01-15" },
    { id: 6, nome: "Elisa Prado",  email: "elisa@exemplo.com",    telefone: "(11) 90000-0006", nascimento: "1990-09-09" },
  ],

  // Vários grupos (turmas) por curso
  turmas: [
    { id: 1, cursoId: 1, nome: "Turma 2026.2 – Noite" },
    { id: 2, cursoId: 1, nome: "Turma 2026.1 – Noite" },
    { id: 3, cursoId: 2, nome: "Turma Tarde" },
    { id: 4, cursoId: 3, nome: "Turma Musical 2026" },
    { id: 5, cursoId: 4, nome: "Turma Dublagem 1" },
    { id: 6, cursoId: 5, nome: "Turma Livre 2026.2" },
  ],

  // Matrículas = aluno + curso + turma (turmaId 0 = ainda sem turma)
  matriculas: [
    { id: 1, alunoId: 1, cursoId: 1, turmaId: 1, planoId: 2, materias: [1, 4],    nota: 8.5, faltas: 2, inicio: "2026-08-03", status: "Ativa" },
    { id: 2, alunoId: 1, cursoId: 5, turmaId: 6, planoId: 9, materias: [15, 16],  nota: 9,   faltas: 0, inicio: "2026-08-03", status: "Ativa" },
    { id: 3, alunoId: 2, cursoId: 1, turmaId: 2, planoId: 3, materias: [1, 2, 3, 4, 5], nota: 9, faltas: 0, inicio: "2026-02-02", status: "Ativa" },
    { id: 4, alunoId: 3, cursoId: 1, turmaId: 1, planoId: 1, materias: [2],       nota: 7,   faltas: 4, inicio: "2026-08-03", status: "Ativa" },
    { id: 5, alunoId: 4, cursoId: 3, turmaId: 4, planoId: 7, materias: [],        nota: 8,   faltas: 1, inicio: "2026-03-07", status: "Ativa" },
    { id: 6, alunoId: 5, cursoId: 2, turmaId: 3, planoId: 5, materias: [7, 8, 9], nota: 9.5, faltas: 0, inicio: "2026-08-03", status: "Ativa" },
    { id: 7, alunoId: 6, cursoId: 1, turmaId: 0, planoId: 1, materias: [3],       nota: "",  faltas: 0, inicio: "2026-12-01", status: "Ativa" },
  ],

  avisos: [
    { id: 1, cursoId: 0, data: "2026-12-01", texto: "Recesso de fim de ano de 22/12 a 05/01." },
    { id: 2, cursoId: 1, data: "2026-12-03", texto: "Ensaio aberto na quarta, às 19h." },
  ],

  // Cobranças dos alunos. status: "Rascunho" (só a Direção vê) → "Pendente" (enviada ao aluno) → "Pago"
  pagamentos: [
    { id: 1, alunoId: 1, descricao: "Mensalidade nov/2026", valor: 309,   vencimento: "2026-11-10", status: "Pago" },
    { id: 2, alunoId: 1, descricao: "Mensalidade dez/2026", valor: 309,   vencimento: "2026-12-10", status: "Pendente" },
    { id: 3, alunoId: 2, descricao: "Mensalidade dez/2026", valor: 653,   vencimento: "2026-12-10", status: "Pago" },
    { id: 4, alunoId: 4, descricao: "Mensalidade dez/2026", valor: 555.8, vencimento: "2026-12-10", status: "Pendente" },
    { id: 5, alunoId: 3, descricao: "Mensalidade dez/2026", valor: 257,   vencimento: "2026-12-10", status: "Rascunho" },
  ],

  // Salários (instituição → professores)
  salarios: [
    { id: 1, docenteId: 1, descricao: "Salário nov/2026", valor: 3200, vencimento: "2026-11-05", status: "Pago" },
    { id: 2, docenteId: 1, descricao: "Salário dez/2026", valor: 3200, vencimento: "2026-12-05", status: "Pendente" },
    { id: 3, docenteId: 5, descricao: "Salário dez/2026", valor: 2900, vencimento: "2026-12-05", status: "Pago" },
    { id: 4, docenteId: 8, descricao: "Salário dez/2026", valor: 2900, vencimento: "2026-12-05", status: "Pendente" },
  ],

  // Eventos. lugarMarcado "Sim" usa o mapa: { cols, rows, seats: [[coluna, linha], ...] } montado pela Direção
  eventos: [
    { id: 1, titulo: "Espetáculo de teste 1", sinopse: "Uma comédia sobre uma trupe que tenta estrear uma peça na noite em que tudo dá errado.",
      preco: 40, lugarMarcado: "Sim", mapa: mapaRetangular(8, 12), foto: "img/espetaculo-1.jpg" },
    { id: 2, titulo: "Espetáculo de teste 2", sinopse: "Drama intimista sobre duas irmãs que se reencontram depois de vinte anos.",
      preco: 30, lugarMarcado: "Não", mapa: { cols: 24, rows: 14, seats: [] }, foto: "img/espetaculo-2.jpg" },
    { id: 3, titulo: "Mostra de fim de ano", sinopse: "Apresentação das turmas do semestre: cenas curtas, números musicais e improviso.",
      preco: 20, lugarMarcado: "Sim", mapa: mapaRetangular(6, 10), foto: "img/espetaculo-3.jpg" },
  ],
  sessoes: [
    { id: 1, eventoId: 1, data: "2026-12-12", inicio: "20:00", fim: "21:30" },
    { id: 2, eventoId: 1, data: "2026-12-13", inicio: "18:00", fim: "19:30" },
    { id: 3, eventoId: 2, data: "2026-12-19", inicio: "19:00", fim: "20:20" },
    { id: 4, eventoId: 3, data: "2027-01-09", inicio: "18:00", fim: "20:00" },
    { id: 5, eventoId: 2, data: "2026-10-20", inicio: "19:00", fim: "20:20" },
  ],

  // Ingressos comprados (presenca: "Pendente" | "Confirmada")
  compras: [
    { id: 1, email: "visitante@reinovarte.com", nome: "Visitante Teste", eventoId: 2, sessaoId: 5, quantidade: 1, assentos: "", valor: 30, presenca: "Confirmada" },
    { id: 2, email: "visitante@reinovarte.com", nome: "Visitante Teste", eventoId: 1, sessaoId: 1, quantidade: 2, assentos: "C5, C6", valor: 80, presenca: "Pendente" },
    { id: 3, email: "ana@exemplo.com",          nome: "Ana Souza",       eventoId: 1, sessaoId: 1, quantidade: 1, assentos: "A1", valor: 40, presenca: "Pendente" },
  ],

  // Histórico de pagamentos feitos por cada conta (ingressos, mensalidades...)
  transacoes: [
    { id: 1, email: "visitante@reinovarte.com", data: "2026-10-02", descricao: "Ingresso: Espetáculo de teste 2 (1×)", forma: "Pix", valor: 30 },
    { id: 2, email: "visitante@reinovarte.com", data: "2026-12-01", descricao: "Ingresso: Espetáculo de teste 1 (2×, C5, C6)", forma: "Cartão de crédito", valor: 80 },
    { id: 3, email: "aluno@reinovarte.com",     data: "2026-11-09", descricao: "Mensalidade nov/2026", forma: "Pix", valor: 309 },
  ],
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
const VERSAO_DADOS = 5;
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
