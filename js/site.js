(function () {
  'use strict';
  var c = window.BELAVIA || {};
  document.querySelectorAll('[data-cfg]').forEach(function (el) {
    var v = c[el.dataset.cfg];
    el.textContent = v || 'a definir';
  });
  var aviso = document.getElementById('aviso-exemplo');
  if (aviso) aviso.hidden = !c.tratamentosDeExemplo;


  var num0 = String(c.whatsapp || '').replace(/\D/g, '');
  var tw = document.getElementById('topo-whats'), ti = document.getElementById('topo-insta');
  if (num0) { tw.href = 'https://wa.me/' + num0 + '?text=' + encodeURIComponent('Olá! Gostaria de agendar uma avaliação'); tw.hidden = false; }
  if (c.instagram) { ti.href = 'https://instagram.com/' + encodeURIComponent(c.instagram); ti.hidden = false; }

  // Carrossel de avaliações: sem movimento automático nem animação; só troca quando a pessoa usa as setas ou desliza
  (function () {
    var tr = document.getElementById('aval-trilho');
    if (!tr) return;
    function passo() { return tr.children[0].getBoundingClientRect().width + parseFloat(getComputedStyle(tr).columnGap || 0); }
    function fim() { return tr.scrollLeft + tr.clientWidth >= tr.scrollWidth - 4; }
    function ir(d) {
      if (d > 0 && fim()) tr.scrollTo({ left: 0, behavior: 'auto' });
      else if (d < 0 && tr.scrollLeft < 4) tr.scrollTo({ left: tr.scrollWidth, behavior: 'auto' });
      else tr.scrollBy({ left: d * passo(), behavior: 'auto' });
    }
    document.getElementById('aval-prox').addEventListener('click', function () { ir(1); });
    document.getElementById('aval-ant').addEventListener('click', function () { ir(-1); });
  })();

  // Resultados: troca instantânea pelas setas e foto ampliada ao tocar
  (function () {
    var tr = document.getElementById('res-trilho');
    if (!tr) return;
    function passo() { return tr.children[0].getBoundingClientRect().width + parseFloat(getComputedStyle(tr).columnGap || 0); }
    function fim() { return tr.scrollLeft + tr.clientWidth >= tr.scrollWidth - 4; }
    function ir(d) {
      if (d > 0 && fim()) tr.scrollTo({ left: 0, behavior: 'auto' });
      else if (d < 0 && tr.scrollLeft < 4) tr.scrollTo({ left: tr.scrollWidth, behavior: 'auto' });
      else tr.scrollBy({ left: d * passo(), behavior: 'auto' });
    }
    document.getElementById('res-prox').addEventListener('click', function () { ir(1); });
    document.getElementById('res-ant').addEventListener('click', function () { ir(-1); });
    var dlg = document.getElementById('ampliar'), img = document.getElementById('ampliar-img');
    tr.addEventListener('click', function (e) {
      var b = e.target.closest('.res-abrir');
      if (!b || !dlg.showModal) return;
      img.src = b.getAttribute('data-src'); img.alt = b.getAttribute('data-alt');
      dlg.showModal();
    });
    document.getElementById('ampliar-fechar').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  })();

  // Abas de tratamentos
  var tabs = [].slice.call(document.querySelectorAll('[role="tab"]'));
  function select(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { select(t); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); select(tabs[(i + d + tabs.length) % tabs.length], true); }
    });
  });

  // Rolagem interna sem alterar o endereço
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var alvo = document.getElementById(a.getAttribute('href').slice(1));
      if (!alvo) return;
      e.preventDefault();
      var suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      alvo.scrollIntoView({ behavior: suave ? 'smooth' : 'auto' });
    });
  });

  // Formulário: monta a mensagem e abre o WhatsApp (sem banco de dados)
  var form = document.getElementById('agendar');
  var status = document.getElementById('status');
  var link = document.getElementById('abrir-zap');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var nome = form.nome.value.trim();
    var tel = form.telefone.value.trim();
    var email = form.email.value.trim();
    link.hidden = true;
    if (!nome) { status.textContent = 'Escreva seu nome para continuar.'; form.nome.focus(); return; }
    if (tel.replace(/\D/g, '').length < 10) { status.textContent = 'Informe um telefone com DDD, por exemplo (33) 90000-0000.'; form.telefone.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status.textContent = 'Informe um e-mail válido, por exemplo nome@exemplo.com.'; form.email.focus(); return; }
    var msg = 'Olá, meu nome é ' + nome + '. Quero agendar uma avaliação.' +
      '\nTelefone: ' + tel +
      '\nE-mail: ' + email +
      (form.recado.value.trim() ? '\nRecado: ' + form.recado.value.trim() : '');
    var num = String(c.whatsapp || '').replace(/\D/g, '');
    if (!num) { status.textContent = 'O WhatsApp da clínica ainda não foi configurado.'; return; }
    link.href = 'https://wa.me/' + num + '?text=' + encodeURIComponent(msg);
    link.target = '_blank'; link.rel = 'noopener';
    link.hidden = false;
    status.textContent = 'Mensagem pronta. Toque no botão abaixo para enviar.';
    link.focus();
  });
  document.getElementById('ano').textContent = new Date().getFullYear();
})();
