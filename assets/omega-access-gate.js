/* omega-access-gate.js — Acces OMEGA AI reserve aux comptes inscrits (Steve, 2026-12-07).
 * v1.5 (Steve, 2026-12-07) — ordre de la boîte de connexion : le formulaire
 *   de connexion (courriel, mot de passe, double PIN, « Se connecter ») est
 *   désormais EN HAUT, la création de compte EN DESSOUS (index.html,
 *   panneaux #fame-pin-login / #fame-pin-create-account inversés). Le focus
 *   à l'ouverture de la boîte va donc sur le champ courriel de connexion.
 * v1.4 (Steve, 2026-12-07) — v1.3 + correctif B (debug acces createur) :
 *   session rejetee 401/404 -> jeton local efface avant lock(), sinon
 *   la modale n'affiche plus le formulaire de connexion.
 * v1.3 (Steve, 2026-12-07) — v1.2 + correctif formulaire invisible (voir v1.3 ci-bas).
 * v1.2 (Steve, 2026-12-07) — gate remis sur l'interface chat simple, SANS
 *   panneau de creation MP3/JPG/MP4/Hyper-Mastering, SANS bouton
 *   Telechargement, SANS panneau des connecteurs, SANS barre Compte createur.
 * - La boite de connexion flottante s'ouvre AUTOMATIQUEMENT a l'ouverture
 *   de la page quand l'utilisateur n'est pas connecte / compte non verifie.
 * - Connexion OBLIGATOIRE, SANS CONTOURNEMENT : aucun bouton de
 *   contournement. Fermer la boite la rouvre avec « Connexion requise ».
 * - DECONNEXION AUTOMATIQUE apres 1 HEURE SANS UTILISATION (aucune
 *   activite : clic, touche, envoi). Tant qu'il y a utilisation, la
 *   session reste active sans limite cote client (l'horodatage de
 *   derniere activite est mis a jour a chaque activite). Apres 1 h sans
 *   utilisation : vraie deconnexion (FamePin.logout) + boite de
 *   RECONNEXION MANUELLE a la prochaine ouverture / activite. Aucune
 *   reconnexion automatique silencieuse n'est tentee.
 * - UNE SEULE CONNEXION par compte et par application : si le meme
 *   compte essaie de se connecter une deuxieme fois, la 2e connexion est
 *   REFUSEE avec « Ce compte est déjà connecté sur cette application ».
 *   Option choisie : REFUS de la 2e connexion (la plus sure : elle ne
 *   deconnecte jamais une session active legitime ; la plus simple a
 *   verifier cote serveur : un 2e login retourne 409 avec ce message).
 *   Garde-fou cote client UNIQUEMENT entre onglets du meme navigateur
 *   (verrou localStorage + battement de coeur) : il ne peut pas voir un
 *   autre appareil / navigateur. La vraie unicite doit etre appliquee
 *   COTE SERVEUR (travail backend, Kit1) — voir « SPEC SERVEUR » ci-bas.
 * - Chat bloque tant qu'aucun compte actif n'est VERIFIE COTE SERVEUR
 *   (GET /api/pin/status avec X-Login-Session). Si le serveur ne peut
 *   pas verifier, l'acces reste bloque avec un message clair.
 * v1.3 (Steve, 2026-12-07) — CORRECTIF BUG FORMULAIRE INVISIBLE :
 *   la modale s'affichait (titre + « Revérifier ma connexion » + « Fermer »)
 *   mais AUCUN formulaire de connexion n'était visible : la section
 *   #fame-pin, déplacée dans la modale par mountPinSection(), restait
 *   masquée par la règle assets/omega.css:497
 *   « body.omega-simple-only section:not(#sec-chat-simple):not(#fame-connexion)
 *     { display: none !important; } » (spécificité 0,3,2 : les deux :not()
 *   comptent comme des ID), qui BATTAIT la règle du gate
 *   « #fame-login-modal-overlay #fame-pin » (0,2,0). Correctif en défense
 *   en profondeur : (a) sélecteur renforcé 0,4,2 dans le CSS injecté,
 *   (b) style en ligne !important posé sur la section au montage et
 *   retiré au démontage, (c) exception :not(#fame-pin) ajoutée dans
 *   omega.css:497 (la section reste masquée en page par
 *   index.html « #fame-pin{display:none!important} »).
 * - Aucun identifiant ni PIN n'est lu, stocke ou envoye ici : la connexion
 *   et les PIN passent par FamePin (assets/fame-pin.js), deja en place.
 *   Ce fichier ne fait que verifier la session et verrouiller l'interface.
 *   Le verrou de session unique ne contient que courriel + horodatage.
 *
 * SPEC SERVEUR — unicite de session (Kit1, backend) :
 *   - Registre des sessions actives (KV ou D1) : cle
 *     session:{app}:{account_id} -> {token_id, created_at, expires_at}.
 *     KV dispose d'un TTL : faire expirer l'entree avec la session.
 *   - POST /api/accounts/login : si une session active non expiree existe
 *     pour ce compte + cette application -> 409
 *     {error:"already_connected",
 *      message:"Ce compte est déjà connecté sur cette application"}.
 *     Ne jamais creer de 2e session, ne jamais deconnecter la 1re.
 *   - Supprimer l'entree a la deconnexion et a l'expiration (TTL) ; la
 *     deconnexion auto apres 1 h sans utilisation doit aussi la liberer.
 *   - FamePin devrait emettre un evenement « fame-pin:login-failed »
 *     {code:"already_connected"} quand le login est refuse : ce gate
 *     l'ecoute deja et affiche la boite « Compte déjà connecté ».
 *
 * LIMITE HONNETE (serveur actuel, v1.3.41) : les jetons FamePin vivent
 *   en sessionStorage et les sessions serveur durent 15 MIN FIXES
 *   (expires_in_seconds:900, sans rafraichissement dans le contrat
 *   documente). Consequences : (1) fermer l'onglet efface le jeton, donc
 *   la reconnexion complete (compte + PIN) reste necessaire apres une
 *   fermeture d'onglet ; (2) meme un utilisateur ACTIF devra se
 *   reconnecter au bout de 15 min maximum, tant que le serveur n'offre
 *   pas de session glissante / d'1 h ni d'endpoint de rafraichissement.
 *   La regle « sans limite tant qu'il y a utilisation » exige donc un
 *   travail backend : sessions glissantes (prolongees a chaque appel
 *   authentifie) ou POST /api/accounts/refresh + sessions serveur d'1 h.
 *   (3) Sans registre de sessions actives cote serveur, l'unicite « une
 *   seule connexion par compte » n'est pas garantie entre appareils /
 *   navigateurs : seul le garde-fou meme navigateur de ce fichier
 *   s'applique en attendant le backend.
 *   Ce fichier ne garde que des horodatages / un marqueur (jamais un
 *   jeton ni un secret) et n'invente jamais un compte actif : seul le
 *   serveur (GET /api/pin/status avec X-Login-Session) valide l'acces.
 */
