// Backup automático do GestorPro (2026-12-24)
// - Ao abrir o painel logado, se o último backup tiver mais de 24h, salva uma
//   cópia dos dados que o próprio usuário já pode ver (mesma sessão, sem chave
//   nova e sem service_role) no IndexedDB deste aparelho. Mantém as últimas 7.
// - Botão no Dashboard para baixar o backup em JSON e guardar fora do aparelho.
// - Não altera nenhum dado no Supabase: só lê (select).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  TABELAS_BACKUP,
  deveFazerBackup,
  montarBackup,
  chavesParaPodar,
  nomeArquivo,
} from './backup-automatico-logica.mjs?v=20261224.1';

const SUPABASE_URL = 'https://jbdjfmvdrwdfnuhqrprc.supabase.co';
// Chave publicável (publishable): feita para o navegador, igual à dos outros
// módulos do painel. A proteção real é o login + RLS no Supabase.
const SUPABASE_PUBLISHABLE = 'sb_publishable_3ABEFAwN_wzmSu13EyVOwQ_h5Xfmz80';
const CHAVE_ULTIMO = 'gestorpro-backup-ultimo';

function abrirBanco() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('gestorpro-backup', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('copias');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function guardarCopia(backup) {
  const db = await abrirBanco();
  await new Promise((resolve, reject) => {
    const tx = db.transaction('copias', 'readwrite');
    tx.objectStore('copias').put(backup, backup.gerado_em);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  const chaves = await new Promise((resolve, reject) => {
    const req = db.transaction('copias').objectStore('copias').getAllKeys();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const podar = chavesParaPodar(chaves);
  if (podar.length) {
    await new Promise((resolve, reject) => {
      const tx = db.transaction('copias', 'readwrite');
      const store = tx.objectStore('copias');
      podar.forEach((c) => store.delete(c));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }
  db.close();
}

async function ultimaCopia() {
  const db = await abrirBanco();
  const copias = await new Promise((resolve, reject) => {
    const req = db.transaction('copias').objectStore('copias').getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return copias.sort((a, b) => String(a.gerado_em).localeCompare(String(b.gerado_em))).at(-1) || null;
}

async function coletar(sb) {
  const dados = {};
  for (const tabela of TABELAS_BACKUP) {
    try {
      const { data, error } = await sb.from(tabela).select('*').limit(5000);
      dados[tabela] = error ? [] : data || [];
    } catch {
      dados[tabela] = [];
    }
  }
  return dados;
}

function baixar(backup) {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nomeArquivo(backup.gerado_em);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function montarCartao(sb) {
  const dash = document.getElementById('dash');
  if (!dash || document.getElementById('gpBackupCard')) return;
  const card = document.createElement('div');
  card.className = 'panel';
  card.id = 'gpBackupCard';
  card.innerHTML = `
    <h3>💾 Backup automático</h3>
    <p class="muted" id="gpBackupStatus">Verificando…</p>
    <div class="row">
      <button type="button" id="gpBackupAgora">Fazer backup agora</button>
      <button type="button" class="secondary" id="gpBackupBaixar">Baixar último backup</button>
    </div>
    <small class="muted">Cópia diária automática neste aparelho (últimas 7). Baixe de vez em quando e guarde fora do celular. O arquivo tem dados dos clientes: não compartilhe.</small>`;
  dash.appendChild(card);
  const status = card.querySelector('#gpBackupStatus');
  const mostrar = async () => {
    const ultimo = localStorage.getItem(CHAVE_ULTIMO);
    status.textContent = ultimo
      ? `Último backup: ${new Date(ultimo).toLocaleString('pt-BR')}`
      : 'Nenhum backup ainda neste aparelho.';
  };
  card.querySelector('#gpBackupAgora').onclick = async () => {
    status.textContent = 'Fazendo backup…';
    try {
      const backup = montarBackup(await coletar(sb), new Date().toISOString());
      await guardarCopia(backup);
      localStorage.setItem(CHAVE_ULTIMO, backup.gerado_em);
      status.textContent = `Backup feito: ${backup.total_registros} registros.`;
    } catch {
      status.textContent = 'Não consegui fazer o backup agora. Tente de novo.';
    }
  };
  card.querySelector('#gpBackupBaixar').onclick = async () => {
    const copia = await ultimaCopia().catch(() => null);
    if (copia) baixar(copia);
    else status.textContent = 'Nenhum backup salvo ainda. Toque em "Fazer backup agora".';
  };
  mostrar();
}

(async () => {
  try {
    const sb = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return;
    montarCartao(sb);
    if (deveFazerBackup(localStorage.getItem(CHAVE_ULTIMO), Date.now())) {
      const backup = montarBackup(await coletar(sb), new Date().toISOString());
      if (backup.total_registros > 0) {
        await guardarCopia(backup);
        localStorage.setItem(CHAVE_ULTIMO, backup.gerado_em);
        const status = document.getElementById('gpBackupStatus');
        if (status) status.textContent = `Backup automático feito: ${backup.total_registros} registros.`;
      }
    }
  } catch {
    // Backup nunca pode travar o painel.
  }
})();
