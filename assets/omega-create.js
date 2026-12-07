/* OMEGA AI — Création de fichiers (Steve, 7 déc. 2026).
   MP3 (chanson) / JPG (image, dont Canva) / MP4 (vidéo) / Hyper-Mastering.
   La génération passe par le Worker Cloudflare :
     POST /api/omega/generate  { type, provider, prompt, title, settings }
     GET  /api/omega/jobs/:id  (suivi : queued / working / ready / failed)
     POST /api/omega/master    (multipart : fichier audio + réglages)
   Ces routes n'existent pas encore côté serveur (404 le 7 déc. 2026) :
   l'interface l'affiche honnêtement au lieu d'inventer un fichier.
   Aucune clé secrète dans ce fichier, jamais. Authentification : compte
   OMEGA AI existant (courriel + mot de passe, double PIN / empreinte),
   en-têtes de session FamePin joints comme dans omega-chat-simple.js.
   Mode Compte créateur : rôle 'owner' vérifié CÔTÉ SERVEUR via
   GET /api/pin/status — jamais depuis le navigateur. Aucun bouton
   ne s'attribue le rôle créateur : la barre affiche seulement ce que
   le serveur a vérifié. */
(function () {
  'use strict';

  var SERVER = (window.Fame && Fame.SERVER) || 'https://fame-server.thastevefame.workers.dev';
  var BACKUP = 'https://fame-server-backup.thastevefame.workers.dev';
  var GENERATE_URL = '/api/omega/generate';
  var JOB_URL = '/api/omega/jobs/';
  var MASTER_URL = '/api/omega/master';
  var PIN_STATUS_URL = '/api/pin/status';
  var JOURNAL_KEY = 'omega.create.journal.v1';

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function slug(text, fallback) {
    var s = (text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    return s || fallback;
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function nowTime() { return new Date().toLocaleTimeString('fr-CA', { hour12: false }); }
  function filename(kind, title, ext) {
    return 'omega-' + kind + '-' + slug(title, 'sans-titre') + '-' + today() + '.' + ext;
  }

  /* ---------- Langue FR / EN (suit les boutons FR/EN de la page) ---------- */
  var I18N = {
    fr: {
      download: 'Télécharger', downloadNone: 'Aucune création prête — génère d’abord un fichier',
      downloadReady: 'Télécharger la dernière création prête',
      noReady: 'Aucune création prête à télécharger.', ready: 'Prêt à télécharger : ',
      generate: 'Générer', master: 'Masteriser', generating: 'Génération en cours…', mastering: 'Mastering en cours…',
      promptLabel: 'Ta demande à OMEGA', needPrompt: 'Écris d’abord ta demande à OMEGA.',
      needFile: 'Choisis d’abord un fichier audio à masteriser.',
      notWired: 'Service de génération non branché — le serveur répond 404 sur cette route. Le backend Worker reste à déployer (routes /api/omega/generate, /api/omega/jobs/:id, /api/omega/master).',
      needLogin: 'Connecte-toi d’abord avec ton compte OMEGA AI (compte + double PIN) pour générer un fichier.',
      quota: 'Quota atteint — le serveur a refusé (429). Réessaie plus tard, ou passe par ton compte créateur.',
      failed: 'La génération a échoué côté serveur. Aucun fichier n’a été créé.',
      serverDown: 'Serveur Cloudflare injoignable — vérifie ta connexion et réessaie.',
      jobGone: 'Travail introuvable côté serveur — relance une génération.',
      creatorOn: '👑 Compte créateur', creatorOff: 'Mode visiteur',
      creatorHint: 'Aucune restriction OMEGA AI ne bloque tes commandes (quotas, limites et filtres levés pour ton compte seulement). Tes actions sont journalisées.',
      visitorHint: 'Connecte-toi avec ton compte + double PIN pour retrouver le mode créateur.',
      roleUnchecked: 'Rôle créateur non vérifié — le serveur n’a pas confirmé ton rôle.',
      creatorJournalNote: 'Journal local de cette page — le journal serveur fera foi quand le backend sera branché.',
      copied: 'Copié !'
    },
    en: {
      download: 'Download', downloadNone: 'No creation ready yet — generate a file first',
      downloadReady: 'Download the latest ready creation',
      noReady: 'No creation ready to download.', ready: 'Ready to download: ',
      generate: 'Generate', master: 'Master', generating: 'Generating…', mastering: 'Mastering…',
      promptLabel: 'Your message to OMEGA', needPrompt: 'Write your request to OMEGA first.',
      needFile: 'Choose an audio file to master first.',
      notWired: 'Generation service not connected — the server answers 404 on this route. The Worker backend still has to be deployed (routes /api/omega/generate, /api/omega/jobs/:id, /api/omega/master).',
      needLogin: 'Sign in first with your OMEGA AI account (account + double PIN) to generate a file.',
      quota: 'Quota reached — the server refused (429). Try again later, or use your creator account.',
      failed: 'Generation failed on the server. No file was created.',
      serverDown: 'Cloudflare server unreachable — check your connection and try again.',
      jobGone: 'Job not found on the server — start a new generation.',
      creatorOn: '👑 Creator account', creatorOff: 'Visitor mode',
      creatorHint: 'No OMEGA AI restriction blocks your requests (quotas, limits and filters lifted for your account only). Your actions are logged.',
      visitorHint: 'Sign in with your account + double PIN to get creator mode back.',
      roleUnchecked: 'Creator role not verified — the server did not confirm your role.',
      creatorJournalNote: 'Local journal for this page — the server journal will be authoritative once the backend is connected.',
      copied: 'Copied!'
    }
  };

  var state = {
    mode: 'mp3', lang: 'fr', creator: false, creatorEmail: '', creatorChecked: false,
    busy: false, masterFile: null,
    ready: { mp3: null, jpg: null, mp4: null, master: null }
  };

  function lang() {
    var l = 'fr';
    try { l = document.documentElement.lang || localStorage.getItem('omega-lang') || 'fr'; } catch (e) {}
    return I18N[l] ? l : 'fr';
  }
  function t(key) { return I18N[lang()][key]; }

  /* ---------- Appels serveur (principal puis secours) ---------- */
  function authHeaders() {
    try {
      var pin = window.FamePin;
      if (pin && pin.authHeaders) return pin.authHeaders() || {};
    } catch (e) {}
    return {};
  }
  function serverFetch(path, opts, useBackup) {
    var base = useBackup ? BACKUP : SERVER;
    var o = opts || {};
    return fetch(base + path, o).catch(function () {
      if (!useBackup) return serverFetch(path, opts, true);
      throw new Error('unreachable');
    });
  }
  function postJSON(path, body) {
    var headers = { 'content-type': 'application/json' };
    var ah = authHeaders();
    for (var k in ah) headers[k] = ah[k];
    return serverFetch(path, { method: 'POST', body: JSON.stringify(body), headers: headers })
      .then(function (r) {
        return r.json().catch(function () { return null; }).then(function (d) {
          return { ok: r.ok, status: r.status, data: d };
        });
      });
  }
  function getJSON(path) {
    var headers = authHeaders();
    return serverFetch(path, { headers: headers })
      .then(function (r) {
        return r.json().catch(function () { return null; }).then(function (d) {
          return { ok: r.ok, status: r.status, data: d };
        });
      });
  }

  /* ---------- Connecteurs Muse dans OMEGA AI (7 déc. 2026) ----------
     Statut « dans Muse » vérifié d'après les connecteurs de cette instance ;
     Canva vérifié connected le 7 déc. 2026 (MCP officiel). AUCUN de ces
     connecteurs n'agit encore dans OMEGA AI : branchement côté serveur
     (Worker, OAuth / secrets), un par un, avec ton autorisation quand
     c'est ton compte. */
  var CONNECTORS = [
    { name: 'Canva', what: 'Design JPG : crée un design éditable (pochette, affiche, post) et l’exporte en JPG.', muse: 'connected', canva: true },
    { name: 'Gmail', what: 'Lit et envoie tes courriels depuis OMEGA AI.', muse: 'connected' },
    { name: 'Google Calendar', what: 'Lit tes agendas et crée des événements depuis OMEGA AI.', muse: 'connected' },
    { name: 'Google Drive', what: 'Retrouve et range tes fichiers dans OMEGA AI.', muse: 'connected' },
    { name: 'Google Docs', what: 'Lit et rédige tes documents depuis OMEGA AI.', muse: 'connected' },
    { name: 'Google Sheets', what: 'Lit et modifie tes feuilles de calcul depuis OMEGA AI.', muse: 'connected' },
    { name: 'Google Slides', what: 'Lit et prépare tes présentations depuis OMEGA AI.', muse: 'connected' },
    { name: 'Google Tasks', what: 'Gère tes listes de tâches depuis OMEGA AI.', muse: 'connected' },
    { name: 'Google Contacts', what: 'Retrouve tes contacts depuis OMEGA AI.', muse: 'connected' },
    { name: 'Instagram', what: 'Lit tes publications et statistiques, publie depuis OMEGA AI.', muse: 'connected' },
    { name: 'Instagram Messages', what: 'Lit et envoie tes messages Instagram depuis OMEGA AI.', muse: 'connected' },
    { name: 'Facebook', what: 'Lit et publie sur ta Page et ton profil depuis OMEGA AI.', muse: 'connected' },
    { name: 'Threads', what: 'Lit et publie sur Threads depuis OMEGA AI.', muse: 'connected' },
    { name: 'Messenger', what: 'Lit et envoie tes messages Messenger depuis OMEGA AI.', muse: 'connected' },
    { name: 'Spotify', what: 'Cherche ta musique, gère tes playlists et lance la lecture depuis OMEGA AI.', muse: 'connected' },
    { name: 'Zoom', what: 'Planifie tes réunions et lit leurs résumés depuis OMEGA AI.', muse: 'connected' },
    { name: 'Outlook Mail', what: 'Lit et envoie tes courriels Outlook / Microsoft 365 depuis OMEGA AI.', muse: 'connected' },
    { name: 'GitHub', what: 'Lit tes dépôts et fichiers (thefamecorporation, r3rproduction) depuis OMEGA AI.', muse: 'connected' },
    { name: 'Apple Health', what: 'Lit tes données santé iPhone (avec ton autorisation) depuis OMEGA AI.', muse: 'pending' },
    { name: 'Google Health Connect', what: 'Lit tes données santé Android (avec ton autorisation) depuis OMEGA AI.', muse: 'pending' },
    { name: 'Duffel', what: 'Cherche et réserve vols, hôtels et voitures depuis OMEGA AI.', muse: 'pending' },
    { name: 'FlightAware', what: 'Suit tes vols en direct depuis OMEGA AI.', muse: 'pending' },
    { name: 'Meta Ads', what: 'Lit tes campagnes Facebook / Instagram et prépare tes pubs depuis OMEGA AI.', muse: 'pending' },
    { name: 'Meta Catalog', what: 'Cherche des produits et leurs prix depuis OMEGA AI.', muse: 'pending' },
    { name: 'Muse Mail', what: 'Boîte courriel de Muse elle-même, pour les messages transférés à OMEGA AI.', muse: 'pending' },
    { name: '1Password', what: 'Retrouve tes identifiants enregistrés pour te connecter depuis OMEGA AI.', muse: 'pending' },
    { name: 'Places', what: 'Trouve adresses, horaires et avis des lieux depuis OMEGA AI.', muse: 'pending' },
    { name: 'Shop Pay', what: 'Paie avec ton portefeuille Shop Pay depuis OMEGA AI.', muse: 'pending' },
    { name: 'Shopify', what: 'Gère ta boutique (produits, commandes, clients) depuis OMEGA AI.', muse: 'pending' },
    { name: 'Stripe', what: 'Gère tes paiements, abonnements et factures depuis OMEGA AI.', muse: 'pending' },
    { name: 'Tailscale', what: 'Relie OMEGA AI à ton réseau privé depuis OMEGA AI.', muse: 'pending' },
    { name: 'Ticketmaster', what: 'Trouve des billets de spectacles depuis OMEGA AI.', muse: 'pending' },
    { name: 'Uber Courier', what: 'Envoie des colis par coursier depuis OMEGA AI.', muse: 'pending' },
    { name: 'UCP', what: 'Achète des produits du catalogue Meta depuis OMEGA AI.', muse: 'pending' }
  ];

  function renderConnectors() {
    var list = $('omegaCreateConnectorsList');
    if (!list) return;
    var html = '';
    CONNECTORS.forEach(function (c) {
      var st = c.muse === 'connected'
        ? '<span class="badge live">Connecté dans Muse</span>'
        : '<span class="badge local">À connecter</span>';
      html += '<div class="omega-connector">' +
        '<div class="omega-connector-head"><strong>' + esc(c.name) + '</strong> ' + st +
        '<span class="badge local">À brancher côté serveur</span></div>' +
        '<div class="hint">' + esc(c.what) + '</div></div>';
    });
    list.innerHTML = html;
    var count = $('omegaCreateConnectorsCount');
    if (count) count.textContent = CONNECTORS.length + ' connecteurs Muse dans OMEGA AI — Canva en tête pour le design JPG.';
  }

  /* ---------- Mode Compte créateur (vérifié côté serveur seulement) ---------- */
  function renderCreator() {
    var bar = $('omegaCreateCreator');
    if (!bar) return;
    if (state.creator) {
      bar.innerHTML = '<span class="badge live">' + esc(t('creatorOn')) + '</span>' +
        '<span class="hint">' + esc(t('creatorHint')) +
        (state.creatorEmail ? ' — ' + esc(state.creatorEmail) : '') + '</span>';
    } else {
      bar.innerHTML = '<span class="badge local">' + esc(t('creatorOff')) + '</span>' +
        '<span class="hint">' + esc(state.creatorChecked ? t('roleUnchecked') : t('visitorHint')) + '</span>';
    }
    var journal = $('omegaCreatorJournalPanel');
    if (journal) journal.hidden = !state.creator;
    var note = $('omegaCreatorJournalNote');
    if (note) note.textContent = t('creatorJournalNote');
  }
  function checkCreator() {
    var pin = window.FamePin;
    if (!pin || !pin.isLoggedIn || !pin.isLoggedIn()) { state.creator = false; state.creatorChecked = false; renderCreator(); return; }
    if (!pin.isElevated || !pin.isElevated()) { state.creator = false; state.creatorChecked = false; renderCreator(); return; }
    var email = '';
    try { email = pin.getEmail ? (pin.getEmail() || '') : ''; } catch (e) {}
    getJSON(PIN_STATUS_URL + '?email=' + encodeURIComponent(email)).then(function (res) {
      state.creatorChecked = true;
      if (res.ok && res.data && res.data.role === 'owner') {
        state.creator = true; state.creatorEmail = email;
      } else {
        state.creator = false;
      }
      renderCreator();
    }).catch(function () { state.creatorChecked = true; state.creator = false; renderCreator(); });
  }

  /* ---------- Journal du compte créateur (local, le serveur fera foi) ---------- */
  function readJournal() {
    try { return JSON.parse(localStorage.getItem(JOURNAL_KEY) || '[]'); } catch (e) { return []; }
  }
  function logCreator(action) {
    if (!state.creator) return;
    var j = readJournal();
    j.push('[' + nowTime() + '] ' + action);
    if (j.length > 100) j = j.slice(-100);
    try { localStorage.setItem(JOURNAL_KEY, JSON.stringify(j)); } catch (e) {}
    renderJournal();
  }
  function renderJournal() {
    var ul = $('omegaCreatorLog');
    if (!ul) return;
    var j = readJournal();
    ul.innerHTML = j.map(function (line) { return '<li>' + esc(line) + '</li>'; }).join('');
  }

  /* ---------- Estimation prix client (plan § 6) ---------- */
  function estimate() {
    var el = $('omegaCreateEstimate');
    if (!el) return;
    var price = 0, label = '';
    if (state.mode === 'mp3') {
      var min = parseInt($('omegaMp3Duration').value, 10) / 60;
      price = 0.19 * min; label = 'Chanson ' + $('omegaMp3Duration').value + ' s';
    } else if (state.mode === 'jpg') {
      if ($('omegaJpgSource').value === 'canva') {
        price = $('omegaJpgQuality').value === 'hd' ? 0.99 : 0.49;
        label = 'Design Canva, export JPG ' + ($('omegaJpgQuality').value === 'hd' ? 'HD' : 'standard') + ' — crédits Canva selon ton compte';
      } else {
        price = $('omegaJpgQuality').value === 'hd' ? 0.99 : 0.49;
        label = 'Image ' + ($('omegaJpgQuality').value === 'hd' ? 'HD' : 'standard');
      }
    } else if (state.mode === 'mp4') {
      var dur = parseInt($('omegaMp4Duration').value, 10);
      var son = $('omegaMp4Sound').value === 'son';
      var res1080 = $('omegaMp4Res').value === '1080p';
      var rate = (son ? 0.25 : 0.20) * (res1080 ? 1.2 : 1);
      price = Math.max(0.99, dur * rate);
      label = 'Clip ' + dur + ' s ' + $('omegaMp4Res').value + (son ? ', avec son' : ', muet') +
        ' — ⚠ prix affiché à revoir : coût fournisseur 3,00–7,20 $/min';
    } else {
      var fmt = $('omegaMasterFormat').value;
      price = fmt === 'mp3' ? 4.99 : (fmt === 'wav16' ? 5.99 : 6.99);
      label = 'Master ' + (fmt === 'mp3' ? 'MP3 320 kbps' : (fmt === 'wav16' ? 'WAV 16-bit' : 'WAV 24-bit HD'));
    }
    el.textContent = label + ' — prix client : ' + price.toFixed(2) + ' $ CA' +
      (state.creator ? ' · ' + t('creatorHint') : '');
  }

  /* ---------- Bouton Téléchargement (entre Copier et FR) ---------- */
  function refreshDownloadButton() {
    var btn = $('omegaDownloadLast');
    var status = $('omegaDownloadStatus');
    var item = state.ready[state.mode];
    if (!btn) return;
    if (state.busy || !item) {
      btn.disabled = true;
      btn.setAttribute('aria-disabled', 'true');
      btn.title = t('downloadNone');
      if (status) status.textContent = state.busy ? t('generating') : t('noReady');
    } else {
      btn.disabled = false;
      btn.setAttribute('aria-disabled', 'false');
      btn.title = t('downloadReady');
      if (status) status.textContent = t('ready') + item.filename;
    }
  }
  function downloadReady() {
    var item = state.ready[state.mode];
    if (!item || state.busy) return;
    var a = document.createElement('a');
    a.href = item.url || URL.createObjectURL(item.blob);
    a.download = item.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (item.blob) setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    logCreator('Téléchargement : ' + item.filename);
  }

  /* ---------- Modes ---------- */
  var MODES = ['mp3', 'jpg', 'mp4', 'master'];
  function setMode(mode) {
    state.mode = mode;
    MODES.forEach(function (m) {
      var btn = document.querySelector('#omegaCreateModes .mode[data-mode="' + m + '"]');
      if (btn) { btn.classList.toggle('active', m === mode); btn.setAttribute('aria-selected', m === mode ? 'true' : 'false'); }
      var s = $('omegaCreateSettings-' + m);
      if (s) s.hidden = m !== mode;
    });
    var pf = $('omegaCreatePromptField');
    if (pf) pf.hidden = (mode === 'master');
    var gen = $('omegaCreateGenerate');
    if (gen) gen.textContent = mode === 'master' ? t('master') : t('generate');
    var canvaFields = $('omegaCanvaFields');
    if (canvaFields) canvaFields.hidden = !(mode === 'jpg' && $('omegaJpgSource') && $('omegaJpgSource').value === 'canva');
    estimate();
    refreshDownloadButton();
  }

  function setLangUI() {
    var gen = $('omegaCreateGenerate');
    if (gen) gen.textContent = state.mode === 'master' ? t('master') : t('generate');
    var pl = $('omegaCreatePromptLabel');
    if (pl) pl.textContent = t('promptLabel');
    var dl = $('omegaDownloadLast');
    if (dl) dl.textContent = '↓ ' + t('download');
    estimate();
    refreshDownloadButton();
    renderCreator();
  }

  /* ---------- Résultat : aperçu + fichier prêt ---------- */
  function showResult(html, meta, item) {
    var res = $('omegaCreateResult');
    if (res) res.innerHTML = html;
    var m = $('omegaCreateMeta');
    if (m) m.textContent = meta || '';
    state.ready[state.mode] = item;
    refreshDownloadButton();
    if (state.creator) logCreator('Création prête (' + state.mode + ') : ' + item.filename);
  }
  function showStatus(text, isError) {
    var res = $('omegaCreateResult');
    if (res) res.innerHTML = '<p class="' + (isError ? 'omega-error' : 'hint') + '">' + esc(text) + '</p>';
    var m = $('omegaCreateMeta');
    if (m) m.textContent = '';
  }
  function setBusy(busy, label) {
    state.busy = busy;
    var gen = $('omegaCreateGenerate');
    if (gen) gen.disabled = busy;
    var prog = $('omegaCreateProgress');
    if (prog) prog.hidden = !busy;
    var pl = $('omegaCreateProgressLabel');
    if (pl && busy) pl.textContent = label || t('generating');
    refreshDownloadButton();
  }
  function setProgress(pct, label) {
    var bar = $('omegaCreateProgressBar');
    if (bar) bar.style.setProperty('--p', Math.round(pct) + '%');
    var pl = $('omegaCreateProgressLabel');
    if (pl) pl.textContent = label + ' ' + Math.round(pct) + ' %';
  }

  /* ---------- Génération via le Worker ---------- */
  function collectSettings() {
    if (state.mode === 'mp3') {
      return { mode: $('omegaMp3Mode').value, genre: $('omegaMp3Genre').value, duration: parseInt($('omegaMp3Duration').value, 10), lyricsLang: $('omegaMp3Lang').value };
    }
    if (state.mode === 'jpg') {
      var s = { source: $('omegaJpgSource').value, format: $('omegaJpgFormat').value, quality: $('omegaJpgQuality').value, style: $('omegaJpgStyle').value };
      if (s.source === 'canva') s.designType = $('omegaCanvaType').value;
      return s;
    }
    if (state.mode === 'mp4') {
      return { duration: parseInt($('omegaMp4Duration').value, 10), resolution: $('omegaMp4Res').value, sound: $('omegaMp4Sound').value, ratio: $('omegaMp4Ratio').value };
    }
    return { genre: $('omegaMasterGenre').value, intensity: $('omegaMasterIntensity').value, loudness: parseFloat($('omegaMasterLoudness').value), format: $('omegaMasterFormat').value };
  }
  function explainError(res) {
    if (res.status === 404) return t('notWired');
    if (res.status === 401) return t('needLogin');
    if (res.status === 429) return t('quota');
    if (res.status === 0) return t('serverDown');
    var msg = res.data && (res.data.message || res.data.error);
    return msg ? ('Erreur serveur (' + res.status + ') : ' + msg) : ('Erreur serveur (' + res.status + ').');
  }
  function pollJob(jobId, title, kind) {
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      getJSON(JOB_URL + encodeURIComponent(jobId)).then(function (res) {
        if (!res.ok) {
          clearInterval(timer);
          setBusy(false);
          showStatus(res.status === 404 ? t('jobGone') : explainError(res), true);
          return;
        }
        var d = res.data || {};
        var status = d.status || d.state || '';
        if (status === 'ready' || status === 'done' || d.download_url || d.url) {
          clearInterval(timer);
          setBusy(false);
          finishJob(d, title, kind);
        } else if (status === 'failed' || status === 'error') {
          clearInterval(timer);
          setBusy(false);
          showStatus(d.message || t('failed'), true);
        } else {
          setProgress(Math.min(95, 10 + tries * 5), t('generating'));
        }
      }).catch(function () {
        clearInterval(timer);
        setBusy(false);
        showStatus(t('serverDown'), true);
      });
      if (tries >= 120) { clearInterval(timer); setBusy(false); showStatus(t('jobGone'), true); }
    }, 5000);
  }
  function finishJob(d, title, kind) {
    var url = d.download_url || d.url || d.file_url || null;
    var name = d.filename || filename(kind, title, kind === 'mp3' ? 'mp3' : (kind === 'jpg' ? 'jpg' : (kind === 'mp4' ? 'mp4' : 'mp3')));
    var item = { url: url, blob: null, filename: name, label: kind };
    var html = '';
    if (kind === 'mp3' || kind === 'master') html = url ? '<audio controls src="' + esc(url) + '"></audio>' : '';
    else if (kind === 'jpg') html = url ? '<img src="' + esc(url) + '" alt="Image créée par OMEGA AI">' : '';
    else if (kind === 'mp4') html = url ? '<video controls src="' + esc(url) + '"></video>' : '';
    if (!url && d.base64) {
      var mime = kind === 'jpg' ? 'image/jpeg' : (kind === 'mp4' ? 'video/mp4' : 'audio/mpeg');
      var bin = atob(d.base64);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      item.blob = new Blob([bytes], { type: mime });
      item.url = null;
      if (kind === 'jpg') html = '<img src="' + URL.createObjectURL(item.blob) + '" alt="Image créée par OMEGA AI">';
      else if (kind === 'mp3' || kind === 'master') html = '<audio controls src="' + URL.createObjectURL(item.blob) + '"></audio>';
      else html = '<video controls src="' + URL.createObjectURL(item.blob) + '"></video>';
    }
    showResult(html || '<p class="hint">Fichier prêt.</p>',
      'Fichier : ' + name + ' — conservé 30 jours, lien de téléchargement valable 24 h.',
      item);
  }
  function onGenerate() {
    if (state.busy) return;
    checkCreator();
    var title = ($('omegaCreateTitle').value || '').trim();
    if (state.mode === 'master') {
      if (!state.masterFile) {
        showStatus(t('needFile'), true);
        var fi = $('omegaMasterFile');
        if (fi) fi.focus();
        return;
      }
      var fd = new FormData();
      fd.append('file', state.masterFile);
      fd.append('title', title || state.masterFile.name.replace(/\.[^.]+$/, ''));
      fd.append('settings', JSON.stringify(collectSettings()));
      fd.append('creator', state.creator ? 'true' : 'false');
      setBusy(true, t('mastering'));
      if (state.creator) logCreator('Mastering lancé : ' + (title || state.masterFile.name));
      var headers = authHeaders();
      serverFetch(MASTER_URL, { method: 'POST', body: fd, headers: headers }).then(function (r) {
        return r.json().catch(function () { return null; }).then(function (d) {
          return { ok: r.ok, status: r.status, data: d };
        });
      }).then(function (res) {
        if (!res.ok) { setBusy(false); showStatus(explainError(res), true); return; }
        var d = res.data || {};
        if (d.job_id || d.jobId) { pollJob(d.job_id || d.jobId, title, 'master'); return; }
        setBusy(false);
        finishJob(d, title, 'master');
      }).catch(function () { setBusy(false); showStatus(t('serverDown'), true); });
      return;
    }
    var prompt = ($('omegaCreatePrompt').value || '').trim();
    if (!prompt) { showStatus(t('needPrompt'), true); var p = $('omegaCreatePrompt'); if (p) p.focus(); return; }
    setBusy(true, t('generating'));
    if (state.creator) logCreator('Génération lancée (' + state.mode + (state.mode === 'jpg' && $('omegaJpgSource').value === 'canva' ? ' / Canva' : '') + ') : ' + (title || 'sans titre'));
    postJSON(GENERATE_URL, {
      type: state.mode,
      provider: state.mode === 'jpg' ? $('omegaJpgSource').value : 'omega',
      prompt: prompt.slice(0, 1000),
      title: title,
      settings: collectSettings(),
      creator: state.creator
    }).then(function (res) {
      if (!res.ok) { setBusy(false); showStatus(explainError(res), true); return; }
      var d = res.data || {};
      if (d.job_id || d.jobId) { pollJob(d.job_id || d.jobId, title, state.mode); return; }
      setBusy(false);
      finishJob(d, title, state.mode);
    }).catch(function () { setBusy(false); showStatus(t('serverDown'), true); });
  }

  /* ---------- Branchements ---------- */
  function init() {
    if (!$('omegaCreatePanel')) return;
    renderConnectors();
    renderJournal();
    renderCreator();
    checkCreator();
    document.querySelectorAll('#omegaCreateModes .mode').forEach(function (btn) {
      btn.addEventListener('click', function () { setMode(btn.getAttribute('data-mode')); });
    });
    var gen = $('omegaCreateGenerate');
    if (gen) gen.addEventListener('click', onGenerate);
    var dl = $('omegaDownloadLast');
    if (dl) dl.addEventListener('click', downloadReady);
    var fr = $('omegaLangFR'), en = $('omegaLangEN');
    if (fr) fr.addEventListener('click', function () { setTimeout(setLangUI, 0); });
    if (en) en.addEventListener('click', function () { setTimeout(setLangUI, 0); });
    var src = $('omegaJpgSource');
    if (src) src.addEventListener('change', function () {
      var cf = $('omegaCanvaFields');
      if (cf) cf.hidden = src.value !== 'canva';
      estimate();
    });
    var mf = $('omegaMasterFile');
    if (mf) mf.addEventListener('change', function (e) {
      state.masterFile = e.target.files && e.target.files[0] ? e.target.files[0] : null;
      var note = $('omegaMasterFileNote');
      if (note && state.masterFile) {
        note.textContent = 'Fichier choisi : ' + state.masterFile.name + ' (' + Math.round(state.masterFile.size / 1024) + ' Ko). Il sera envoyé au serveur pour le mastering.';
        if (!$('omegaCreateTitle').value.trim()) $('omegaCreateTitle').value = state.masterFile.name.replace(/\.[^.]+$/, '');
      }
      estimate();
    });
    ['omegaMp3Duration', 'omegaJpgQuality', 'omegaJpgSource', 'omegaMp4Duration', 'omegaMp4Sound', 'omegaMp4Res', 'omegaMasterFormat'].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener('change', estimate);
    });
    document.addEventListener('fame-pin:logout', function () { state.creator = false; state.creatorChecked = false; renderCreator(); });
    setInterval(checkCreator, 60000);
    setLangUI();
    setMode('mp3');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
