/* GestorPro — alternar modo de visualização do painel (2026-12-13)
   Pedido do Felipe: ver o painel como no "modo computador" do Chrome
   também no aplicativo/celular, ou voltar ao modo celular.
   v9 (3ª correção): o WebView do app ignora meta viewport width=1024
   E zoom CSS (v8 caiu no fallback compacto, texto grande e tabela
   cortada). Agora a escala é REAL via transform: scale() — o conteúdo
   é montado numa largura desktop de 980px dentro de um contêiner com
   rolagem própria e reduzido proporcionalmente até caber na tela,
   igual ao Chrome. A sidebar (.tabs) fica fora do palco, fixa e
   escalada à parte, para não rolar junto. Modais/toasts que os outros
   scripts penduram no <body> continuam fora do palco (tamanho normal,
   utilizáveis). v10: menu lateral recolhível pelos 3 tracinhos —
   recolhido, a sidebar some e o palco encolhe de 980 para 722px
   (980 - 258 da sidebar), então a escala cresce e o conteúdo
   estica ocupando a tela toda. Também marca o cliente clicado com destaque forte e
   persistente (classe .gp-cliente-selecionado no CSS).
   Só apresentação: nenhuma lógica de negócio muda. */
(function () {
  var KEY = 'gpModoVisualizacao2';
  var KEY_MENU = 'gpMenuRecolhido';
  var LARGURA_PC = 980; // largura de referência do modo computador
  var LARGURA_PC_SEM_MENU = 722; // 980 - 258 (sidebar): conteúdo estica
  var escalaAtual = 1;
  var larguraAnterior = window.innerWidth;
  var ro = null;

  function saved() {
    try {
      var m = localStorage.getItem(KEY);
      if (m === 'computador' || m === 'celular') return m;
    } catch (e) {}
    return 'celular';
  }

  function menuRecolhido() {
    try { return localStorage.getItem(KEY_MENU) === '1'; } catch (e) { return false; }
  }

  function larguraPalco() {
    return menuRecolhido() ? LARGURA_PC_SEM_MENU : LARGURA_PC;
  }

  function palco() { return document.getElementById('gpPcScroll'); }

  function ajustarAltura() {
    var stage = document.getElementById('gpPcStage');
    var spacer = document.getElementById('gpPcSpacer');
    if (!stage || !spacer) return;
    /* A altura visual do conteúdo escalado define até onde rola. */
    spacer.style.height = Math.ceil(stage.scrollHeight * escalaAtual) + 'px';
  }

  function montarPalco() {
    var wrap = document.querySelector('.wrap');
    if (!wrap || palco()) return;
    var scroll = document.createElement('div');
    scroll.id = 'gpPcScroll';
    var spacer = document.createElement('div');
    spacer.id = 'gpPcSpacer';
    var stage = document.createElement('div');
    stage.id = 'gpPcStage';
    spacer.appendChild(stage);
    scroll.appendChild(spacer);
    /* Sidebar fora do palco: fixa na tela, escalada à parte. */
    var tabs = wrap.querySelector('.tabs');
    if (tabs) document.body.appendChild(tabs);
    wrap.parentNode.insertBefore(scroll, wrap);
    stage.appendChild(wrap);
    if (window.ResizeObserver) {
      ro = new ResizeObserver(ajustarAltura);
      ro.observe(stage);
    }
  }

  function desmontarPalco() {
    var scroll = palco();
    var wrap = document.querySelector('.wrap');
    if (ro) { ro.disconnect(); ro = null; }
    if (scroll && wrap) {
      scroll.parentNode.insertBefore(wrap, scroll);
      scroll.remove();
    }
    /* Sidebar volta para dentro do .wrap, na posição original. */
    var tabs = document.querySelector('body > .tabs');
    if (tabs && wrap) {
      var secao = wrap.querySelector('section');
      if (secao) wrap.insertBefore(tabs, secao);
      else wrap.appendChild(tabs);
      tabs.style.transform = '';
      tabs.style.height = '';
      tabs.style.bottom = '';
    }
  }

  function aplicarEscala(modo) {
    var root = document.documentElement;
    root.style.zoom = '';
    var querEscala = modo === 'computador' && window.innerWidth > 0 && window.innerWidth <= 900;
    root.classList.toggle('gp-pc-zoom', querEscala);
    root.classList.toggle('gp-pc-scale', querEscala);
    if (!querEscala) {
      desmontarPalco();
      escalaAtual = 1;
      return;
    }
    montarPalco();
    /* Recolhido, o palco é mais estreito (sem a sidebar), logo a
       escala é maior e o conteúdo estica para a largura toda. */
    escalaAtual = window.innerWidth / larguraPalco();
    var stage = document.getElementById('gpPcStage');
    if (stage) {
      stage.style.width = larguraPalco() + 'px';
      stage.style.setProperty('transform', 'scale(' + escalaAtual + ')', 'important');
    }
    var tabs = document.querySelector('body > .tabs');
    if (tabs) {
      tabs.style.setProperty('transform-origin', '0 0', 'important');
      tabs.style.setProperty('transform', 'scale(' + escalaAtual + ')', 'important');
      tabs.style.bottom = 'auto';
      tabs.style.height = Math.ceil(window.innerHeight / escalaAtual) + 'px';
    }
    ajustarAltura();
    /* Conteúdo carrega com atraso (clientes, dashboard): reajusta. */
    setTimeout(ajustarAltura, 600);
    setTimeout(ajustarAltura, 1800);
  }


  /* v12: um menu so. O menu antigo (sidebar-menu-safe.js) montava um
     overlay "Menu principal" e forcava .tabs visivel com estilo inline
     !important, brigando com o menu recolhivel (transparente, 2 colunas,
     recolhido reaparecendo). No modo computador ele e removido e os
     estilos inline da sidebar sao limpos; um observador mantem assim. */
  function limparMenuAntigo() {
    if (!document.documentElement.classList.contains('gp-modo-pc')) return;
    var b = document.getElementById('gpSafeMenuButton');
    if (b) b.remove();
    var d = document.getElementById('gpSafeSidebarMenu');
    if (d) d.remove();
    document.querySelectorAll('.tabs').forEach(function (t) {
      t.style.removeProperty('display');
      t.style.removeProperty('visibility');
      t.style.removeProperty('opacity');
    });
  }

  function apply(modo) {
    var root = document.documentElement;
    root.classList.toggle('gp-modo-pc', modo === 'computador');
    root.classList.toggle('gp-modo-celular', modo !== 'computador');
    root.classList.toggle('gp-menu-recolhido', menuRecolhido());
    var v = document.querySelector('meta[name="viewport"]');
    if (v) v.setAttribute('content', 'width=device-width,initial-scale=1');
    aplicarEscala(modo);
    limparMenuAntigo();
    var btn = document.getElementById('gpModoBtn');
    if (btn) {
      btn.textContent = modo === 'computador' ? '📱 Modo celular' : '🖥️ Modo computador';
      btn.title = modo === 'computador'
        ? 'Voltar para a visualização de celular'
        : 'Ver o painel como no computador (página reduzida, igual ao Chrome)';
    }
    if (modo !== 'computador') markHamburger();
    var menuBtn = document.getElementById('gpMenuBtn');
    if (menuBtn) {
      var recolhido = menuRecolhido();
      menuBtn.title = recolhido ? 'Mostrar o menu lateral' : 'Recolher o menu lateral';
      menuBtn.setAttribute('aria-label', menuBtn.title);
      menuBtn.setAttribute('aria-expanded', recolhido ? 'false' : 'true');
    }
  }

  /* 3 tracinhos: recolhe/expande o menu lateral no modo computador.
     A preferência fica salva no aparelho. */
  function alternarMenu() {
    try { localStorage.setItem(KEY_MENU, menuRecolhido() ? '0' : '1'); } catch (e) {}
    apply(saved());
  }

  function markHamburger() {
    if (document.getElementById('gpSafeMenuButton')) {
      document.documentElement.classList.add('gp-tem-hamburger');
    }
  }


  /* ===== v13: estrutura tipo app (pedido do Felipe, 2026-12-13) =====
     Barra inferior fixa no modo celular: Inicio, Clientes, Financeiro,
     Planos, Mais. "Mais" abre folha opaca com as demais opcoes reais
     do painel. Os botoes apenas clicam nas abas existentes (.tabs),
     nenhuma logica muda. Dashboard ganha saudacao + atalhos. */
  function acharAba(alvo) {
    var botoes = document.querySelectorAll('.tabs button');
    for (var i = 0; i < botoes.length; i++) {
      var b = botoes[i];
      if (alvo.v && b.getAttribute('data-v') === alvo.v) return b;
      if (alvo.texto && b.textContent.toLowerCase().indexOf(alvo.texto) >= 0) return b;
    }
    return null;
  }
  var NAV = [
    { id: 'inicio', icone: '🏠', rotulo: 'Início', v: 'dash' },
    { id: 'clientes', icone: '👥', rotulo: 'Clientes', v: 'clients' },
    { id: 'financeiro', icone: '💰', rotulo: 'Financeiro', v: 'finance' },
    { id: 'planos', icone: '💳', rotulo: 'Planos', texto: 'minha assinatura' },
    { id: 'mais', icone: '☰', rotulo: 'Mais' }
  ];
  function fecharMais() {
    var f = document.getElementById('gpMaisFolha');
    if (f) f.classList.remove('aberta');
  }
  function abrirMais() {
    var folha = document.getElementById('gpMaisFolha');
    if (!folha) return;
    var lista = folha.querySelector('.gp-mais-lista');
    lista.innerHTML = '';
    var principais = ['dash', 'clients', 'finance'];
    document.querySelectorAll('.tabs button').forEach(function (b) {
      var v = b.getAttribute('data-v');
      if (v && principais.indexOf(v) >= 0) return;
      if (b.textContent.toLowerCase().indexOf('minha assinatura') >= 0) return;
      if (b.offsetParent === null && b.style.display === 'none') return;
      var item = document.createElement('button');
      item.type = 'button';
      item.className = 'gp-mais-item';
      item.textContent = b.textContent.trim();
      item.onclick = function () { fecharMais(); b.click(); window.scrollTo(0, 0); };
      lista.appendChild(item);
    });
    /* Atalhos de organizacao: WhatsApp QR e Cobrar agora ficam no Dashboard */
    var atalho = document.createElement('button');
    atalho.type = 'button';
    atalho.className = 'gp-mais-item';
    atalho.textContent = '📱 WhatsApp e cobrança automática';
    atalho.onclick = function () {
      fecharMais();
      var dash = acharAba({ v: 'dash' }); if (dash) dash.click();
      setTimeout(function () {
        var qr = document.getElementById('gpWhatsappQr');
        if (qr) qr.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 350);
    };
    lista.appendChild(atalho);
    folha.classList.add('aberta');
  }
  function montarBarraInferior() {
    if (document.getElementById('gpBottomNav')) return;
    var nav = document.createElement('nav');
    nav.id = 'gpBottomNav';
    NAV.forEach(function (item) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.nav = item.id;
      btn.innerHTML = '<span class="gp-nav-icone">' + item.icone + '</span><span>' + item.rotulo + '</span>';
      btn.onclick = function () {
        if (item.id === 'mais') { abrirMais(); return; }
        fecharMais();
        var aba = acharAba(item);
        if (aba) { aba.click(); window.scrollTo(0, 0); }
        else if (item.id === 'planos') abrirMais();
      };
      nav.appendChild(btn);
    });
    document.body.appendChild(nav);
    var folha = document.createElement('div');
    folha.id = 'gpMaisFolha';
    folha.innerHTML = '<div class="gp-mais-fundo"></div><div class="gp-mais-caixa">' +
      '<div class="gp-mais-topo"><b>Mais opções</b><button type="button" class="gp-mais-fechar">✕</button></div>' +
      '<div class="gp-mais-lista"></div></div>';
    folha.querySelector('.gp-mais-fundo').onclick = fecharMais;
    folha.querySelector('.gp-mais-fechar').onclick = fecharMais;
    document.body.appendChild(folha);
    setInterval(sincronizarNav, 800);
  }
  function sincronizarNav() {
    var nav = document.getElementById('gpBottomNav');
    if (!nav) return;
    var ativa = document.querySelector('.tabs button.active');
    var v = ativa ? ativa.getAttribute('data-v') : null;
    var texto = ativa ? ativa.textContent.toLowerCase() : '';
    nav.querySelectorAll('button').forEach(function (btn) {
      var id = btn.dataset.nav;
      var on = (id === 'inicio' && v === 'dash') ||
        (id === 'clientes' && v === 'clients') ||
        (id === 'financeiro' && v === 'finance') ||
        (id === 'planos' && texto.indexOf('minha assinatura') >= 0);
      btn.classList.toggle('ativa', !!on);
    });
  }
  function montarHero() {
    var dash = document.getElementById('dash');
    if (!dash || document.getElementById('gpHero')) return;
    var hero = document.createElement('div');
    hero.id = 'gpHero';
    var hoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    hero.innerHTML = '<div class="gp-hero-ola">Olá! 👋</div>' +
      '<div class="gp-hero-data">' + hoje + ' · acompanhe seu negócio em um só lugar</div>' +
      '<div class="gp-hero-atalhos">' +
      '<button type="button" data-atalho="cobrar">💰 Cobrar agora</button>' +
      '<button type="button" data-atalho="clientes">👥 Clientes</button>' +
      '<button type="button" data-atalho="financeiro">📊 Financeiro</button></div>';
    hero.querySelectorAll('[data-atalho]').forEach(function (btn) {
      btn.onclick = function () {
        var a = btn.dataset.atalho;
        if (a === 'cobrar') {
          var card = document.getElementById('gpCobrarAgora');
          if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          var aba = acharAba({ v: a === 'clientes' ? 'clients' : 'finance' });
          if (aba) { aba.click(); window.scrollTo(0, 0); }
        }
      };
    });
    dash.prepend(hero);
  }

  function mount() {
    if (!document.getElementById('gpMenuBtn')) {
      var menuBtn = document.createElement('button');
      menuBtn.id = 'gpMenuBtn';
      menuBtn.type = 'button';
      menuBtn.textContent = '☰';
      menuBtn.onclick = alternarMenu;
      document.body.appendChild(menuBtn);
    }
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
          var scroll = palco();
          if (scroll) scroll.scrollTop = 0;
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
    montarBarraInferior();
    montarHero();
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
  if(document.body)new MutationObserver(function(){limparMenuAntigo();}).observe(document.body,{childList:true});
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
  /* Girar o celular muda a largura: recalcula a escala.
     Mudança só de altura (barra do navegador/teclado) não recalcula,
     para a página não pular enquanto ele digita. */
  var resizeTimer = null;
  window.addEventListener('resize', function () {
    if (window.innerWidth === larguraAnterior) {
      /* Só altura: sidebar acompanha a nova altura da tela. */
      var tabs = document.querySelector('body > .tabs');
      if (tabs && escalaAtual < 1) {
        tabs.style.height = Math.ceil(window.innerHeight / escalaAtual) + 'px';
      }
      return;
    }
    larguraAnterior = window.innerWidth;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { apply(saved()); }, 250);
  });
  window.addEventListener('orientationchange', function () {
    setTimeout(function () {
      larguraAnterior = window.innerWidth;
      apply(saved());
    }, 350);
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
