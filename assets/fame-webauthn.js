/* fame-webauthn.js — connexion par empreinte digitale (WebAuthn / passkeys)
 * Module client partage des 6 applications Fame Software (v1.0).
 *
 * Principe : renforcement, pas remplacement. Le login actuel de chaque appli
 * reste en place ; l'empreinte est un facteur supplementaire. Aucune donnee
 * biometrique n'est stockee ni transmise : l'empreinte ne quitte jamais
 * l'appareil, seule une cle publique est enregistree cote serveur (WebAuthn).
 *
 * Endpoints serveur (fame-server) :
 *   POST /api/webauthn/register/begin  -> options d'inscription
 *   POST /api/webauthn/register/finish -> enregistre la cle publique
 *   POST /api/webauthn/login/begin     -> challenge de connexion
 *   POST /api/webauthn/login/finish    -> renvoie un jeton de session courte duree
 *   GET  /api/webauthn/credentials     -> liste des empreintes inscrites
 *   DELETE /api/webauthn/credentials/:id -> revoque une empreinte
 * Le jeton de session est ensuite envoye comme en-tete X-Session-Token sur
 * les appels sensibles (meme mecanisme que X-Account-Token / X-Admin-Token).
 *
 * Utilisation : charger ce fichier APRES assets/fame-core.js, puis :
 *   <script>window.FameWebAuthn && FameWebAuthn.init({app:"wb1", manageCredentials:true});</script>
 * La section #fame-webauthn (attribut hidden) n'est devoilee que si l'appareil
 * prend en charge un authentificateur de plateforme avec verification
 * utilisateur ; sinon elle reste masquee, sans erreur, et le login actuel
 * reste seul visible.
 */
