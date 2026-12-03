/**
 * Migrações de dados pontuais · v2.21
 *
 * Correm UMA vez, quando um administrador abre o Início. Cada uma fica registada em
 * meta.config.migracoes[<id>] (quando, quem, resultado) e nunca volta a correr.
 * Todas usam funções já existentes e testadas, e guardam histórico nos documentos.
 */
import * as store from '../store/local-store.js';
import * as rubricas from './rubricas.js';

/** 'Intervenções Condomínio' → 'intervencoescondominio' */
function norm(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

const MIGRACOES = [
  {
    id: 'v2.21-intervencoes-para-obras',
    descricao: 'Despesas de "Intervenções Condomínio" passam para "Obras / Intervenções" (rúbrica orçamentada)',
    async correr(operador) {
      const todas = await store.listDocs('rubricas');
      const origem = todas.find(r => norm(r.nome) === 'intervencoescondominio');
      const destino = todas.find(r => norm(r.nome) === 'obrasintervencoes');
      if (!origem || !destino) return { aplicada: false, motivo: 'rúbricas não encontradas' };
      if (destino.terminadaEm) {           // garantir que o destino está ativo
        destino.terminadaEm = null; destino.terminadaPor = null;
        await store.setDoc('rubricas', destino);
      }
      const r = await rubricas.moverDespesas(origem.id, destino.id, operador || 'migração v2.21', { desativarOrigem: true });
      return {
        aplicada: r.nTotal > 0, n: r.n, nTotal: r.nTotal, total_centimos: r.total_centimos,
        origem: origem.nome, destino: destino.nome,
      };
    },
  },
];

/**
 * Corre as migrações pendentes. Devolve as que aplicaram alterações (para avisar o utilizador).
 * Nunca lança erro para fora: uma falha fica registada e volta a tentar na próxima abertura.
 */
export async function correrPendentes(operador) {
  const aplicadas = [];
  for (const m of MIGRACOES) {
    try {
      const cfg = await store.getDoc('meta', 'config');
      if (!cfg || cfg.migracoes?.[m.id]?.estado === 'ok') continue;
      const res = await m.correr(operador);
      const c = await store.getDoc('meta', 'config');   // ler fresco antes de gravar
      c.migracoes = c.migracoes || {};
      c.migracoes[m.id] = {
        estado: 'ok', em: new Date().toISOString(), por: operador || null,
        descricao: m.descricao, resultado: JSON.parse(JSON.stringify(res)),
      };
      await store.setDoc('meta', c);
      if (res.aplicada) aplicadas.push({ ...res, descricao: m.descricao });
    } catch (e) {
      console.warn(`[migracoes] ${m.id} falhou:`, e);
    }
  }
  return aplicadas;
}
