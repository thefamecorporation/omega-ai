/* OMEGA AI — module différé : console (questions, images, voix du navigateur, vidéo,
   tests & qualité, banque de données) + utilitaires d'appel au serveur.
   Chargé à la demande par index.html (panneau Questions), jamais au premier chargement. */
      "use strict";
      /* ---------- Utilitaires d'appel avec formats adaptatifs ----------
         Le serveur Cloudflare valide strictement le format des requêtes. Pour les
         endpoints dont le format exact n'est pas publié, on essaie une
         courte liste de formats plausibles, du plus simple au plus riche,
         jusqu'à ce que le serveur Cloudflare accepte la requête. */
      var inFlight = new Map();
      function postJSON(url, body, signal) {
        return fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: signal
        });
      }
      function isInvalidFormat(data) {
        return data && typeof data.error === "string" && data.error.indexOf("invalid_") === 0;
      }
      function tryShapes(url, shapes) {
        var key = url + "|" + JSON.stringify(shapes);
        if (inFlight.has(key)) return inFlight.get(key);
        var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
        var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 8000) : null;
        var lastData = null, lastStatus = 0;
        function next(i) {
          if (i >= shapes.length) return Promise.resolve({ ok: false, data: lastData, status: lastStatus });
          return postJSON(url, shapes[i], ctrl ? ctrl.signal : undefined).then(function (r) {
            lastStatus = r.status;
            var ct = r.headers.get("content-type") || "";
            if (ct.indexOf("audio") === 0 || ct.indexOf("image") === 0) {
              return r.blob().then(function (b) { return { ok: r.ok, blob: b, status: r.status }; });
            }
            return r.json().catch(function () { return null; }).then(function (data) {
              lastData = data;
              if (isInvalidFormat(data)) return next(i + 1);
              return { ok: r.ok, data: data, status: r.status };
            });
          });
        }
        var promise = next(0).then(function (res) {
          if (timer) clearTimeout(timer); inFlight.delete(key); return res;
        }, function (err) {
          if (timer) clearTimeout(timer); inFlight.delete(key); throw err;
        });
        inFlight.set(key, promise);
        return promise;
      }
      function pickAnswer(data) {
        if (!data) return null;
        if (typeof data === "string") return { text: data, sources: [] };
        var fields = ["answer", "text", "response", "reply", "content", "output", "result", "message"];
        for (var i = 0; i < fields.length; i++) {
          var v = data[fields[i]];
          if (typeof v === "string" && v.trim()) {
            var src = data.sources || data.citations || data.links || [];
            return { text: v, sources: Array.isArray(src) ? src : [] };
          }
          if (v && typeof v === "object") {
            var inner = pickAnswer(v);
            if (inner) return inner;
          }
        }
        if (data.data) return pickAnswer(data.data);
        return null;
      }
      function gwErrorText(data, fallback) {
        if (data && data.error) return "Le serveur Cloudflare a répondu : " + data.error + ".";
        return fallback;
      }

      /* ---------- Voix du navigateur (ÉCHO) — speechSynthesis ----------
         ÉCHO parle avec la voix du système fournie par le navigateur :
         aucun appel serveur, aucun fichier produit. La même fonction
         sert le module Voix et le bouton « Écouter » sous les réponses
         d'OMEGA. Honnête : cette voix parle, mais ne produit pas de
         MP3 téléchargeable — l'export MP3 des chansons reste celui du
         mixeur local. */
      var browserVoices = [];
      function loadBrowserVoices() {
        if (!("speechSynthesis" in window)) return;
        try { browserVoices = window.speechSynthesis.getVoices() || []; } catch (e) { browserVoices = []; }
        var sel = $("voiceVoice");
        if (!sel) return;
        var prev = sel.value;
        sel.innerHTML = "";
        var def = document.createElement("option");
        def.value = ""; def.textContent = "Voix du système (par défaut)";
        sel.appendChild(def);
        browserVoices.forEach(function (v) {
          var o = document.createElement("option");
          o.value = v.voiceURI;
          o.textContent = v.name + (v.lang ? " — " + v.lang : "") + (v.default ? " (par défaut)" : "");
          sel.appendChild(o);
        });
        if (prev && browserVoices.some(function (v) { return v.voiceURI === prev; })) sel.value = prev;
        var hint = $("voiceHint");
        if (hint) hint.textContent = browserVoices.length > 1
          ? browserVoices.length + " voix proposées par ton navigateur — choisis celle que tu préfères, elle servira aussi à lire les réponses d'OMEGA."
          : "Une seule voix (celle du système) est proposée par ton navigateur pour le moment.";
        var badge = $("voiceBadge");
        if (badge) { badge.className = "badge local"; badge.textContent = "Voix du navigateur"; }
      }
      function chosenBrowserVoice() {
        var sel = $("voiceVoice");
        var uri = sel ? sel.value : "";
        if (uri) {
          for (var i = 0; i < browserVoices.length; i++) if (browserVoices[i].voiceURI === uri) return browserVoices[i];
        }
        for (var j = 0; j < browserVoices.length; j++) if (/^fr/i.test(browserVoices[j].lang || "")) return browserVoices[j];
        return null;
      }
      function speakText(text, onDone) {
        if (!("speechSynthesis" in window)) {
          showMsg($("voiceMsg"), "Ton navigateur ne fournit pas de synthèse vocale (speechSynthesis) : ÉCHO ne peut pas parler sur cet appareil.", "err");
          if (onDone) onDone(false);
          return false;
        }
        var clean = String(text || "").replace(/\s+/g, " ").trim();
        if (!clean) { if (onDone) onDone(false); return false; }
        try { window.speechSynthesis.cancel(); } catch (e) {}
        /* Découpage en morceaux courts : les navigateurs coupent les
           énoncés très longs ; on enfile des phrases de ~180 caractères. */
        var parts = clean.match(/[^.!?…]+[.!?…]*\s*/g) || [clean];
        var chunks = [], cur = "";
        parts.forEach(function (p) {
          if ((cur + p).length > 180 && cur) { chunks.push(cur); cur = ""; }
          cur += p;
        });
        if (cur.trim()) chunks.push(cur);
        var voice = chosenBrowserVoice();
        var remaining = chunks.length;
        chunks.forEach(function (chunk) {
          var u = new SpeechSynthesisUtterance(chunk);
          if (voice) { u.voice = voice; if (voice.lang) u.lang = voice.lang; }
          else u.lang = "fr-FR";
          u.onend = u.onerror = function () { remaining--; if (remaining <= 0 && onDone) onDone(true); };
          window.speechSynthesis.speak(u);
        });
        return true;
      }
      function stopSpeaking() { if ("speechSynthesis" in window) { try { window.speechSynthesis.cancel(); } catch (e) {} } }
      if ("speechSynthesis" in window) {
        loadBrowserVoices();
        if (typeof window.speechSynthesis.addEventListener === "function") window.speechSynthesis.addEventListener("voiceschanged", loadBrowserVoices);
        window.speechSynthesis.onvoiceschanged = loadBrowserVoices;
      } else {
        var noBadge = $("voiceBadge");
        if (noBadge) { noBadge.className = "badge unavailable"; noBadge.textContent = "Non supportée ici"; }
      }

      /* ---------- Questions (ORACLE) ---------- */
      function addBubble(who, text, sources) {
        var log = $("chatlog");
        var d = document.createElement("div");
        d.className = "bubble " + (who === "Toi" ? "user" : "omega");
        var html = '<div class="who">' + esc(who) + '</div><div class="body"></div>';
        d.innerHTML = html;
        d.querySelector(".body").textContent = text;
        if (who === "OMEGA" && text && text !== "…") {
          var speakBtn = document.createElement("button");
          speakBtn.type = "button";
          speakBtn.className = "btn small";
          speakBtn.style.marginTop = "8px";
          speakBtn.textContent = "Écouter la réponse (voix du navigateur)";
          speakBtn.addEventListener("click", function () { if (!speakText(text)) showMsg($("askMsg"), "Ton navigateur ne fournit pas de synthèse vocale : la lecture à voix haute n'est pas possible sur cet appareil.", "err"); });
          d.appendChild(speakBtn);
        }
        if (sources && sources.length) {
          var s = document.createElement("div");
          s.className = "sources";
          s.innerHTML = "<b>Sources</b>";
          sources.forEach(function (src) {
            var url = typeof src === "string" ? src : (src.url || src.link || src.title || "");
            if (!url) return;
            var a = document.createElement("a");
            a.href = /^https?:\/\//.test(url) ? url : "#";
            a.target = "_blank"; a.rel = "noopener";
            a.textContent = typeof src === "string" ? src : (src.title || src.url || src.link);
            s.appendChild(a);
          });
          d.appendChild(s);
        }
        log.appendChild(d);
        d.scrollIntoView({ behavior: "smooth", block: "nearest" });
        return d;
      }
      $("askForm").addEventListener("submit", function (ev) {
        ev.preventDefault();
        var q = $("askInput").value.trim();
        if (!q) return;
        var research = $("askResearch").checked;
        hideMsg($("askMsg"));
        addBubble("Toi", q, null);
        $("askInput").value = "";
        var btn = $("askBtn");
        btn.disabled = true;
        btn.innerHTML = '<span class="spin"></span> OMEGA réfléchit…';
        var thinking = addBubble("OMEGA", "…", null);
        thinking.querySelector(".body").className = "body thinking";
        /* Schéma officiel de l'API Questions (documenté dans le panneau
           Questions de la page) : le serveur exige le champ « prompt »
           ou le format « messages » — jamais « question », qui reçoit
           un 400 invalid_ask_request. [{prompt}] est essayé en premier
           et seul en cas de succès : tryShapes ne tente le format
           « messages » que si le serveur répond invalid_*.
           En mode recherche, le mode est demandé d'abord, puis les
           mêmes formats sont retentés sans lui en cas d'échec. */
        var shapes = [{ prompt: q }, { messages: [{ role: "user", content: q }] }];
        if (research) shapes = [{ prompt: q, mode: "research" }, { prompt: q }, { messages: [{ role: "user", content: q }] }];
        tryShapes(SRV + "/api/omega/ask", shapes).then(function (res) {
          thinking.remove();
          if (res.blob) { showMsg($("askMsg"), "Réponse inattendue du serveur Cloudflare (format binaire).", "err"); return; }
          var ans = res.ok ? pickAnswer(res.data) : null;
          if (ans) {
            addBubble("OMEGA", ans.text, ans.sources);
          } else {
            showMsg($("askMsg"), gwErrorText(res.data, "OMEGA n'a pas pu répondre (HTTP " + res.status + "). Réessaie dans un instant — le serveur Cloudflare redémarre parfois."), "err");
          }
        }).catch(function () {
          thinking.remove();
          showMsg($("askMsg"), "Serveur Cloudflare injoignable. Vérifie ta connexion, puis réessaie.", "err");
        }).then(function () {
          btn.disabled = false;
          btn.textContent = "Demander à OMEGA";
        });
      });

      /* ---------- Images (VISION) ---------- */
      $("imageForm").addEventListener("submit", function (ev) {
        ev.preventDefault();
        var p = $("imageInput").value.trim();
        if (!p) return;
        hideMsg($("imageMsg"));
        var cachedImg = mediaCacheImages.get(p);
        if (cachedImg && cachedImg.url) {
          var outC = $("imageOut"); outC.innerHTML = "";
          var imgC = document.createElement("img"); imgC.src = cachedImg.url;
          imgC.alt = "Image générée par OMEGA AI (VISION) : " + p; outC.appendChild(imgC);
          showMsg($("imageMsg"), "Image servie depuis le cache de cette session (même description, aucun nouvel appel).", "info");
          return;
        }
        var btn = $("imageBtn");
        btn.disabled = true;
        btn.innerHTML = '<span class="spin"></span> Génération…';
        tryShapes(SRV + "/api/omega/image/generate", [ { prompt: p } ]).then(function (res) {
          var out = $("imageOut");
          out.innerHTML = "";
          if (res.blob && res.blob.type.indexOf("image") === 0) {
            var url = URL.createObjectURL(res.blob);
            mediaCacheSet(mediaCacheImages, p, { url: url, objectUrl: url });
            var img = document.createElement("img");
            img.src = url;
            img.alt = "Image générée par OMEGA AI (VISION) : " + p;
            out.appendChild(img);
            var a = document.createElement("a");
            a.className = "btn small"; a.href = url; a.download = "omega-image.jpg"; a.textContent = "Télécharger l'image (JPG)";
            out.appendChild(a);
            return;
          }
          var d = res.data || {};
          var imgUrl = d.url || d.image || d.imageUrl || (d.data && (d.data.url || d.data.image));
          if (imgUrl && typeof imgUrl === "string") {
            mediaCacheSet(mediaCacheImages, p, { url: imgUrl, objectUrl: null });
            var img2 = document.createElement("img");
            img2.src = imgUrl;
            img2.alt = "Image générée par OMEGA AI (VISION) : " + p;
            out.appendChild(img2);
            return;
          }
          showMsg($("imageMsg"), gwErrorText(d, "La génération d'image a échoué (HTTP " + res.status + "). Le fournisseur gratuit est parfois saturé — réessaie dans un instant."), "err");
        }).catch(function () {
          showMsg($("imageMsg"), "Serveur Cloudflare injoignable. Vérifie ta connexion, puis réessaie.", "err");
        }).then(function () {
          btn.disabled = false;
          btn.textContent = "Générer";
        });
      });

      /* ---------- Voix (ÉCHO) — voix du navigateur ---------- */
      $("voiceInput").addEventListener("input", function () {
        $("voiceCount").textContent = String($("voiceInput").value.length);
      });
      $("voiceForm").addEventListener("submit", function (ev) {
        ev.preventDefault();
        var text = $("voiceInput").value.trim();
        if (!text) return;
        if (text.length > 1000) { showMsg($("voiceMsg"), "Texte trop long : 1000 caractères maximum pour la lecture à voix haute.", "err"); return; }
        hideMsg($("voiceMsg"));
        var out = $("voiceOut"); if (out) out.innerHTML = "";
        var started = speakText(text, function () {});
        if (started) showMsg($("voiceMsg"), "ÉCHO lit ton texte avec la voix de ton navigateur. Rappel honnête : cette lecture ne produit pas de fichier MP3 téléchargeable — l'export MP3 reste celui du mixeur de chansons.", "ok");
      });
      var voiceStopBtn = $("voiceStopBtn");
      if (voiceStopBtn) voiceStopBtn.addEventListener("click", function () { stopSpeaking(); showMsg($("voiceMsg"), "Lecture arrêtée.", "info"); });

      /* ---------- Chansons : module retiré (réel ou rien) ----------
         Aucun appel à l'endpoint de composition n'est plus émis depuis
         cette page : la version non chantée a été supprimée et aucun
         service de chant réel n'est branché. Le panneau Chansons est
         purement informatif et ne contient aucun formulaire. */

      /* ---------- Vidéo (canvas + WebM, côté client) ---------- */
      var vAnim = null;
      function drawVideoFrame(t) {
        var cv = $("vcanvas");
        var ctx = cv.getContext("2d");
        var W = cv.width, H = cv.height;
        var hue = 28 + 10 * Math.sin(t / 1600);
        var grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, "#0a0e13");
        grad.addColorStop(1, "hsl(" + hue + ", 55%, 14%)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = "hsla(" + hue + ", 80%, 60%, .35)";
        ctx.lineWidth = 2;
        for (var i = 0; i < 5; i++) {
          ctx.beginPath();
          var r = 60 + i * 46 + 12 * Math.sin(t / 700 + i);
          ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = "hsl(" + hue + ", 90%, 65%)";
        ctx.font = "600 150px ui-monospace, monospace";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("Ω", W / 2, H / 2 - 30);
        ctx.fillStyle = "#e8edf2";
        ctx.font = "600 44px system-ui, sans-serif";
        var txt = $("videoInput").value.trim() || "OMEGA AI";
        ctx.fillText(txt, W / 2, H - 88);
        ctx.fillStyle = "rgba(232,237,242,.65)";
        ctx.font = "24px ui-monospace, monospace";
        ctx.fillText("FAME SOFTWARE", W / 2, H - 44);
      }
      function startVideoPreview() {
        if (vAnim) return;
        var loop = function (t) { drawVideoFrame(t || 0); vAnim = requestAnimationFrame(loop); };
        vAnim = requestAnimationFrame(loop);
      }
      function stopVideoPreview() {
        if (vAnim) { cancelAnimationFrame(vAnim); vAnim = null; }
      }
      $("videoPlay").addEventListener("click", startVideoPreview);
      $("videoRec").addEventListener("click", function () {
        hideMsg($("videoMsg"));
        var cv = $("vcanvas");
        if (!window.MediaRecorder || !cv.captureStream) {
          showMsg($("videoMsg"), "Ton navigateur ne permet pas l'enregistrement WebM du canvas. L'aperçu animé reste disponible.", "err");
          return;
        }
        startVideoPreview();
        var btn = $("videoRec");
        btn.disabled = true;
        btn.innerHTML = '<span class="spin"></span> Enregistrement… 6 s';
        var stream = cv.captureStream(30);
        var rec;
        try { rec = new MediaRecorder(stream, { mimeType: "video/webm" }); }
        catch (e) { rec = new MediaRecorder(stream); }
        var chunks = [];
        rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          btn.disabled = false;
          btn.textContent = "Enregistrer (6 s)";
          var blob = new Blob(chunks, { type: "video/webm" });
          var url = URL.createObjectURL(blob);
          var out = $("videoOut");
          out.innerHTML = "";
          var v = document.createElement("video");
          v.controls = true; v.src = url;
          out.appendChild(v);
          var a = document.createElement("a");
          a.className = "btn small"; a.href = url; a.download = "omega-animation.webm"; a.textContent = "Télécharger l'animation locale (WebM)";
          out.appendChild(a);
          showMsg($("videoMsg"), "Animation enregistrée dans ton navigateur, en WebM. Aucun MP4 serveur n'existe — c'est la limite annoncée.", "ok");
        };
        rec.start();
        setTimeout(function () { if (rec.state !== "inactive") rec.stop(); }, 6000);
      });

      /* ---------- Test & Qualité (VIGIE) ---------- */
      function testRow(name, ok, detail) {
        var d = document.createElement("div");
        d.className = "test";
        d.innerHTML = (ok ? '<span class="badge live">Réussi</span>' : '<span class="badge unavailable">Échec</span>') +
          '<span class="name">' + esc(name) + '</span><span class="res">' + esc(detail) + "</span>";
        return d;
      }
      $("runTests").addEventListener("click", function () {
        var out = $("testsOut");
        out.innerHTML = "";
        var btn = this;
        btn.disabled = true;
        btn.innerHTML = '<span class="spin"></span> Tests en cours…';
        var t0 = Date.now();
        function timed(url) { return fetchTimed(url, 8000); }
        Promise.all([
          fetchTimedFailover("/api/health", 8000),
          fetchTimedFailover("/api/omega/capabilities", 8000),
          fetchTimedFailover("/api/quotes", 8000)
        ]).then(function (res) {
          var when = new Date().toLocaleTimeString("fr-FR");
          out.appendChild(testRow("Santé du serveur Cloudflare", res[0].ok, res[0].ok ? "HTTP " + res[0].status + " · " + res[0].ms + " ms · " + when : (res[0].timeout ? "Délai dépassé (8 s) · " + when : "HTTP " + res[0].status + " · " + when)));
          var ncaps = res[1].data && res[1].data.capabilities ? Object.keys(res[1].data.capabilities).length : 0;
          out.appendChild(testRow("Capacités OMEGA", res[1].ok && ncaps > 0, res[1].ok ? ncaps + " capacités lues · " + res[1].ms + " ms" : (res[1].timeout ? "Délai dépassé (8 s)" : "HTTP " + res[1].status)));
          var nq = res[2].data && res[2].data.quotes ? res[2].data.quotes.length : 0;
          out.appendChild(testRow("Marchés en direct", res[2].ok && nq > 0, res[2].ok ? nq + " instruments reçus · " + res[2].ms + " ms" : (res[2].timeout ? "Délai dépassé (8 s)" : "HTTP " + res[2].status)));
          btn.disabled = false;
          btn.textContent = "Lancer les tests du serveur Cloudflare";
        });
      });
      function renderEvalResult(data) {
        var out = $("evalOut"); out.innerHTML = "";
        var ans = pickAnswer(data);
        if (ans) {
          var pp = document.createElement("p"); pp.style.whiteSpace = "pre-wrap"; pp.textContent = ans.text; out.appendChild(pp);
        } else {
          var kv = document.createElement("div"); kv.className = "kv";
          var obj = data.evaluation || data;
          Object.keys(obj).forEach(function (k) {
            var v = obj[k]; if (v && typeof v === "object") v = JSON.stringify(v);
            var row = document.createElement("div"); row.className = "row";
            row.innerHTML = "<span>" + esc(k) + "</span><b></b>"; row.querySelector("b").textContent = String(v); kv.appendChild(row);
          });
          out.appendChild(kv);
        }
        var note = document.createElement("p"); note.className = "hint";
        note.textContent = "Estimation OMEGA AI — non vérifiée, jamais un prix de vente."; out.appendChild(note);
      }
      $("evalForm").addEventListener("submit", function (ev) {
        ev.preventDefault();
        var name = $("evalInput").value.trim();
        if (!name) return;
        hideMsg($("evalMsg"));
        var eKey = name.toLowerCase();
        var eHit = evalCache.get(eKey);
        if (eHit && (Date.now() - eHit.at) < EVAL_TTL) { renderEvalResult(eHit.data); showMsg($("evalMsg"), "Évaluation servie depuis le cache (10 min, même produit).", "info"); return; }
        var btn = $("evalBtn");
        btn.disabled = true;
        btn.innerHTML = '<span class="spin"></span> Évaluation…';
        var shapes = [ { product: name }, { productName: name }, { name: name }, { prompt: "Évalue ce produit : " + name } ];
        tryShapes(SRV + "/api/omega/evaluate", shapes).then(function (res) {
          if (res.ok && res.data && !isInvalidFormat(res.data)) {
            evalCache.set(eKey, { at: Date.now(), data: res.data });
            renderEvalResult(res.data);
            return;
          }
          showMsg($("evalMsg"), gwErrorText(res.data, "L'évaluation a échoué (HTTP " + res.status + "). Réessaie dans un instant."), "err");
        }).catch(function () {
          showMsg($("evalMsg"), "Serveur Cloudflare injoignable. Vérifie ta connexion, puis réessaie.", "err");
        }).then(function () {
          btn.disabled = false;
          btn.textContent = "Évaluer";
        });
      });
      /* ---------- Banque de données auto-actualisée ---------- */
      var BANK_CATEGORIES = [
        { name: "Sciences", glyph: "Σ", kind: "ask", desc: "Physique, chimie, biologie, mathématiques — réponses et explications à la demande.", sample: "Explique la photosynthèse simplement, en quelques phrases." },
        { name: "Technologie", glyph: "⌘", kind: "engines", desc: "IA, logiciels et les moteurs mêmes d'OMEGA : leur état réel, vérifié en direct sur le serveur Cloudflare.", sample: "Quels modèles d'IA utilise OMEGA AI et pour quoi faire ?" },
        { name: "Finance & Marchés", glyph: "↗", kind: "quotes", desc: "Indices mondiaux, devises et or en flux direct — la seule catégorie alimentée en continu, toutes les 60 s.", sample: "Comment se portent le S&P 500 et l'or aujourd'hui ?" },
        { name: "Santé", glyph: "+", kind: "ask", desc: "Corps humain, nutrition, prévention — informations générales à la demande, jamais un diagnostic.", sample: "Quels sont les bienfaits démontrés de la marche quotidienne ?" },
        { name: "Histoire", glyph: "↺", kind: "ask", desc: "Événements, civilisations, personnages — récits et synthèses à la demande.", sample: "Résume les causes de la Révolution française." },
        { name: "Géographie", glyph: "◎", kind: "ask", desc: "Pays, capitales, reliefs, climats et populations — à la demande.", sample: "Quelles sont les capitales des pays d'Amérique du Sud ?" },
        { name: "Culture", glyph: "♫", kind: "ask", desc: "Arts, musique, cinéma, littérature — et illustrations générées par VISION quand tu en veux une.", sample: "Qui a peint La Nuit étoilée, et dans quel contexte ?" },
        { name: "Sport", glyph: "★", kind: "ask", desc: "Règles, disciplines, records et histoire du sport — à la demande.", sample: "Explique la règle du hors-jeu au football." },
        { name: "Droit", glyph: "§", kind: "ask", desc: "Notions juridiques générales et vocabulaire du droit — information, pas conseil juridique.", sample: "Quelle est la différence entre le droit civil et le droit pénal ?" },
        { name: "Éducation", glyph: "✎", kind: "ask", desc: "Méthodes d'apprentissage, révisions, explications pas à pas — à la demande.", sample: "Donne-moi une méthode efficace pour mémoriser du vocabulaire." },
        { name: "Environnement", glyph: "↻", kind: "ask", desc: "Climat, écosystèmes, énergie et transition — à la demande.", sample: "Comment fonctionne l'effet de serre ?" },
        { name: "Espace", glyph: "✦", kind: "ask", desc: "Astronomie, système solaire, exploration spatiale — à la demande.", sample: "Pourquoi la Lune a-t-elle des phases ?" }
      ];
      var cycleStartedAt = Date.now();
      function askCategory(sample) {
        activateTab("ask", true);
        var input = $("askInput");
        input.value = sample;
        input.focus();
      }
      function renderBank() {
        if (!deferredSeen.bank) return; /* banque de sons : rendue seulement quand sa section est ouverte */
        var grid = $("bankGrid");
        if (!grid) return;
        grid.innerHTML = "";
        BANK_CATEGORIES.forEach(function (cat) {
          var card = document.createElement("article");
          card.className = "card";
          var badge, source, fresh, extra = "", btnLabel = "Poser une question", btnTab = null;
          if (cat.kind === "quotes") {
            badge = hasDisplayableQuotes() && !state.quotesStale ? badgeHTML("live") : badgeHTML("unknown");
            source = "Serveur Cloudflare · GET /api/quotes" + (quotesSourceText() ? " · " + quotesSourceText() : "");
            fresh = state.quotes ? (state.quotesStale ? "Dernière valeur connue — relevé du " + fmtDateTime(quotesDateISO()) : "Relevé du " + fmtDateTime(quotesDateISO())) : "En attente du premier relevé…";
            btnLabel = "Voir les marchés"; btnTab = "markets";
            if (state.quotes) {
              extra = '<div class="mini-data">';
              QUOTE_PICKS.filter(function (pk) { return pk.key !== "nasdaq"; }).forEach(function (pick) {
                var q = findQuote(pick);
                if (q && isFinite(quotePrice(q))) { var chb = quoteChangePercent(q); extra += '<div class="row"><span>' + esc(quoteLabel(q) || pick.labels[0]) + '</span><span class="' + (chb >= 0 ? "up" : "down") + '">' + fmtQuoteVal(q) + " (" + fmtChange(chb) + ")</span></div>"; }
              });
              extra += "</div>";
            }
          } else if (cat.kind === "engines") {
            badge = badgeHTML(capStatus("ask"));
            source = "Serveur Cloudflare · GET /api/omega/capabilities";
            fresh = state.capabilities && state.lastSuccess ? "État vérifié à " + state.lastSuccess.toLocaleTimeString("fr-FR") : (state.lastAttempt ? "Dernière tentative à " + state.lastAttempt.toLocaleTimeString("fr-FR") + " — échec" : "Vérification en cours…");
            if (state.capabilities) {
              extra = '<div class="mini-data">';
              [["ask", "Questions (llama-3.3-70b (Workers AI))"], ["image", "Images (Workers AI (flux-1-schnell))"], ["voice", "Voix (voix du navigateur)"]].forEach(function (pair) {
                var c = state.capabilities[pair[0]];
                if (c) extra += '<div class="row"><span>' + esc(pair[1]) + "</span><span>" + esc(STATUS_FR[capStatus(pair[0])] || "Inconnu") + "</span></div>";
              });
              extra += "</div>";
            }
          } else {
            badge = badgeHTML(capStatus("ask"));
            source = "À la demande · ORACLE (llama-3.3-70b (Workers AI) via Ask OMEGA)";
            fresh = "Réponse générée en direct à chaque question — pas de flux stocké.";
          }
          card.innerHTML =
            '<div class="top"><div class="avatar" aria-hidden="true">' + esc(cat.glyph) + "</div>" + badge + "</div>" +
            "<div><h3>" + esc(cat.name) + '</h3><p class="role">' + esc(cat.desc) + "</p></div>" +
            extra +
            '<p class="endpoint">' + esc(source) + '</p><p class="fresh">' + esc(fresh) + "</p>" +
            '<div class="foot"><button class="btn small primary" type="button">' + esc(btnLabel) + "</button></div>";
          card.querySelector("button").addEventListener("click", function () {
            if (btnTab) activateTab(btnTab, true);
            else askCategory(cat.sample);
          });
          grid.appendChild(card);
        });
        var line = $("bankUpdatedLine");
        if (line) {
          var fmtFull = { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" };
          if (state.lastSuccess) {
            var html = "<b>Dernière mise à jour :</b> " + esc(state.lastSuccess.toLocaleString("fr-FR", fmtFull));
            if (state.lastAttempt && state.lastAttempt > state.lastSuccess) {
              html += ' <span class="hint">· dernière tentative à ' + esc(state.lastAttempt.toLocaleTimeString("fr-FR")) + " — échec</span>";
            }
            line.innerHTML = html;
          } else if (state.lastAttempt) {
            line.innerHTML = "<b>Dernière tentative :</b> " + esc(state.lastAttempt.toLocaleString("fr-FR", fmtFull)) + " — échec, serveur Cloudflare injoignable. Aucune donnée reçue pour l'instant.";
          } else {
            line.innerHTML = "<b>Dernière mise à jour :</b> en cours…";
          }
        }
      }
