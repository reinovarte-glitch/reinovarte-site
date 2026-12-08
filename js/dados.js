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

  // Cursos e seus planos (modalidades). "multiplasMaterias" = o curso tem mais de uma matéria (cada uma com seu docente);
  // se for false, o curso inteiro tem um só docente (docenteId). "materias" (nos planos) = quantas matérias o plano permite escolher
  // (0 = escolha livre, sem limite; cursos sem matérias cadastradas não pedem escolha).
  cursos: [
    { id: 1, nome: "Teatro Profissionalizante", descricao: "Formação de ator com registro profissional (DRT).",
      horario: "Segunda a sexta, das 19h às 22h", docenteId: 1, multiplasMaterias: true },
    { id: 2, nome: "Teatro Livre", descricao: "Para iniciantes, pessoas tímidas e profissionais que querem falar melhor em público.",
      horario: "Segunda a sexta, das 14h às 17h", docenteId: 6, multiplasMaterias: true },
    { id: 3, nome: "Formação em Teatro Musical", descricao: "Canto, dança e interpretação para o palco musical.",
      horario: "Sábados, das 10h às 19h", docenteId: 5, multiplasMaterias: false },
    { id: 4, nome: "Formação em Dublagem", descricao: "Técnica de voz e interpretação em estúdio.",
      horario: "Dias e horários a definir", docenteId: 9, multiplasMaterias: false },
    { id: 5, nome: "Cursos Livres de Formação Artística", descricao: "Escolha as áreas que quer estudar.",
      horario: "Conforme a matéria", docenteId: 1, multiplasMaterias: true },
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

  // Matérias que a Direção libera no semestre (disponivel: "Sim" | "Não"). "docenteId" = quem leciona a matéria.
  // "aulas" = aulas restantes. Os dias e horários de cada matéria ficam na grade.
  materias: [
    [1, "Interpretação",              12, "Construção de personagem, ação dramática e presença em cena."],
    [1, "Voz e Dicção",               10, "Respiração, projeção e articulação para falar com clareza no palco."],
    [1, "Expressão Corporal",         10, "Consciência do corpo, movimento e ocupação do espaço cênico."],
    [1, "Improvisação",                8, "Jogos de criação em tempo real para ganhar espontaneidade."],
    [1, "Dramaturgia",                 9, "Leitura e análise de textos teatrais e estrutura da cena."],
    [1, "Interpretação para Câmera",   9, "Atuação para cinema e TV: contenção, olhar e continuidade."],
    [2, "Oratória",                   14, "Fale em público com segurança, voz firme e boa postura."],
    [2, "Expressão Corporal",         12, "Exercícios de corpo para soltar a timidez e ganhar presença."],
    [2, "Jogos Teatrais",             12, "Jogos em grupo que treinam atenção, escuta e confiança."],
    [2, "Leitura Dramática",          10, "Leitura expressiva de textos e cenas, com foco na interpretação."],
    [5, "Legislação Cultural",         6, "Leis de incentivo, editais e direitos de quem trabalha com cultura."],
    [5, "Cenografia",                  8, "Criação de espaços e cenários para a cena."],
    [5, "Figurino",                    8, "Pesquisa e construção de roupas e acessórios de personagem."],
    [5, "Maquiagem",                   8, "Maquiagem artística e de caracterização para o palco."],
    [5, "Canto",                      16, "Técnica vocal, afinação e interpretação de canções."],
    [5, "Dança",                      16, "Ritmo, coordenação e expressão pelo movimento."],
    [5, "TV e Cinema",                10, "Linguagem audiovisual e rotina de set."],
    [5, "História do Teatro",         10, "Da Grécia antiga ao teatro contemporâneo brasileiro."],
    [5, "Improvisação",               12, "Criação espontânea de cenas, em duplas e em grupo."],
  ].map(([cursoId, nome, aulas, descricao], i) => ({ id: i + 1, cursoId, nome, descricao, aulas, disponivel: "Sim", docenteId: [1, 2, 3, 6, 4, 8, 2, 3, 6, 1, 1, 7, 7, 7, 5, 10, 8, 4, 6][i] })),

  matriculas: [],

  // Uma linha por aula. materiaId 0 = o curso todo (cursos sem matérias cadastradas).
  grade: [
    [1, 1, "Segunda", "19:00", "22:00", "Sala 1"],
    [1, 2, "Terça",   "19:00", "22:00", "Sala 1"],
    [1, 3, "Quarta",  "19:00", "22:00", "Sala 1"],
    [1, 4, "Quinta",  "19:00", "22:00", "Sala 1"],
    [1, 5, "Sexta",   "19:00", "20:30", "Sala 1"],
    [1, 6, "Sexta",   "20:30", "22:00", "Sala 1"],
    [2, 7,  "Segunda", "14:00", "17:00", "Sala 2"],
    [2, 8,  "Terça",   "14:00", "17:00", "Sala 2"],
    [2, 9,  "Quarta",  "14:00", "17:00", "Sala 2"],
    [2, 10, "Quinta",  "14:00", "17:00", "Sala 2"],
    [3, 0,  "Sábado",  "10:00", "19:00", "Palco"],
    [5, 11, "Segunda", "10:00", "12:00", "Sala 3"],
    [5, 15, "Segunda", "15:00", "17:00", "Sala 3"],
    [5, 12, "Terça",   "10:00", "12:00", "Sala 3"],
    [5, 19, "Terça",   "15:00", "17:00", "Sala 3"],
    [5, 13, "Quarta",  "10:00", "12:00", "Sala 3"],
    [5, 16, "Quarta",  "15:00", "17:00", "Sala 3"],
    [5, 14, "Quinta",  "10:00", "12:00", "Sala 3"],
    [5, 17, "Sexta",   "15:00", "17:00", "Sala 3"],
    [5, 18, "Sábado",  "10:00", "12:00", "Sala 3"],
  ].map(([cursoId, materiaId, dia, inicio, fim, sala], i) => ({ id: i + 1, cursoId, materiaId, dia, inicio, fim, sala })),

  // Cada linha é uma matrícula numa turma. Um aluno em dois cursos tem duas linhas (mesmo e-mail).
  alunos: [
    { id: 1, email: "aluno@reinovarte.com", nome: "Aluno Teste",  cursoId: 1, materias: [1, 2],      nota: 8.5, faltas: 2 },
    { id: 2, email: "ana@exemplo.com",      nome: "Ana Souza",    cursoId: 1, materias: [1, 3],      nota: 9,   faltas: 0 },
    { id: 3, email: "bruno@exemplo.com",    nome: "Bruno Lima",   cursoId: 1, materias: [2],         nota: 7,   faltas: 4 },
    { id: 4, email: "carla@exemplo.com",    nome: "Carla Mendes", cursoId: 3,                       nota: 8,   faltas: 1 },
    { id: 5, email: "davi@exemplo.com",     nome: "Davi Rocha",   cursoId: 2, materias: [7, 9],      nota: 9.5, faltas: 0 },
    { id: 6, email: "aluno@reinovarte.com", nome: "Aluno Teste",  cursoId: 5, materias: [12, 15, 16], nota: 9,  faltas: 1 },
    { id: 7, email: "elisa@exemplo.com",    nome: "Elisa Prado",  cursoId: 5, materias: [15],        nota: 8.5, faltas: 0 },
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
    { id: 5, alunoId: 6, descricao: "Mensalidade nov/2026", valor: 180, vencimento: "2026-11-10", status: "Pago" },
    { id: 6, alunoId: 6, descricao: "Mensalidade dez/2026", valor: 180, vencimento: "2026-12-10", status: "Pendente" },
  ],

  // salários: pagamentos da instituição aos professores
  salarios: [
    { id: 1, docenteId: 1, descricao: "Salário nov/2026", valor: 3200, vencimento: "2026-11-05", status: "Pago" },
    { id: 2, docenteId: 1, descricao: "Salário dez/2026", valor: 3200, vencimento: "2026-12-05", status: "Pendente" },
    { id: 3, docenteId: 5, descricao: "Salário dez/2026", valor: 2900, vencimento: "2026-12-05", status: "Pago" },
    { id: 4, docenteId: 8, descricao: "Salário dez/2026", valor: 2900, vencimento: "2026-12-05", status: "Pendente" },
  ],

  // Cada evento tem uma ou mais sessões (data + hora de início e de término).
  // lugarMarcado: "Sim" abre o mapa de assentos (fileiras x colunas); "Não" vende por quantidade.
  // Em cada sessão, "ocupados" = lugares já vendidos fora do site (os vendidos aqui entram automaticamente).
  ingressos: [
    { id: 1, titulo: "Espetáculo de teste 1", preco: 40, foto: "img/espetaculo-1.jpg",
      sinopse: "Uma companhia de teatro se prepara para a última apresentação da temporada quando o cenário começa a desaparecer, peça por peça. Entre ensaios, memórias e improvisos, o elenco precisa decidir o que ainda vale ser contado.",
      lugarMarcado: "Sim", fileiras: 8, colunas: 12,
      sessoes: [
        { id: 1, data: "2026-12-12", inicio: "20:00", fim: "22:00", ocupados: ["A3", "A4", "B5", "B6", "B7", "C8", "D2", "D3", "E6", "E7", "E8", "F10", "F11", "G1", "G12", "H5", "H6"] },
        { id: 2, data: "2026-12-13", inicio: "18:00", fim: "20:00", ocupados: ["A1", "A2", "H11"] },
      ] },
    { id: 2, titulo: "Espetáculo de teste 2", preco: 30, foto: "img/espetaculo-2.jpg",
      sinopse: "Mostra de cenas curtas criadas pelos alunos ao longo do semestre, com comédia, drama e muita música ao vivo. Entrada em ordem de chegada, sem lugar marcado.",
      lugarMarcado: "Não", fileiras: 0, colunas: 0,
      sessoes: [{ id: 1, data: "2026-12-19", inicio: "19:00", fim: "21:00", ocupados: [] }] },
    { id: 3, titulo: "Espetáculo de teste 3", preco: 50, foto: "img/espetaculo-3.jpg",
      sinopse: "Um musical sobre quem volta à cidade natal depois de vinte anos. Canto, dança e interpretação em uma montagem intimista, com a plateia a poucos metros do palco.",
      lugarMarcado: "Sim", fileiras: 6, colunas: 10,
      sessoes: [
        { id: 1, data: "2027-01-09", inicio: "18:00", fim: "20:30", ocupados: ["A5", "A6", "B2", "C4", "C5", "C6", "D9", "E1", "F3"] },
        { id: 2, data: "2027-01-10", inicio: "17:00", fim: "19:30", ocupados: [] },
      ] },
  ],

  // compras de ingressos: valem para qualquer tipo de conta (assentos só existe em evento de lugar marcado).
  // sessaoId = a data escolhida; confirmado = a Direção confirmou a vinda da pessoa.
  compras: [
    { id: 1, email: "visitante@reinovarte.com", nome: "Visitante Teste", ingressoId: 0, sessaoId: 0, titulo: "Mostra de outubro", data: "2026-10-20", quantidade: 1, valor: 35, forma: "Pix", confirmado: true },
    { id: 2, email: "visitante@reinovarte.com", nome: "Visitante Teste", ingressoId: 1, sessaoId: 1, titulo: "Espetáculo de teste 1", data: "2026-12-12", quantidade: 2, valor: 80, forma: "Cartão de crédito", assentos: ["D6", "D7"], confirmado: false },
    { id: 3, email: "maria@exemplo.com", nome: "Maria Oliveira", ingressoId: 1, sessaoId: 1, titulo: "Espetáculo de teste 1", data: "2026-12-12", quantidade: 3, valor: 120, forma: "Pix", assentos: ["C3", "C4", "C5"], confirmado: true },
    { id: 4, email: "joao@exemplo.com", nome: "João Pereira", ingressoId: 1, sessaoId: 2, titulo: "Espetáculo de teste 1", data: "2026-12-13", quantidade: 2, valor: 80, forma: "Cartão de débito", assentos: ["E5", "E6"], confirmado: false },
    { id: 5, email: "lucia@exemplo.com", nome: "Lúcia Ferraz", ingressoId: 2, sessaoId: 1, titulo: "Espetáculo de teste 2", data: "2026-12-19", quantidade: 4, valor: 120, forma: "Pix", confirmado: false },
    { id: 6, email: "pedro@exemplo.com", nome: "Pedro Alves", ingressoId: 3, sessaoId: 1, titulo: "Espetáculo de teste 3", data: "2027-01-09", quantidade: 2, valor: 100, forma: "Cartão de crédito", assentos: ["B5", "B6"], confirmado: false },
  ],
};


