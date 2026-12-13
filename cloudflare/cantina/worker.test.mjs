import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import worker from "./worker.mjs";

const fetchOriginal = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = fetchOriginal;
});

class FakeD1 {
  orders = new Map();

  prepare(sql) {
    return {
      bind: (...values) => ({
        run: async () => this.run(sql, values),
        first: async () => this.first(sql, values),
        all: async () => this.all(sql, values),
      }),
      all: async () => this.all(sql, []),
    };
  }

  async run(sql, values) {
    if (sql.startsWith("INSERT INTO cantina_orders")) {
      const [id, customerName, observations, quantity, amountCents, discountCents, itemsJson,
        method, status, createdBy, createdAt, paidAt] = values;
      this.orders.set(id, {
        id, customer_name: customerName, observations, quantity, amount_cents: amountCents,
        discount_cents: discountCents, items_json: itemsJson, method, status,
        created_by: createdBy, created_at: createdAt, paid_at: paidAt,
      });
      return { meta: { changes: 1 } };
    }
    if (sql.includes("SET checkout_url")) {
      const [checkoutUrl, expiresAt, id] = values;
      Object.assign(this.orders.get(id), { checkout_url: checkoutUrl, expires_at: expiresAt });
      return { meta: { changes: 1 } };
    }
    if (sql.includes("SET status = 'falha_ao_criar_checkout'")) {
      this.orders.get(values[0]).status = "falha_ao_criar_checkout";
      return { meta: { changes: 1 } };
    }
    if (sql.includes("SET status = 'pago', transaction_nsu")) {
      const [transactionNsu, slug, captureMethod, paidAt, id] = values;
      const order = this.orders.get(id);
      if (order.status !== "aguardando_pagamento") return { meta: { changes: 0 } };
      Object.assign(order, {
        status: "pago", transaction_nsu: transactionNsu, slug,
        capture_method: captureMethod, paid_at: paidAt,
      });
      return { meta: { changes: 1 } };
    }
    if (sql.includes("SET status = 'pago', paid_at = ?, confirmed_by = ?")) {
      const [paidAt, confirmedBy, id] = values;
      const order = this.orders.get(id);
      if (order.status !== "aguardando_pagamento_no_balcao") return { meta: { changes: 0 } };
      Object.assign(order, { status: "pago", paid_at: paidAt, confirmed_by: confirmedBy });
      return { meta: { changes: 1 } };
    }
    if (sql.startsWith("DELETE FROM cantina_orders")) {
      return { meta: { changes: this.orders.delete(values[0]) ? 1 : 0 } };
    }
    throw new Error(`SQL não esperado no teste: ${sql}`);
  }

  async first(sql, values) {
    const order = this.orders.get(values[0]);
    if (!order) return null;
    if (sql.includes("SELECT created_by")) return { created_by: order.created_by };
    if (sql.includes("SELECT status, transaction_nsu")) {
      return { status: order.status, transaction_nsu: order.transaction_nsu };
    }
    if (sql.includes("SELECT method, status, expires_at")) {
      return { method: order.method, status: order.status, expires_at: order.expires_at };
    }
    if (sql.includes("SELECT method, status")) return { method: order.method, status: order.status };
    return { ...order };
  }

  async all() {
    return { results: [...this.orders.values()] };
  }
}

function makeEnv(database = new FakeD1()) {
  return {
    DB: database,
    FIREBASE_PROJECT_ID: "reinovarte",
    SITE_URL: "https://reinovarte-glitch.github.io/reinovarte-site",
    INFINITEPAY_HANDLE: "reinovarte",
    INFINITEPAY_API_KEY: "test-secret",
  };
}

function firebaseToken(uid) {
  const payload = Buffer.from(JSON.stringify({ sub: uid })).toString("base64url");
  return `header.${payload}.signature`;
}

