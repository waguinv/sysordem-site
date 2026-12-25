(function () {
  "use strict";
  /* O mapa saiu da página inicial: links antigos (/#mapa) vão para a página nova. */
  if (window.location.hash === "#mapa" && !document.getElementById("mapa")) {
    window.location.replace("/mapa-da-rotina.html");
    return;
  }

  var config = window.SYSORDEM_CONFIG || {};
  function pushAnalyticsEvent(eventName, parameters) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({ event: eventName }, parameters || {}));
  }

  document.addEventListener("click", function (event) {
    var applicationLink = event.target.closest(".foods-app-card");
    if (applicationLink) {
      var applicationTitle = applicationLink.querySelector("h3");
      pushAnalyticsEvent("application_access", {
        application_name: applicationTitle ? applicationTitle.textContent.trim() : "aplicativo_foods",
        product_name: "SysOrdem Foods e Deliveres",
        destination: "erp_portal"
      });
      return;
    }

    var whatsappLink = event.target.closest("[data-whatsapp-cta]");
    if (whatsappLink) {
      pushAnalyticsEvent("whatsapp_click", {
        page: window.location.pathname,
        button: whatsappLink.textContent.trim() || whatsappLink.getAttribute("aria-label")
      });
      return;
    }
    var materialLink = event.target.closest("[data-track-material]");
    if (materialLink) {
      pushAnalyticsEvent("material_download", { material: materialLink.getAttribute("data-track-material") });
      return;
    }
    var accessLink = event.target.closest("[data-track-access]");
    if (accessLink) {
      pushAnalyticsEvent("portal_access", {
        product_name: accessLink.getAttribute("data-track-access"),
        destination: new URL(accessLink.href, window.location.href).hostname
      });
    }
  });

  var menuButton = document.querySelector(".menu-toggle");
  var nav = document.getElementById("main-nav");

  if (menuButton && nav) {
    menuButton.addEventListener("click", function () {
      var open = menuButton.getAttribute("aria-expanded") !== "true";
      menuButton.setAttribute("aria-expanded", String(open));
      menuButton.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
      nav.classList.toggle("is-open", open);
    });
    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        menuButton.setAttribute("aria-expanded", "false");
        menuButton.setAttribute("aria-label", "Abrir menu");
        nav.classList.remove("is-open");
      });
    });
  }

  var year = document.getElementById("current-year");
  if (year) year.textContent = new Date().getFullYear();

  var portalMap = {
    erp: config.portals && config.portals.erp,
    clinica: config.portals && config.portals.clinica,
    aplicativos: config.portals && config.portals.aplicativos
  };
  var portalLabels = {
    erp: "Entrar no SysOrdem ERP",
    clinica: "Entrar no ADM Clínica",
    aplicativos: "Abrir aplicativos"
  };
  document.querySelectorAll("[data-portal]").forEach(function (card) {
    var portal = card.getAttribute("data-portal");
    var url = portalMap[portal];
    var button = card.querySelector(".portal-button");
    var state = card.querySelector(".portal-state");
    if (!button || !url) return;
    button.disabled = false;
    button.innerHTML = portalLabels[portal] + ' <span class="portal-button-icon" aria-hidden="true"><svg class="icon"><use href="#i-arrow-up-right"/></svg></span>';
    button.addEventListener("click", function () {
      pushAnalyticsEvent("portal_access", {
        product_name: portal,
        destination: new URL(url, window.location.href).hostname
      });
      window.open(url, "_blank", "noopener,noreferrer");
    });
    if (state) {
      state.innerHTML = "<i></i> ACESSO DISPONÍVEL";
      state.classList.add("is-ready");
    }
  });

  var routineForm = document.getElementById("routine-form");
  var result = document.getElementById("routine-result");
  var resultGrid = document.getElementById("result-grid");
  var resultTitle = document.getElementById("result-title");

  function addResult(label, value) {
    var box = document.createElement("div");
    box.className = "result-item";
    var title = document.createElement("span");
    title.textContent = label;
    var text = document.createElement("p");
    text.textContent = value || "Não informado";
    box.appendChild(title);
    box.appendChild(text);
    resultGrid.appendChild(box);
  }

  if (routineForm) {
    routineForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!routineForm.reportValidity()) return;
      var data = new FormData(routineForm);
      var frictions = data.getAll("friction");
      resultGrid.replaceChildren();
      resultTitle.textContent = data.get("routineType");
      addResult("ONDE COMEÇA", data.get("start"));
      addResult("QUEM PRECISA AGIR", data.get("people"));
      addResult("ONDE FICA A INFORMAÇÃO", data.get("info"));
      addResult("O QUE ACONTECE", frictions.length ? frictions.join(", ") : "Ainda não identifiquei um ponto de atrito");
      result.hidden = false;
      result.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    });
  }

  var printButton = document.getElementById("print-map");
  if (printButton) printButton.addEventListener("click", function () { window.print(); });
  var resetButton = document.getElementById("reset-map");
  if (resetButton) resetButton.addEventListener("click", function () {
    routineForm.reset();
    result.hidden = true;
    routineForm.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  var contactForm = document.getElementById("contact-form");
  var contactStatus = document.getElementById("contact-status");
  if (contactForm) {
    contactForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (!contactForm.reportValidity()) return;
      var data = new FormData(contactForm);
      if (!data.get("email") && !data.get("phone")) {
        contactStatus.textContent = "Informe um e-mail ou WhatsApp para que a equipe possa retornar.";
        contactStatus.dataset.error = "true";
        return;
      }
      contactStatus.textContent = "";
      contactStatus.dataset.error = "false";
      var values = Object.fromEntries(data.entries());
      values.consent = document.getElementById("contact-consent").checked;
      var endpoint = config.contactEndpoint || "";
      var email = config.contactEmail || "";

      if (endpoint) {
        var button = contactForm.querySelector('button[type="submit"]');
        var original = button.innerHTML;
        button.disabled = true;
        button.textContent = "Enviando...";
        try {
          var response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(values)
          });
          if (!response.ok) throw new Error("send_failed");
          contactForm.reset();
          contactStatus.textContent = "Mensagem enviada. A equipe SysOrdem poderá retornar pelo canal informado.";
          pushAnalyticsEvent("generate_lead", { method: "contact_form", form_id: "contact-form" });
        } catch (_) {
          contactStatus.textContent = "Não foi possível enviar agora. Chame no WhatsApp ou tente mais tarde.";
          contactStatus.dataset.error = "true";
        } finally {
          button.disabled = false;
          button.innerHTML = original;
        }
      } else if (email) {
        var subject = encodeURIComponent("Contato pelo site SysOrdem — " + values.subject);
        var message = encodeURIComponent(
          "Nome: " + values.name + "\n" +
          "Empresa/clínica: " + (values.company || "Não informado") + "\n" +
          "E-mail: " + (values.email || "Não informado") + "\n" +
          "WhatsApp: " + (values.phone || "Não informado") + "\n" +
          "Assunto: " + values.subject + "\n\n" +
          "O que acontece hoje:\n" + values.message
        );
        contactStatus.textContent = "Seu aplicativo de e-mail será aberto com a mensagem pronta. Revise e envie para concluir.";
        window.location.href = "mailto:" + encodeURIComponent(email) + "?subject=" + subject + "&body=" + message;
      } else {
        contactStatus.textContent = "O canal de recebimento ainda precisa ser configurado. Nenhuma mensagem foi enviada.";
        contactStatus.dataset.error = "true";
      }
    });
  }

})();

/* Botões de WhatsApp: usam o número de config.js; sem número, continuam indo para o formulário. */
(function () {
  var numero = ((window.SYSORDEM_CONFIG || {}).whatsapp || "").replace(/\D/g, "");
  if (!numero) return;
  document.querySelectorAll("[data-whatsapp-cta]").forEach(function (link) {
    link.href = "https://wa.me/" + numero + "?text=" + encodeURIComponent(link.getAttribute("data-whatsapp-cta"));
    link.target = "_blank";
    link.rel = "noopener";
  });
})();

/* Esconde o botão flutuante quando um formulário está na tela, para não cobrir os campos. */
(function () {
  var botao = document.querySelector(".zap-flutuante");
  var formularios = document.querySelectorAll("#contact-form, #routine-form");
  if (!botao || !formularios.length || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(function (entradas) {
    botao.classList.toggle("is-hidden", entradas[0].isIntersecting);
  }).observe(formularios[0]);
})();
