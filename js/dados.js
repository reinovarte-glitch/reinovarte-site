/* =========================================================
   DADOS TEMPORÁRIOS (substituir pelo MySQL depois)
   Cada lista abaixo equivale a uma tabela do banco. Tudo fica salvo
   no localStorage do navegador.
   ========================================================= */

/* Todas as listas começam VAZIAS (só os logins de teste existem). A Direção cadastra tudo pelo portal.
   Formato de cada registro, para referência:
   docentes   { id, nome, email, area, foto, rede, ordem, acessoDirecao: "Sim"|"Não" }
   cursos     { id, nome, descricao, horario, duracao, duracaoUnidade: "dia"|"semana"|"mês" }   o curso não tem docente: quem leciona é definido em cada matéria
   planos     { id, cursoId, nome, valor, unidade, parcelas, materias }   parcelas = quantidade se unidade for "parcela"; materias = quantas o plano deixa escolher (0 = sem limite)
   materias   { id, cursoId, nome, disponivel: "Sim"|"Não", docenteIds, docenteId, horasAula }   cadastro legado pode ter docentes por matéria
   grade      { id, cursoId, materiaId, dia (0 = domingo ... 6), inicio, fim, sala }   materiaId 0 = curso inteiro
   alunos     { id, nome, nomeExibicao, email, telefone, nascimento, contato }
   turmas     { id, cursoId, nome, inicio, fim, semestres, equipe }   equipe = professores por matéria e semestre
   matriculas { id, alunoId, cursoId, turmaId (0 = sem turma), planoId, materias: [ids], professoresPorSemestre: { semestre: { materiaId: docenteId } }, boletim[semestre][materiaId]: { nota (média), notasPorDocente: { docenteId: nota }, presenca }, docentesIds (Firebase, equipe da turma + atribuições individuais), inicio, status }
   avisos     { id, cursoId (0 = instituição), data, texto }
   pagamentos { id, alunoId, descricao, valor, vencimento, status: "Rascunho"|"Pendente"|"Pago" }
   salarios   { id, docenteId, descricao, valor, vencimento, status }
   produtosCantina { id, nome, foto, descricao, preco, precoAluno, categoriaId }
   categoriasCantina { id, nome }
   eventos    { id, titulo, sinopse, preco, lugarMarcado: "Sim"|"Não", mapa: { version: 2, width, height, gridStep, snap, areas: [{ id, type: "room"|"stage", x, y, width, height }], seats: [{ id, x, y, size }] }, foto, fotosDivulgacao?: [imagens 16:9, até 3] }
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
  alunos: [], cpfs: [], turmas: [], matriculas: [],
  avisos: [], pagamentos: [], salarios: [],
  eventos: [], sessoes: [], compras: [], transacoes: [], produtosCantina: [], categoriasCantina: [],
};


/* ===== "Banco de dados" local ===== */
const db = {
  // Se o dado salvo estiver vazio ou estragado (ex.: documento apagado pela metade no Firebase),
  // vale a lista vazia em vez de derrubar a página inteira
  ler(chave) {
    const padrao = structuredClone(DADOS_INICIAIS[chave]);
    try {
      const salvo = JSON.parse(localStorage.getItem("reinovarte:" + chave));
      return Array.isArray(salvo) === Array.isArray(padrao) && salvo !== null ? salvo : padrao;
    } catch { return padrao; }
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


/* Número de matrícula (106, 107, ...) para quem ainda não tem */
function numerarAlunos() {
  const lista = db.ler("alunos");
  lista.forEach((a) => { if (/^20\d{6}$/.test(a.numero)) a.numero = ""; }); // formato antigo
  let ultimo = Math.max(105, ...lista.map((a) => Number(a.numero) || 0)); // novas começam em 106
  const semNumero = lista.filter((a) => !a.numero);
  semNumero.forEach((a) => (a.numero = String(++ultimo)));
  if (semNumero.length) db.salvar("alunos", lista);
}


/* Vínculo "Já sou aluno": guarda só um código (hash) de matrícula + CPF + nome, nunca o CPF */
async function codigoVinculo(numero, cpf, nome) {
  const texto = [String(numero).trim(), cpf.replace(/\D/g, ""),
    nome.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/g, " ")].join("|");
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
db.lerVinculo = async (codigo) => JSON.parse(localStorage.getItem("reinovarte:vinculo:" + codigo));
db.salvarVinculo = async (codigo, dados) => localStorage.setItem("reinovarte:vinculo:" + codigo, JSON.stringify(dados));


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

// Campos antigos ainda alimentam a exibição pública do curso, mas não concedem acesso ao portal.
const professoresDaMateria = (m) => m.docenteIds || (m.docenteId ? [m.docenteId] : []);
// Equipe explícita da turma; a atribuição global antiga da matéria não libera acesso ao professor.
const professoresNaTurma = (t, sem, m) => {
  const equipe = t?.equipe?.[sem]?.[m.id];
  const legado = t?.professores?.[sem]?.[m.id];
  const valor = equipe ?? legado ?? [];
  return (Array.isArray(valor) ? valor : [valor]).filter(Boolean);
};
const docentesIndividuaisNaMatricula = (m) => {
  const validos = new Set(db.ler("docentes").map((d) => Number(d.id)));
  return [...new Set(Object.values(m.professoresPorSemestre || {})
    .flatMap((porMateria) => Object.values(porMateria || {}))
    .map(Number).filter((id) => Number.isInteger(id) && id > 0 && validos.has(id)))];
};
const docentesDaTurma = (t, materias) => {
  if (!t) return [];
  const semestres = new Set([...Object.keys(t.professores || {}), ...Object.keys(t.equipe || {})]);
  const validos = new Set(db.ler("docentes").map((d) => Number(d.id)));
  return [...new Set((materias || []).filter((m) => Number(m.cursoId) === Number(t.cursoId))
    .flatMap((m) => [...semestres].flatMap((sem) => professoresNaTurma(t, sem, m)))
    .map(Number).filter((id) => Number.isInteger(id) && id > 0 && validos.has(id)))];
};
const docentesComAcessoNaMatricula = (m, materias = db.ler("materias")) => {
  const turma = db.ler("turmas").find((t) => t.id === m.turmaId);
  return [...new Set([...docentesDaTurma(turma, materias), ...docentesIndividuaisNaMatricula(m)])];
};
const turmaDoDocente = (t, id, materias) => docentesDaTurma(t, materias).includes(Number(id));