function apiRequest(path, body, token = firebaseToken("direcao-teste"), method = "POST") {
  return new Request(`https://reinovarte-cantina.workers.dev${path}`, {
    method,
    headers: {
      Origin: "https://reinovarte-glitch.github.io",
      ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(method === "POST" ? { body: JSON.stringify(body) } : {}),
  });
}

function produto(id = 1, preco = 10, desconto = 20) {
  return {
    name: `projects/reinovarte/databases/(default)/documents/produtosCantina/${id}`,
    fields: {
      id: { integerValue: String(id) },
      nome: { stringValue: "Hambúrguer" },
      descricao: { stringValue: "Com queijo" },
      preco: { doubleValue: String(preco) },
      descontoAluno: { integerValue: String(desconto) },
    },
  };
}

function mockFirebase(tipo, produtos = [produto()]) {
  return async (input) => {
    const url = String(input);
    if (url.includes("/documents/usuarios/")) {
      return Response.json({ fields: { tipo: { stringValue: tipo } } });
    }
    if (url.includes("/documents/produtosCantina")) return Response.json({ documents: produtos });
    throw new Error(`URL não esperada no teste: ${url}`);
  };
}

test("refuses order creation without an authenticated account", async () => {
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls++;
    throw new Error("Fetch should not run for an unauthenticated request.");
  };
  const env = makeEnv();
  const response = await worker.fetch(apiRequest("/api/cantina/orders", {
    nome: "Teste", itens: [{ produtoId: 1, quantidade: 1 }], observacoes: "", metodo: "online",
  }, ""), env);

  assert.equal(response.status, 401);
  assert.equal(fetchCalls, 0);
  assert.equal(env.DB.orders.size, 0);
});

test("applies student discount on the server and ignores client-supplied prices", async () => {
  globalThis.fetch = mockFirebase("aluno");
  const env = makeEnv();
  const response = await worker.fetch(apiRequest("/api/cantina/orders", {
    nome: "Cliente Teste",
    itens: [{ produtoId: 1, quantidade: 2 }],
    metodo: "dinheiro",
    preco: 0.01,
    totalCentavos: 1,
  }, firebaseToken("aluno-teste")), env);

  const result = await response.json();
  const order = env.DB.orders.get(result.pedidoId);
  assert.equal(response.status, 200);
  assert.equal(order.amount_cents, 1600);
  assert.equal(order.discount_cents, 400);
  assert.equal(order.method, "dinheiro");
  assert.equal(JSON.parse(order.items_json)[0].descontoPercentual, 20);
});

test("charges non-students full price and blocks unknown products", async () => {
  globalThis.fetch = mockFirebase("visitante");
  const env = makeEnv();
  const created = await worker.fetch(apiRequest("/api/cantina/orders", {
    nome: "Visitante", itens: [{ produtoId: 1, quantidade: 1 }], metodo: "dinheiro",
  }), env);
  const order = await created.json();
  assert.equal(env.DB.orders.get(order.pedidoId).amount_cents, 1000);
  assert.equal(env.DB.orders.get(order.pedidoId).discount_cents, 0);

  const refused = await worker.fetch(apiRequest("/api/cantina/orders", {
    nome: "Visitante", itens: [{ produtoId: 99, quantidade: 1 }], metodo: "dinheiro",
  }), env);
  assert.equal(refused.status, 400);
  assert.equal(env.DB.orders.size, 1);
});

test("records a fully discounted product as paid without creating a checkout", async () => {
  let checkoutCalls = 0;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes("/documents/usuarios/")) {
      return Response.json({ fields: { tipo: { stringValue: "aluno" } } });
    }
    if (url.includes("/documents/produtosCantina")) return Response.json({ documents: [produto(1, 5, 100)] });
    if (url.endsWith("/links")) checkoutCalls++;
    throw new Error(`URL não esperada no teste: ${url}`);
  };
  const env = makeEnv();
  const response = await worker.fetch(apiRequest("/api/cantina/orders", {
    nome: "Aluno", itens: [{ produtoId: 1, quantidade: 1 }], metodo: "online",
  }, firebaseToken("aluno-gratuito")), env);
  const result = await response.json();
  const order = env.DB.orders.get(result.pedidoId);

  assert.equal(response.status, 200);
  assert.equal(order.amount_cents, 0);
  assert.equal(order.method, "gratuito");
  assert.equal(order.status, "pago");
  assert.equal(checkoutCalls, 0);
});

test("surfaces the provider's 422 reason when checkout creation is rejected", async () => {
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes("/documents/usuarios/")) {
      return Response.json({ fields: { tipo: { stringValue: "aluno" } } });
    }
    if (url.includes("/documents/produtosCantina")) return Response.json({ documents: [produto()] });
    if (url.endsWith("/links")) {
      return Response.json({ message: "Invalid checkout item." }, { status: 422 });
    }
    throw new Error(`URL não esperada no teste: ${url}`);
  };
  const env = makeEnv();
  const response = await worker.fetch(apiRequest("/api/cantina/orders", {
    nome: "Aluno", itens: [{ produtoId: 1, quantidade: 1 }], metodo: "online",
  }, firebaseToken("aluno-checkout-recusado")), env);
  const resultado = await response.json();

  assert.equal(response.status, 502);
  assert.match(resultado.error, /Invalid checkout item/);
  assert.equal([...env.DB.orders.values()][0].status, "falha_ao_criar_checkout");
});

