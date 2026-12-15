/* GestorPro — backup/restauração da sessão salva.
   Roda ANTES dos módulos do Supabase. Se a chave principal da sessão
   sumir (limpeza de storage, signOut local de script antigo, WebView),
   restaura a cópia de reserva para o getSession() encontrar a sessão.
   Sair pelo botão Sair apaga também a reserva. */
(function () {
  var AUTH_KEY = 'sb-jbdjfmvdrwdfnuhqrprc-auth-token';
  var BACKUP_KEY = 'gp_auth_backup_v1';
  var LOGOUT_KEY = 'gp_explicit_logout_at';

  function readBackup() {
    try {
      var raw = localStorage.getItem(BACKUP_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || !data.value) return null;
      var session = JSON.parse(data.value);
      if (!session || !(session.refresh_token || session.access_token)) return null;
      return data;
    } catch (e) { return null; }
  }

  function backup() {
    try {
      var value = localStorage.getItem(AUTH_KEY);
      if (!value) return;
      var session = JSON.parse(value);
      if (!session || !(session.refresh_token || session.access_token)) return;
      localStorage.setItem(BACKUP_KEY, JSON.stringify({ value: value, savedAt: Date.now() }));
    } catch (e) {}
  }

  function restore() {
    try {
      if (localStorage.getItem(AUTH_KEY)) { backup(); return true; }
      var logoutAt = Number(localStorage.getItem(LOGOUT_KEY) || 0);
      var data = readBackup();
      if (!data) return false;
      if (logoutAt && data.savedAt && logoutAt >= data.savedAt) return false;
      localStorage.setItem(AUTH_KEY, data.value);
      return true;
    } catch (e) { return false; }
  }

  function clearAll() {
    try {
      localStorage.removeItem(BACKUP_KEY);
      localStorage.setItem(LOGOUT_KEY, String(Date.now()));
    } catch (e) {}
  }

  window.__gpRestoreSession = restore;
  window.__gpBackupSession = backup;
  window.__gpClearSessionBackup = clearAll;

  restore();
  backup();

  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('#logout,#logoutBtn') : null;
    if (t) clearAll();
  }, true);

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') backup();
  });
  window.addEventListener('pagehide', backup);
  window.addEventListener('storage', function (e) {
    if (e.key === AUTH_KEY && e.newValue) backup();
  });
  setInterval(backup, 5000);
})();
