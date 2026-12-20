/**
 * AR24 · API de notificações push · DESLIGADA (v2.28.42)
 * Regra de segurança 4: todos os endpoints têm de verificar o token Firebase no
 * servidor (verifyIdToken) e tirar o tenantId do token, nunca do pedido.
 * Até essa versão existir, o endpoint responde 503 e não lê nem guarda nada.
 */
const ORIGEM = 'https://ricardojnabais.github.io';

export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', ORIGEM);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  return res.status(503).json({ error: 'Notificações push desativadas temporariamente.' });
}
