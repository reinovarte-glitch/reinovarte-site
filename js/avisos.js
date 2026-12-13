// Pedidos da Cantina ao vivo: consulta a cada 20 s em qualquer página e avisa quando chega pedido novo.
(() => {
  const usuario = auth.usuario();
  const equipe = usuario && (usuario.acessoCantina || usuario.tipo === "cantina");
  if (!usuario || (!equipe && usuario.tipo !== "direcao")) return;

  const VISTOS = "reinovarte:cantina-vistos:" + usuario.email;
  const ATIVOU = "reinovarte:cantina-avisar";
  // a Direção só é avisada se ativar as notificações neste aparelho
  const querAviso = () => equipe || localStorage.getItem(ATIVOU) === "sim";
  let sequencia = 0;

  function tocar() {
    try {
      const som = new AudioContext(), nota = som.createOscillator(), volume = som.createGain();
      nota.frequency.value = 880; volume.gain.value = .15;
      nota.connect(volume).connect(som.destination);
      nota.start(); nota.stop(som.currentTime + .35);
      nota.onended = () => som.close();
    } catch {}
  }

  async function notificar(texto) {
    document.querySelector(".aviso-pedido")?.remove();
    const faixa = document.createElement("a");
    faixa.className = "aviso-pedido";
    faixa.href = "conta.html#dir-cantina";
    faixa.setAttribute("role", "alert");
    faixa.textContent = texto;
    faixa.addEventListener("click", () => faixa.remove());
    document.body.append(faixa);
    tocar();
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const opcoes = { body: texto, icon: "img/icone-192.png", tag: "cantina", renotify: true };
    try {
      const registro = await navigator.serviceWorker?.getRegistration();
      if (registro) await registro.showNotification("Cantina", opcoes);
      else new Notification("Cantina", opcoes);
    } catch (erro) { console.error("Notificação:", erro); }
  }

  function conferirNovos(pedidos) {
    const preparo = pedidos.filter((p) => p.status === "pago" || p.status === "aguardando_pagamento_no_balcao");
    let vistos = null;
    try { vistos = JSON.parse(localStorage.getItem(VISTOS)); } catch {}
    const novos = vistos ? preparo.filter((p) => !vistos.includes(p.id) && !p.ready_at) : [];
    localStorage.setItem(VISTOS, JSON.stringify([...new Set([...preparo.map((p) => p.id), ...(vistos || [])])].slice(0, 600)));
    if (novos.length && querAviso()) {
      notificar(novos.length === 1 ? `Novo pedido de ${novos[0].customer_name}` : `${novos.length} pedidos novos`);
    }
  }

  async function buscar() {
    const minha = ++sequencia;
    try {
      const pedidos = (await db.listarPedidosCantina()).pedidos || [];
      if (minha !== sequencia) return;
      conferirNovos(pedidos);
      window.desenharPedidosCantina?.(pedidos);
    } catch (erro) {
      console.error("Pedidos da Cantina:", erro);
      window.desenharPedidosCantina?.(null, erro);
    }
  }

  async function ativar() {
    const resposta = await Notification.requestPermission();
    if (resposta === "granted") {
      localStorage.setItem(ATIVOU, "sim");
      notificar("Notificações ativadas neste aparelho.");
    }
    return resposta;
  }

  window.cantinaAoVivo = { buscar, ativar };
  buscar();
  setInterval(buscar, 20000);
  // ao voltar para o app, atualiza na hora
  document.addEventListener("visibilitychange", () => { if (!document.hidden) buscar(); });
})();