(function () {
  "use strict";
  var SERVER = "https://fame-server.thastevefame.workers.dev";
  var APP = "omega-ai";
  /* Appareil de confiance de Steve (owner) — voir assets/fame-trusted-device.js. */
  function trusted() { return window.FameTrustedDevice || null; }
  var SESSION_KEEP_MS = 3600000; // 1 heure apres la derniere utilisation
  var LS_LAST_ACTIVITY = "omega-last-activity"; // horodatage (ms) — jamais un jeton
  var LS_HAD_SESSION = "omega-had-session"; // "1" si une session a deja ete ouverte ici
  var ACTIVITY_THROTTLE_MS = 30000;
  var lastActivityWrite = 0;
  var locked = true, verifiedOnce = false, overlay = null, pinSection = null, pinPlaceholder = null, reconnectMode = false;
  var idleAutoLogout = false; // deconnexion auto 1 h sans utilisation en cours
  var conflictEmail = ""; // 2e connexion refusee : courriel en conflit

  /* ---- session unique : verrou meme navigateur (garde-fou seulement) ---- */
  var LOCK_KEY = "omega-session-lock-v1";
  var LOCK_STALE_MS = 180000; // verrou perime apres 3 min sans battement (onglet ferme / plante)
  var LOCK_HB_MS = 30000;
  var tabId = "tab-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  var lockOwner = false;
  function readLock() { try { var raw = window.localStorage.getItem(LOCK_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }
  function lockFresh(l) { return !!(l && l.app === APP && l.hb && (Date.now() - l.hb) < LOCK_STALE_MS); }
  function claimLock(email) {
    try { window.localStorage.setItem(LOCK_KEY, JSON.stringify({ app: APP, email: email, tab: tabId, hb: Date.now() })); } catch (e) {}
    lockOwner = true;
  }
  function heartbeatLock() {
    if (!lockOwner) return;
    var l = readLock();
    if (l && l.tab === tabId) { l.hb = Date.now(); try { window.localStorage.setItem(LOCK_KEY, JSON.stringify(l)); } catch (e) {} }
  }
  function releaseLock() {
    if (!lockOwner) return;
    var l = readLock();
    if (l && l.tab === tabId) { try { window.localStorage.removeItem(LOCK_KEY); } catch (e) {} }
    lockOwner = false;
  }
  function otherTabHoldsLock(email) {
    if (!email) return false;
    var l = readLock();
    return !!(l && lockFresh(l) && l.tab !== tabId && l.email === email && l.app === APP);
  }

  var STR = {
    fr: {
      title: "Connexion requise — OMEGA AI",
      lede: "OMEGA AI est réservé aux comptes inscrits. Connectez-vous ou créez un compte pour utiliser le chat.",
      notLoggedIn: "Vous n'êtes pas connecté. Connectez-vous ou créez un compte ci-dessous.",
      sessionInvalid: "Votre session n'est plus valable côté serveur. Reconnectez-vous.",
      serverDown: "Vérification impossible : le serveur ne répond pas. Accès bloqué — réessayez dans un instant, aucune connexion n'est accordée sans vérification.",
      closeBlocked: "Connexion requise : OMEGA AI est réservé aux comptes inscrits et actifs.",
      close: "Fermer", retry: "Revérifier ma connexion",
      reconnectTitle: "Session expirée — Reconnectez-vous",
      reconnectLede: "Votre session OMEGA AI est gardée 1 heure après votre dernière utilisation. Ce délai est dépassé, ou la session n'est plus valable côté serveur : cliquez sur « Se reconnecter » pour reprendre. Aucune reconnexion automatique n'est faite.",
      sessionExpired: "Votre session a expiré après 1 heure sans activité (ou n'est plus valable côté serveur). Cliquez sur « Se reconnecter ».",
      autoLoggedOut: "Vous avez été déconnecté après 1 heure sans utilisation. Reconnectez-vous pour reprendre.",
      alreadyConnectedTitle: "Compte déjà connecté",
      alreadyConnectedLede: "Ce compte est déjà connecté sur cette application (autre onglet ou appareil). Fermez l'autre session, puis réessayez. Aucune deuxième connexion du même compte n'est acceptée.",
      alreadyConnected: "Ce compte est déjà connecté sur cette application.",
      reconnect: "Se reconnecter"
    },
    en: {
      title: "Sign-in required — OMEGA AI",
      lede: "OMEGA AI is for registered accounts only. Sign in or create an account to use the chat.",
      notLoggedIn: "You are not signed in. Sign in or create an account below.",
      sessionInvalid: "Your session is no longer valid on the server. Please sign in again.",
      serverDown: "Verification impossible: the server is not answering. Access blocked — try again in a moment; no access is granted without verification.",
      closeBlocked: "Sign-in required: OMEGA AI is for registered, active accounts only.",
      close: "Close", retry: "Check my sign-in again",
      reconnectTitle: "Session expired — Reconnect",
      reconnectLede: "Your OMEGA AI session is kept for 1 hour after your last use. That time is over, or the session is no longer valid on the server: click “Reconnect” to resume. No automatic reconnection is attempted.",
      sessionExpired: "Your session expired after 1 hour without activity (or is no longer valid on the server). Click “Reconnect”.",
      autoLoggedOut: "You were signed out after 1 hour without use. Reconnect to resume.",
      alreadyConnectedTitle: "Account already signed in",
      alreadyConnectedLede: "This account is already signed in on this application (another tab or device). Close the other session, then try again. No second sign-in for the same account is accepted.",
      alreadyConnected: "This account is already signed in on this application.",
      reconnect: "Reconnect"
    }
  };
  function lang() { return (document.documentElement.lang || "fr").slice(0, 2) === "en" ? "en" : "fr"; }
  function t(k) { return STR[lang()][k] || STR.fr[k]; }
  function $(id) { return document.getElementById(id); }
  function pinApi() { return window.FamePin || null; }

  /* Session gardee 1 h : on ne stocke que des horodatages / un marqueur,
     jamais un jeton, un mot de passe ou un PIN. */
  function lsGet(k) { try { return window.localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { window.localStorage.removeItem(k); } catch (e) {} }
  function hadSession() { return lsGet(LS_HAD_SESSION) === "1"; }
  function markHadSession() { lsSet(LS_HAD_SESSION, "1"); }
  function clearSessionMarkers() { lsDel(LS_HAD_SESSION); lsDel(LS_LAST_ACTIVITY); }
  function readLastActivity() { var n = parseInt(lsGet(LS_LAST_ACTIVITY), 10); return isNaN(n) ? 0 : n; }
  function touchActivity(force) {
    if (locked) return;
    var now = Date.now();
    if (!force && now - lastActivityWrite < ACTIVITY_THROTTLE_MS) return;
    lastActivityWrite = now;
    lsSet(LS_LAST_ACTIVITY, String(now));
  }
  function sessionKeptExpired() {
    if (window.FameTrustedDevice && FameTrustedDevice.isOwnerTrusted()) return false; // appareil de confiance de Steve : pas de déconnexion après 1 h
    var last = readLastActivity();
    return last > 0 && (Date.now() - last) > SESSION_KEEP_MS;
  }

  function injectStyle() {
    if ($("omega-access-gate-style")) return;
    var s = document.createElement("style");
    s.id = "omega-access-gate-style";
    s.textContent =
      "#fame-login-modal-overlay{position:fixed;inset:0;background:rgba(0,0,0,.88);z-index:9995;display:flex;align-items:flex-start;justify-content:center;padding:24px 16px;box-sizing:border-box;overflow-y:auto}" +
      "#fame-login-modal-overlay[hidden]{display:none!important}" +
      "#fame-login-modal-overlay .fame-login-modal{background:#000;color:#fff;border:1px solid #fff;border-radius:16px;max-width:420px;width:100%;padding:20px;box-sizing:border-box;font-family:Georgia,'Times New Roman',Times,serif}" +
      "#fame-login-modal-overlay .fame-login-modal h3{margin:0 0 8px;font-size:1.1rem}" +
      "#fame-login-modal-overlay .fame-login-lede{color:#d8d8d8;font-size:.92rem;margin:0 0 12px}" +
      "#fame-login-modal-overlay .fame-login-status{color:#ffd700;font-size:.92rem;margin:0 0 12px;min-height:1.2em}" +
      "#fame-login-modal-overlay .fame-login-status.error{color:#ff8a80}" +
      "#fame-login-modal-overlay #fame-pin{display:block!important;position:static!important;margin:0!important;max-width:none!important;width:100%!important}" +
      "body.omega-simple-only #fame-login-modal-overlay #omega-gate-pin-slot section#fame-pin{display:block!important;position:static!important;margin:0!important;max-width:none!important;width:100%!important}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-title{display:none}" +
      "body.omega-locked #sec-chat-simple,body.omega-locked .omega-create{pointer-events:none;opacity:.55}" +
      "body.omega-locked #fame-login-modal-overlay{pointer-events:auto;opacity:1}";
    document.head.appendChild(s);
  }

  function buildOverlay() {
    if (overlay) return overlay;
    injectStyle();
    overlay = document.createElement("div");
    overlay.id = "fame-login-modal-overlay";
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="fame-login-modal" role="dialog" aria-modal="true" aria-labelledby="omega-gate-title">' +
      '<h3 id="omega-gate-title"></h3><p class="fame-login-lede"></p>' +
      '<p class="fame-login-status" id="omega-gate-status" role="status" aria-live="polite"></p>' +
      '<div id="omega-gate-pin-slot"></div>' +
      '<div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">' +
      '<button type="button" class="fame-login-bigbtn fame-login-bigbtn-primary" id="omega-gate-retry"></button>' +
      '<button type="button" class="fame-login-bigbtn" id="omega-gate-close"></button>' +
      "</div></div>";
    document.body.appendChild(overlay);
    overlay.querySelector("#omega-gate-retry").addEventListener("click", function () { verify(true); });
    overlay.querySelector("#omega-gate-close").addEventListener("click", function () {
      if (locked) { setStatus(t("closeBlocked"), true); setTimeout(function () { if (locked) openLogin(); }, 600); }
      else hideOverlay();
    });
    overlay.addEventListener("click", function (ev) { if (ev.target === overlay && locked) setStatus(t("closeBlocked"), true); });
    return overlay;
  }

  function setStatus(msg, isError) {
    var el = $("omega-gate-status");
    if (el) { el.textContent = msg || ""; el.className = "fame-login-status" + (isError ? " error" : ""); }
  }
  function applyLabels(mode) {
    var o = buildOverlay();
    reconnectMode = (mode === "reconnect");
    if (reconnectMode) {
      o.querySelector("#omega-gate-title").textContent = t("reconnectTitle");
      o.querySelector(".fame-login-lede").textContent = t("reconnectLede");
      o.querySelector("#omega-gate-retry").textContent = t("reconnect");
    } else if (mode === "already-connected") {
      o.querySelector("#omega-gate-title").textContent = t("alreadyConnectedTitle");
      o.querySelector(".fame-login-lede").textContent = t("alreadyConnectedLede");
      o.querySelector("#omega-gate-retry").textContent = t("retry");
    } else {
      o.querySelector("#omega-gate-title").textContent = t("title");
      o.querySelector(".fame-login-lede").textContent = t("lede");
      o.querySelector("#omega-gate-retry").textContent = t("retry");
    }
    o.querySelector("#omega-gate-close").textContent = t("close");
  }

  function mountPinSection() {
    pinSection = $("fame-pin");
    if (!pinSection) return;
    if (!pinPlaceholder) {
      pinPlaceholder = document.createComment("omega-gate: fame-pin placeholder");
      pinSection.parentNode.insertBefore(pinPlaceholder, pinSection);
    }
    var slot = $("omega-gate-pin-slot");
    if (slot && pinSection.parentNode !== slot) slot.appendChild(pinSection);
    /* v1.3 — le formulaire DOIT être visible dans la modale : style en ligne
       !important (bat toutes les règles auteur, y compris omega.css:497).
       Retiré au démontage pour que la section reste masquée en page. */
    if (pinSection.style) {
      pinSection.style.setProperty("display", "block", "important");
      pinSection.style.setProperty("position", "static", "important");
    }
  }
  function unmountPinSection() {
    if (pinSection && pinSection.style) { pinSection.style.removeProperty("display"); pinSection.style.removeProperty("position"); }
    if (pinSection && pinPlaceholder && pinPlaceholder.parentNode) pinPlaceholder.parentNode.insertBefore(pinSection, pinPlaceholder);
  }

  function openLogin() {
    buildOverlay(); applyLabels(); mountPinSection();
    overlay.hidden = false;
    var email = $("fame-pin-email") || $("fame-pin-email-new"); // v1.5 : connexion en haut -> focus sur le champ de connexion
    if (email) setTimeout(function () { try { email.focus(); } catch (e) {} }, 100);
  }
  function hideOverlay() { if (overlay) overlay.hidden = true; }

  function setControlsDisabled(disabled) {
    ["sec-chat-simple"].forEach(function (id) {
      var root = $(id); if (!root) return;
      root.querySelectorAll("input,textarea,select,button").forEach(function (el) {
        if (overlay && overlay.contains(el)) return;
        if (disabled) { if (!el.disabled) { el.dataset.omegaGateDisabled = "1"; el.disabled = true; } }
        else if (el.dataset.omegaGateDisabled === "1") { delete el.dataset.omegaGateDisabled; el.disabled = false; }
      });
    });
  }

  function lock(reason) {
    locked = true;
    releaseLock(); // onglet verrouille : il libere la session unique pour un autre onglet
    document.body.classList.add("omega-locked");
    setControlsDisabled(true);
    buildOverlay();
    if (reason === "session-expired" || reason === "auto-logout") {
      applyLabels("reconnect"); mountPinSection();
      setStatus(t(reason === "auto-logout" ? "autoLoggedOut" : "sessionExpired"), true);
    } else if (reason === "already-connected") {
      applyLabels("already-connected"); mountPinSection();
      setStatus(t("alreadyConnected"), true);
    } else {
      applyLabels(); mountPinSection();
      setStatus(t(reason === "session-invalid" ? "sessionInvalid" : reason === "server-down" ? "serverDown" : "notLoggedIn"), true);
    }
    overlay.hidden = false;
  }
  function unlock() {
    locked = false;
    document.body.classList.remove("omega-locked");
    setControlsDisabled(false);
    hideOverlay();
    unmountPinSection();
    markHadSession();
    touchActivity(true);
  }

  /* Deconnexion AUTOMATIQUE apres 1 h sans utilisation : vraie deconnexion
     (jetons effaces, evenement fame-pin:logout), puis boite de reconnexion
     manuelle. Le marqueur omega-had-session est CONSERVE pour que la
     prochaine ouverture affiche la boite « Se reconnecter ». */
  function autoLogoutIdle() {
    idleAutoLogout = true;
    var pin = pinApi();
    if (pin && pin.logout) { try { pin.logout(); } catch (e) {} }
    lock("auto-logout");
  }

  /* 2e connexion REFUSEE : le compte est deja connecte ailleurs (autre
     onglet de ce navigateur — garde-fou client — ou autre appareil des
     que le serveur appliquera la regle). On deconnecte localement CET
     onglet (la 2e tentative) et on bloque avec le message clair. La 1re
     session n'est jamais deconnectee. */
  function refuseSecondLogin(email) {
    conflictEmail = email || "";
    var pin = pinApi();
    if (pin && pin.logout) { try { pin.logout(); } catch (e) {} }
    lock("already-connected");
  }

  function verify(openIfLocked) {
    var pin = pinApi();
    if (!pin || !pin.isLoggedIn) return Promise.resolve("pending");
    if (!pin.isLoggedIn()) { lock("not-logged-in"); return Promise.resolve("need-login"); }
    var email = (pin.getEmail && pin.getEmail()) || "";
    var headers = (pin.authHeaders && pin.authHeaders()) || {};
    return fetch(SERVER + "/api/pin/status?email=" + encodeURIComponent(email), { headers: headers })
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); })
      .then(function (res) {
        verifiedOnce = true;
        if (res.ok && res.data && typeof res.data.role === "string") {
          if (otherTabHoldsLock(email)) { refuseSecondLogin(email); return "already-connected"; }
          var td = trusted(); if (td) td.noteVerified(email, res.data.role);
          claimLock(email); // session unique : cet onglet devient titulaire
          unlock(); return "open";
        }
        if (res.status === 401 || res.status === 404) {
          var td = trusted(); if (td) { td.clearMirror(); td.noteLocked(); }
          /* Correctif B (debug acces createur, 2026-12-07) — session rejetee
             par le serveur : on efface le jeton local avant de verrouiller,
             sinon la modale n'affiche plus le formulaire de connexion
             (fame-pin.js cache le panneau compte tant qu'un jeton est
             present). Le miroir de l'appareil de confiance est deja efface
             ci-dessus : pas de restauration du jeton. */
          if (pin && pin.isLoggedIn && pin.isLoggedIn() && pin.logout) { try { pin.logout(); } catch (e) {} }
          lock(hadSession() ? "session-expired" : "session-invalid"); return "session-invalid";
        }
        lock("server-down"); return "server-down";
      })
      .catch(function () { verifiedOnce = true; lock("server-down"); return "server-down"; });
  }

  /* Ouverture : reprise sans boite si la session est encore valable et
     qu'il y a eu une utilisation il y a moins d'1 h ; boite de
     reconnexion MANUELLE sinon (session connue mais plus active / delai
     d'1 h depasse — avec vraie deconnexion) ; boite de connexion
     automatique pour un visiteur jamais connecte. En mode reconnexion,
     AUCUNE verification automatique n'est tentee : seul le clic sur
     « Se reconnecter » relance la verification. */
  function resumeOrReconnect() {
    var pin = pinApi();
    if (!pin || !pin.isLoggedIn) return;
    if (pin.isLoggedIn()) {
      if (sessionKeptExpired()) { autoLogoutIdle(); return; }
      verify(true);
    } else if (hadSession()) {
      lock("session-expired");
    } else {
      verify(true);
    }
  }

  function onActivity() {
    if (!locked && sessionKeptExpired()) { autoLogoutIdle(); return; }
    touchActivity(false);
  }

  function start() {
    var td = trusted(); if (td) td.init({ app: APP }); // appareil de confiance : enregistrement + restauration du miroir de session
    buildOverlay(); applyLabels();
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (pinApi() && pinApi().isLoggedIn) {
        clearInterval(timer);
        resumeOrReconnect();
      } else if (tries > 40) { clearInterval(timer); lock("server-down"); }
    }, 500);
    document.addEventListener("fame-pin:login", function () { setTimeout(function () { verify(true); }, 300); });
    document.addEventListener("fame-pin:logout", function () {
      var td = trusted();
      if (td && td.handleLogoutEvent()) { setTimeout(function () { verify(true); }, 400); return; } // appareil de confiance : la déconnexion est annulée, on revérifie
      if (conflictEmail) { conflictEmail = ""; setTimeout(function () { lock("already-connected"); }, 400); return; }
      if (idleAutoLogout) { idleAutoLogout = false; setTimeout(function () { lock("auto-logout"); }, 400); return; }
      clearSessionMarkers(); setTimeout(function () { verify(true); }, 400);
    });
    /* Refus serveur d'une 2e connexion (quand le backend l'appliquera) :
       FamePin n'emet pas encore cet evenement — voir SPEC SERVEUR. */
    document.addEventListener("fame-pin:login-failed", function (ev) {
      var code = ev && ev.detail && ev.detail.code;
      if (code === "already_connected") lock("already-connected");
    });
    /* Un autre onglet vient de prendre la session unique de ce compte. */
    window.addEventListener("storage", function (ev) {
      if (ev.key !== LOCK_KEY || locked) return;
      var pin = pinApi();
      var email = (pin && pin.getEmail && pin.getEmail()) || "";
      if (email && otherTabHoldsLock(email)) lock("already-connected");
    });
    window.addEventListener("pagehide", function () { releaseLock(); });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden || !verifiedOnce) return;
      if (locked && reconnectMode) return; // boite manuelle : on attend le clic « Se reconnecter »
      if (!locked && sessionKeptExpired()) { autoLogoutIdle(); return; }
      verify(false);
    });
    setInterval(function () {
      if (!verifiedOnce) return;
      if (locked && reconnectMode) return; // boite manuelle : on attend le clic « Se reconnecter »
      if (!locked && sessionKeptExpired()) { autoLogoutIdle(); return; }
      if (!locked) heartbeatLock(); // session unique : battement de coeur
      if (window.FameTrustedDevice) FameTrustedDevice.maybeRefresh(); // appareil de confiance : rafraîchissement anticipé (404 tant que le backend ne l'offre pas)
      verify(false);
    }, 60000);
    document.addEventListener("pointerdown", onActivity);
    document.addEventListener("keydown", onActivity);
    var form = $("omegaSimpleForm");
    if (form) form.addEventListener("submit", function (ev) { if (locked) { ev.preventDefault(); ev.stopPropagation(); openLogin(); } else touchActivity(true); }, true);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
