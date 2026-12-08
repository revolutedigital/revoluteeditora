(() => {
  'use strict';

  const WHATSAPP_NUMBER = '5515981828332';
  // Cada página diz no formulário (data-interesse) quem está chamando: lojista na home, autor na /publique.
  // O servidor recebe o mesmo nome e escolhe o assunto do e-mail e o content_name do Lead na Conversions API.
  const INTERESSES = {
    revenda: { abertura: 'Olá! Tenho uma loja e quero receber o catálogo de revenda da Editora Revolute.', evento: 'Revenda' },
    publicar: { abertura: 'Olá! Tenho um livro e quero publicar com a Editora Revolute.', evento: 'Publicação' },
  };
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Loading screen ---------- */
  const loader = document.querySelector('[data-loader]');
  if (loader) {
    if (prefersReducedMotion) {
      loader.classList.add('loader-hidden');
    } else {
      document.body.style.overflow = 'hidden';
      const wordEl = loader.querySelector('[data-loader-word]');
      const fillEl = loader.querySelector('[data-loader-fill]');
      const words = (loader.dataset.loaderWords || 'Escrever,Publicar,Vender').split(',');

      let wordIndex = 0;
      const wordTimer = window.setInterval(() => {
        wordIndex = (wordIndex + 1) % words.length;
        wordEl.style.opacity = '0';
        window.setTimeout(() => {
          wordEl.textContent = words[wordIndex];
          wordEl.style.opacity = '1';
        }, 150);
      }, 900);

      const DURATION = 2700;
      const start = performance.now();

      function tick(now) {
        const elapsed = now - start;
        const progress = Math.min(elapsed / DURATION, 1);
        fillEl.style.transform = `scaleX(${progress})`;
        if (progress < 1) {
          requestAnimationFrame(tick);
        } else {
          window.clearInterval(wordTimer);
          window.setTimeout(() => {
            loader.classList.add('loader-hidden');
            document.body.style.overflow = '';
          }, 400);
        }
      }
      requestAnimationFrame(tick);
    }
  }

  /* ---------- Scroll reveal ---------- */
  const revealTargets = document.querySelectorAll('.reveal');
  if (revealTargets.length) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry, index) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          const delay = prefersReducedMotion ? 0 : index * 60;
          window.setTimeout(() => el.classList.add('visible'), delay);
          observer.unobserve(el);
        });
      },
      { threshold: 0.15 }
    );
    revealTargets.forEach((el) => revealObserver.observe(el));
  }

  /* ---------- Galeria de capas (autoplay + drag) ---------- */
  const galleryWrap = document.querySelector('[data-gallery]');
  const galleryTrack = document.querySelector('[data-gallery-track]');
  if (galleryWrap && galleryTrack) {
    const originalCovers = Array.from(galleryTrack.children);
    originalCovers.forEach((img) => {
      const clone = img.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      galleryTrack.appendChild(clone);
    });

    let isDragging = false;
    let dragStartX = 0;
    let dragStartScroll = 0;
    let autoplayPaused = false;   // hover (só mouse de verdade)
    let userPaused = false;       // botão "Pausar capas" (WCAG 2.2.2: movimento automático precisa de pausa)
    let galleryVisible = false;   // fora da tela o loop para de vez, em vez de rodar 60x/s à toa
    let frameId = null;
    const AUTOPLAY_SPEED = 0.55;

    function step() {
      frameId = null;
      if (!galleryVisible || userPaused || prefersReducedMotion) return;
      if (!isDragging && !autoplayPaused) {
        const halfWidth = galleryTrack.scrollWidth / 2;
        if (halfWidth > 0) {
          galleryWrap.scrollLeft = (galleryWrap.scrollLeft + AUTOPLAY_SPEED) % halfWidth;
        }
      }
      frameId = requestAnimationFrame(step);
    }
    function startLoop() {
      if (frameId === null) frameId = requestAnimationFrame(step);
    }

    new IntersectionObserver((entries) => {
      galleryVisible = entries[0].isIntersecting;
      if (galleryVisible) startLoop();
    }).observe(galleryWrap);

    const galleryToggle = document.querySelector('[data-gallery-toggle]');
    const galleryToggleLabel = document.querySelector('[data-gallery-toggle-label]');
    if (galleryToggle && galleryToggleLabel) {
      galleryToggle.addEventListener('click', () => {
        userPaused = !userPaused;
        galleryToggle.setAttribute('aria-pressed', String(userPaused));
        galleryToggleLabel.textContent = userPaused ? 'Retomar capas' : 'Pausar capas';
        if (!userPaused) startLoop();
      });
    }

    const supportsHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (supportsHover) {
      galleryWrap.addEventListener('mouseenter', () => { autoplayPaused = true; });
      galleryWrap.addEventListener('mouseleave', () => { autoplayPaused = false; isDragging = false; });
    }

    galleryWrap.addEventListener('pointerdown', (event) => {
      isDragging = true;
      dragStartX = event.clientX;
      dragStartScroll = galleryWrap.scrollLeft;
      galleryWrap.setPointerCapture(event.pointerId);
    });
    galleryWrap.addEventListener('pointermove', (event) => {
      if (!isDragging) return;
      const delta = event.clientX - dragStartX;
      galleryWrap.scrollLeft = dragStartScroll - delta;
    });
    ['pointerup', 'pointercancel'].forEach((eventName) => {
      galleryWrap.addEventListener(eventName, () => { isDragging = false; });
    });
  }

  /* ---------- Menu no celular ---------- */
  const navMenu = document.querySelector('nav');
  const navToggle = document.querySelector('[data-nav-toggle]');
  if (navMenu && navToggle) {
    const setMenu = (aberto, { devolverFoco = false } = {}) => {
      navMenu.classList.toggle('is-open', aberto);
      navToggle.setAttribute('aria-expanded', String(aberto));
      navToggle.setAttribute('aria-label', aberto ? 'Fechar menu' : 'Abrir menu');
      if (!aberto && devolverFoco) navToggle.focus();
    };
    navToggle.addEventListener('click', () => setMenu(!navMenu.classList.contains('is-open')));
    // Tocar num link (âncora ou outra página) ou no CTA fecha o menu.
    navMenu.querySelectorAll('.nav-links a, .nav-cta').forEach((link) => link.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && navMenu.classList.contains('is-open')) setMenu(false, { devolverFoco: true });
    });
    document.addEventListener('pointerdown', (event) => {
      if (navMenu.classList.contains('is-open') && !navMenu.contains(event.target)) setMenu(false);
    });
    // Girou o celular / alargou a janela até o layout de desktop: o painel não faz mais sentido aberto.
    window.matchMedia('(min-width: 860px)').addEventListener('change', (event) => { if (event.matches) setMenu(false); });
  }

  /* ---------- Nav ganha destaque depois que o hero sai da tela ---------- */
  const navEl = document.querySelector('nav');
  const heroEl = document.querySelector('.hero');
  if (navEl && heroEl) {
    new IntersectionObserver((entries) => {
      navEl.classList.toggle('is-scrolled', !entries[0].isIntersecting);
    }, { rootMargin: '-80px 0px 0px 0px', threshold: 0.6 }).observe(heroEl);
  }

  /* ---------- Inclinação 3D dos cards de livro (só mouse de verdade, sem movimento reduzido) ---------- */
  const canTilt = window.matchMedia('(hover: hover) and (pointer: fine)').matches && !prefersReducedMotion;
  if (canTilt) {
    const MAX_TILT = 5; // graus
    document.querySelectorAll('.book-card').forEach((card) => {
      let tiltFrame = null;
      card.addEventListener('pointermove', (event) => {
        if (tiltFrame) return;
        tiltFrame = requestAnimationFrame(() => {
          tiltFrame = null;
          const rect = card.getBoundingClientRect();
          const x = (event.clientX - rect.left) / rect.width - 0.5;
          const y = (event.clientY - rect.top) / rect.height - 0.5;
          card.style.setProperty('--ry', `${(x * MAX_TILT * 2).toFixed(2)}deg`);
          card.style.setProperty('--rx', `${(-y * MAX_TILT * 2).toFixed(2)}deg`);
          card.classList.add('is-tilting');
        });
      });
      card.addEventListener('pointerleave', () => {
        card.classList.remove('is-tilting');
        card.style.removeProperty('--rx');
        card.style.removeProperty('--ry');
      });
    });

    // Livros 3D do hero acompanham o mouse pela tela inteira do hero (--px/--py entre -1 e 1, lidos no CSS).
    const heroBooks = document.querySelector('[data-hero-books]');
    const topBand = document.querySelector('.top-band');
    if (heroBooks && topBand) {
      let booksFrame = null;
      topBand.addEventListener('pointermove', (event) => {
        if (booksFrame) return;
        booksFrame = requestAnimationFrame(() => {
          booksFrame = null;
          const px = (event.clientX / window.innerWidth) * 2 - 1;
          const py = (event.clientY / window.innerHeight) * 2 - 1;
          heroBooks.style.setProperty('--px', px.toFixed(3));
          heroBooks.style.setProperty('--py', py.toFixed(3));
        });
      });
      topBand.addEventListener('pointerleave', () => {
        heroBooks.style.removeProperty('--px');
        heroBooks.style.removeProperty('--py');
      });
    }
  }

  /* ---------- Modal + formulário ---------- */
  const overlay = document.querySelector('[data-modal-overlay]');
  const openTriggers = document.querySelectorAll('[data-open-modal]');
  const closeTrigger = document.querySelector('[data-close-modal]');
  const leadForm = document.querySelector('[data-lead-form]');
  const formError = document.querySelector('[data-form-error]');
  let lastFocusedElement = null;

  const modalBox = overlay ? overlay.querySelector('.modal') : null;
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

  // Prende o Tab dentro do modal enquanto ele está aberto (senão o teclado "vaza" pra página atrás do overlay).
  function trapFocus(event) {
    if (event.key !== 'Tab' || !overlay.classList.contains('visible')) return;
    const focusables = Array.from(modalBox.querySelectorAll(FOCUSABLE));
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
  if (overlay && modalBox) document.addEventListener('keydown', trapFocus);

  function openModal(event) {
    if (event) event.preventDefault();
    lastFocusedElement = document.activeElement;
    overlay.removeAttribute('hidden');
    requestAnimationFrame(() => overlay.classList.add('visible'));
    const firstField = leadForm.querySelector('input');
    if (firstField) firstField.focus();
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    overlay.classList.remove('visible');
    document.body.style.overflow = '';
    window.setTimeout(() => overlay.setAttribute('hidden', ''), 150);
    if (lastFocusedElement) lastFocusedElement.focus();
  }

  openTriggers.forEach((trigger) => trigger.addEventListener('click', openModal));
  if (closeTrigger) closeTrigger.addEventListener('click', closeModal);
  if (overlay) {
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) closeModal();
    });
  }
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && overlay && overlay.classList.contains('visible')) closeModal();
  });

  /* Máscara de telefone BR: (DD) 9XXXX-XXXX ou (DD) XXXX-XXXX, com DDI 55 colado removido. */
  function formatarTelefone(valor) {
    let digitos = valor.replace(/\D/g, '');
    if (digitos.length > 11 && digitos.startsWith('55')) digitos = digitos.slice(2);
    digitos = digitos.slice(0, 11);
    if (digitos.length <= 2) return digitos ? `(${digitos}` : '';
    const ddd = digitos.slice(0, 2);
    const resto = digitos.slice(2);
    if (resto.length <= 4) return `(${ddd}) ${resto}`;
    const corte = resto.length === 9 ? 5 : 4;
    return `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
  }

  const VALIDADORES = {
    nome: (valor) => valor.length >= 2,
    email: (valor) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valor),
    telefone: (valor) => {
      const digitos = valor.replace(/\D/g, '');
      return digitos.length === 10 || digitos.length === 11;
    },
  };

  function marcarCampo(nomeCampo, valido) {
    const campo = leadForm.elements[nomeCampo];
    const mensagem = leadForm.querySelector(`[data-field-error="${nomeCampo}"]`);
    campo.setAttribute('aria-invalid', String(!valido));
    if (mensagem) mensagem.hidden = valido;
  }

  if (leadForm) {
    const campoTelefone = leadForm.elements.telefone;
    campoTelefone.addEventListener('input', () => {
      campoTelefone.value = formatarTelefone(campoTelefone.value);
    });
    // Depois do primeiro erro, cada campo se corrige sozinho conforme a pessoa digita (sem precisar reenviar).
    Object.keys(VALIDADORES).forEach((nomeCampo) => {
      leadForm.elements[nomeCampo].addEventListener('input', (event) => {
        if (event.target.getAttribute('aria-invalid') === 'true') {
          marcarCampo(nomeCampo, VALIDADORES[nomeCampo](event.target.value.trim()));
        }
      });
    });

    leadForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const formData = new FormData(leadForm);
      const nome = String(formData.get('nome') || '').trim();
      const email = String(formData.get('email') || '').trim();
      const telefone = String(formData.get('telefone') || '').trim();

      const valores = { nome, email, telefone };
      const invalidos = Object.keys(VALIDADORES).filter((nomeCampo) => !VALIDADORES[nomeCampo](valores[nomeCampo]));
      Object.keys(VALIDADORES).forEach((nomeCampo) => marcarCampo(nomeCampo, !invalidos.includes(nomeCampo)));
      if (invalidos.length) {
        formError.removeAttribute('hidden');
        leadForm.elements[invalidos[0]].focus();
        return;
      }
      formError.setAttribute('hidden', '');

      const interesse = INTERESSES[leadForm.dataset.interesse] ? leadForm.dataset.interesse : 'publicar';
      const loja = String(formData.get('loja') || '').trim().slice(0, 120);
      const mensagem = [
        INTERESSES[interesse].abertura,
        `Nome: ${nome}`,
        ...(loja ? [`Loja: ${loja}`] : []),
        `E-mail: ${email}`,
        `Telefone: ${telefone}`,
      ].join('\n');

      // Lead: o Pixel e a Conversions API recebem o mesmo eventID, então a Meta conta um lead só. Dispara aqui, depois da
      // validação e junto do envio, e não no clique do botão que abre o modal.
      const rastro = window.RevTrack ? window.RevTrack.contexto() : {};
      const eventId = window.RevTrack ? window.RevTrack.novoEventId() : null;
      if (eventId && typeof window.fbq === 'function') {
        window.fbq('track', 'Lead', { content_name: INTERESSES[interesse].evento }, { eventID: eventId });
      }

      fetch('/api/contato', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({ nome, email, telefone, loja, interesse, eventId, ...rastro }),
      }).catch(() => {
        // Envio por e-mail é best-effort; o WhatsApp continua sendo o canal principal.
      });

      const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(mensagem)}`;
      window.open(whatsappUrl, '_blank', 'noopener');
      leadForm.reset();
      Object.keys(VALIDADORES).forEach((nomeCampo) => leadForm.elements[nomeCampo].removeAttribute('aria-invalid'));
      closeModal();
    });
  }
})();