test("keeps an online order pending until InfinitePay confirms its server-calculated total", async () => {
  const env = makeEnv();
  let paymentCheck = { success: true, paid: true, amount: 900, capture_method: "pix" };
  globalThis.fetch = async (input, options) => {
    const url = String(input);
    if (url.includes("/documents/usuarios/")) {
      return Response.json({ fields: { tipo: { stringValue: "aluno" } } });
    }
    if (url.includes("/documents/produtosCantina")) return Response.json({ documents: [produto(1, 10, 50)] });
    if (url.endsWith("/links")) {
      const linkRequest = JSON.parse(options.body);
      assert.equal(linkRequest.items[0].price, 500);
      return Response.json({ url: "https://checkout.infinitepay.io/teste" });
    }
    if (url.endsWith("/payment_check")) return Response.json(paymentCheck);
    throw new Error(`URL não esperada no teste: ${url}`);
  };
  const createResponse = await worker.fetch(apiRequest("/api/cantina/orders", {
    nome: "Aluno Teste", itens: [{ produtoId: 1, quantidade: 1 }], metodo: "online",
  }, firebaseToken("aluno-online")), env);
  const order = await createResponse.json();
  assert.equal(createResponse.status, 200);
  assert.equal(order.totalCentavos, 500);
  assert.equal(env.DB.orders.get(order.pedidoId).status, "aguardando_pagamento");

  const verify = () => apiRequest("/api/cantina/verify", {
    orderNsu: order.pedidoId,
    transactionNsu: "transacao-teste",
    receiptUrl: "https://checkout.infinitepay.io/recibo-teste",
  }, firebaseToken("aluno-online"));
  const otherAccount = await worker.fetch(apiRequest("/api/cantina/verify", {
    orderNsu: order.pedidoId,
    transactionNsu: "transacao-teste",
    receiptUrl: "https://checkout.infinitepay.io/recibo-teste",
  }, firebaseToken("outro-aluno")), env);
  assert.equal(otherAccount.status, 403);

  let verification = await worker.fetch(verify(), env);
  assert.equal((await verification.json()).pago, false);
  assert.equal(env.DB.orders.get(order.pedidoId).status, "aguardando_pagamento");

  paymentCheck = { ...paymentCheck, amount: 500 };
  verification = await worker.fetch(verify(), env);
  assert.equal((await verification.json()).pago, true);
  assert.equal(env.DB.orders.get(order.pedidoId).status, "pago");
});

test("allows Cantina staff to manage orders but blocks other accounts", async () => {
  const env = makeEnv();
  globalThis.fetch = mockFirebase("visitante");
  const created = await worker.fetch(apiRequest("/api/cantina/orders", {
    nome: "Visitante", itens: [{ produtoId: 1, quantidade: 1 }], metodo: "dinheiro",
  }), env);
  const order = await created.json();

  const denied = await worker.fetch(apiRequest("/api/cantina/admin/orders", undefined, firebaseToken("visitante"), "GET"), env);
  assert.equal(denied.status, 403);

  globalThis.fetch = mockFirebase("cantina");
  const listing = await worker.fetch(apiRequest("/api/cantina/admin/orders", undefined, firebaseToken("cantina-teste"), "GET"), env);
  assert.equal((await listing.json()).pedidos.length, 1);

  const confirmed = await worker.fetch(apiRequest("/api/cantina/cash/confirm", {
    pedidoId: order.pedidoId,
  }, firebaseToken("cantina-teste")), env);
  assert.equal(confirmed.status, 200);
  assert.equal(env.DB.orders.get(order.pedidoId).status, "pago");
  assert.equal(env.DB.orders.get(order.pedidoId).confirmed_by, "cantina-teste");

  const removed = await worker.fetch(apiRequest("/api/cantina/admin/orders/delete", {
    pedidoId: order.pedidoId,
  }, firebaseToken("cantina-teste")), env);
  assert.equal(removed.status, 200);
  assert.equal(env.DB.orders.has(order.pedidoId), false);
});