(function (global) {
  "use strict";

  var PRIMARY = "https://fame-server.thastevefame.workers.dev";
  var TOKEN_KEY = "fame-webauthn-token";
  var ACCOUNT_KEY = "fame-webauthn-account";
  var DEFAULT_TIMEOUT_MS = 10000;

  /* ---------- base64url ---------- */
  function b64urlEncode(buf) {
    var bytes = buf instanceof ArrayBuffer ? new Uint8Array(buf) : buf;
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function b64urlDecode(str) {
    str = String(str).replace(/-/g, "+").replace(/_/g, "/");
    while (str.length % 4) str += "=";
    var bin = atob(str);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  function isB64url(s) {
    return typeof s === "string" && /^[A-Za-z0-9_-]+$/.test(s);
  }

  /* ---------- appels serveur (via Fame.fetchRaw quand dispo : bascule
     principal -> secours et POST toujours sur le principal, comme le reste) ---------- */
  function api(path, opts) {
    opts = opts || {};
    var headers = { "Content-Type": "application/json" };
    var auth = authHeaders();
    for (var k in auth) headers[k] = auth[k];
    if (opts.headers) for (var k2 in opts.headers) headers[k2] = opts.headers[k2];
    var body = opts.body != null ? JSON.stringify(opts.body) : undefined;
    if (global.Fame && typeof global.Fame.fetchRaw === "function") {
      return global.Fame.fetchRaw(path, {
        method: opts.method || "GET",
        headers: headers,
        body: body,
        timeoutMs: opts.timeoutMs || DEFAULT_TIMEOUT_MS
      }).then(function (out) { return out.response; });
    }
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, opts.timeoutMs || DEFAULT_TIMEOUT_MS) : null;
    return fetch(PRIMARY + path, {
      method: opts.method || "GET",
      headers: headers,
      body: body,
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) { if (timer) clearTimeout(timer); return r; });
  }
  function apiJSON(path, opts) {
    return api(path, opts).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (data) {
        return { status: r.status, ok: r.ok, data: data };
      });
    });
  }

  /* ---------- jeton de session ---------- */
  var memToken = "";
  function getToken() {
    try { return sessionStorage.getItem(TOKEN_KEY) || ""; } catch (e) { return ""; }
  }
  function setToken(t) {
    try {
      if (t) sessionStorage.setItem(TOKEN_KEY, t);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch (e) { /* stockage indisponible : session en memoire seulement */ }
    memToken = t || "";
  }
  function readToken() { return memToken || getToken(); }
  /* Jeton de compte externe (ex. X-Account-Token WB1 apres login classique) :
     garde en memoire seulement, jamais en localStorage ; sert a authentifier
     l'inscription d'une empreinte sur un compte deja connecte. */
  var externalAuth = null;
  function setExternalAuth(a) {
    externalAuth = a || null;
    if (externalAuth) refreshRegisterVisibility();
  }
  function authHeaders() {
    var h = {};
    var t = readToken();
    if (t) h["X-Session-Token"] = t;
    if (externalAuth) {
      if (externalAuth.accountToken) h["X-Account-Token"] = externalAuth.accountToken;
      if (externalAuth.accountNumber) h["X-Account-Number"] = externalAuth.accountNumber;
      if (externalAuth.adminToken) h["X-Admin-Token"] = externalAuth.adminToken;
    }
    return h;
  }
  function isLoggedIn() { return !!readToken() || !!externalAuth; }

  /* ---------- normalisation des options WebAuthn ---------- */
  function toPublicKeyOptions(data) {
    var o = (data && (data.publicKey || data.options)) || data || {};
    var out = {};
    for (var k in o) out[k] = o[k];
    if (isB64url(out.challenge)) out.challenge = b64urlDecode(out.challenge);
    if (out.user && isB64url(out.user.id)) {
      out.user = { id: b64urlDecode(out.user.id), name: out.user.name, displayName: out.user.displayName };
    }
    ["allowCredentials", "excludeCredentials"].forEach(function (key) {
      if (Array.isArray(out[key])) {
        out[key] = out[key].map(function (c) {
          var nc = { type: c.type || "public-key", id: isB64url(c.id) ? b64urlDecode(c.id) : c.id };
          if (c.transports) nc.transports = c.transports;
          return nc;
        });
      }
    });
    return out;
  }
  function credentialToJSON(cred) {
    var out = { id: cred.id, rawId: b64urlEncode(cred.rawId), type: cred.type };
    var resp = {};
    var r = cred.response;
    if (r.attestationObject) resp.attestationObject = b64urlEncode(r.attestationObject);
    if (r.clientDataJSON) resp.clientDataJSON = b64urlEncode(r.clientDataJSON);
    if (r.authenticatorData) resp.authenticatorData = b64urlEncode(r.authenticatorData);
    if (r.signature) resp.signature = b64urlEncode(r.signature);
    if (r.userHandle) resp.userHandle = b64urlEncode(r.userHandle);
    out.response = resp;
    return out;
  }

  /* ---------- messages d'erreur en francais ---------- */
  function errMessage(err, context) {
    if (err && err.status === 404) {
      return "La connexion par empreinte n'est pas encore activee sur le serveur. Reessayez plus tard.";
    }
    if (err && err.status) {
      return "Le serveur a repondu par une erreur (HTTP " + err.status + "). Reessayez dans un instant.";
    }
    if (err && err.name === "NotAllowedError") {
      return "Demande annulee : vous avez ferme la fenetre d'empreinte ou refuse la verification. Reessayez quand vous voulez.";
    }
    if (err && err.name === "SecurityError") {
      return "La connexion par empreinte exige une connexion securisee (HTTPS).";
    }
    if (err && err.name === "NotSupportedError") {
      return "Cet appareil ne prend pas en charge la connexion par empreinte.";
    }
    if (err && err.name === "InvalidStateError") {
      return "Cette empreinte est deja inscrite sur ce compte.";
    }
    if (err && err.name === "TimeoutError") {
      return "Delai depasse : la demande d'empreinte a expire. Reessayez.";
    }
    if (err && err.name === "AbortError") {
      return "Demande interrompue. Reessayez.";
    }
    if (err && (err.name === "TypeError" || err.message === "network")) {
      return "Impossible de joindre le serveur. Verifiez votre connexion et reessayez.";
    }
    if (err && err.message) return err.message;
    return "Une erreur est survenue (" + (context || "empreinte") + "). Reessayez.";
  }

  /* ---------- flux ---------- */
  var cfg = { app: "", manageCredentials: false };
  var els = {};

  function setStatus(msg, isError) {
    if (els.status) {
      els.status.textContent = msg || "";
      els.status.className = "fame-wa-status" + (isError ? " error" : "");
    }
  }
  function setBusy(busy) {
    [els.loginBtn, els.registerBtn].forEach(function (b) {
      if (b) b.disabled = !!busy;
    });
  }

  function loginByFingerprint() {
    if (!global.PublicKeyCredential || !navigator.credentials) {
      setStatus("Cet appareil ne prend pas en charge la connexion par empreinte.", true);
      return;
    }
    setBusy(true);
    setStatus("Demande d'empreinte en cours…");
    apiJSON("/api/webauthn/login/begin", { method: "POST", body: { app: cfg.app } })
      .then(function (res) {
        if (!res.ok || !res.data) {
          var e = new Error("begin");
          e.status = res.status;
          throw e;
        }
        var options = toPublicKeyOptions(res.data);
        options.userVerification = "required";
        return navigator.credentials.get({ publicKey: options });
      })
      .then(function (cred) {
        if (!cred) throw new Error("Aucune identification recue.");
        return apiJSON("/api/webauthn/login/finish", {
          method: "POST",
          body: { app: cfg.app, credential: credentialToJSON(cred) }
        });
      })
      .then(function (res) {
        if (!res.ok || !res.data || res.data.ok === false) {
          var e2 = new Error((res.data && (res.data.message || res.data.error)) || "Echec de la connexion.");
          e2.status = res.status;
          throw e2;
        }
        var token = res.data.sessionToken || res.data.token || "";
        if (!token) throw new Error("Le serveur n'a pas renvoye de jeton de session.");
        setToken(token);
        try {
          var acct = res.data.account || res.data.accountNumber || "";
          if (acct) sessionStorage.setItem(ACCOUNT_KEY, String(acct));
        } catch (e) { /* ignore */ }
        setStatus("Connexion par empreinte reussie. Votre session est ouverte.");
        refreshRegisterVisibility();
        if (cfg.manageCredentials) refreshCredentials();
        try {
          document.dispatchEvent(new CustomEvent("fame-webauthn:login", {
            detail: { app: cfg.app, account: res.data.account || null }
          }));
        } catch (e) { /* anciens navigateurs */ }
      })
      .catch(function (err) {
        if (err && err.message === "begin" && err.status === 404) {
          setStatus(errMessage(err), true);
        } else {
          setStatus(errMessage(err, "connexion"), true);
        }
      })
      .then(function () { setBusy(false); });
  }

  function registerFingerprint() {
    if (!global.PublicKeyCredential || !navigator.credentials) {
      setStatus("Cet appareil ne prend pas en charge l'inscription d'empreinte.", true);
      return;
    }
    var deviceName = els.deviceName ? els.deviceName.value.replace(/^\s+|\s+$/g, "") : "";
    if (!deviceName) {
      setStatus("Donnez un nom a cet appareil (par exemple « iPhone de Steve ») avant d'inscrire l'empreinte.", true);
      if (els.deviceName) els.deviceName.focus();
      return;
    }
    setBusy(true);
    setStatus("Inscription de l'empreinte en cours… Suivez la demande sur votre appareil.");
    apiJSON("/api/webauthn/register/begin", {
      method: "POST",
      body: { app: cfg.app, deviceName: deviceName }
    })
      .then(function (res) {
        if (!res.ok || !res.data) {
          var e = new Error("begin");
          e.status = res.status;
          throw e;
        }
        var options = toPublicKeyOptions(res.data);
        options.authenticatorSelection = options.authenticatorSelection || {};
        options.authenticatorSelection.authenticatorAttachment =
          options.authenticatorSelection.authenticatorAttachment || "platform";
        options.authenticatorSelection.userVerification = "required";
        return navigator.credentials.create({ publicKey: options });
      })
      .then(function (cred) {
        if (!cred) throw new Error("Aucune identification recue.");
        return apiJSON("/api/webauthn/register/finish", {
          method: "POST",
          body: { app: cfg.app, deviceName: deviceName, credential: credentialToJSON(cred) }
        });
      })
      .then(function (res) {
        if (!res.ok || !res.data || res.data.ok === false) {
          var e2 = new Error((res.data && (res.data.message || res.data.error)) || "Echec de l'inscription.");
          e2.status = res.status;
          throw e2;
        }
        setStatus("Empreinte inscrite pour « " + deviceName + " ». Vous pourrez vous connecter avec elle.");
        if (els.deviceName) els.deviceName.value = "";
        if (cfg.manageCredentials) refreshCredentials();
      })
      .catch(function (err) { setStatus(errMessage(err, "inscription"), true); })
      .then(function () { setBusy(false); });
  }

  function refreshCredentials() {
    if (!els.list) return;
    els.list.innerHTML = "";
    if (els.listStatus) els.listStatus.textContent = "Chargement de vos empreintes…";
    apiJSON("/api/webauthn/credentials", { method: "GET" })
      .then(function (res) {
        if (!res.ok || !res.data) {
          var e = new Error("liste");
          e.status = res.status;
          throw e;
        }
        var items = res.data.credentials || res.data.items || (Array.isArray(res.data) ? res.data : []);
        if (els.listStatus) els.listStatus.textContent = "";
        if (!items.length) {
          if (els.listStatus) els.listStatus.textContent = "Aucune empreinte inscrite pour le moment.";
          return;
        }
        items.forEach(function (it) {
          var li = document.createElement("li");
          li.className = "fame-wa-cred";
          var name = document.createElement("span");
          name.textContent = (it.deviceName || it.name || "Appareil sans nom") +
            (it.lastUsedAt ? " · utilisee le " + it.lastUsedAt : "") +
            (it.createdAt ? " · inscrite le " + it.createdAt : "");
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "fame-wa-btn fame-wa-btn-small";
          btn.textContent = "Revoquer";
          btn.addEventListener("click", function () { revokeCredential(it.id, li, btn); });
          li.appendChild(name);
          li.appendChild(btn);
          els.list.appendChild(li);
        });
      })
      .catch(function (err) {
        if (els.listStatus) els.listStatus.textContent = errMessage(err, "liste des empreintes");
      });
  }

  function revokeCredential(id, li, btn) {
    if (!id) return;
    btn.disabled = true;
    apiJSON("/api/webauthn/credentials/" + encodeURIComponent(id), { method: "DELETE" })
      .then(function (res) {
        if (!res.ok || (res.data && res.data.ok === false)) {
          var e = new Error((res.data && (res.data.message || res.data.error)) || "Echec de la revocation.");
          e.status = res.status;
          throw e;
        }
        if (li && li.parentNode) li.parentNode.removeChild(li);
        setStatus("Empreinte revoquee.");
      })
      .catch(function (err) { setStatus(errMessage(err, "revocation"), true); btn.disabled = false; });
  }

  function refreshRegisterVisibility() {
    if (els.registerBlock) els.registerBlock.hidden = !isLoggedIn();
    if (els.manageBlock) els.manageBlock.hidden = !isLoggedIn();
    if (els.logoutBtn) els.logoutBtn.hidden = !isLoggedIn();
  }

  function logout() {
    setToken("");
    externalAuth = null;
    try { sessionStorage.removeItem(ACCOUNT_KEY); } catch (e) { /* ignore */ }
    refreshRegisterVisibility();
    setStatus("Session par empreinte fermee. Le login actuel reste disponible.");
  }

  /* ---------- detection du support + montage ---------- */
  function supported() {
    if (typeof global.isSecureContext !== "undefined" && !global.isSecureContext) return Promise.resolve(false);
    if (!global.PublicKeyCredential || typeof global.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== "function") {
      return Promise.resolve(false);
    }
    try {
      return global.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
        .then(function (ok) { return !!ok; })
        .catch(function () { return false; });
    } catch (e) { return Promise.resolve(false); }
  }

  function init(options) {
    cfg = { app: (options && options.app) || "", manageCredentials: !!(options && options.manageCredentials) };
    var section = document.getElementById("fame-webauthn");
    if (!section) return;
    els = {
      status: document.getElementById("fame-wa-status"),
      loginBtn: document.getElementById("fame-wa-login"),
      registerBtn: document.getElementById("fame-wa-register"),
      registerBlock: document.getElementById("fame-wa-register-block"),
      deviceName: document.getElementById("fame-wa-device-name"),
      manageBlock: document.getElementById("fame-wa-manage"),
      list: document.getElementById("fame-wa-list"),
      listStatus: document.getElementById("fame-wa-list-status"),
      logoutBtn: document.getElementById("fame-wa-logout")
    };
    /* Sans support : la section reste masquee, sans erreur, et le login
       actuel reste seul visible. */
    supported().then(function (ok) {
      if (!ok) return;
      section.hidden = false;
      if (els.loginBtn) els.loginBtn.addEventListener("click", loginByFingerprint);
      if (els.registerBtn) els.registerBtn.addEventListener("click", registerFingerprint);
      if (els.logoutBtn) els.logoutBtn.addEventListener("click", logout);
      refreshRegisterVisibility();
      if (readToken()) {
        setStatus("Session par empreinte active sur cet appareil.");
        if (cfg.manageCredentials) refreshCredentials();
      }
    });
  }

  global.FameWebAuthn = {
    version: "1.0.0",
    init: init,
    login: loginByFingerprint,
    register: registerFingerprint,
    logout: logout,
    getToken: readToken,
    setExternalAuth: setExternalAuth,
    authHeaders: authHeaders,
    isLoggedIn: isLoggedIn,
    refreshCredentials: refreshCredentials
  };
})(window);
