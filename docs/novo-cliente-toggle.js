/* GestorPro — cadastro de cliente escondido atrás do botão "Novo cliente".
   Pedido do Felipe (2026-12-15): o formulário ocupava a maior parte da aba
   Clientes. Agora a lista ganha a tela; o formulário só abre ao tocar em
   "➕ Novo cliente" ou ao editar um cliente existente, e fecha ao salvar,
   cancelar ou tocar em Fechar. Só painel: nenhum servidor envolvido. */
(function () {
  'use strict';
  var aberto = false;

  function painel() { return document.getElementById('clientFormPanel'); }
  function botao() { return document.getElementById('gpNovoClienteBtn'); }

  function aplicar() {
    var p = painel(), b = botao();
    if (!p || !b) return;
    p.style.setProperty('display', aberto ? '' : 'none', 'important');
    b.style.setProperty('display', aberto ? 'none' : '', 'important');
  }

  function abrir(foco) {
    aberto = true;
    aplicar();
    var p = painel();
    if (p) {
      p.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (foco) {
        var nome = document.getElementById('name');
        if (nome) setTimeout(function () { try { nome.focus({ preventScroll: true }); } catch (e) {} }, 350);
      }
    }
  }

  function fechar() {
    aberto = false;
    aplicar();
    var b = botao();
    if (b) b.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  window.GestorProAbrirCadastroCliente = function () { abrir(true); };
  window.GestorProFecharCadastroCliente = fechar;

  function montar() {
    var p = painel();
    if (!p || botao()) { aplicar(); return; }

    var barra = document.createElement('div');
    barra.id = 'gpNovoClienteBarra';
    barra.style.cssText = 'margin:12px 0 4px';
    var b = document.createElement('button');
    b.id = 'gpNovoClienteBtn';
    b.type = 'button';
    b.textContent = '➕ Novo cliente';
    b.style.cssText = 'width:100%;padding:14px 16px;font-size:16px;border-radius:12px;cursor:pointer';
    b.addEventListener('click', function () { abrir(true); });
    barra.appendChild(b);
    p.parentNode.insertBefore(barra, p);

    if (!document.getElementById('gpFecharCadastroBtn')) {
      var fecharBtn = document.createElement('button');
      fecharBtn.id = 'gpFecharCadastroBtn';
      fecharBtn.type = 'button';
      fecharBtn.className = 'secondary';
      fecharBtn.textContent = '✕ Fechar';
      fecharBtn.style.cssText = 'float:right;padding:8px 12px;border-radius:9px;cursor:pointer';
      fecharBtn.addEventListener('click', fechar);
      p.insertBefore(fecharBtn, p.firstChild);
    }
    aplicar();
  }

  /* Editar cliente existente: o formulário ganha a classe is-editing e o
     título muda para "Editando cliente: ..." — abre automaticamente. */
  function vigiarEdicao() {
    var p = painel();
    if (!p || p.dataset.gpToggleVigiado) return;
    p.dataset.gpToggleVigiado = '1';
    new MutationObserver(function () {
      if (p.classList.contains('is-editing') && !aberto) abrir(false);
    }).observe(p, { attributes: true, attributeFilter: ['class'] });
  }

  /* Ao salvar com sucesso, a mensagem do painel confirma — fecha e volta
     para a lista. Cancelar também fecha. */
  function vigiarSalvar() {
    var msg = document.getElementById('msg');
    if (msg && !msg.dataset.gpToggleVigiado) {
      msg.dataset.gpToggleVigiado = '1';
      new MutationObserver(function () {
        var t = (msg.textContent || '').toLowerCase();
        if (aberto && /cliente/.test(t) && /(sucesso|cadastrado|atualizado|salvos)/.test(t)) {
          setTimeout(fechar, 700);
        }
      }).observe(msg, { childList: true, characterData: true, subtree: true });
    }
    var cancelar = document.getElementById('cancelC');
    if (cancelar && !cancelar.dataset.gpToggleLigado) {
      cancelar.dataset.gpToggleLigado = '1';
      cancelar.addEventListener('click', function () { setTimeout(fechar, 50); });
    }
  }

  /* Clique em editar na lista também abre (cinto e suspensório, caso a
     classe is-editing mude de nome no futuro). */
  document.addEventListener('click', function (e) {
    var alvo = e.target && e.target.closest ? e.target.closest('[data-edit]') : null;
    if (alvo) setTimeout(function () { if (!aberto) abrir(false); }, 400);
  }, true);

  function iniciar() { montar(); vigiarEdicao(); vigiarSalvar(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
  /* Outros scripts redesenham a tela; garante botão único e estado certo. */
  setInterval(iniciar, 1500);
})();
