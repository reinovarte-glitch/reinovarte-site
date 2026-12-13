const URL_INFINITEPAY = "https://api.checkout.infinitepay.io";
const MAX_BODY_BYTES = 16 * 1024;

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function getAllowedOrigins(env) {
  let siteOrigin;
  try {
    siteOrigin = new URL(env.SITE_URL).origin;
  } catch {
    throw new ApiError(500, "SITE_URL não está configurada corretamente.");
  }
  return new Set([siteOrigin, "http://localhost:5500", "http://127.0.0.1:5500"]);
}

function makeCorsHeaders(request, env) {
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  });
  const origin = request.headers.get("Origin");
  if (origin && getAllowedOrigins(env).has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return headers;
}

function jsonResponse(request, env, data, status = 200) {
  const headers = makeCorsHeaders(request, env);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(data), { status, headers });
}

function parseTokenSubject(token) {
  if (token.length > 8192) throw new ApiError(401, "Sessão inválida.");
  const partes = token.split(".");
  if (partes.length !== 3) throw new ApiError(401, "Sessão inválida.");
  try {
    const base64 = partes[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const bytes = Uint8Array.from(atob(padded), (caractere) => caractere.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof claims.sub !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(claims.sub)) {
      throw new ApiError(401, "Sessão inválida.");
    }
    return claims.sub;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(401, "Sessão inválida.");
  }
}

async function exigirConta(request, env) {
  const bearer = request.headers.get("Authorization") || "";
  const match = /^Bearer ([^\s]+)$/.exec(bearer);
  if (!match) throw new ApiError(401, "Entre na sua conta para continuar.");
  const token = match[1];
  const uid = parseTokenSubject(token);
  let resposta;
  try {
    // O Firestore valida a assinatura do token e as regras limitam a leitura ao próprio perfil.
    resposta = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/usuarios/${encodeURIComponent(uid)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
  } catch (error) {
    console.error("Não foi possível validar a conta no Firestore.", { error });
    throw new ApiError(503, "Não foi possível validar a conta agora. Tente novamente.");
  }
  if (resposta.status === 401 || resposta.status === 403 || resposta.status === 404) {
    throw new ApiError(401, "Entre com uma conta válida para continuar.");
  }
  if (!resposta.ok) {
    console.error("Falha ao consultar o perfil no Firestore.", { status: resposta.status });
    throw new ApiError(503, "Não foi possível validar a conta agora. Tente novamente.");
  }
  const perfil = await resposta.json().catch(() => null);
  const tipo = perfil?.fields?.tipo?.stringValue;
  if (!tipo) throw new ApiError(403, "Sua conta ainda não tem um perfil válido no portal.");
  const acessoCantina = perfil.fields.acessoCantina?.booleanValue === true;
  return { uid, token, tipo, acessoCantina };
}

function exigirEquipeCantina(conta) {
  if (!conta.acessoCantina && !["direcao", "cantina"].includes(conta.tipo)) {
    throw new ApiError(403, "Apenas a equipe da Cantina pode acessar esta área.");
  }
}

function valorFirestore(valor) {
  if (!valor || typeof valor !== "object") return undefined;
  if ("stringValue" in valor) return valor.stringValue;
  if ("integerValue" in valor) return Number(valor.integerValue);
  if ("doubleValue" in valor) return Number(valor.doubleValue);
  if ("booleanValue" in valor) return valor.booleanValue;
  return undefined;
}

async function carregarProdutos(env, token) {
  let resposta;
  try {
    resposta = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/produtosCantina?pageSize=1000`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
  } catch (error) {
    console.error("Não foi possível consultar os produtos da Cantina.", { error });
    throw new ApiError(503, "Não foi possível consultar os produtos agora. Tente novamente.");
  }
  if (!resposta.ok) {
    console.error("Falha ao consultar produtos no Firestore.", { status: resposta.status });
    throw new ApiError(503, "Não foi possível consultar os produtos agora. Tente novamente.");
  }
  const resultado = await resposta.json().catch(() => null);
  if (!resultado || typeof resultado !== "object" || Array.isArray(resultado)) {
    throw new ApiError(503, "A resposta do catálogo da Cantina é inválida.");
  }
  if (resultado.documents === undefined) return [];
  if (!Array.isArray(resultado.documents)) {
    throw new ApiError(503, "A resposta do catálogo da Cantina é inválida.");
  }
  if (resultado.nextPageToken) {
    throw new ApiError(503, "O catálogo da Cantina excedeu o limite de produtos.");
  }
  return resultado.documents.map((documento) => {
    const campos = documento.fields || {};
    const id = Number(valorFirestore(campos.id) ?? documento.name?.split("/").pop());
    const nome = valorFirestore(campos.nome);
    const preco = Number(valorFirestore(campos.preco));
    const descontoAluno = Number(valorFirestore(campos.descontoAluno) ?? 0);
    const descricao = valorFirestore(campos.descricao) ?? "";
    const etapa = valorFirestore(campos.etapa) ?? "";
    const precoAluno = valorFirestore(campos.precoAluno);
    if (precoAluno !== undefined && !(Number.isFinite(Number(precoAluno)) && Number(precoAluno) >= 0)) {
      throw new ApiError(503, "Um produto cadastrado na Cantina está inválido. Avise a Direção.");
    }
    if (!Number.isSafeInteger(id) || id < 1
      || typeof nome !== "string" || nome.trim().length < 2 || nome.length > 100
      || !Number.isFinite(preco) || preco < 0 || (preco === 0 && !["molho", "proteina"].includes(etapa))
      || !Number.isInteger(descontoAluno) || descontoAluno < 0 || descontoAluno > 100
      || typeof descricao !== "string" || descricao.length > 1000) {
      throw new ApiError(503, "Um produto cadastrado na Cantina está inválido. Avise a Direção.");
    }
    const precoCentavos = Math.round(preco * 100);
    if (!Number.isSafeInteger(precoCentavos) || (precoCentavos < 1 && preco !== 0)) {
      throw new ApiError(503, `O produto "${nome}" precisa ter um preço de pelo menos R$ 0,01.`);
    }
    return {
      id,
      nome: nome.trim(),
      descricao: descricao.trim(),
      etapa,
      precoCentavos,
      descontoAluno,
      precoAlunoCentavos: precoAluno === undefined ? undefined : Math.round(Number(precoAluno) * 100),
      ativo: valorFirestore(campos.ativo) !== false && valorFirestore(campos.ativo) !== "Não",
    };
  }).filter((produto) => produto.ativo);
}

async function lerJson(request) {
  const tamanho = Number(request.headers.get("Content-Length") || 0);
  if (tamanho > MAX_BODY_BYTES) throw new ApiError(413, "Pedido muito grande.");
  let texto;
  try {
    texto = await request.text();
  } catch {
    throw new ApiError(400, "Corpo da requisição inválido.");
  }
  if (new TextEncoder().encode(texto).length > MAX_BODY_BYTES) throw new ApiError(413, "Pedido muito grande.");
  try {
    return JSON.parse(texto);
  } catch {
    throw new ApiError(400, "Corpo da requisição inválido.");
  }
}

function validarPedido(dados) {
  if (typeof dados?.nome !== "string"
    || (dados.observacoes !== undefined && typeof dados.observacoes !== "string")
    || !Array.isArray(dados.itens)) {
    throw new ApiError(400, "Confira nome, produtos e forma de pagamento.");
  }
  const nome = dados.nome.trim();
  const observacoes = (dados.observacoes || "").trim();
  const metodo = dados?.metodo;
  const itens = dados.itens;
  const quantidade = itens.reduce((total, item) => total + (Number.isInteger(item?.quantidade) ? item.quantidade : 0), 0);
  if (nome.length < 2 || nome.length > 100 || observacoes.length > 500
    || itens.length < 1 || itens.length > 50 || quantidade < 1 || quantidade > 10
    || itens.some((item) => !Number.isSafeInteger(item?.produtoId) || item.produtoId < 1
      || !Number.isInteger(item?.quantidade) || item.quantidade < 1 || item.quantidade > 10)
    || new Set(itens.map((item) => item.produtoId)).size !== itens.length
    || !["online", "dinheiro"].includes(metodo)) {
    throw new ApiError(400, "Confira nome, produtos e forma de pagamento.");
  }
  return { nome, observacoes, itens, quantidade, metodo };
}

async function consultarInfinitePay(env, dados) {
  if (!env.INFINITEPAY_API_KEY || !env.INFINITEPAY_HANDLE) {
    throw new ApiError(503, "A integração da InfinitePay ainda não está configurada.");
  }
  let resposta;
  try {
    resposta = await fetch(`${URL_INFINITEPAY}/payment_check`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Api-Key": env.INFINITEPAY_API_KEY,
      },
      body: JSON.stringify({
        handle: env.INFINITEPAY_HANDLE.replace(/^\$/, "").trim(),
        ...dados,
      }),
    });
  } catch (error) {
    console.error("Falha de rede ao consultar a InfinitePay.", { error });
    throw new ApiError(502, "Não foi possível consultar a InfinitePay agora.");
  }
  const resultado = await resposta.json().catch(() => null);
  if (!resposta.ok || !resultado) {
    console.error("A InfinitePay recusou a consulta do pagamento.", { status: resposta.status });
    throw new ApiError(502, "Não foi possível consultar a InfinitePay agora.");
  }
  return resultado;
}

async function confirmarOnline(env, orderNsu, transactionNsu, slug) {
  const pedido = await env.DB.prepare(
    "SELECT id, amount_cents, method, status, transaction_nsu FROM cantina_orders WHERE id = ?",
  ).bind(orderNsu).first();
  if (!pedido || pedido.method !== "online") return false;
  if (pedido.status === "pago") {
    if (pedido.transaction_nsu !== transactionNsu) {
      throw new ApiError(409, "O pedido já está associado a outra transação.");
    }
    return true;
  }

  const pagamento = await consultarInfinitePay(env, {
    order_nsu: orderNsu,
    transaction_nsu: transactionNsu,
    slug,
  });
  if (pagamento.success !== true || pagamento.paid !== true
    || Number(pagamento.amount) !== pedido.amount_cents) {
    return false;
  }

  const pagoEm = new Date().toISOString();
  const atualizado = await env.DB.prepare(
    `UPDATE cantina_orders
     SET status = 'pago', transaction_nsu = ?, slug = ?, capture_method = ?, paid_at = ?
     WHERE id = ? AND method = 'online' AND status = 'aguardando_pagamento'`,
  ).bind(transactionNsu, slug, pagamento.capture_method || "", pagoEm, orderNsu).run();
  if (atualizado.meta.changes > 0) return true;

  const estadoAtual = await env.DB.prepare(
    "SELECT status, transaction_nsu FROM cantina_orders WHERE id = ?",
  ).bind(orderNsu).first();
  if (estadoAtual?.status === "pago" && estadoAtual.transaction_nsu === transactionNsu) return true;
  throw new ApiError(409, "O pedido não está aguardando este pagamento.");
}

async function criarPedido(request, env, conta) {
  const dados = validarPedido(await lerJson(request));
  const produtos = await carregarProdutos(env, conta.token);
  const porId = new Map(produtos.map((produto) => [produto.id, produto]));
  const itens = dados.itens.map((item) => {
    const produto = porId.get(item.produtoId);
    if (!produto) throw new ApiError(400, "Um produto do pedido não está mais disponível.");
    const ehAluno = conta.tipo === "aluno";
    const precoUnitarioCentavos = produto.precoCentavos;
    let precoComDescontoCentavos = precoUnitarioCentavos;
    let descontoPercentual = 0;
    if (ehAluno && produto.precoAlunoCentavos === undefined) {
      // produto ainda no formato antigo (desconto em %)
      descontoPercentual = produto.descontoAluno;
      precoComDescontoCentavos = Number(
        (BigInt(precoUnitarioCentavos) * BigInt(100 - descontoPercentual) + 50n) / 100n,
      );
    } else if (ehAluno && produto.precoAlunoCentavos > 0 && produto.precoAlunoCentavos < precoUnitarioCentavos) {
      precoComDescontoCentavos = produto.precoAlunoCentavos;
      descontoPercentual = Math.round((precoUnitarioCentavos - precoComDescontoCentavos) * 100 / precoUnitarioCentavos);
    }
    if (!Number.isSafeInteger(precoComDescontoCentavos * item.quantidade)) {
      throw new ApiError(400, "O valor do pedido excede o limite permitido.");
    }
    return {
      produtoId: produto.id,
      nome: produto.nome,
      quantidade: item.quantidade,
      precoUnitarioCentavos,
      descontoPercentual,
      precoComDescontoCentavos,
      totalCentavos: precoComDescontoCentavos * item.quantidade,
    };
  });
  // cada massa pede pelo menos um molho e uma proteína
  const porEtapa = { massa: 0, molho: 0, proteina: 0 };
  for (const item of dados.itens) {
    const { etapa } = porId.get(item.produtoId);
    if (Object.hasOwn(porEtapa, etapa)) porEtapa[etapa] += item.quantidade;
  }
  const { massa, molho, proteina } = porEtapa;
  if (molho < massa || proteina < massa || (!massa && (molho || proteina))) {
    throw new ApiError(400, "No monte seu macarrão, escolha a massa, o molho e a proteína.");
  }
  const id = crypto.randomUUID().replace(/-/g, "");
  const valorCentavos = itens.reduce((total, item) => total + item.totalCentavos, 0);
  const descontoCentavos = itens.reduce(
    (total, item) => total + (item.precoUnitarioCentavos - item.precoComDescontoCentavos) * item.quantidade,
    0,
  );
  if (!Number.isSafeInteger(valorCentavos) || !Number.isSafeInteger(descontoCentavos)) {
    throw new ApiError(400, "O valor do pedido excede o limite permitido.");
  }
  const gratuito = valorCentavos === 0;
  const metodo = gratuito ? "gratuito" : dados.metodo;
  const status = gratuito ? "pago"
    : dados.metodo === "dinheiro" ? "aguardando_pagamento_no_balcao" : "aguardando_pagamento";
  const criadoEm = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO cantina_orders
      (id, customer_name, observations, quantity, amount_cents, discount_cents, items_json, method, status, created_by, created_at, paid_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    id, dados.nome, dados.observacoes, dados.quantidade, valorCentavos, descontoCentavos,
    JSON.stringify(itens), metodo, status, conta.uid, criadoEm, gratuito ? criadoEm : null,
  ).run();

  if (gratuito) return { pedidoId: id, status, totalCentavos: valorCentavos, descontoCentavos };
  if (dados.metodo === "dinheiro") {
    return { pedidoId: id, status, totalCentavos: valorCentavos, descontoCentavos };
  }
  if (!env.INFINITEPAY_API_KEY || !env.INFINITEPAY_HANDLE) {
    await env.DB.prepare("UPDATE cantina_orders SET status = 'falha_ao_criar_checkout' WHERE id = ?").bind(id).run();
    throw new ApiError(503, "A integração da InfinitePay ainda não está configurada.");
  }

  const validade = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  let resposta;
  try {
    resposta = await fetch(`${URL_INFINITEPAY}/links`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Api-Key": env.INFINITEPAY_API_KEY,
      },
      body: JSON.stringify({
        handle: env.INFINITEPAY_HANDLE.replace(/^\$/, "").trim(),
        items: itens.filter((item) => item.precoComDescontoCentavos > 0).map((item) => ({
          description: item.nome,
          price: item.precoComDescontoCentavos,
          quantity: item.quantidade,
        })),
        order_nsu: id,
        redirect_url: `${env.SITE_URL.replace(/\/+$/, "")}/cantina.html`,
        webhook: { url: `${new URL("/webhook/infinitepay", request.url)}`, events: ["paid"] },
        customer: { name: dados.nome },
        options: {
          require_delivery_address: false,
          single_payment: true,
          valid_until: validade,
          payment_methods_enabled: ["credit_card", "pix"],
        },
      }),
    });
  } catch (error) {
    await env.DB.prepare("UPDATE cantina_orders SET status = 'falha_ao_criar_checkout' WHERE id = ?").bind(id).run();
    console.error("Falha de rede ao criar checkout InfinitePay.", { pedidoId: id, error });
    throw new ApiError(502, "Não foi possível iniciar o pagamento. Tente novamente.");
  }

  const checkout = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    const detalheCheckout = ["error", "message", "detail", "errors"]
      .map((campo) => checkout?.[campo])
      .filter((valor) => valor !== undefined)
      .map((valor) => typeof valor === "string" ? valor : JSON.stringify(valor))
      .join(" | ")
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .slice(0, 300);
    await env.DB.prepare("UPDATE cantina_orders SET status = 'falha_ao_criar_checkout' WHERE id = ?").bind(id).run();
    console.error("A InfinitePay recusou a criação do checkout.", {
      pedidoId: id,
      status: resposta.status,
      detalhe: detalheCheckout || undefined,
    });
    throw new ApiError(502, detalheCheckout
      ? `A InfinitePay recusou o checkout: ${detalheCheckout}`
      : "A InfinitePay não conseguiu gerar o link de pagamento.");
  }

  let checkoutUrl;
  try {
    checkoutUrl = new URL(checkout?.url);
  } catch {
    checkoutUrl = null;
  }
  if (checkoutUrl?.protocol !== "https:"
    || (checkoutUrl.hostname !== "infinitepay.io" && !checkoutUrl.hostname.endsWith(".infinitepay.io"))) {
    await env.DB.prepare("UPDATE cantina_orders SET status = 'falha_ao_criar_checkout' WHERE id = ?").bind(id).run();
    console.error("A InfinitePay retornou um link de checkout inválido.", {
      pedidoId: id,
      status: resposta.status,
      hostname: checkoutUrl?.hostname || null,
    });
    throw new ApiError(502, "A InfinitePay não conseguiu gerar o link de pagamento.");
  }

  await env.DB.prepare(
    "UPDATE cantina_orders SET checkout_url = ?, expires_at = ? WHERE id = ?",
  ).bind(checkoutUrl.toString(), validade, id).run();
  return {
    pedidoId: id, status, totalCentavos: valorCentavos, descontoCentavos,
    checkoutUrl: checkoutUrl.toString(),
  };
}

async function confirmarDinheiro(request, env, uid) {
  const dados = await lerJson(request);
  const pedidoId = typeof dados?.pedidoId === "string" ? dados.pedidoId : "";
  if (!/^[a-f0-9]{32}$/.test(pedidoId)) throw new ApiError(400, "Pedido inválido.");
  const atualizado = await env.DB.prepare(
    `UPDATE cantina_orders
     SET status = 'pago', paid_at = ?, confirmed_by = ?
     WHERE id = ? AND method = 'dinheiro' AND status = 'aguardando_pagamento_no_balcao'`,
  ).bind(new Date().toISOString(), uid, pedidoId).run();
  if (atualizado.meta.changes > 0) return { pedidoId, pago: true };
  const pedido = await env.DB.prepare("SELECT method, status FROM cantina_orders WHERE id = ?").bind(pedidoId).first();
  if (pedido?.method === "dinheiro" && pedido.status === "pago") return { pedidoId, pago: true };
  throw new ApiError(409, "O pedido não está aguardando pagamento em dinheiro.");
}

async function removerPedido(request, env) {
  const dados = await lerJson(request);
  const pedidoId = typeof dados?.pedidoId === "string" ? dados.pedidoId : "";
  if (!/^[a-f0-9]{32}$/.test(pedidoId)) throw new ApiError(400, "Pedido inválido.");
  const pedido = await env.DB.prepare(
    "SELECT method, status, expires_at FROM cantina_orders WHERE id = ?",
  ).bind(pedidoId).first();
  if (!pedido) throw new ApiError(404, "Pedido não encontrado.");

  if (pedido.method === "online" && pedido.status === "aguardando_pagamento") {
    const validade = Date.parse(pedido.expires_at || "");
    if (!Number.isFinite(validade) || validade > Date.now()) {
      throw new ApiError(409, "O pedido ainda tem um link de pagamento ativo e não pode ser removido.");
    }
  }

  await env.DB.prepare("DELETE FROM cantina_orders WHERE id = ?").bind(pedidoId).run();
  return { pedidoId, removido: true };
}

async function marcarPronto(request, env) {
  const dados = await lerJson(request);
  const pedidoId = typeof dados?.pedidoId === "string" ? dados.pedidoId : "";
  if (!/^[a-f0-9]{32}$/.test(pedidoId) || typeof dados.pronto !== "boolean") {
    throw new ApiError(400, "Pedido inválido.");
  }
  // só vai para o preparo o que já foi pago ou será pago no balcão
  const atualizado = await env.DB.prepare(
    `UPDATE cantina_orders SET ready_at = ?
     WHERE id = ? AND status IN ('pago', 'aguardando_pagamento_no_balcao')`,
  ).bind(dados.pronto ? new Date().toISOString() : null, pedidoId).run();
  if (!atualizado.meta.changes) throw new ApiError(409, "Este pedido não pode ser marcado.");
  return { pedidoId, pronto: dados.pronto };
}

async function listarPedidos(env) {
  const resultado = await env.DB.prepare(
    `SELECT id, customer_name, observations, items_json, amount_cents, discount_cents,
            method, status, created_at, paid_at, expires_at, ready_at
     FROM cantina_orders
     ORDER BY created_at DESC LIMIT 500`,
  ).all();
  return (resultado.results || []).map((pedido) => ({
    ...pedido,
    items: JSON.parse(pedido.items_json || "[]"),
  }));
}

async function receberWebhook(request, env) {
  if (request.method !== "POST") throw new ApiError(405, "Método não permitido.");
  const dados = await lerJson(request);
  if (dados?.event && dados.event !== "paid") return new Response("Evento ignorado.", { status: 200 });
  const orderNsu = String(dados?.order_nsu || "");
  const transactionNsu = String(dados?.transaction_nsu || "");
  const slug = String(dados?.invoice_slug || dados?.slug || "");
  if (!/^[a-f0-9]{32}$/.test(orderNsu) || !transactionNsu || transactionNsu.length > 200
    || !slug || slug.length > 200) {
    throw new ApiError(400, "Dados do pagamento incompletos.");
  }
  const pago = await confirmarOnline(env, orderNsu, transactionNsu, slug);
  if (!pago) throw new ApiError(400, "Pagamento ainda não confirmado.");
  return new Response("Pagamento confirmado.", { status: 200 });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/webhook/infinitepay") {
      try {
        return await receberWebhook(request, env);
      } catch (error) {
        console.error("Falha ao processar o webhook da InfinitePay.", { error });
        const status = error instanceof ApiError ? error.status : 500;
        return new Response(error instanceof ApiError ? error.message : "Erro interno.", { status });
      }
    }

    const origin = request.headers.get("Origin");
    const origins = getAllowedOrigins(env);
    if (origin && !origins.has(origin)) {
      return jsonResponse(request, env, { error: "Origem não autorizada." }, 403);
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: makeCorsHeaders(request, env) });
    }
    if (url.pathname === "/health" && request.method === "GET") {
      return jsonResponse(request, env, { status: "ok" });
    }
    if (![
      "/api/cantina/orders",
      "/api/cantina/verify",
      "/api/cantina/cash/confirm",
      "/api/cantina/admin/orders",
      "/api/cantina/admin/orders/delete",
      "/api/cantina/admin/orders/ready",
    ].includes(url.pathname)) {
      return jsonResponse(request, env, { error: "Rota não encontrada." }, 404);
    }
    if (url.pathname === "/api/cantina/admin/orders" && request.method !== "GET") {
      return jsonResponse(request, env, { error: "Método não permitido." }, 405);
    }
    if (url.pathname !== "/api/cantina/admin/orders" && request.method !== "POST") {
      return jsonResponse(request, env, { error: "Método não permitido." }, 405);
    }

    try {
      const conta = await exigirConta(request, env);
      if (url.pathname === "/api/cantina/orders") {
        return jsonResponse(request, env, await criarPedido(request, env, conta));
      }
      if (url.pathname === "/api/cantina/cash/confirm") {
        exigirEquipeCantina(conta);
        return jsonResponse(request, env, await confirmarDinheiro(request, env, conta.uid));
      }
      if (url.pathname === "/api/cantina/admin/orders") {
        exigirEquipeCantina(conta);
        return jsonResponse(request, env, { pedidos: await listarPedidos(env) });
      }
      if (url.pathname === "/api/cantina/admin/orders/ready") {
        exigirEquipeCantina(conta);
        return jsonResponse(request, env, await marcarPronto(request, env));
      }
      if (url.pathname === "/api/cantina/admin/orders/delete") {
        exigirEquipeCantina(conta);
        return jsonResponse(request, env, await removerPedido(request, env));
      }
      const dados = await lerJson(request);
      const orderNsu = String(dados?.orderNsu || "");
      const transactionNsu = String(dados?.transactionNsu || "");
      let slug = String(dados?.slug || "");
      if (!slug && typeof dados?.receiptUrl === "string") {
        try {
          const recibo = new URL(dados.receiptUrl);
          if (recibo.protocol === "https:"
            && (recibo.hostname === "infinitepay.io" || recibo.hostname.endsWith(".infinitepay.io"))) {
            slug = recibo.pathname.split("/").filter(Boolean).pop() || "";
          }
        } catch {
          slug = "";
        }
      }
      if (!/^[a-f0-9]{32}$/.test(orderNsu) || !transactionNsu || transactionNsu.length > 200
        || !slug || slug.length > 200) {
        throw new ApiError(400, "Dados de retorno do pagamento inválidos.");
      }
      const pedido = await env.DB.prepare(
        "SELECT created_by FROM cantina_orders WHERE id = ?",
      ).bind(orderNsu).first();
      if (!pedido || (pedido.created_by !== conta.uid && conta.tipo !== "direcao")) {
        throw new ApiError(403, "Este pedido não pertence à sua conta.");
      }
      const pago = await confirmarOnline(env, orderNsu, transactionNsu, slug);
      return jsonResponse(request, env, { pedidoId: orderNsu, pago });
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 500;
      if (!(error instanceof ApiError)) console.error("Erro na API da Cantina.", { error });
      return jsonResponse(request, env, {
        error: error instanceof ApiError ? error.message : "Erro interno ao processar o pedido.",
      }, status);
    }
  },
};
