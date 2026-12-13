/* GestorPro — alternar modo de visualização do painel (2026-12-13)
   Pedido do Felipe: ver o painel como no "modo computador" do Chrome
   também no aplicativo/celular, ou voltar ao modo celular.
   v8: no celular, o modo computador usa ESCALA REAL da página inteira
   (zoom calculado para largura de referência de 980px, igual ao
   desktop do Chrome) — tudo reduzido proporcionalmente, sem apertar
   nem cortar. Se o WebView não suportar zoom, cai para o layout
   compacto v7. Também marca o cliente clicado com destaque forte e
   persistente (classe .gp-cliente-selecionado no CSS v8).
   Só apresentação: nenhuma lógica de negócio muda. */
(function () {
  var KEY = 'gpModoVisualizacao';
  var LARGURA_PC = 980; // largura de referência do modo computador

  function saved() {
    try {
      var m = localStorage.getItem(KEY);
      if (m === 'computador' || m === 'celular') return m;
    } catch (e) {}
    return window.innerWidth <= 900 ? 'computador' : 'celular';
  }

  function aplicarZoom(modo) {
    var root = document.documentElement;
    root.style.zoom = '';
    root.classList.remove('gp-pc-zoom');
    if (modo !== 'computador') return;
    var larguraReal = window.innerWidth;
    if (!larguraReal || larguraReal > 900) return; // já é tela larga
    var escala = larguraReal / LARGURA_PC;
    root.style.zoom = String(escala);
    /* Confere se o zoom pegou: com zoom, a largura de layout cresce
       para perto dos 980px. Se não crescer, o WebView ignorou o zoom
       e voltamos ao layout compacto v7 (sem corte). */
    if (window.innerWidth > larguraReal * 1.4) {
      root.classList.add('gp-pc-zoom');
    } else {
      root.style.zoom = '';
    }
  }

  function apply(modo) {
    var root = document.documentElement;
    root.classList.toggle('gp-modo-pc', modo === 'computador');
    root.classList.toggle('gp-modo-celular', modo !== 'computador');
    var v = document.querySelector('meta[name="viewport"]');
    if (v) v.setAttribute('content', 'width=device-width,initial-scale=1');
    aplicarZoom(modo);
    var btn = document.getElementById('gpModoBtn');
    if (btn) {
      btn.textContent = modo === 'computador' ? '📱 Modo celular' : '🖥️ Modo computador';
      btn.title = modo === 'computador'
        ? 'Voltar para a visualização de celular'
        : 'Ver o painel como no computador (página reduzida, igual ao Chrome)';
    }
    if (modo !== 'computador') markHamburger();
  }

  function markHamburger() {
    if (document.getElementById('gpSafeMenuButton')) {
      document.documentElement.classList.add('gp-tem-hamburger');
    }
  }

  function mount() {
    if (!document.getElementById('gpModoBtn')) {
      var top = document.querySelector('.top');
      if (top) {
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
      }
    }
    apply(saved());
    ligarSelecaoCliente();
  }

  /* ===== Cliente selecionado: destaque forte que não se perde =====
     Clicar na linha (nome ou qualquer parte) acende a linha inteira.
     O destaque é reaplicado quando a tabela é redesenhada (busca,
     atualização), guardando o id do cliente clicado. */
  var clienteSelecionadoId = null;

  function pintarSelecao() {
    var rows = document.querySelectorAll('#clientRows tr');
    rows.forEach(function (tr) {
      var btn = tr.querySelector('[data-view-client]');
      var id = btn ? btn.getAttribute('data-view-client') : null;
      tr.classList.toggle(
        'gp-cliente-selecionado',
        !!clienteSelecionadoId && id === clienteSelecionadoId
      );
    });
  }

  function ligarSelecaoCliente() {
    var tbody = document.getElementById('clientRows');
    if (!tbody || tbody.dataset.gpSelecaoLigada) return;
    tbody.dataset.gpSelecaoLigada = '1';
    tbody.addEventListener('click', function (e) {
      var tr = e.target.closest('tr');
      if (!tr) return;
      var btn = tr.querySelector('[data-view-client]');
      if (!btn) return;
      clienteSelecionadoId = btn.getAttribute('data-view-client');
      pintarSelecao();
    });
    /* A tabela é redesenhada ao buscar/atualizar: reaplica o destaque. */
    new MutationObserver(pintarSelecao).observe(tbody, { childList: true });
  }

  apply(saved());
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
  /* Girar o celular muda a largura: recalcula a escala. */
  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { apply(saved()); }, 250);
  });
  // O menu hambúrguer (sidebar-menu-safe.js) monta com atraso; quando
  // ele existir, a barra inferior duplicada some no modo celular.
  var tries = 0;
  var iv = setInterval(function () {
    markHamburger();
    ligarSelecaoCliente();
    if (document.documentElement.classList.contains('gp-tem-hamburger') || ++tries > 20) {
      clearInterval(iv);
    }
  }, 500);
})();