/* ===== "Banco de dados" local ===== */
const db = {
  ler(chave) {
    const salvo = localStorage.getItem("reinovarte:" + chave);
    return salvo ? JSON.parse(salvo) : structuredClone(DADOS_INICIAIS[chave]);
  },
  salvar(chave, lista) {
    try {
      localStorage.setItem("reinovarte:" + chave, JSON.stringify(lista));
      return true;
    } catch (erro) {
      // Fotos recortadas ocupam espaço no navegador; sem lugar, avisa em vez de perder a alteração em silêncio
      alert("Não foi possível salvar: o armazenamento do navegador está cheio. Use fotos menores ou remova alguma.");
      return false;
    }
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
  sair() {
    localStorage.removeItem("reinovarte:sessao");
    location.href = "index.html";
  },
};


/* ===== Dias da semana (domingo → sábado, mesma ordem do JavaScript) ===== */
const DIAS_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];


/* ===== Formatação ===== */
const formatar = {
  dinheiro: (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
  data: (iso) => new Date(iso + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }),
};


/* ===== Texto sem acento e em minúsculas (para buscas) ===== */
const semAcento = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/* ===== Data de hoje no fuso do navegador (AAAA-MM-DD) ===== */
const hojeLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/* ===== Cursos com várias matérias =====
   Só vale quando a Direção ativou "tem mais de uma matéria" no curso. */
