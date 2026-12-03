/**
 * Resumo público das contas · v2.26
 *
 * PORQUÊ: por privacidade, as regras do Firestore só deixam cada condómino ler os SEUS
 * recibos e o SEU tenant. Se o portal calcular saldo/receitas/atrasos com o que consegue
 * ler, os números saem errados (ex.: saldo 1459,86 € em vez de 3285,86 €; "1 condómino").
 *
 * COMO: o ADMIN calcula os números com acesso total e grava um resumo AGREGADO (sem nomes
 * de condóminos) em meta/resumoPublico{ANO}. O portal do condómino só lê esse resumo.
 * É republicado sempre que o admin abre o Início ou a Análise, e após registar movimentos.
 */
import * as store from '../store/local-store.js';
import * as analise from './analise.js';
import * as orcamento from './orcamento.js';
import * as emAberto from './em-aberto.js';
import * as quotasLedger from './quotas-ledger.js';

const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];

export function docId(ano) { return `resumoPublico${ano}`; }

/** Calcula e grava o resumo de um ano (só o admin deve chamar). */
export async function publicar(ano = String(new Date().getFullYear())) {
  const a = String(ano);
  const [kpis, despRubricas, orcSumario, orcExecucao, atrasos, tenants] = await Promise.all([
    analise.kpisYTD(a),
    analise.despesasPorRubrica(a),
    orcamento.execucaoSumario(a).catch(() => null),
    orcamento.execucaoPorRubrica(a).catch(() => []),
    emAberto.quotasAtrasoTotal(Number(a)).catch(() => []),
    store.listDocs('tenants'),
  ]);
  const ativos = tenants.filter(t => !t.inativoEm);

  // Quotas do mês corrente pagas (ou de dezembro, para anos passados)
  const hoje = new Date();
  const mesNum = String(hoje.getFullYear()) === a ? hoje.getMonth() + 1 : 12;
  const mref = `${a}-${String(mesNum).padStart(2, '0')}`;
  let pagasMes = 0, comQuota = 0;
  for (const t of ativos) {
    const q = t.rentByYear?.[a] || 0;
    if (!q) continue;
    comQuota++;
    const pago = (await quotasLedger.valorPagoNoMes(t.id, mref)) ?? 0;
    if (pago >= q - 100) pagasMes++;
  }

  const emAtraso = atrasos.length;
  const resumo = {
    id: docId(a),
    ano: a,
    atualizadoEm: new Date().toISOString(),
    saldoBancario_centimos: kpis.saldoBancarioAtual_centimos,
    receitasYTD_centimos: (kpis.recebidoYTD_centimos || 0) + (kpis.outrosRecYTD_centimos || 0),
    despesasYTD_centimos: kpis.despesasYTD_centimos,
    taxaCobranca: kpis.taxaCobrancaYTD,
    condominos: { total: ativos.length, emAtraso, emDia: ativos.length - emAtraso },
    totalEmAtraso_centimos: atrasos.reduce((s, x) => s + (x.totalEmFalta || 0), 0),
    quotasMes: { mes: mref, mesNome: MESES[mesNum - 1], pagas: pagasMes, total: comQuota },
    despesasPorRubrica: despRubricas.map(r => ({ rubricaId: r.rubricaId, nome: r.nome, total_centimos: r.total_centimos ?? r.total ?? 0, pct: r.pct ?? r.percentagem ?? null })),
    orcamento: orcSumario || null,
    execucao: (orcExecucao || []).map(l => ({
      nome: l.nome, orcado_centimos: l.orcado_centimos, realizado_centimos: l.realizado_centimos,
      diferenca_centimos: l.diferenca_centimos, percentagem: l.percentagem, status: l.status,
    })),
  };
  await store.setDoc('meta', JSON.parse(JSON.stringify(resumo, (k, v) => v === undefined ? null : v)));
  return resumo;
}

/** Publica o ano corrente (e o anterior até março, para consulta do exercício fechado). */
export async function publicarAtual() {
  const ano = new Date().getFullYear();
  await publicar(String(ano));
  if (new Date().getMonth() < 3) await publicar(String(ano - 1)).catch(() => {});
}

/** Lê o resumo (portal do condómino). */
export async function ler(ano) {
  return store.getDoc('meta', docId(ano));
}
