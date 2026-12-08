/* =========================================================
   DADOS TEMPORÁRIOS (substituir pelo MySQL depois)
   Tudo fica salvo no localStorage do navegador, então o que a
   Direção altera aparece no site inteiro (ingressos, cursos, docentes).
   ========================================================= */

const DADOS_INICIAIS = {
  usuarios: [
    { email: "visitante@reinovarte.com", senha: "senha1234", tipo: "visitante", nome: "Visitante Teste" },
    { email: "aluno@reinovarte.com",     senha: "senha1234", tipo: "aluno",     nome: "Aluno Teste",     alunoId: 1 },
    { email: "professor@reinovarte.com", senha: "senha1234", tipo: "professor", nome: "Docente 1",       docenteId: 1 },
    { email: "direcao@reinovarte.com",   senha: "senha1234", tipo: "direcao",   nome: "Direção" },
  ],

  docentes: [
    "Interpretação", "Voz", "Corpo", "Dramaturgia", "Musical",
    "Improviso", "Direção", "Cinema e TV", "Dublagem", "Dança",
  ].map((area, i) => ({
    id: i + 1, nome: `Docente ${i + 1}`, area, foto: "img/docente.jpg", rede: "https://instagram.com/",
  })),

  // Cursos e seus planos (modalidades). "materias" = quantas matérias o plano permite escolher
  // (0 = escolha livre, sem limite; cursos sem matérias cadastradas não pedem escolha).
  cursos: [
    { id: 1, nome: "Teatro Profissionalizante", descricao: "Formação de ator com registro profissional (DRT).",
      horario: "Segunda a sexta, das 19h às 22h", docenteId: 1 },
    { id: 2, nome: "Teatro Livre", descricao: "Para iniciantes, pessoas tímidas e profissionais que querem falar melhor em público.",
      horario: "Segunda a sexta, das 14h às 17h", docenteId: 6 },
    { id: 3, nome: "Formação em Teatro Musical", descricao: "Canto, dança e interpretação para o palco musical.",
      horario: "Sábados, das 10h às 19h", docenteId: 5 },
    { id: 4, nome: "Formação em Dublagem", descricao: "Técnica de voz e interpretação em estúdio.",
      horario: "Dias e horários a definir", docenteId: 9 },
    { id: 5, nome: "Cursos Livres de Formação Artística", descricao: "Escolha as áreas que quer estudar.",
      horario: "Conforme a matéria", docenteId: 7 },
  ],

  planos: [
    { id: 1, cursoId: 1, nome: "1x por semana",     valor: 257,   unidade: "mês",     materias: 1 },
    { id: 2, cursoId: 1, nome: "2x por semana",     valor: 309,   unidade: "mês",     materias: 2 },
    { id: 3, cursoId: 1, nome: "Todos os dias",     valor: 653,   unidade: "mês",     materias: 5 },
    { id: 4, cursoId: 2, nome: "2x por semana",     valor: 169,   unidade: "mês",     materias: 2 },
    { id: 5, cursoId: 2, nome: "3x por semana",     valor: 225,   unidade: "mês",     materias: 3 },
    { id: 6, cursoId: 2, nome: "Todos os dias",     valor: 338,   unidade: "mês",     materias: 5 },
    { id: 7, cursoId: 3, nome: "Mensalidade",       valor: 555.8, unidade: "mês",     materias: 0 },
    { id: 8, cursoId: 4, nome: "Parcelado em 4x",   valor: 506,   unidade: "parcela", materias: 0 },
    { id: 9, cursoId: 5, nome: "Escolha livre",     valor: 0,     unidade: "",        materias: 0 },
  ],

  // Matérias que a Direção libera no semestre (disponivel: "Sim" | "Não")
  materias: [
    ...["Interpretação", "Voz e Dicção", "Expressão Corporal", "Improvisação", "Dramaturgia", "Interpretação para Câmera"]
      .map((nome) => ({ cursoId: 1, nome })),
    ...["Oratória", "Expressão Corporal", "Jogos Teatrais", "Leitura Dramática"]
      .map((nome) => ({ cursoId: 2, nome })),
    ...["Legislação Cultural", "Cenografia", "Figurino", "Maquiagem", "Canto", "Dança", "TV e Cinema", "História do Teatro", "Improvisação"]
      .map((nome) => ({ cursoId: 5, nome })),
  ].map((m, i) => ({ id: i + 1, disponivel: "Sim", ...m })),

  matriculas: [],

  grade: [
    { id: 1, cursoId: 1, dia: "Segunda a sexta", horario: "19:00–22:00", sala: "Sala 1" },
    { id: 2, cursoId: 2, dia: "Segunda a sexta", horario: "14:00–17:00", sala: "Sala 2" },
    { id: 3, cursoId: 3, dia: "Sábado",          horario: "10:00–19:00", sala: "Palco" },
  ],

  alunos: [
    { id: 1, nome: "Aluno Teste",  cursoId: 1, nota: 8.5, faltas: 2 },
    { id: 2, nome: "Ana Souza",    cursoId: 1, nota: 9,   faltas: 0 },
    { id: 3, nome: "Bruno Lima",   cursoId: 1, nota: 7,   faltas: 4 },
    { id: 4, nome: "Carla Mendes", cursoId: 3, nota: 8,   faltas: 1 },
    { id: 5, nome: "Davi Rocha",   cursoId: 2, nota: 9.5, faltas: 0 },
  ],

  avisos: [
    { id: 1, cursoId: 0, data: "2026-12-01", texto: "Recesso de fim de ano de 22/12 a 05/01." },
    { id: 2, cursoId: 1, data: "2026-12-03", texto: "Ensaio aberto na quarta, às 19h." },
  ],

  pagamentos: [
    { id: 1, alunoId: 1, descricao: "Mensalidade nov/2026", valor: 309, vencimento: "2026-11-10", status: "Pago" },
    { id: 2, alunoId: 1, descricao: "Mensalidade dez/2026", valor: 309, vencimento: "2026-12-10", status: "Pendente" },
    { id: 3, alunoId: 2, descricao: "Mensalidade dez/2026", valor: 309, vencimento: "2026-12-10", status: "Pago" },
    { id: 4, alunoId: 4, descricao: "Mensalidade dez/2026", valor: 555.8, vencimento: "2026-12-10", status: "Pendente" },
  ],

  // salários: pagamentos da instituição aos professores
  salarios: [
    { id: 1, docenteId: 1, descricao: "Salário nov/2026", valor: 3200, vencimento: "2026-11-05", status: "Pago" },
    { id: 2, docenteId: 1, descricao: "Salário dez/2026", valor: 3200, vencimento: "2026-12-05", status: "Pendente" },
    { id: 3, docenteId: 5, descricao: "Salário dez/2026", valor: 2900, vencimento: "2026-12-05", status: "Pago" },
    { id: 4, docenteId: 8, descricao: "Salário dez/2026", valor: 2900, vencimento: "2026-12-05", status: "Pendente" },
  ],

  ingressos: [
    { id: 1, titulo: "Espetáculo de teste 1", data: "2026-12-12", hora: "20:00", preco: 40, foto: "img/espetaculo-1.jpg" },
    { id: 2, titulo: "Espetáculo de teste 2", data: "2026-12-19", hora: "19:00", preco: 30, foto: "img/espetaculo-2.jpg" },
    { id: 3, titulo: "Espetáculo de teste 3", data: "2027-01-09", hora: "18:00", preco: 50, foto: "img/espetaculo-3.jpg" },
  ],

  // compras de ingressos: valem para qualquer tipo de conta
  compras: [
    { id: 1, email: "visitante@reinovarte.com", titulo: "Mostra de outubro", data: "2026-10-20", quantidade: 1, valor: 35 },
    { id: 2, email: "visitante@reinovarte.com", titulo: "Espetáculo de teste 1", data: "2026-12-12", quantidade: 2, valor: 80 },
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
const VERSAO_DADOS = 3;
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