const cursoTemMaterias = (cursoId) => !!db.ler("cursos").find((c) => c.id === Number(cursoId))?.multiplasMaterias;

/* ===== Eventos: sessões (datas), lugares e mapa de assentos ===== */
const eventos = {
  marcado: (ing) => ing.lugarMarcado === "Sim" && ing.fileiras > 0 && ing.colunas > 0,
  capacidade: (ing) => (eventos.marcado(ing) ? ing.fileiras * ing.colunas : null),
  ordenadas: (ing) => [...(ing.sessoes || [])].sort((a, b) => a.data.localeCompare(b.data) || a.inicio.localeCompare(b.inicio)),
  futuras: (ing) => eventos.ordenadas(ing).filter((s) => s.data >= hojeLocal()),
  horario: (s) => (s.fim ? `${s.inicio}–${s.fim}` : s.inicio),
  ordenarLugares: (lista) => [...lista].sort((a, b) => a[0].localeCompare(b[0]) || Number(a.slice(1)) - Number(b.slice(1))),

  // Lugares vendidos de uma sessão: os registrados fora do site + os comprados aqui (menos a compra "ignorar", se houver)
  ocupados(ing, sessaoId, ignorarCompraId = null) {
    const fixos = (ing.sessoes || []).find((s) => s.id === sessaoId)?.ocupados || [];
    const doSite = db.ler("compras")
      .filter((c) => c.ingressoId === ing.id && c.sessaoId === sessaoId && c.id !== ignorarCompraId)
      .flatMap((c) => c.assentos || []);
    return new Set([...fixos, ...doSite]);
  },

  // Mapa de assentos (o mesmo na compra e no portal da Direção)
  mapaHtml(ing, ocupados, selecionados = new Set()) {
    const letras = Array.from({ length: Math.min(ing.fileiras, 26) }, (_, i) => String.fromCharCode(65 + i));
    const metade = Math.floor(ing.colunas / 2); // corredor no meio
    return `
      <div class="mapa-rolagem">
        <div class="mapa" role="group" aria-label="Mapa de assentos">
          <div class="mapa-palco">Palco</div>
          ${letras.map((letra) => `
            <div class="mapa-fileira">
              <span class="mapa-letra" aria-hidden="true">${letra}</span>
              ${Array.from({ length: ing.colunas }, (_, i) => {
                const num = i + 1, codigo = letra + num, ocupado = ocupados.has(codigo), escolhido = selecionados.has(codigo);
                const estado = ocupado ? "ocupado" : escolhido ? "selecionado" : "livre";
                return `<button type="button" class="assento ${estado} ${i === metade ? "apos-corredor" : ""}"
                  data-assento="${codigo}" ${ocupado ? "disabled" : ""} aria-pressed="${escolhido}"
                  aria-label="Fileira ${letra}, poltrona ${num}, ${ocupado ? "ocupada" : escolhido ? "escolhida" : "livre"}">${ocupado ? "×" : num}</button>`;
              }).join("")}
              <span class="mapa-letra" aria-hidden="true">${letra}</span>
            </div>`).join("")}
        </div>
      </div>`;
  },
  legendaHtml: `
    <ul class="mapa-legenda">
      <li><span class="assento livre" aria-hidden="true"></span> Livre</li>
      <li><span class="assento selecionado" aria-hidden="true"></span> Escolhido</li>
      <li><span class="assento ocupado" aria-hidden="true">×</span> Ocupado</li>
    </ul>`,
};