test("prevents deleting an order while its online checkout remains valid", async () => {
  const env = makeEnv();
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes("/documents/usuarios/")) {
      return Response.json({ fields: { tipo: { stringValue: "cantina" } } });
    }
    if (url.includes("/documents/produtosCantina")) return Response.json({ documents: [produto()] });
    if (url.endsWith("/links")) return Response.json({ url: "https://checkout.infinitepay.io/ativo" });
    throw new Error(`URL não esperada no teste: ${url}`);
  };
  const created = await worker.fetch(apiRequest("/api/cantina/orders", {
    nome: "Cliente", itens: [{ produtoId: 1, quantidade: 1 }], metodo: "online",
  }, firebaseToken("cantina-teste")), env);
  const order = await created.json();
  const removed = await worker.fetch(apiRequest("/api/cantina/admin/orders/delete", {
    pedidoId: order.pedidoId,
  }, firebaseToken("cantina-teste")), env);

  assert.equal(removed.status, 409);
  assert.equal(env.DB.orders.has(order.pedidoId), true);
});

test("adicional acessoCantina libera os pedidos sem mudar o tipo da conta", async (t) => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  globalThis.fetch = async () => Response.json({ fields: { tipo: { stringValue: "professor" }, acessoCantina: { booleanValue: true } } });
  const env = {
    SITE_URL: "https://exemplo.com", FIREBASE_PROJECT_ID: "x",
    DB: { prepare: () => ({ all: async () => ({ results: [] }) }) },
  };
  const token = `a.${Buffer.from(JSON.stringify({ sub: "u1" })).toString("base64url")}.b`;
  const resposta = await worker.fetch(new Request("https://api.exemplo.com/api/cantina/admin/orders", {
    headers: { Authorization: `Bearer ${token}` },
  }), env);
  assert.equal(resposta.status, 200);
});

test("marca pedido como pronto", async (t) => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  globalThis.fetch = async () => Response.json({ fields: { tipo: { stringValue: "cantina" } } });
  const env = {
    SITE_URL: "https://exemplo.com", FIREBASE_PROJECT_ID: "x",
    DB: { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }) }) }) },
  };
  const token = `a.${Buffer.from(JSON.stringify({ sub: "u1" })).toString("base64url")}.b`;
  const resposta = await worker.fetch(new Request("https://api.exemplo.com/api/cantina/admin/orders/ready", {
    method: "POST", headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ pedidoId: "a".repeat(32), pronto: true }),
  }), env);
  assert.equal(resposta.status, 200);
});

test("aluno paga o preço de aluno cadastrado em reais", async (t) => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  globalThis.fetch = async (url) => Response.json(String(url).includes("/produtosCantina")
    ? { documents: [{ fields: { id: { integerValue: "1" }, nome: { stringValue: "Bolo" }, preco: { integerValue: "6" }, precoAluno: { doubleValue: 4.5 } } }] }
    : { fields: { tipo: { stringValue: "aluno" } } });
  const env = {
    SITE_URL: "https://exemplo.com", FIREBASE_PROJECT_ID: "x",
    DB: { prepare: () => ({ bind: () => ({ run: async () => ({}) }) }) },
  };
  const token = `a.${Buffer.from(JSON.stringify({ sub: "u1" })).toString("base64url")}.b`;
  const resposta = await worker.fetch(new Request("https://api.exemplo.com/api/cantina/orders", {
    method: "POST", headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ nome: "Ana", metodo: "dinheiro", itens: [{ produtoId: 1, quantidade: 2 }] }),
  }), env);
  assert.equal((await resposta.json()).totalCentavos, 900);
});

test("massa sem molho e proteína é recusada", async (t) => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  globalThis.fetch = async (url) => Response.json(String(url).includes("/produtosCantina")
    ? { documents: [{ fields: { id: { integerValue: "1" }, nome: { stringValue: "Penne" }, preco: { integerValue: "15" }, etapa: { stringValue: "massa" } } }] }
    : { fields: { tipo: { stringValue: "aluno" } } });
  const token = `a.${Buffer.from(JSON.stringify({ sub: "u1" })).toString("base64url")}.b`;
  const resposta = await worker.fetch(new Request("https://api.exemplo.com/api/cantina/orders", {
    method: "POST", headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ nome: "Ana", metodo: "dinheiro", itens: [{ produtoId: 1, quantidade: 1 }] }),
  }), { SITE_URL: "https://exemplo.com", FIREBASE_PROJECT_ID: "x" });
  assert.equal(resposta.status, 400);
  assert.match((await resposta.json()).error, /macarrão/);
});
