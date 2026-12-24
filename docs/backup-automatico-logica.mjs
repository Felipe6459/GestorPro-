// Lógica pura do backup automático do GestorPro (testável sem navegador).
export const TABELAS_BACKUP = [
  'clients',
  'servers',
  'expenses',
  'payments',
  'client_app_accesses',
  'whatsapp_templates',
];
export const INTERVALO_MS = 24 * 60 * 60 * 1000;
export const MAX_COPIAS = 7;

export function deveFazerBackup(ultimoIso, agoraMs) {
  if (!ultimoIso) return true;
  const ultimo = Date.parse(ultimoIso);
  if (Number.isNaN(ultimo)) return true;
  return agoraMs - ultimo >= INTERVALO_MS;
}

export function montarBackup(dadosPorTabela, geradoEmIso) {
  const tabelas = {};
  let total = 0;
  for (const nome of TABELAS_BACKUP) {
    const linhas = Array.isArray(dadosPorTabela?.[nome]) ? dadosPorTabela[nome] : [];
    tabelas[nome] = linhas;
    total += linhas.length;
  }
  return {
    app: 'GestorPro',
    tipo: 'backup-automatico',
    versao: 1,
    gerado_em: geradoEmIso,
    total_registros: total,
    tabelas,
  };
}

export function chavesParaPodar(chaves, max = MAX_COPIAS) {
  const ordenadas = [...chaves].sort();
  return ordenadas.slice(0, Math.max(0, ordenadas.length - max));
}

export function nomeArquivo(geradoEmIso) {
  return `gestorpro-backup-${geradoEmIso.slice(0, 10)}.json`;
}
