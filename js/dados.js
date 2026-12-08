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

  cursos: [
    { id: 1, nome: "Interpretação para Teatro", descricao: "Base do trabalho de ator.", docenteId: 1 },
    { id: 2, nome: "Teatro Musical",            descricao: "Canto, dança e cena.",      docenteId: 5 },
    { id: 3, nome: "Cinema e TV",               descricao: "Atuação para câmera.",      docenteId: 8 },
    { id: 4, nome: "Dublagem",                  descricao: "Voz e técnica de estúdio.", docenteId: 9 },
    { id: 5, nome: "Teatro Kids & Teen",        descricao: "Turmas de 8 a 17 anos.",    docenteId: 1 },
  ],

  grade: [
    { id: 1, cursoId: 1, dia: "Segunda", horario: "19:00–21:00", sala: "Sala 1" },
    { id: 2, cursoId: 1, dia: "Quarta",  horario: "19:00–21:00", sala: "Sala 1" },
    { id: 3, cursoId: 2, dia: "Terça",   horario: "18:00–21:00", sala: "Palco" },
    { id: 4, cursoId: 5, dia: "Sábado",  horario: "10:00–12:00", sala: "Sala 2" },
  ],

  alunos: [
    { id: 1, nome: "Aluno Teste",  cursoId: 1, nota: 8.5, faltas: 2 },
    { id: 2, nome: "Ana Souza",    cursoId: 1, nota: 9,   faltas: 0 },
    { id: 3, nome: "Bruno Lima",   cursoId: 1, nota: 7,   faltas: 4 },
    { id: 4, nome: "Carla Mendes", cursoId: 2, nota: 8,   faltas: 1 },
    { id: 5, nome: "Davi Rocha",   cursoId: 5, nota: 9.5, faltas: 0 },
  ],

  avisos: [
    { id: 1, cursoId: 0, data: "2026-12-01", texto: "Recesso de fim de ano de 22/12 a 05/01." },
    { id: 2, cursoId: 1, data: "2026-12-03", texto: "Ensaio aberto na quarta, às 19h." },
  ],

  pagamentos: [
    { id: 1, alunoId: 1, descricao: "Mensalidade nov/2026", valor: 450, vencimento: "2026-11-10", status: "Pago" },
    { id: 2, alunoId: 1, descricao: "Mensalidade dez/2026", valor: 450, vencimento: "2026-12-10", status: "Pendente" },
    { id: 3, alunoId: 2, descricao: "Mensalidade dez/2026", valor: 450, vencimento: "2026-12-10", status: "Pago" },
    { id: 4, alunoId: 4, descricao: "Mensalidade dez/2026", valor: 520, vencimento: "2026-12-10", status: "Pendente" },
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
