/* GestorPro — alternar modo de visualização do painel (2026-12-13)
   Pedido do Felipe: opção de ver o painel como no "modo computador"
   do Chrome (menu lateral fixo + conteúdo ao lado) também no
   aplicativo/celular, ou voltar ao modo celular.
   Só apresentação: alterna classe no <html> + viewport e salva a
   escolha no aparelho (localStorage). Nenhuma lógica de negócio. */
(function () {
  var KEY = 'gpModoVisualizacao';

  function saved() {
    try {
      var m = localStorage.getItem(KEY);
      if (m === 'computador' || m === 'celular') return m;
    } catch (e) {}
    return window.innerWidth <= 900 ? 'computador' : 'celular';
  }

  function apply(modo) {
    var root = document.documentElement;
    root.classList.toggle('gp-modo-pc', modo === 'computador');
    root.classList.toggle('gp-modo-celular', modo !== 'computador');
    // v7: SEM viewport forçado. O WebView do app ignorava width=1024 e o
    // layout desktop cortava à direita. O modo computador agora é um
    // layout compacto na largura real da tela (tema-profissional.css v7).
    var v = document.querySelector('meta[name="viewport"]');
    if (v) v.setAttribute('content', 'width=device-width,initial-scale=1');
    var btn = document.getElementById('gpModoBtn');
    if (btn) {
      btn.textContent = modo === 'computador' ? '📱 Modo celular' : '🖥️ Modo computador';
      btn.title = modo === 'computador'
        ? 'Voltar para a visualização de celular'
        : 'Ver o painel como no computador (menu lateral fixo)';
    }
    if (modo !== 'computador') markHamburger();
  }

  function markHamburger() {
    if (document.getElementById('gpSafeMenuButton')) {
      document.documentElement.classList.add('gp-tem-hamburger');
    }
  }

  function mount() {
    if (document.getElementById('gpModoBtn')) return;
    var top = document.querySelector('.top');
    if (!top) return;
    var btn = document.createElement('button');
    btn.id = 'gpModoBtn';
    btn.type = 'button';
    btn.className = 'secondary';
    btn.onclick = function () {
      var atual = document.documentElement.classList.contains('gp-modo-pc')
        ? 'computador'
        : 'celular';
      var novo = atual === 'computador' ? 'celular' : 'computador';
      try { localStorage.setItem(KEY, novo); } catch (e) {}
      apply(novo);
      window.scrollTo(0, 0);
    };
    var refresh = document.getElementById('refresh');
    if (refresh && refresh.parentNode) {
      refresh.parentNode.insertBefore(btn, refresh);
    } else {
      top.appendChild(btn);
    }
    apply(saved());
  }

  apply(saved());
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
  // O menu hambúrguer (sidebar-menu-safe.js) monta com atraso; quando
  // ele existir, a barra inferior duplicada some no modo celular.
  var tries = 0;
  var iv = setInterval(function () {
    markHamburger();
    if (document.documentElement.classList.contains('gp-tem-hamburger') || ++tries > 20) {
      clearInterval(iv);
    }
  }, 500);
})();
