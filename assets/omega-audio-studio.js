/* OMEGA Audio Studio: local audio mastering plus fail-closed, consent-gated artist collaboration. */
(function () {
  "use strict";

  var SERVER = (window.Fame && window.Fame.SERVER) || "https://fame-server.thastevefame.workers.dev";
  var CONSENT_URL = SERVER + "/api/omega/music/consent";
  var GENERATE_URL = SERVER + "/api/omega/music/generate";
  var MAX_BYTES = 100 * 1024 * 1024;
  var MAX_SECONDS = 600;
  var TARGET_PEAK = 0.89125094; // approximately -1 dBFS
  var handled = new WeakSet();

  function language() {
    try {
      return (localStorage.getItem("omega-lang") || document.documentElement.lang || "fr").toLowerCase().indexOf("en") === 0 ? "en" : "fr";
    } catch (e) {
      return document.documentElement.lang === "en" ? "en" : "fr";
    }
  }
  function tr(fr, en) { return language() === "en" ? en : fr; }
  function logElement() { return document.getElementById("omegaSimpleLog"); }
  function isAudio(file) {
    return !!file && (/^audio\//i.test(file.type || "") || /\.(wav|mp3|m4a|aac|ogg|oga|flac|webm)$/i.test(file.name || ""));
  }
  function filename(name, suffix) {
    return String(name || "track").replace(/\.[^.]+$/, "").normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "").slice(0, 80) + suffix;
  }

  function decode(file) {
    var Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return Promise.reject(new Error(tr("Web Audio API indisponible.", "Web Audio API is unavailable.")));
    if (file.size > MAX_BYTES) return Promise.reject(new Error(tr("Limite locale : 100 Mo.", "Local processing limit: 100 MB.")));
    var context = new Ctor();
    return file.arrayBuffer().then(function (bytes) {
      return context.decodeAudioData(bytes.slice(0));
    }).then(function (buffer) {
      if (buffer.duration > MAX_SECONDS) throw new Error(tr("Limite locale : 10 minutes.", "Local processing limit: 10 minutes."));
      return buffer;
    }).then(function (buffer) {
      return context.close().catch(function () {}).then(function () { return buffer; });
    }, function (error) {
      return context.close().catch(function () {}).then(function () { throw error; });
    });
  }

  function master(buffer) {
    var Ctor = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Ctor) return Promise.reject(new Error(tr("Le traitement audio hors ligne n'est pas pris en charge.", "Offline audio processing is not supported.")));
    var channels = Math.min(2, Math.max(1, buffer.numberOfChannels));
    var ctx = new Ctor(channels, buffer.length, buffer.sampleRate);
    var source = ctx.createBufferSource(); source.buffer = buffer;
    var hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 28; hp.Q.value = 0.707;
    var low = ctx.createBiquadFilter(); low.type = "lowshelf"; low.frequency.value = 120; low.gain.value = 0.8;
    var presence = ctx.createBiquadFilter(); presence.type = "peaking"; presence.frequency.value = 3200; presence.Q.value = 0.8; presence.gain.value = 0.8;
    var air = ctx.createBiquadFilter(); air.type = "highshelf"; air.frequency.value = 10000; air.gain.value = 0.5;
    var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.knee.value = 18; comp.ratio.value = 2.5; comp.attack.value = 0.01; comp.release.value = 0.22;
    source.connect(hp); hp.connect(low); low.connect(presence); presence.connect(air); air.connect(comp); comp.connect(ctx.destination);
    source.start(0);
    return ctx.startRendering().then(function (out) {
      var peak = 0;
      for (var c = 0; c < out.numberOfChannels; c++) {
        var samples = out.getChannelData(c);
        for (var i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
      }
      var gain = peak > 0 ? Math.min(TARGET_PEAK / peak, 8) : 1;
      for (var ch = 0; ch < out.numberOfChannels; ch++) {
        var data = out.getChannelData(ch);
        for (var j = 0; j < data.length; j++) data[j] = Math.max(-1, Math.min(1, data[j] * gain));
      }
      return out;
    });
  }

  function toWav(buffer) {
    var channels = buffer.numberOfChannels, rate = buffer.sampleRate, frames = buffer.length;
    var block = channels * 2, dataSize = frames * block;
    var ab = new ArrayBuffer(44 + dataSize), v = new DataView(ab);
    function text(at, value) { for (var i = 0; i < value.length; i++) v.setUint8(at + i, value.charCodeAt(i)); }
    text(0, "RIFF"); v.setUint32(4, 36 + dataSize, true); text(8, "WAVE"); text(12, "fmt ");
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, channels, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * block, true); v.setUint16(32, block, true);
    v.setUint16(34, 16, true); text(36, "data"); v.setUint32(40, dataSize, true);
    var channelData = [];
    for (var c = 0; c < channels; c++) channelData.push(buffer.getChannelData(c));
    var offset = 44;
    for (var frame = 0; frame < frames; frame++) for (var ch = 0; ch < channels; ch++) {
      var sample = Math.max(-1, Math.min(1, channelData[ch][frame]));
      v.setInt16(offset, sample < 0 ? sample * 32768 : sample * 32767, true); offset += 2;
    }
    return new Blob([ab], { type: "audio/wav" });
  }

  function makeCard(file) {
    var log = logElement();
    if (!log || handled.has(file)) return;
    handled.add(file);
    var card = document.createElement("div"); card.className = "bubble omega omega-audio-studio";
    var who = document.createElement("div"); who.className = "who"; who.textContent = "OMEGA · AUDIO STUDIO";
    var body = document.createElement("div"); body.className = "body";
    var info = document.createElement("p"); info.textContent = tr("Piste détectée : ", "Audio track detected: ") + file.name + tr(" — l'original ne sera pas modifié.", " — the original will not be changed.");
    var status = document.createElement("p"); status.className = "hint"; status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    var masterButton = document.createElement("button"); masterButton.type = "button"; masterButton.className = "btn small"; masterButton.textContent = tr("Hyper-masteriser en WAV", "Create mastered WAV");
    var songButton = document.createElement("button"); songButton.type = "button"; songButton.className = "btn small"; songButton.textContent = tr("Créer avec un artiste consentant", "Create with a consenting artist"); songButton.style.marginLeft = "8px";
    body.appendChild(info); body.appendChild(masterButton); body.appendChild(songButton); body.appendChild(status);
    card.appendChild(who); card.appendChild(body); log.appendChild(card);

    masterButton.addEventListener("click", function () {
      masterButton.disabled = true; status.textContent = tr("Traitement local en cours…", "Processing locally…");
      decode(file).then(master).then(function (audio) {
        var blob = toWav(audio), url = URL.createObjectURL(blob);
        var link = document.createElement("a"); link.className = "btn small"; link.href = url;
        link.download = filename(file.name, "-omega-master.wav");
        link.textContent = tr("Télécharger le master WAV", "Download mastered WAV"); link.style.display = "inline-block"; link.style.marginTop = "8px";
        status.textContent = tr("Master local terminé : WAV PCM 16 bits, pic cible −1 dBFS. L'original reste intact.", "Local master complete: 16-bit PCM WAV, −1 dBFS peak target. Original unchanged.");
        body.appendChild(link);
      }).catch(function (error) {
        status.textContent = tr("Impossible de traiter ce fichier : ", "Could not process this file: ") + (error.message || "format non pris en charge");
      }).then(function () { masterButton.disabled = false; });
    });

    songButton.addEventListener("click", function () { showSongRequest(body, status, songButton); });
    log.scrollTop = log.scrollHeight;
  }

  function showSongRequest(body, status, trigger) {
    if (body.querySelector(".omega-song-request")) return;
    var form = document.createElement("form"); form.className = "omega-song-request"; form.style.marginTop = "12px";
    var artistLabel = document.createElement("label");
    artistLabel.textContent = tr("Identifiant d'artiste autorisé (consentement vérifié par le serveur)", "Authorized artist ID (consent verified by server)");
    artistLabel.style.display = "block";
    var artist = document.createElement("input"); artist.type = "text"; artist.required = true; artist.maxLength = 100;
    artist.autocomplete = "off"; artist.placeholder = tr("Identifiant fourni par OMEGA", "Artist ID provided by OMEGA");
    artist.style.cssText = "display:block;width:100%;box-sizing:border-box;margin:6px 0 10px;padding:10px;background:#000;color:#fff;border:1px solid #fff;border-radius:10px";
    var briefLabel = document.createElement("label");
    briefLabel.textContent = tr("Décris une chanson originale (thème, genre général, ambiance). Pas d'imitation de voix ou de paroles.", "Describe an original song (theme, broad genre, mood). No voice or lyric imitation.");
    briefLabel.style.display = "block";
    var brief = document.createElement("textarea"); brief.required = true; brief.maxLength = 1000; brief.rows = 3;
    brief.style.cssText = "display:block;width:100%;box-sizing:border-box;margin:6px 0 10px;padding:10px;background:#000;color:#fff;border:1px solid #fff;border-radius:10px";
    var permission = document.createElement("label"); permission.style.display = "block";
    var check = document.createElement("input"); check.type = "checkbox"; check.required = true;
    permission.appendChild(check); permission.appendChild(document.createTextNode(tr(" Je confirme que l'artiste a consenti à cette utilisation précise.", " I confirm the artist consented to this specific use.")));
    var submit = document.createElement("button"); submit.type = "submit"; submit.className = "btn small"; submit.textContent = tr("Vérifier le consentement et créer", "Verify consent and create"); submit.style.display = "block"; submit.style.marginTop = "10px";
    form.appendChild(artistLabel); form.appendChild(artist); form.appendChild(briefLabel); form.appendChild(brief); form.appendChild(permission); form.appendChild(submit); body.appendChild(form);

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!check.checked) return;
      submit.disabled = true; trigger.disabled = true;
      status.textContent = tr("Vérification du consentement…", "Verifying consent…");
      var headers = { "Content-Type": "application/json" };
      if (window.FamePin && typeof FamePin.authHeaders === "function") {
        try { Object.assign(headers, FamePin.authHeaders() || {}); } catch (e) {}
      }
      fetch(CONSENT_URL + "?artist_id=" + encodeURIComponent(artist.value.trim()), { headers: headers, cache: "no-store" })
        .then(function (response) { return response.json().catch(function () { return {}; }).then(function (data) { return { ok: response.ok, status: response.status, data: data }; }); })
        .then(function (result) {
          var consent = result.data && (result.data.consent || result.data);
          var permitted = result.ok && consent && consent.status === "active" &&
            typeof consent.consent_id === "string" && consent.scopes &&
            consent.scopes.indexOf("original_song_generation") !== -1;
          if (!permitted) throw new Error(tr("Consentement actif introuvable pour la création musicale. Aucun contenu n'a été généré.", "No active consent was found for song generation. Nothing was generated."));
          status.textContent = tr("Consentement vérifié. Demande de création…", "Consent verified. Requesting song creation…");
          return fetch(GENERATE_URL, {
            method: "POST", headers: headers,
            body: JSON.stringify({
              artist_id: artist.value.trim(), consent_id: consent.consent_id,
              prompt: brief.value.trim(), language: language(),
              originality: "original_work_no_voice_or_lyrics_imitation"
            })
          }).then(function (response) {
            var type = response.headers.get("content-type") || "";
            if (!response.ok) return response.json().catch(function () { return {}; }).then(function (d) { throw new Error(d.message || d.error || ("HTTP " + response.status)); });
            if (!/^audio\//i.test(type)) throw new Error(tr("Le service n'a pas renvoyé un fichier audio. Vérifie que le générateur musical autorisé est déployé.", "The service did not return an audio file. Confirm the authorized music generator is deployed."));
            return response.blob().then(function (blob) {
              var url = URL.createObjectURL(blob), link = document.createElement("a");
              link.href = url; link.download = filename(artist.value, "-omega-original." + (type.indexOf("mpeg") >= 0 ? "mp3" : "audio"));
              link.className = "btn small"; link.textContent = tr("Télécharger la création", "Download creation"); link.style.display = "inline-block"; link.style.marginTop = "8px";
              body.appendChild(link);
              status.textContent = tr("Création reçue. Consentement : ", "Creation received. Consent record: ") + consent.consent_id;
            });
          });
        })
        .catch(function (error) { status.textContent = error.message || tr("Service non configuré ou consentement refusé.", "Service unavailable or consent rejected."); })
        .then(function () { submit.disabled = false; trigger.disabled = false; });
    });
  }

  function init() {
    // Capture upload selection before the existing upload handler. Audio stays
    // in the browser unless the user separately chooses the authorized song service.
    document.addEventListener("change", function (event) {
      var input = event.target;
      if (!input || input.type !== "file" || !input.files) return;
      Array.prototype.forEach.call(input.files, function (file) { if (isAudio(file)) makeCard(file); });
    }, true);
  }

  window.OmegaAudioStudio = { isAudioFile: isAudio };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
