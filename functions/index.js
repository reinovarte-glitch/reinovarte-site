const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const logger = require("firebase-functions/logger");
const { HttpsError, onCall } = require("firebase-functions/v2/https");

initializeApp();

const auth = getAuth();
const firestore = getFirestore();

exports.alterarEmailAluno = onCall({ region: "us-central1", cors: true }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Entre como Direção para alterar o e-mail.");
  }

  const diretor = await firestore.doc(`usuarios/${request.auth.uid}`).get();
  if (!diretor.exists || diretor.data().tipo !== "direcao") {
    throw new HttpsError("permission-denied", "Somente a Direção pode alterar o e-mail de acesso.");
  }

  const alunoId = Number(request.data?.alunoId);
  const email = String(request.data?.email || "").trim().toLowerCase();
  if (!Number.isSafeInteger(alunoId) || alunoId <= 0 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpsError("invalid-argument", "Informe um aluno e um e-mail válido.");
  }

  const alunoRef = firestore.doc(`alunos/${alunoId}`);
  const aluno = await alunoRef.get();
  if (!aluno.exists || !aluno.data().uid) {
    throw new HttpsError("failed-precondition", "Este aluno ainda não tem uma conta de acesso vinculada.");
  }

  const uid = aluno.data().uid;
  const usuarioRef = firestore.doc(`usuarios/${uid}`);
  const usuario = await usuarioRef.get();
  if (!usuario.exists || usuario.data().tipo !== "aluno" || Number(usuario.data().alunoId) !== alunoId) {
    throw new HttpsError("failed-precondition", "A conta vinculada não corresponde a este aluno.");
  }

  let conta;
  try {
    conta = await auth.getUser(uid);
  } catch (error) {
    if (error.code === "auth/user-not-found") {
      throw new HttpsError("failed-precondition", "A conta de acesso vinculada não existe mais.");
    }
    logger.error("Falha ao localizar a conta do aluno.", { alunoId, uid, error });
    throw new HttpsError("internal", "Não foi possível localizar a conta de acesso do aluno.");
  }

  if (!conta.email) {
    throw new HttpsError("failed-precondition", "A conta vinculada não possui um e-mail de acesso.");
  }

  const emailAnterior = conta.email;
  const emailVerificadoAnterior = conta.emailVerified;
  const mudouEmail = emailAnterior.toLowerCase() !== email;
  if (mudouEmail) {
    try {
      await auth.updateUser(uid, { email });
    } catch (error) {
      if (error.code === "auth/email-already-exists") {
        throw new HttpsError("already-exists", "Este e-mail já pertence a outra conta.");
      }
      if (error.code === "auth/invalid-email") {
        throw new HttpsError("invalid-argument", "O Firebase recusou este endereço de e-mail.");
      }
      logger.error("Falha ao alterar o e-mail de acesso do aluno.", { alunoId, uid, error });
      throw new HttpsError("internal", "Não foi possível alterar o e-mail da conta de acesso.");
    }
  }

  try {
    await firestore.runTransaction(async (transaction) => {
      const [alunoAtual, usuarioAtual] = await Promise.all([
        transaction.get(alunoRef),
        transaction.get(usuarioRef),
      ]);
      if (!alunoAtual.exists || alunoAtual.data().uid !== uid
        || !usuarioAtual.exists || usuarioAtual.data().tipo !== "aluno"
        || Number(usuarioAtual.data().alunoId) !== alunoId) {
        throw new HttpsError("failed-precondition", "O vínculo da conta mudou durante a alteração.");
      }
      transaction.update(alunoRef, { email });
      transaction.update(usuarioRef, { email });
    });
  } catch (error) {
    if (mudouEmail) {
      try {
        await auth.updateUser(uid, { email: emailAnterior, emailVerified: emailVerificadoAnterior });
      } catch (rollbackError) {
        logger.error("Falha ao reverter a conta após erro ao salvar o e-mail do aluno.", {
          alunoId, uid, error, rollbackError,
        });
        throw new HttpsError("internal", "A alteração ficou incompleta. Peça à Direção para conferir esta conta.");
      }
    }
    throw error;
  }

  return { alunoId, email };
});
