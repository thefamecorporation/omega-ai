/* OMEGA AI — module différé : centre de gestion des 6 applications + multi-connecteurs.
   Chargé à la demande par index.html (section #sec-gestion), jamais au premier chargement. */
      "use strict";
      /* ---------- Centre de gestion : OMEGA AI gère les 6 applications ---------- */
      var MANAGED_APPS = [
        { id: "omega", slug: "omega-ai", glyph: "Ω", name: "OMEGA AI", tag: "Intelligence centrale — cette page",
          bestNote: "8,5/10", bestNoteSource: "Copilot et Perplexity, ronde R6",
          role: "Le cerveau de l'écosystème : questions, images, voix, vidéo locale, évaluations et supervision de tout le reste.",
          manages: ["Pilote les 5 assistantes : ORACLE, VISION, ÉCHO, PULSE, VIGIE", "Route chaque ordre du centre de commande vers la bonne application", "Supervise le serveur Cloudflare et affiche l'état réel, sans simulation"],
          data: "Capacités lues en direct sur /api/omega/capabilities",
          link: { label: "Supervision du serveur", state: "live", detail: "Santé, capacités et état des 6 applications lus en direct sur le serveur Cloudflare" },
          statusKind: "gateway", tab: "ask", tabLabel: "Ouvrir la console",
          keywords: ["omega", "question", "explique", "rédige", "ecris", "écris", "analyse générale"] },
        { id: "marketpulse", slug: "marketpulse", glyph: "↗", name: "MarketPulse", tag: "Marchés & trading",
          role: "Le pouls des marchés : indices, devises et or en direct, et le parcours client NDAX (ordres oui, retraits non).",
          manages: ["Affiche les cours en direct via PULSE, rafraîchis toutes les 60 s", "Prépare l'analyse d'un instrument dans la console ORACLE", "Applique les garde-fous clients : limites par client, aucun retrait, interrupteur d'arrêt"],
          data: "S&P 500, NASDAQ, or, EUR/USD via /api/quotes",
          link: { label: "Ordres NDAX réels", state: "unavailable", detail: "Connexion par client préparée (ordres oui, retraits non), pas branchée en direct — aucun ordre réel envoyé" },
          statusKind: "quotes", tab: "markets", tabLabel: "Voir les marchés",
          keywords: ["marketpulse", "market", "marché", "marche", "bourse", "trading", "ndax", "s&p", "nasdaq", "cours", "indice", "invest", "ordre", "btc", "bitcoin", "or ", "eur/usd"] },
        { id: "relay", slug: "relay", glyph: "⇄", name: "Relay", tag: "Messagerie unifiée",
          role: "Le relais de communication : toutes les boîtes du client au même endroit, chacune cloisonnée par propriétaire.",
          manages: ["Prépare résumés, brouillons et réponses via ORACLE dans la console", "Peut faire lire un message à voix haute par ÉCHO", "Supervise l'état de connexion : boîtes réelles à brancher côté serveur, aucun message simulé"],
          data: "Aucune boîte connectée côté serveur pour le moment — statut affiché tel quel",
          link: { label: "Messagerie réelle", state: "unavailable", detail: "Aucune boîte branchée côté serveur — OMEGA prépare résumés et réponses dans la console, elle ne lit aucun message réel" },
          statusKind: "pending", tab: "ask", tabLabel: "Préparer dans la console",
          keywords: ["relay", "message", "messagerie", "courriel", "email", "mail", "boîte", "boite", "inbox", "réponds au", "reponds"] },
        { id: "business", slug: "business-ultimum", glyph: "▦", name: "Business Ultimum", tag: "Gestion d'entreprise",
          role: "La suite business : clients, projets, devis et factures (TPS / TVQ / TVA), données isolées par entreprise.",
          manages: ["Aide à préparer devis, factures et textes d'entreprise via ORACLE", "Structure l'accueil client : une entreprise = ses propres données", "Supervise ce qui reste à brancher : stockage serveur par entreprise, accès par rôle"],
          data: "Structure prête — stockage serveur par entreprise à brancher",
          link: { label: "Stockage serveur par entreprise", state: "unavailable", detail: "Pas encore branché — OMEGA prépare devis et factures dans la console, rien n'est enregistré côté serveur" },
          statusKind: "pending", tab: "ask", tabLabel: "Préparer dans la console",
          keywords: ["business", "ultimum", "entreprise", "devis", "facture", "client", "projet", "tps", "tvq", "tva", "comptab"] },
        { id: "bunkers", slug: "bunkers-os-zeta", glyph: "▣", name: "Bunkers OS", tag: "Navigation sécurisée",
          role: "Le navigateur sécurisé de l'écosystème, pensé pour la recherche et la réponse automatique via OMEGA AI.",
          manages: ["Fournit le moteur de réponse : les questions de Bunkers passent par ORACLE", "Donne conseils de sécurité et de navigation via la console", "Supervise l'état réel : l'appel Questions fonctionne maintenant en direct via le nouveau serveur Cloudflare"],
          data: "Session propre à chaque client — comptes et synchronisation à brancher",
          link: { label: "Comptes et synchronisation", state: "unavailable", detail: "Pas encore branchés côté serveur — les réponses passent par la console OMEGA AI" },
          statusKind: "pending", tab: "ask", tabLabel: "Préparer dans la console",
          keywords: ["bunkers", "bunker", "navigateur", "navigation", "sécurité", "securite", "browser", "recherche web"] },
        { id: "wb1", slug: "wb1", glyph: "◆", name: "WB1", tag: "Banque numérique — ambition",
          role: "L'objectif : la banque numérique la plus sécuritaire, à but non lucratif, qui redistribue le plus possible à ses clients.",
          manages: ["Informe et éduque sur les sujets d'argent via ORACLE, sans conseil financier personnalisé déguisé", "Supervise le statut honnête : prototype, pas une banque autorisée", "Bloque tout usage réel tant qu'il n'y a ni licence ni partenaire réglementé : aucun dépôt accepté ici"],
          data: "Aucun argent réel ne transite par cette page — cadre réglementaire requis avant tout client",
          link: { label: "Banque et dépôts", state: "unavailable", detail: "WB1 n'est pas une banque autorisée : aucun dépôt accepté ici, l'argent passe par PayPal dans l'application WB1" },
          statusKind: "pending", tab: "ask", tabLabel: "Préparer dans la console",
          keywords: ["wb1", "banque", "bank", "dépôt", "depot", "compte bancaire", "épargne", "epargne", "redistribution"] }
      ];

      function appStatusEntry(app) {
        if (!state.appsStatus || !Array.isArray(state.appsStatus.apps)) return null;
        for (var i = 0; i < state.appsStatus.apps.length; i++) {
          if (state.appsStatus.apps[i].slug === app.slug) return state.appsStatus.apps[i];
        }
        return null;
      }
      function managedStatus(app) {
        /* État réel lu en direct sur /api/apps/status : la page de
           l'application est-elle joignable, vérifié par le serveur à
           l'heure indiquée dans le libellé ? C'est cette lecture qui
           fait foi — aucun compte d'applis « branchées » codé en dur. */
        var entry = appStatusEntry(app);
        if (entry) {
          var when = fmtDateTime(entry.checked_at || (state.appsStatus && state.appsStatus.checked_at));
          if (entry.online) return { cls: "live", label: "En ligne — page joignable (HTTP " + (entry.status || 200) + (entry.response_ms != null ? ", " + entry.response_ms + " ms" : "") + "), vérifié le " + when };
          return { cls: "unavailable", label: "Hors ligne selon le serveur — vérifié le " + when + (entry.error ? " (" + entry.error + ")" : "") };
        }
        if (app.statusKind === "gateway") {
          return state.health ? { cls: "live", label: "En direct — gérée par OMEGA" } : (state.lastAttempt ? { cls: "unavailable", label: "Serveur Cloudflare : injoignable" } : { cls: "unknown", label: "Vérification…" });
        }
        if (app.statusKind === "quotes") {
          if (hasDisplayableQuotes() && !state.quotesStale) return { cls: "live", label: "En direct — cours supervisés" };
          if (state.quotes) return { cls: "unknown", label: "Dernière valeur connue — marchés injoignables" };
          return state.lastAttempt ? { cls: "unavailable", label: "Marchés injoignables" } : { cls: "unknown", label: "Vérification…" };
        }
        return { cls: "unknown", label: "État non encore lu sur le serveur — vérification en cours" };
      }

      function serverVersion() {
        if (state.health && state.health.version) return String(state.health.version);
        if (state.appsStatus && state.appsStatus.server && state.appsStatus.server.version) return String(state.appsStatus.server.version);
        return null;
      }
      /* Détails de statut affichés sur chaque carte : état en ligne /
         hors ligne, temps de réponse, dernière vérification, version —
         tous lus sur l'entrée /api/apps/status de l'application.
         La version d'une application n'est publiée par le serveur que
         si l'entrée la contient : sinon c'est écrit tel quel, jamais
         inventé. */
      function appStatusRows(app) {
        var entry = appStatusEntry(app);
        var rows = [];
        if (entry) {
          rows.push({ k: "État", v: entry.online ? "En ligne" : "Hors ligne", cls: entry.online ? "ok" : "ko" });
          rows.push({ k: "Code HTTP", v: String(entry.status || (entry.online ? 200 : "—")) });
          rows.push({ k: "Temps de réponse", v: entry.response_ms != null ? entry.response_ms + " ms" : "Non mesuré" });
          rows.push({ k: "Dernière vérification", v: fmtDateTime(entry.checked_at || (state.appsStatus && state.appsStatus.checked_at)) });
          rows.push({ k: "Version", v: entry.version ? String(entry.version) : "Non publiée par le serveur" });
        } else if (app.statusKind === "gateway") {
          rows.push({ k: "État", v: state.health ? "En ligne" : (state.lastAttempt ? "Hors ligne" : "Vérification…"), cls: state.health ? "ok" : (state.lastAttempt ? "ko" : "") });
          rows.push({ k: "Temps de réponse", v: "Voir le diagnostic du serveur" });
          rows.push({ k: "Dernière vérification", v: state.lastAttempt ? fmtDateTime(state.lastAttempt) : "Pas encore vérifiée" });
          rows.push({ k: "Version", v: serverVersion() ? "Serveur fame-server v" + serverVersion() : "Non publiée par le serveur" });
        } else if (app.statusKind === "quotes") {
          var qok = hasDisplayableQuotes() && !state.quotesStale;
          rows.push({ k: "État", v: qok ? "En ligne" : (state.quotes ? "Dernière valeur connue" : (state.lastAttempt ? "Hors ligne" : "Vérification…")), cls: qok ? "ok" : (state.lastAttempt && !state.quotes ? "ko" : "") });
          rows.push({ k: "Temps de réponse", v: "Voir le diagnostic des marchés" });
          rows.push({ k: "Dernière vérification", v: state.quotes ? fmtDateTime(state.quotes.fetchedAt) : (state.lastAttempt ? fmtDateTime(state.lastAttempt) : "Pas encore vérifiée") });
          rows.push({ k: "Version", v: "Non publiée par le serveur" });
        } else {
          rows.push({ k: "État", v: "Non encore lu sur le serveur", cls: "" });
          rows.push({ k: "Temps de réponse", v: "—" });
          rows.push({ k: "Dernière vérification", v: "En attente de la lecture du serveur" });
          rows.push({ k: "Version", v: "Non publiée par le serveur" });
        }
        return rows;
      }
      function shortBadge(app) {
        var entry = appStatusEntry(app);
        if (entry) return entry.online ? { cls: "live", label: "En ligne" } : { cls: "unavailable", label: "Hors ligne" };
        var st = managedStatus(app);
        if (st.cls === "live") return { cls: "live", label: "En ligne" };
        if (st.cls === "unavailable") return { cls: "unavailable", label: "Hors ligne" };
        return { cls: "unknown", label: "Vérification…" };
      }
      /* Diagnostic par application : ce qui fonctionne (état réel lu),
         ce qui est en panne ou manquant (connexion réelle non branchée
         ou page hors ligne), et l'action à faire. Rien n'est inventé :
         les parties « manquant » sont les limites déjà affichées. */
      function appDiag(app) {
        var entry = appStatusEntry(app);
        var works = [], broken = [], action = "";
        if (entry) {
          if (entry.online) works.push("Page de l'application joignable — HTTP " + (entry.status || 200) + (entry.response_ms != null ? ", " + entry.response_ms + " ms" : "") + ", vérifié le " + fmtDateTime(entry.checked_at));
          else broken.push("Page de l'application hors ligne selon le serveur — vérifié le " + fmtDateTime(entry.checked_at) + (entry.error ? " (" + entry.error + ")" : ""));
        } else {
          broken.push("État de la page non lu sur /api/apps/status pendant ce contrôle");
        }
        if (app.id === "omega") {
          var caps = state.capabilities ? Object.keys(state.capabilities) : [];
          var liveCaps = caps.filter(function (k) { return capStatus(k) === "live"; });
          if (caps.length) works.push("Capacités du serveur lues : " + liveCaps.length + " / " + caps.length + " en direct" + (liveCaps.length ? " (" + liveCaps.join(", ") + ")" : ""));
          else broken.push("Capacités du serveur non lues pendant ce contrôle");
          var downCaps = caps.filter(function (k) { return capStatus(k) !== "live"; });
          if (downCaps.length) broken.push("Capacités non disponibles : " + downCaps.join(", "));
          action = entry && !entry.online ? "Vérifier l'hébergement de la page OMEGA AI, puis relancer « Vérifier maintenant »." : (downCaps.length ? "Les capacités non disponibles dépendent du serveur Cloudflare : vérifier son état, puis relancer le diagnostic." : "Aucune action requise — supervision à poursuivre.");
        } else if (app.id === "marketpulse") {
          var nq = state.quotes && state.quotes.quotes ? state.quotes.quotes.length : 0;
          if (nq && !state.quotesStale) works.push("Cours en direct : " + nq + " instruments reçus du serveur (relevé du " + fmtDateTime(state.quotes.fetchedAt) + ")");
          else if (state.quotes) broken.push("Marchés non relus en direct — dernière valeur connue du " + fmtDateTime(state.quotes.fetchedAt) + " affichée, étiquetée comme telle");
          else broken.push("Marchés injoignables pendant ce contrôle — aucun relevé reçu");
          broken.push("Ordres NDAX réels : connexion par client non branchée en direct — aucun ordre réel ne peut être envoyé");
          action = "Brancher la connexion NDAX par client côté serveur (ordres oui, retraits non) ; d'ici là, MarketPulse reste en lecture des cours seulement.";
        } else if (app.id === "relay") {
          works.push("Résumés et brouillons préparés par ORACLE dans la console OMEGA AI");
          broken.push("Messagerie réelle : aucune boîte branchée côté serveur — aucun message réel lu ni envoyé");
          action = "Brancher les boîtes de messagerie côté serveur ; d'ici là, Relay reste en préparation dans la console.";
        } else if (app.id === "business") {
          works.push("Devis et factures préparés par ORACLE dans la console OMEGA AI");
          broken.push("Stockage serveur par entreprise non branché — aucune donnée d'entreprise enregistrée côté serveur");
          action = "Brancher le stockage serveur par entreprise ; d'ici là, la préparation se fait dans la console et dans l'application.";
        } else if (app.id === "bunkers") {
          works.push("Recherche-réponse via la console OMEGA AI (ORACLE)");
          broken.push("Comptes clients et synchronisation non branchés côté serveur");
          action = "Brancher les comptes et la synchronisation côté serveur ; d'ici là, les réponses passent par la console OMEGA AI.";
        } else if (app.id === "wb1") {
          works.push("Information sur les dépôts via PayPal expliquée par ORACLE dans la console");
          broken.push("Banque et dépôts : WB1 n'est pas une banque autorisée — aucun dépôt accepté ici, aucun argent ne transite par cette page");
          action = "Aucune activation possible sans cadre réglementaire ni partenaire autorisé ; l'argent continue de passer par PayPal dans l'application WB1.";
        }
        if (entry && !entry.online && app.id !== "omega") action = "Vérifier l'hébergement de la page de " + app.name + ", puis relancer « Vérifier maintenant ». " + action;
        return { works: works, broken: broken, action: action };
      }

      /* Le centre de gestion est un module lourd : ses cartes ne sont
         construites que lorsque sa section est ouverte (enregistrement
         omegaLazy en fin de bloc). Tant qu'elle ne l'a pas été, les
         appels du cycle de 60 s sont simplement ignorés. */
      var manageReady = false;
      /* État ouvert/fermé des « Détails » de chaque carte, conservé
         d'un rafraîchissement à l'autre (cycle de 60 s). */
      var manageOpenFolds = {};
      function renderManage() {
        if (!manageReady) return;
        var stats = $("manageStats");
        if (stats) {
          var liveCaps = 0, totalCaps = 0;
          if (state.capabilities) {
            totalCaps = Object.keys(state.capabilities).length;
            liveCaps = Object.keys(state.capabilities).filter(function (k) { return capStatus(k) === "live"; }).length;
          }
          var liveApps = MANAGED_APPS.filter(function (a) { return managedStatus(a).cls === "live"; }).length;
          var appsLine = state.appsStatus
            ? { v: (state.appsStatus.online_count != null ? state.appsStatus.online_count : liveApps) + " / " + (state.appsStatus.total || 6), l: "Applications en ligne selon le serveur (/api/apps/status) — vérifié le " + fmtDateTime(state.appsStatus.checked_at) + (state.appsStatusAt ? " · lu à " + state.appsStatusAt.toLocaleTimeString("fr-FR") : "") }
            : { v: "…", l: "État des applications : lecture en cours sur /api/apps/status" };
          var items = [
            { v: "6", l: "Applications gérées par OMEGA AI" },
            appsLine,
            { v: state.health ? "En ligne" : (state.lastAttempt ? "Injoignable" : "…"), l: "Serveur Cloudflare" + (serverVersion() ? " — fame-server v" + serverVersion() : "") },
            { v: state.lastSuccess ? state.lastSuccess.toLocaleTimeString("fr-FR") : "—", l: "Dernière supervision réussie" + (totalCaps ? " · " + liveCaps + "/" + totalCaps + " capacités en direct" : "") }
          ];
          stats.innerHTML = "";
          items.forEach(function (it) {
            var d = document.createElement("div");
            d.className = "mstat";
            d.innerHTML = '<div class="v"></div><div class="l"></div>';
            d.querySelector(".v").textContent = it.v;
            d.querySelector(".l").textContent = it.l;
            stats.appendChild(d);
          });
        }
        var grid = $("manageGrid");
        if (!grid) return;
        grid.innerHTML = "";
        MANAGED_APPS.forEach(function (app) {
          var badge = shortBadge(app);
          var card = document.createElement("article");
          card.className = "card";
          var list = app.manages.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("");
          var rows = appStatusRows(app).map(function (r) {
            return '<div class="row"><span class="k">' + esc(r.k) + '</span><span class="v' + (r.cls ? " " + r.cls : "") + '">' + esc(r.v) + "</span></div>";
          }).join("");
          var linkBadge = app.link.state === "live"
            ? '<span class="badge live">Active</span>'
            : '<span class="badge unavailable">Indisponible</span>';
          card.innerHTML =
            '<div class="top"><div style="display:flex;gap:10px;align-items:center"><div class="avatar" aria-hidden="true">' + esc(app.glyph) + "</div>" +
            '<div><h3>' + esc(app.name) + '</h3><p class="client-tag" style="color:var(--accent)">' + esc(app.tag) + "</p></div></div>" +
            '<span class="badge ' + badge.cls + '">' + esc(badge.label) + "</span></div>" +
            '<div class="app-status" aria-label="Statut réel de ' + esc(app.name) + '">' + rows + "</div>" +
            '<p class="app-link"><span class="lk">' + esc(app.link.label) + " :</span>" + linkBadge + "</p>" +
            (app.bestNote ? '<p class="best-note"><b>Meilleure note reçue : ' + esc(app.bestNote) + "</b> — " + esc(app.bestNoteSource) + " (meilleure note individuelle, pas une moyenne)</p>" : "") +
            '<details class="fold" data-fold="' + esc(app.id) + '"' + (manageOpenFolds[app.id] ? " open" : "") + '><summary>Détails</summary>' +
            '<p class="role" style="margin-top:8px">' + esc(app.role) + "</p>" +
            '<p class="flabel" style="margin:10px 0 5px">Ce qu\'OMEGA gère pour cette application</p><ul class="manage-list">' + list + "</ul>" +
            '<p class="endpoint" style="margin-top:8px">' + esc(app.data) + "</p>" +
            '<p class="detail" style="margin-top:6px">' + esc(app.link.detail) + "</p></details>" +
            '<div class="foot">' +
              '<button class="btn small primary" type="button" data-manage-open>' + esc(app.tabLabel) + "</button>" +
              '<button class="btn small" type="button" data-manage-ask>Demander à OMEGA</button>' +
              '<a class="btn small" href="https://thefamecorporation.github.io/' + app.slug + '/" target="_blank" rel="noopener">Ouvrir l\'application</a>' +
              '<a class="btn small" href="https://github.com/thefamecorporation/' + app.slug + '" target="_blank" rel="noopener">Voir sur GitHub</a>' +
            "</div>";
          var fold = card.querySelector("details.fold");
          if (fold) fold.addEventListener("toggle", function () { manageOpenFolds[app.id] = fold.open; });
          card.querySelector("[data-manage-open]").addEventListener("click", function () {
            if (app.id === "marketpulse") { activateTab("markets", true); return; }
            if (app.id === "omega") { activateTab("ask", true); return; }
            activateTab("ask", true);
            var input = $("askInput");
            if (input) { input.value = "Pour " + app.name + " (" + app.tag + ") : "; input.focus(); }
          });
          card.querySelector("[data-manage-ask]").addEventListener("click", function () {
            var sel = $("dispatchApp"), inp = $("dispatchInput");
            if (sel) sel.value = app.id;
            if (inp) { inp.value = ""; inp.placeholder = "Ton ordre pour " + app.name + "…"; inp.focus(); inp.scrollIntoView({ behavior: "smooth", block: "center" }); }
          });
          grid.appendChild(card);
        });
      }

      function detectApp(text) {
        var t = " " + String(text || "").toLowerCase() + " ";
        var best = null, bestHits = 0;
        MANAGED_APPS.forEach(function (app) {
          var hits = 0;
          app.keywords.forEach(function (k) { if (t.indexOf(k) !== -1) hits++; });
          if (hits > bestHits) { bestHits = hits; best = app; }
        });
        return bestHits ? best : MANAGED_APPS[0];
      }

      var dispatchForm = $("dispatchForm");
      if (dispatchForm) {
        dispatchForm.addEventListener("submit", function (ev) {
          ev.preventDefault();
          var text = $("dispatchInput").value.trim();
          var msg = $("dispatchMsg");
          if (!text) { showMsg(msg, "Écris d'abord ton ordre pour OMEGA.", "err"); return; }
          var choice = $("dispatchApp").value;
          var app = choice === "auto" ? detectApp(text) : MANAGED_APPS.filter(function (a) { return a.id === choice; })[0] || MANAGED_APPS[0];
          var low = text.toLowerCase();
          /* Routage fin à l'intérieur d'OMEGA AI : image, voix, vidéo, marchés */
          if (app.id === "omega" && /(image|dessin|illustration|affiche|portrait)/.test(low)) {
            activateTab("image", true);
            var ii = $("imageInput"); if (ii) { ii.value = text; ii.focus(); }
            showMsg(msg, "OMEGA a routé ta demande vers OMEGA AI · VISION (Images). La description est prête dans le module Images — lance la génération là-bas.", "ok");
            return;
          }
          if (app.id === "omega" && /(voix|lis |lecture|audio|mp3|à voix haute)/.test(low)) {
            activateTab("voice", true);
            showMsg(msg, "OMEGA a routé ta demande vers OMEGA AI · ÉCHO (Voix) : ÉCHO parle avec la voix de ton navigateur — elle parle, mais ne produit pas de fichier MP3 téléchargeable.", "info");
            return;
          }
          if (app.id === "marketpulse" && /(voir|affiche|montre|consulter)/.test(low) && /(cours|marché|marche|bourse|indice)/.test(low)) {
            activateTab("markets", true);
            /* Le message reflète l'état réel des cours, jamais « en direct » par défaut. */
            if (state.quotes && !state.quotesStale) {
              showMsg(msg, "OMEGA a routé ta demande vers MarketPulse · PULSE (Marchés) : les cours en direct sont ouverts — dernier relevé à " + fmtTime(state.quotes.fetchedAt) + ".", "ok");
            } else if (state.quotes) {
              showMsg(msg, "OMEGA a routé ta demande vers MarketPulse · PULSE (Marchés), mais le serveur Cloudflare est injoignable : seule la dernière valeur connue est affichée (relevé du " + fmtDateTime(state.quotes.fetchedAt) + ") — ce n'est pas du direct.", "info");
            } else {
              showMsg(msg, "OMEGA a routé ta demande vers MarketPulse · PULSE (Marchés), mais les marchés sont injoignables à cet instant et aucun relevé n'est en cache : le module affiche cet état réel, pas des cours inventés.", "err");
            }
            return;
          }
          activateTab("ask", true);
          var input = $("askInput");
          if (input) {
            input.value = "[Gestion OMEGA — application : " + app.name + " · " + app.tag + "] " + text;
            input.focus();
          }
          showMsg(msg, "OMEGA a routé ta demande vers " + app.name + " (" + app.tag + "). Elle est préparée dans la console ORACLE, étiquetée pour cette application — appuie sur « Demander à OMEGA » pour l'envoyer. État actuel de l'application : " + managedStatus(app).label + ".", "ok");
        });
      }

      function diagRow(name, ok, detail) {
        var d = document.createElement("div");
        d.className = "test";
        d.innerHTML = (ok ? '<span class="badge live">OK</span>' : '<span class="badge unavailable">À vérifier</span>') +
          '<span class="name">' + esc(name) + '</span><span class="res">' + esc(detail) + "</span>";
        return d;
      }
      /* Bloc de diagnostic d'une application : ce qui fonctionne, ce
         qui est en panne ou manquant, et l'action à faire — à partir
         de l'état réel lu pendant ce contrôle (appDiag). */
      function diagAppBlock(app) {
        var d = appDiag(app);
        var entry = appStatusEntry(app);
        var online = entry ? !!entry.online : managedStatus(app).cls === "live";
        var meta = entry
          ? "HTTP " + (entry.status || 200) + (entry.response_ms != null ? " · " + entry.response_ms + " ms" : "") + " · vérifié le " + fmtDateTime(entry.checked_at)
          : "État de la page non lu pendant ce contrôle";
        var el = document.createElement("div");
        el.className = "diag-app";
        el.innerHTML =
          '<div class="dh"><span class="name">' + esc(app.name) + "</span>" +
          (online ? '<span class="badge live">En ligne</span>' : '<span class="badge unavailable">À vérifier</span>') +
          '<span class="meta">' + esc(meta) + "</span></div>" +
          '<div class="dl">' +
          d.works.map(function (w) { return '<div class="row"><span class="k ok">Fonctionne</span><span>' + esc(w) + "</span></div>"; }).join("") +
          d.broken.map(function (b) { return '<div class="row"><span class="k ko">En panne / manquant</span><span>' + esc(b) + "</span></div>"; }).join("") +
          '<div class="row"><span class="k act">Action à faire</span><span>' + esc(d.action) + "</span></div>" +
          "</div>";
        return el;
      }
      var runDiagBtn = $("runDiagnostic");
      if (runDiagBtn) {
        runDiagBtn.addEventListener("click", function () {
          if (typeof omegaEnsure === "function") omegaEnsure("manage");
          var out = $("diagOut");
          out.innerHTML = "";
          var badge = $("supervisionBadge");
          badge.className = "badge unknown"; badge.textContent = "Diagnostic en cours…";
          runDiagBtn.disabled = true;
          runDiagBtn.innerHTML = '<span class="spin"></span> Diagnostic en cours…';
          function timed(url) { return fetchTimed(url, 8000); }
          Promise.all([fetchTimedFailover("/api/health", 8000), fetchTimedFailover("/api/omega/capabilities", 8000), fetchTimedFailover("/api/quotes", 8000), fetchTimedFailover("/api/apps/status", 8000)]).then(function (res) {
            var when = new Date().toLocaleTimeString("fr-FR");
            if (res[0].ok) { state.health = res[0].data; cacheHealth = { data: res[0].data, at: Date.now() }; }
            if (res[1].ok && res[1].data) { state.capabilities = res[1].data.capabilities || res[1].data; }
            if (res[2].ok && res[2].data) { state.quotes = res[2].data; state.quotesStale = false; cacheQuotes = { data: res[2].data, at: Date.now() }; persistQuotes(res[2].data); }
            if (res[3].ok && res[3].data) { state.appsStatus = res[3].data; state.appsStatusAt = new Date(); }
            state.lastAttempt = new Date();
            if (res[0].ok || res[1].ok || res[2].ok || res[3].ok) state.lastSuccess = state.lastAttempt;
            out.appendChild(diagRow("Serveur Cloudflare (fame-server" + (serverVersion() ? " v" + serverVersion() : "") + ")", res[0].ok, res[0].ok ? "HTTP " + res[0].status + " · " + res[0].ms + " ms · " + when : (res[0].timeout ? "Délai dépassé (8 s) · " + when : "Injoignable · HTTP " + res[0].status + " · " + when)));
            MANAGED_APPS.forEach(function (app) {
              out.appendChild(diagAppBlock(app));
            });
            badge.className = "badge " + (res[0].ok ? "live" : "unavailable");
            badge.textContent = "Dernier diagnostic : " + when;
            renderStatusBar(); renderTicker(); renderQuotesTable(); renderManage(); refreshTabDots();
            runDiagBtn.disabled = false;
            runDiagBtn.textContent = "Lancer le diagnostic des 6 applications";
          });
        });
      }
      var refreshAllBtn = $("refreshAllBtn");
      if (refreshAllBtn) {
        refreshAllBtn.addEventListener("click", function () {
          if (typeof omegaEnsure === "function") omegaEnsure("manage");
          var meta = $("verifyMeta");
          refreshAllBtn.disabled = true;
          refreshAllBtn.innerHTML = '<span class="spin"></span> Vérification des 6 applications…';
          if (meta) meta.textContent = "Vérification en cours : état des 6 applications relu en direct sur le serveur (/api/apps/status)…";
          cycle(true).then(function () {
            renderManage();
            refreshAllBtn.disabled = false;
            refreshAllBtn.textContent = "Vérifier maintenant";
            var at = new Date();
            if (meta) {
              meta.textContent = state.appsStatus
                ? "Dernière vérification manuelle : " + at.toLocaleTimeString("fr-FR") + " — " + (state.appsStatus.online_count != null ? state.appsStatus.online_count : "?") + " / " + (state.appsStatus.total || 6) + " applications en ligne selon le serveur (vérifié par le serveur le " + fmtDateTime(state.appsStatus.checked_at) + ")."
                : "Dernière vérification manuelle : " + at.toLocaleTimeString("fr-FR") + " — le serveur n'a pas répondu, les cartes gardent la dernière lecture connue avec sa date.";
            }
            var badge = $("supervisionBadge");
            if (badge) {
              badge.className = "badge " + (state.appsStatus ? "live" : "unavailable");
              badge.textContent = "Dernière vérification : " + at.toLocaleTimeString("fr-FR");
            }
          });
        });
      }
      var reportBtn = $("reportBtn");
      if (reportBtn) {
        reportBtn.addEventListener("click", function () {
          var now = new Date();
          var lines = [];
          lines.push("RAPPORT DE GESTION OMEGA AI — Fame Software");
          lines.push("Généré le " + now.toLocaleString("fr-FR"));
          lines.push("");
          lines.push("Serveur Cloudflare : " + (state.health ? "en ligne" : (state.lastAttempt ? "injoignable (dernière tentative " + state.lastAttempt.toLocaleTimeString("fr-FR") + ")" : "non vérifiée")) + (serverVersion() ? " — fame-server v" + serverVersion() : ""));
          lines.push("Serveur utilisé pour les appels publics : " + (state.activeServer === "backup" ? "serveur de secours (fame-server-backup) — bascule automatique, le principal n'a pas répondu" : "serveur principal (fame-server)") + ". PayPal et admin : serveur principal uniquement, le secours n'a pas ces secrets.");
          lines.push("État des applications (/api/apps/status) : " + (state.appsStatus ? (state.appsStatus.online_count != null ? state.appsStatus.online_count : "?") + " / " + (state.appsStatus.total || 6) + " en ligne — vérifié par le serveur le " + fmtDateTime(state.appsStatus.checked_at) + (state.appsStatusAt ? ", lu à " + state.appsStatusAt.toLocaleTimeString("fr-FR") : "") : "non lu (serveur injoignable au moment du rapport)"));
          lines.push("Marchés : " + (state.quotes ? state.quotes.quotes.length + " instruments, relevé du " + fmtDateTime(state.quotes.fetchedAt) + (state.quotesStale ? " (dernière valeur connue — serveur Cloudflare injoignable au moment du rapport)" : "") : "aucun relevé reçu"));
          if (state.capabilities) {
            lines.push("Capacités : " + Object.keys(state.capabilities).map(function (k) { return k + " = " + (STATUS_FR[capStatus(k)] || "Inconnu"); }).join(" · "));
          } else {
            lines.push("Capacités : non lues (serveur Cloudflare injoignable au moment du rapport)");
          }
          lines.push("");
          lines.push("LES 6 APPLICATIONS GÉRÉES PAR OMEGA AI — STATUT ET DIAGNOSTIC");
          MANAGED_APPS.forEach(function (app, i) {
            lines.push("");
            lines.push((i + 1) + ". " + app.name + " — " + app.tag);
            appStatusRows(app).forEach(function (r) { lines.push("   " + r.k + " : " + r.v); });
            lines.push("   " + app.link.label + " : " + (app.link.state === "live" ? "active" : "INDISPONIBLE") + " — " + app.link.detail);
            var dg = appDiag(app);
            dg.works.forEach(function (w) { lines.push("   Fonctionne : " + w); });
            dg.broken.forEach(function (b) { lines.push("   En panne / manquant : " + b); });
            lines.push("   Action à faire : " + dg.action);
            if (app.bestNote) lines.push("   Meilleure note reçue : " + app.bestNote + " (" + app.bestNoteSource + " ; meilleure note individuelle, pas une moyenne).");
          });
          lines.push("");
          lines.push("PORTÉE DE LA SUPERVISION");
          lines.push("OMEGA supervise : santé et version du serveur Cloudflare, disponibilité des 6 applications (en ligne / hors ligne, temps de réponse, dernière vérification), diagnostic par application et routage des commandes.");
          lines.push("OMEGA ne peut pas créer les connexions réelles manquantes — elles restent indisponibles : messagerie Relay, ordres NDAX de MarketPulse, banque WB1, stockage serveur de Business Ultimum, comptes et synchronisation de Bunkers OS Zeta.");
          lines.push("");
          if (typeof MC_DEFS !== "undefined" && typeof mcResults !== "undefined") {
            lines.push("");
            lines.push("MULTI-CONNECTEURS (dernière vérification du panneau)");
            MC_DEFS.forEach(function (c) {
              var r = mcResults[c.id];
              lines.push("   " + c.name + " : " + (r ? (r.ok ? "joignable" : "injoignable") + " · " + r.ms + " ms · vérifié à " + r.at.toLocaleTimeString("fr-FR") + (r.detail ? " · " + r.detail : "") : "non vérifié"));
            });
          }
          lines.push("");
          lines.push("Politique : réel ou rien — aucune simulation, aucun statut inventé dans ce rapport.");
          var text = lines.join("\n");
          var out = $("reportOut");
          out.innerHTML = "";
          var pre = document.createElement("pre");
          pre.style.cssText = "white-space:pre-wrap;word-break:break-word;background:var(--panel-2);border:1px solid var(--line);border-radius:8px;padding:13px 15px;font-size:.88rem;margin:0";
          pre.textContent = text;
          out.appendChild(pre);
          var blob = new Blob([text], { type: "text/plain;charset=utf-8" });
          var url = URL.createObjectURL(blob);
          var a = document.createElement("a");
          a.className = "btn small primary"; a.href = url; a.download = "omega-rapport-gestion.txt"; a.textContent = "Télécharger le rapport (.txt)";
          out.appendChild(a);
          showMsg($("reportMsg"), "Rapport de gestion généré à " + now.toLocaleTimeString("fr-FR") + " à partir de l'état réel lu à cet instant.", "ok");
        });
      }

      /* ---------- Multi-connecteurs : surveillance en direct ----------
         Chaque connecteur actif est sondé depuis le navigateur : statut,
         temps de réponse, dernière vérification. Les deux serveurs
         Cloudflare sont lus via leur /api/health (JSON) ; les sites
         externes (GitHub Pages, NDAX, Google Flow,
         MusicFX, Spotify) sont sondés en mode no-cors : seule leur
         joignabilité est mesurable ainsi, jamais un état de compte.
         PayPal est lu dans le /api/health du serveur principal — le
         seul qui a les secrets ; le secours ne le portera jamais.
         L'ancienne passerelle n'est plus sondée : elle est retirée,
         remplacée par le serveur Cloudflare et la voix du navigateur. */
      var MC_DEFS = [
        { id: "primary", name: "Serveur principal", host: "fame-server.thastevefame.workers.dev", note: "Cloudflare Workers — c'est lui qui porte PayPal et les fonctions admin." },
        { id: "backup", name: "Serveur de secours", host: "fame-server-backup.thastevefame.workers.dev", note: "Copie du principal — prend le relais des appels publics si le principal tombe. Aucun secret PayPal / admin." },
        { id: "gateway", name: "Passerelle Fame", host: "Retirée", note: "Retirée — remplacée par le serveur Cloudflare et la voix du navigateur." },
        { id: "github", name: "GitHub Pages", host: "thefamecorporation.github.io", note: "Héberge les pages publiques des 6 applications." },
        { id: "paypal", name: "PayPal (via le serveur)", host: "fame-server.thastevefame.workers.dev/api/health", note: "Configuré sur le serveur principal seulement — lu en direct dans son /api/health (paypal_configured). Jamais sur le secours." },
        { id: "ndax", name: "NDAX", host: "www.ndax.io", note: "Joignabilité du site public seulement — aucune connexion de compte testée ici." },
        { id: "flow", name: "Google Flow", host: "labs.google/fx/tools/flow", note: "Joignabilité du site public seulement — OMEGA prépare les prompts, la génération se fait dans ton compte Google." },
        { id: "musicfx", name: "MusicFX — Google Flow Music", host: "flowmusic.app", note: "Joignabilité du site public seulement — même limite que Google Flow." },
        { id: "spotify", name: "Spotify", host: "open.spotify.com", note: "Joignabilité du site public seulement — source d'analyse de la banque de sons, aucun compte testé ici." }
      ];
      var mcResults = {};
      var mcRunning = false;
      var mcStarted = false;

      function mcProbeReach(url, timeoutMs) {
        var s = Date.now();
        var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
        var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs || 8000) : null;
        return fetch(url, ctrl ? { mode: "no-cors", signal: ctrl.signal } : { mode: "no-cors" }).then(function () {
          if (timer) clearTimeout(timer);
          return { ok: true, ms: Date.now() - s, timeout: false };
        }).catch(function (e) {
          if (timer) clearTimeout(timer);
          return { ok: false, ms: Date.now() - s, timeout: !!(e && e.name === "AbortError") };
        });
      }
      function mcHealthDetail(data) {
        if (!data) return "Aucune donnée de santé reçue";
        var parts = [];
        if (data.version) parts.push("fame-server v" + data.version);
        parts.push("PayPal " + (data.paypal_configured ? "configuré" : "NON configuré"));
        parts.push("admin " + (data.admin_configured ? "configuré" : "NON configuré"));
        return parts.join(" · ");
      }
      function renderConnectors() {
        var grid = $("mcGrid");
        if (!grid) return;
        var activeEl = $("mcActiveServer"), activeBadge = $("mcActiveBadge"), badge = $("mcBadge"), meta = $("mcMeta");
        var p = mcResults.primary, b = mcResults.backup;
        if (activeEl && activeBadge) {
          if (p && !p.ok && b && !b.ok) {
            activeEl.textContent = "Aucun — les deux serveurs Cloudflare sont injoignables";
            activeBadge.className = "badge unavailable"; activeBadge.textContent = "Injoignable";
          } else if (state.activeServer === "backup") {
            activeEl.textContent = "Serveur de secours — fame-server-backup.thastevefame.workers.dev";
            activeBadge.className = "badge live"; activeBadge.textContent = "Bascule active : secours";
          } else {
            activeEl.textContent = "Serveur principal — fame-server.thastevefame.workers.dev";
            activeBadge.className = "badge " + (p ? "live" : "unknown"); activeBadge.textContent = p ? "Principal actif" : "…";
          }
        }
        grid.innerHTML = "";
        MC_DEFS.forEach(function (c) {
          var r = mcResults[c.id];
          var card = document.createElement("div");
          card.className = "mc-conn";
          var retired = c.id === "gateway";
          var badgeCls = retired ? "manual" : !r ? "unknown" : r.ok ? "live" : "unavailable";
          var badgeTxt = retired ? "Retirée" : !r ? "Non vérifié" : r.ok ? "Joignable" : "Injoignable";
          card.innerHTML =
            '<div class="ch"><span class="cname">' + esc(c.name) + '</span><span class="badge ' + badgeCls + '">' + badgeTxt + "</span></div>" +
            '<div class="curl">' + esc(c.host) + "</div>" +
            (retired
              ? '<div class="cmeta"><span>Temps de réponse : <b>—</b></span><span>Dernière vérification : <b>— (plus sondée)</b></span></div>'
              : '<div class="cmeta"><span>Temps de réponse : <b>' + (r ? r.ms + " ms" : "—") + '</b></span><span>Dernière vérification : <b>' + (r ? esc(r.at.toLocaleTimeString("fr-FR")) : "—") + "</b></span></div>") +
            (r && r.detail && !retired ? '<div class="cmeta"><span>' + esc(r.detail) + "</span></div>" : "") +
            '<div class="cnote">' + esc(c.note) + "</div>";
          grid.appendChild(card);
        });
        var checked = MC_DEFS.filter(function (c) { return c.id !== "gateway" && mcResults[c.id]; });
        var okCount = checked.filter(function (c) { return mcResults[c.id].ok; }).length;
        if (badge && checked.length) {
          badge.className = "badge " + (okCount === checked.length ? "live" : okCount === 0 ? "unavailable" : "unknown");
          badge.textContent = okCount + " / " + checked.length + " connecteurs joignables";
        }
        if (meta && checked.length) {
          var last = checked.map(function (c) { return mcResults[c.id].at.getTime(); }).sort(function (x, y) { return y - x; })[0];
          meta.textContent = "Dernière vérification des connecteurs : " + new Date(last).toLocaleTimeString("fr-FR") + " — revérification automatique toutes les 60 s.";
        }
      }
      function mcCheckAll() {
        if (mcRunning) return Promise.resolve();
        mcRunning = true;
        var btn = $("mcRefreshBtn");
        if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Vérification des connecteurs…'; }
        var jobs = [];
        jobs.push(fetchTimed(GW + "/api/health", 8000).then(function (r) {
          mcResults.primary = { ok: r.ok, ms: r.ms, at: new Date(), detail: r.ok ? mcHealthDetail(r.data) : (r.timeout ? "Délai dépassé (8 s)" : "Injoignable (HTTP " + r.status + ")") };
          mcResults.paypal = r.ok
            ? { ok: !!(r.data && r.data.paypal_configured), ms: r.ms, at: new Date(), detail: r.data ? "paypal_configured : " + (r.data.paypal_configured ? "oui" : "non") + " · admin_configured : " + (r.data.admin_configured ? "oui" : "non") + " — lus sur /api/health du serveur principal" : "Santé reçue sans détail PayPal" }
            : { ok: false, ms: r.ms, at: new Date(), detail: "Non vérifiable : le serveur principal ne répond pas — et PayPal n'existe pas sur le serveur de secours" };
        }));
        jobs.push(fetchTimed(GW_BACKUP + "/api/health", 8000).then(function (r) {
          mcResults.backup = { ok: r.ok, ms: r.ms, at: new Date(), detail: r.ok ? mcHealthDetail(r.data) : (r.timeout ? "Délai dépassé (8 s)" : "Injoignable (HTTP " + r.status + ")") };
        }));
        mcResults.gateway = { retired: true, ok: false, ms: null, at: new Date(), detail: "Retirée — remplacée par le serveur Cloudflare et la voix du navigateur." };
        var reach = [
          ["github", "https://thefamecorporation.github.io/"],
          ["ndax", "https://www.ndax.io/"],
          ["flow", "https://labs.google/fx/tools/flow"],
          ["musicfx", "https://flowmusic.app/"],
          ["spotify", "https://open.spotify.com/"]
        ];
        reach.forEach(function (pair) {
          jobs.push(mcProbeReach(pair[1], 8000).then(function (r) {
            mcResults[pair[0]] = { ok: r.ok, ms: r.ms, at: new Date(), detail: r.ok ? "Site public joignable (joignabilité seulement, aucun compte testé)" : (r.timeout ? "Délai dépassé (8 s)" : "Site injoignable depuis ce navigateur") };
          }));
        });
        return Promise.all(jobs).then(function () {
          mcRunning = false;
          if (btn) { btn.disabled = false; btn.textContent = "Vérifier les connecteurs"; }
          renderConnectors();
        });
      }
      function mcStart() {
        renderConnectors();
        if (mcStarted) return;
        mcStarted = true;
        mcCheckAll();
        setInterval(function () { if (!document.hidden) mcCheckAll(); }, 60000);
      }
      var mcBtn = $("mcRefreshBtn");
      if (mcBtn) mcBtn.addEventListener("click", function () { mcCheckAll(); });

      /* Démarrage différé : le centre de gestion ne se construit que
         lorsque sa section approche de l'écran. */
      if (typeof omegaLazy === "function") {
        omegaLazy("manage", function () { manageReady = true; renderManage(); mcStart(); }, document.getElementById("sec-gestion"));
      } else { manageReady = true; renderManage(); mcStart(); }
