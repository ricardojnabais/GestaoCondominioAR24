# API de notificações push (Vercel) · desligada

Todos os endpoints respondem **503** desde a v2.28.42.

Para voltar a ligar, cada endpoint tem de cumprir a regra de segurança 4:
- verificar o token Firebase no servidor (`firebase-admin` · `verifyIdToken`);
- admin: claim `admin == true` (ou `x-api-key` em variável de ambiente);
- condómino: o `tenantId` vem do token, nunca do corpo do pedido;
- CORS só para `https://ricardojnabais.github.io`;
- validar e limitar o tamanho dos inputs.

Chaves (VAPID privada, `ADMIN_API_KEY`, chave de serviço) só em variáveis de ambiente da Vercel.
