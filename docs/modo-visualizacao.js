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
      /* v16: print 19:33 — aparelho estreito preso no modo computador
         salvo (palco escalado, metade esquerda preta, sem barra
         inferior e botao de voltar dentro do palco). Reseta UMA vez
         para celular nesta versao; depois a escolha dele vale. */
      if (window.innerWidth > 0 && window.innerWidth <= 900 &&
          localStorage.getItem('gpModoResetV17') !== '1') {
        localStorage.setItem('gpModoResetV17', '1');
        localStorage.setItem(KEY, 'celular');
      }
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
    }
    /* v16: nenhum residuo do palco no modo celular. */
    document.querySelectorAll('.tabs').forEach(function (t) {
      t.style.removeProperty('transform');
      t.style.removeProperty('transform-origin');
      t.style.removeProperty('height');
      t.style.removeProperty('bottom');
    });
    if (wrap) {
      wrap.style.removeProperty('width');
      wrap.style.removeProperty('transform');
      wrap.style.removeProperty('margin-left');
      wrap.style.removeProperty('padding-left');
    }
    var stage = document.getElementById('gpPcStage');
    if (stage) stage.remove();
    var spacer = document.getElementById('gpPcSpacer');
    if (spacer) spacer.remove();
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
  /* v15: no celular, SO a barra inferior navega. A sidebar antiga
     (.tabs) e qualquer overlay/hamburguer antigos ficam fora do fluxo,
     mesmo se outro script tentar reexibi-los (o sidebar-menu-safe.js
     forcava display:flex !important inline, vencendo o CSS). */
  function limparMenuAntigo() {
    var root = document.documentElement;
    ['gpSafeMenuButton','gpSafeSidebarMenu','gpSidebarMenu','gpSidebarOverlay','gpMenuButton']
      .forEach(function (id) { var el = document.getElementById(id); if (el) el.remove(); });
    document.querySelectorAll('.gpSafeDrop').forEach(function (el) { el.remove(); });
    if (root.classList.contains('gp-modo-celular')) {
      document.querySelectorAll('.tabs').forEach(function (t) {
        if (t.style.getPropertyValue('display') !== 'none' ||
            t.style.getPropertyPriority('display') !== 'important') {
          t.style.setProperty('display', 'none', 'important');
          t.style.setProperty('visibility', 'hidden', 'important');
          t.style.setProperty('pointer-events', 'none', 'important');
        }
      });
    } else if (root.classList.contains('gp-modo-pc')) {
      /* v17: so limpa se houver estilo inline escondendo; limpar a
         cada mutacao brigava com outros scripts e piscava a sidebar. */
      document.querySelectorAll('.tabs').forEach(function (t) {
        if (t.style.getPropertyValue('display') === 'none') t.style.removeProperty('display');
        if (t.style.getPropertyValue('visibility') === 'hidden') t.style.removeProperty('visibility');
        if (t.style.getPropertyValue('pointer-events') === 'none') t.style.removeProperty('pointer-events');
      });
    }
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
      btn.textContent = modo === 'computador' ? '📱 Celular' : '🖥️ Computador';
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


  /* ===== v14: barra inferior com TODOS os itens, rolavel =====
     Pedido do Felipe (video do concorrente): barra inferior fixa com
     todos os itens, rolando para o lado com o dedo, icone + nome,
     ativo em verde/neon. Sem "Mais" escondendo itens e sem menu
     lateral sobre o conteudo no celular. Os itens sao as abas reais
     (.tabs button), incluindo as injetadas depois pelos outros
     scripts; clicar apenas clica na aba existente. */
  function acharAba(alvo) {
    var botoes = document.querySelectorAll('.tabs button');
    for (var i = 0; i < botoes.length; i++) {
      var b = botoes[i];
      if (alvo.v && b.getAttribute('data-v') === alvo.v) return b;
      if (alvo.texto && b.textContent.toLowerCase().indexOf(alvo.texto) >= 0) return b;
    }
    return null;
  }
  var ICONES = [
    [/dashboard|inicio/, '\u{1F3E0}', 'Dashboard'],
    [/mapa/, '\u{1F5FA}\uFE0F', 'Mapa'],
    [/automa/, '\u{1F916}', 'Automação'],
    [/whatsapp/, '\u{1F4AC}', 'WhatsApp'],
    [/cliente/, '\u{1F465}', 'Clientes'],
    [/aplicativo|mac/, '\u{1F4F1}', 'Aplicativos'],
    [/servidor|categoria/, '\u{1F5C4}\uFE0F', 'Categorias'],
    [/financeiro/, '\u{1F4B0}', 'Financeiro'],
    [/asaas/, '\u{1F4B3}', 'Asaas'],
    [/suporte|ajuda/, '\u{1F198}', 'Ajuda'],
    [/notifica/, '\u{1F514}', 'Avisos'],
    [/assinatura|plano/, '\u{1F4CB}', 'Assinatura'],
    [/vendedor|revenda|credito|equipe/, '\u{1F91D}', 'Revenda'],
    [/configura/, '\u2699\uFE0F', 'Config.'],
    [/site|cineplay/, '\u{1F310}', 'Site']
  ];
  function rotuloIcone(texto) {
    var t = texto.toLowerCase();
    for (var i = 0; i < ICONES.length; i++) {
      if (ICONES[i][0].test(t)) return { icone: ICONES[i][1], rotulo: ICONES[i][2] };
    }
    return { icone: '\u25AA\uFE0F', rotulo: texto.replace(/^[^A-Za-zÀ-ú]+/, '').trim().slice(0, 12) };
  }
  var assinaturaNav = '';
  function montarBarraInferior() {
    var nav = document.getElementById('gpBottomNav');
    if (!nav) {
      nav = document.createElement('nav');
      nav.id = 'gpBottomNav';
      document.body.appendChild(nav);
      assinaturaNav = '';
    }
    if (nav.parentNode !== document.body) document.body.appendChild(nav);
    var abas = Array.prototype.slice.call(document.querySelectorAll('.tabs button'))
      .filter(function (b) { return b.textContent.trim(); });
    /* v18: sem duplicados — mesma aba (data-v) ou mesmo rotulo so entra
       uma vez ("Mapa de Clientes"/"Automacao Clientes" viravam
       "Clientes" repetido). */
    var vistos = {};
    abas = abas.filter(function (b) {
      var chave = (b.getAttribute('data-v') || '') + '|' +
        rotuloIcone(b.textContent.trim()).rotulo.toLowerCase();
      var rotulo = rotuloIcone(b.textContent.trim()).rotulo.toLowerCase();
      if (vistos[chave] || vistos['rotulo:' + rotulo]) return false;
      vistos[chave] = 1; vistos['rotulo:' + rotulo] = 1;
      return true;
    });
    var temWhatsApp = abas.some(function (b) {
      return b.getAttribute('data-v') === 'whatsapp' ||
        /whatsapp/i.test(b.textContent);
    });
    var assinatura = abas.map(function (b) { return b.textContent.trim(); }).join('|') +
      (temWhatsApp ? '' : '|+whatsapp');
    if (assinatura === assinaturaNav && nav.children.length) return;
    assinaturaNav = assinatura;
    nav.innerHTML = '';
    abas.forEach(function (aba) {
      var info = rotuloIcone(aba.textContent.trim());
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.innerHTML = '<span class="gp-nav-icone">' + info.icone + '</span><span>' + info.rotulo + '</span>';
      btn.onclick = function () { aba.click(); window.scrollTo(0, 0); setTimeout(sincronizarNav, 60); };
      btn._aba = aba;
      nav.appendChild(btn);
    });
    if (!temWhatsApp) {
      /* v18: a aba WhatsApp some das .tabs no aparelho do Felipe
         (outro script a remove), entao a barra ganha o item direto:
         abre a secao do QR code (section#whatsapp). */
      var btnWa = document.createElement('button');
      btnWa.type = 'button';
      btnWa.innerHTML = '<span class="gp-nav-icone">\u{1F4AC}</span><span>WhatsApp</span>';
      btnWa._sintetico = 'whatsapp';
      btnWa.onclick = function () { abrirWhatsAppQr(); };
      var ref = null;
      nav.querySelectorAll('button').forEach(function (b) {
        if (!ref && /Assinatura|Ajuda|Avisos/.test(b.textContent)) ref = b;
      });
      if (ref) nav.insertBefore(btnWa, ref); else nav.appendChild(btnWa);
    }
    sincronizarNav();
  }
  function abrirWhatsAppQr() {
    var secao = document.querySelector('section#whatsapp');
    if (!secao) {
      secao = document.createElement('section');
      secao.id = 'whatsapp';
      secao.className = 'view';
      var wrap = document.querySelector('.wrap');
      if (wrap) wrap.appendChild(secao); else document.body.appendChild(secao);
    }
    document.querySelectorAll('section.view').forEach(function (v) {
      v.classList.toggle('active', v === secao);
    });
    document.querySelectorAll('.tabs button').forEach(function (b) {
      b.classList.remove('active');
    });
    window.scrollTo(0, 0);
    setTimeout(sincronizarNav, 60);
  }
  function sincronizarNav() {
    var nav = document.getElementById('gpBottomNav');
    if (!nav) return;
    nav.querySelectorAll('button').forEach(function (btn) {
      var on = btn._aba
        ? btn._aba.classList.contains('active')
        : (btn._sintetico === 'whatsapp' &&
           document.querySelector('section#whatsapp.active'));
      btn.classList.toggle('ativa', !!on);
      if (on && nav._ativo !== btn) {
        nav._ativo = btn;
        /* rola so a barra, nunca a pagina (scrollIntoView pulava a tela) */
        nav.scrollLeft = Math.max(0, btn.offsetLeft - (nav.clientWidth - btn.clientWidth) / 2);
      }
    });
  }
  function montarHero() {
    return; /* saudacao agora e da Dashboard enxuta (dashboard-modern-v5.js) */
    var dash = document.getElementById('dash');
    if (!dash || document.getElementById('gpHero')) return;
    var hero = document.createElement('div');
    hero.id = 'gpHero';
    var hoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    hero.innerHTML = '<div class="gp-hero-ola">Olá, Felipe \u{1F44B}</div>' +
      '<div class="gp-hero-data">' + hoje + ' \u00B7 acompanhe seu negócio em um só lugar</div>' +
      '<div class="gp-hero-atalhos">' +
      '<button type="button" data-atalho="cobrar">\u{1F4B0} Cobrar agora</button>' +
      '<button type="button" data-atalho="clientes">\u{1F465} Clientes</button>' +
      '<button type="button" data-atalho="financeiro">\u{1F4CA} Financeiro</button></div>';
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
      /* v17: botao pequeno no topo, ao lado de Atualizar/Sair —
         nada flutuando sobre o conteudo nem sobre o Cobrar agora. */
      if (document.body) {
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
        var topo = document.querySelector('.top > div:last-child') || document.querySelector('.top');
        if (topo) topo.appendChild(btn); else document.body.appendChild(btn);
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
  /* v17: observador com debounce e sem reagir as proprias mudancas;
     antes ele disparava a cada style/class e brigava com o script
     do menu antigo, fazendo a sidebar aparecer/sumir sozinha. */
  var obsTimer = null;
  function agendarLimpeza() {
    if (obsTimer) return;
    obsTimer = setTimeout(function () { obsTimer = null; limparMenuAntigo(); }, 300);
  }
  if (document.body) new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var t = muts[i].target;
      if (t && t.id !== 'gpBottomNav' && t.id !== 'gpModoBtn') { agendarLimpeza(); return; }
    }
  }).observe(document.body, { childList: true, subtree: true });
  /* Vigia da barra inferior: se sumir ou ficar sem itens, remonta. */
  setInterval(function () {
    if (document.documentElement.classList.contains('gp-modo-celular')) {
      var nav = document.getElementById('gpBottomNav');
      if (!nav || !nav.children.length) { assinaturaNav = ''; montarBarraInferior(); }
      else { montarBarraInferior(); sincronizarNav(); }
    }
  }, 1000);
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
