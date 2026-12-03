/* OMEGA AI — module différé : ma musique, mes artistes, ma voix, création de chanson,
   assemblage vidéo de la chanson, prompts Google (MusicFX / Flow).
   Chargé à la demande par index.html (section #sec-mymusic), jamais au premier chargement. */
      "use strict";
      /* ---------- Ma musique & Mes artistes d'inspiration ----------
         Tout reste dans le navigateur : les fichiers audio sont lus via
         des URL d'objet locales (URL.createObjectURL), gardés en mémoire
         le temps de la session seulement. Aucun envoi réseau, aucun
         stockage serveur, aucun stockage local persistant. */
      var myTracks = [];
      var myArtists = [];

      function fmtDuration(sec) {
        if (!isFinite(sec) || sec == null) return "durée…";
        var total = Math.round(sec);
        var m = Math.floor(total / 60);
        var s = total % 60;
        return m + ":" + (s < 10 ? "0" : "") + s;
      }
      function updateMyBank() {
        var sum = $("myBankSummary");
        if (sum) {
          sum.textContent = "Banque de sons personnelle : " + myTracks.length + (myTracks.length > 1 ? " morceaux importés" : " morceau importé") +
            " · " + myArtists.length + (myArtists.length > 1 ? " artistes d'inspiration." : " artiste d'inspiration.");
        }
        var te = $("myTracksEmpty");
        if (te) te.style.display = myTracks.length ? "none" : "";
        var ae = $("myArtistsEmpty");
        if (ae) ae.style.display = myArtists.length ? "none" : "";
      }
      function renderMyArtists() {
        var box = $("myArtistList");
        if (!box) return;
        box.innerHTML = "";
        myArtists.forEach(function (name, idx) {
          var chip = document.createElement("span");
          chip.className = "artist-chip";
          var label = document.createElement("span");
          label.textContent = name;
          var rm = document.createElement("button");
          rm.type = "button";
          rm.textContent = "×";
          rm.setAttribute("aria-label", "Retirer " + name);
          rm.addEventListener("click", function () {
            myArtists.splice(idx, 1);
            renderMyArtists();
            updateMyBank();
          });
          chip.appendChild(label);
          chip.appendChild(rm);
          box.appendChild(chip);
        });
        updateMyBank();
      }
      function addTrackRow(entry) {
        var list = $("myTrackList");
        if (!list) return;
        var row = document.createElement("div");
        row.className = "track";
        var name = document.createElement("span");
        name.className = "tname";
        name.textContent = entry.name;
        var dur = document.createElement("span");
        dur.className = "tdur";
        dur.textContent = fmtDuration(entry.duration);
        entry.durEl = dur;
        var audio = document.createElement("audio");
        audio.controls = true;
        audio.preload = "metadata";
        audio.src = entry.url;
        audio.setAttribute("aria-label", "Écouter " + entry.name);
        var rm = document.createElement("button");
        rm.type = "button";
        rm.className = "btn small";
        rm.textContent = "Retirer";
        rm.addEventListener("click", function () {
          var i = myTracks.indexOf(entry);
          if (i !== -1) myTracks.splice(i, 1);
          try { URL.revokeObjectURL(entry.url); } catch (e) {}
          row.remove();
          updateMyBank();
          if (typeof refreshSongSelects === "function") refreshSongSelects();
        });
        row.appendChild(name);
        row.appendChild(dur);
        row.appendChild(audio);
        row.appendChild(rm);
        list.appendChild(row);
      }
      var myMusicInput = $("myMusicInput");
      if (myMusicInput) {
        myMusicInput.addEventListener("change", function () {
          var files = Array.prototype.slice.call(myMusicInput.files || []);
          files.forEach(function (file) {
            var entry = { name: file.name, url: URL.createObjectURL(file), duration: null, durEl: null };
            myTracks.push(entry);
            addTrackRow(entry);
            var probe = new Audio();
            probe.preload = "metadata";
            probe.addEventListener("loadedmetadata", function () {
              entry.duration = probe.duration;
              if (entry.durEl) entry.durEl.textContent = fmtDuration(probe.duration);
              probe.src = "";
            });
            probe.src = entry.url;
          });
          myMusicInput.value = "";
          updateMyBank();
          if (typeof refreshSongSelects === "function") refreshSongSelects();
          if (files.length) {
            showMsg($("myMusicMsg"), files.length + (files.length > 1 ? " morceaux ajoutés" : " morceau ajouté") + " à ta banque de sons personnelle — lus dans ton navigateur, aucun envoi au serveur.", "ok");
          }
        });
      }
      var myArtistForm = $("myArtistForm");
      if (myArtistForm) {
        myArtistForm.addEventListener("submit", function (ev) {
          ev.preventDefault();
          var input = $("myArtistInput");
          var name = input.value.trim();
          if (!name) return;
          var exists = myArtists.some(function (a) { return a.toLowerCase() === name.toLowerCase(); });
          if (!exists) {
            myArtists.push(name);
            renderMyArtists();
            showMsg($("myMusicMsg"), "« " + name + " » ajouté à tes artistes d'inspiration — gardé dans ton navigateur.", "ok");
          } else {
            showMsg($("myMusicMsg"), "« " + name + " » est déjà dans tes artistes d'inspiration.", "info");
          }
          input.value = "";
          input.focus();
        });
      }
      var inspireBtn = $("inspireLyricsBtn");
      if (inspireBtn) {
        inspireBtn.addEventListener("click", function () {
          var refs = [];
          if (myArtists.length) refs.push("artistes d'inspiration : " + myArtists.join(", "));
          if (myTracks.length) refs.push("morceaux de ma banque de sons personnelle : " + myTracks.map(function (t) { return t.name; }).join(", "));
          var prompt;
          if (refs.length) {
            prompt = "Écris les paroles complètes d'une chanson originale en t'inspirant de mes références personnelles (" + refs.join(" ; ") + "). Thème de la chanson : ";
          } else {
            prompt = "Écris les paroles complètes d'une chanson originale sur : ";
            showMsg($("myMusicMsg"), "Ta banque est encore vide : importe des morceaux ou ajoute des artistes ci-dessus, et ils seront nommés comme références dans la demande. En attendant, une demande de paroles simple est préparée dans la console.", "info");
          }
          activateTab("ask", true);
          var input = $("askInput");
          if (input) { input.value = prompt; input.focus(); }
          if (refs.length) {
            showMsg($("myMusicMsg"), "Demande préparée dans la console Questions, avec tes " + (myArtists.length ? myArtists.length + " artiste(s)" : "") + (myArtists.length && myTracks.length ? " et " : "") + (myTracks.length ? myTracks.length + " morceau(x)" : "") + " comme références d'inspiration. Précise le thème, puis envoie à OMEGA.", "ok");
          }
        });
      }
      updateMyBank();

      "use strict";
      /* ---------- Ma voix & Créer une chanson complète ----------
         Tout est local : l'enregistrement passe par le micro de
         l'appareil via getUserMedia + MediaRecorder, les prises sont
         gardées en mémoire (URL d'objet) le temps de la session, et la
         chanson complète est jouée en superposant deux <audio> du
         navigateur (voix + instrumental) avec les paroles affichées.
         Aucun envoi réseau, aucun clonage de voix, aucun audio généré. */
      var myVoices = [];
      var pendingVoice = null; /* { url, duration, durEl } — prise en attente de sauvegarde */
      var recState = { recorder: null, stream: null, chunks: [], startedAt: 0, timerId: null };
      var artistPermConfirmed = false;
      var songAudios = { voice: null, inst: null };

      function fmtRecTime(ms) {
        var total = Math.floor(ms / 1000);
        var m = Math.floor(total / 60);
        var s = total % 60;
        return m + ":" + (s < 10 ? "0" : "") + s;
      }
      var songSelectsSig = "";
      function refreshSongSelects() {
        var sig = myVoices.map(function (v) { return v.url; }).join("|") + "#" + myTracks.map(function (t) { return t.url; }).join("|");
        if (sig === songSelectsSig) return;
        songSelectsSig = sig;
        var vs = $("songVoiceSelect"), is = $("songInstSelect");
        if (vs) {
          var vCur = vs.value;
          vs.innerHTML = "";
          if (!myVoices.length) {
            var ov = document.createElement("option");
            ov.value = ""; ov.textContent = "Aucune prise — enregistre ta voix dans « Ma voix » ci-dessus";
            vs.appendChild(ov);
          } else {
            myVoices.forEach(function (v, i) {
              var o = document.createElement("option");
              o.value = String(i); o.textContent = v.name + " (" + fmtDuration(v.duration) + ")";
              vs.appendChild(o);
            });
            if (vCur && vs.querySelector('option[value="' + vCur + '"]')) vs.value = vCur;
          }
        }
        if (is) {
          var iCur = is.value;
          is.innerHTML = "";
          if (!myTracks.length) {
            var oi = document.createElement("option");
            oi.value = ""; oi.textContent = "Aucun instrumental — importe un morceau dans « Ma musique » ci-dessus";
            is.appendChild(oi);
          } else {
            var oa=document.createElement("option"); oa.value="auto"; oa.textContent="✦ Automatique — OMEGA choisit selon artistes + ambiance"; is.appendChild(oa);
            myTracks.forEach(function (t, i) {
              var o = document.createElement("option");
              o.value = String(i); o.textContent = t.name + " (" + fmtDuration(t.duration) + ")";
              is.appendChild(o);
            });
            if (iCur && is.querySelector('option[value="' + iCur + '"]')) is.value = iCur; else is.value="auto";
            if(typeof updateAutoHint==="function") updateAutoHint();
          }
        }
        var play = $("songPlayBtn");
        if (play) play.disabled = false;
        var mp3B = $("songMp3Btn");
        if (mp3B) mp3B.disabled = false;
        var vidB = $("vidRecBtn");
        if (vidB) vidB.disabled = !(myVoices.length && myTracks.length);
      }
      function renderMyVoices() {
        var box = $("myVoiceList");
        if (!box) return;
        box.innerHTML = "";
        myVoices.forEach(function (entry, idx) {
          var row = document.createElement("div");
          row.className = "track";
          var name = document.createElement("span");
          name.className = "tname";
          name.textContent = entry.name;
          var dur = document.createElement("span");
          dur.className = "tdur";
          dur.textContent = fmtDuration(entry.duration);
          var audio = document.createElement("audio");
          audio.controls = true;
          audio.preload = "metadata";
          audio.src = entry.url;
          audio.setAttribute("aria-label", "Écouter " + entry.name);
          var rm = document.createElement("button");
          rm.type = "button";
          rm.className = "btn small";
          rm.textContent = "Retirer";
          rm.addEventListener("click", function () {
            var i = myVoices.indexOf(entry);
            if (i !== -1) myVoices.splice(i, 1);
            try { URL.revokeObjectURL(entry.url); } catch (e) {}
            renderMyVoices();
          });
          row.appendChild(name);
          row.appendChild(dur);
          row.appendChild(audio);
          row.appendChild(rm);
          box.appendChild(row);
          void idx;
        });
        var empty = $("myVoicesEmpty");
        if (empty) empty.style.display = myVoices.length ? "none" : "";
        refreshSongSelects();
      }
      function stopRecTracks() {
        if (recState.stream) {
          recState.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
          recState.stream = null;
        }
        if (recState.timerId) { clearInterval(recState.timerId); recState.timerId = null; }
      }
      var voiceRecBtn = $("voiceRecBtn");
      if (voiceRecBtn) {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
          voiceRecBtn.disabled = true;
          $("voiceRecStatus").textContent = "Ton navigateur ne permet pas l'enregistrement micro (getUserMedia / MediaRecorder non disponibles).";
        }
        voiceRecBtn.addEventListener("click", function () {
          var status = $("voiceRecStatus"), dot = $("voiceRecDot"), timer = $("voiceRecTimer"), msg = $("myVoiceMsg");
          if (recState.recorder && recState.recorder.state === "recording") {
            recState.recorder.stop();
            return;
          }
          hideMsg(msg);
          navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
            recState.stream = stream;
            recState.chunks = [];
            var rec;
            try { rec = new MediaRecorder(stream); } catch (e) { rec = null; }
            if (!rec) { stopRecTracks(); showMsg(msg, "MediaRecorder n'a pas pu démarrer sur cet appareil.", "err"); return; }
            recState.recorder = rec;
            rec.addEventListener("dataavailable", function (e) { if (e.data && e.data.size) recState.chunks.push(e.data); });
            rec.addEventListener("stop", function () {
              stopRecTracks();
              dot.className = "rec-dot";
              voiceRecBtn.textContent = "● Enregistrer ma voix";
              status.textContent = "Enregistrement terminé — réécoute ta prise ci-dessous.";
              var blob = new Blob(recState.chunks, { type: rec.mimeType || "audio/webm" });
              if (pendingVoice) { try { URL.revokeObjectURL(pendingVoice.url); } catch (e) {} }
              pendingVoice = { url: URL.createObjectURL(blob), duration: null };
              var prev = $("voicePreview");
              var au = $("voicePreviewAudio");
              au.src = pendingVoice.url;
              prev.hidden = false;
              var probe = new Audio();
              probe.preload = "metadata";
              probe.addEventListener("loadedmetadata", function () { pendingVoice.duration = probe.duration; probe.src = ""; });
              probe.src = pendingVoice.url;
              var nameInput = $("voiceNameInput");
              if (nameInput && !nameInput.value) nameInput.value = "Prise de voix " + (myVoices.length + 1);
            });
            rec.start();
            recState.startedAt = Date.now();
            dot.className = "rec-dot on";
            voiceRecBtn.textContent = "■ Arrêter l'enregistrement";
            status.textContent = "Enregistrement en cours… parle ou chante dans le micro.";
            timer.textContent = "0:00";
            recState.timerId = setInterval(function () { timer.textContent = fmtRecTime(Date.now() - recState.startedAt); }, 250);
          }).catch(function () {
            showMsg(msg, "Micro refusé ou indisponible : sans l'autorisation du micro, l'enregistrement est impossible. Vérifie les réglages de ton navigateur, puis réessaie.", "err");
            status.textContent = "Prêt. Appuie sur « Enregistrer » et autorise le micro.";
          });
        });
      }
      var voiceSaveBtn = $("voiceSaveBtn");
      if (voiceSaveBtn) {
        voiceSaveBtn.addEventListener("click", function () {
          if (!pendingVoice) return;
          var name = $("voiceNameInput").value.trim() || ("Prise de voix " + (myVoices.length + 1));
          myVoices.push({ name: name, url: pendingVoice.url, duration: pendingVoice.duration });
          pendingVoice = null;
          $("voicePreview").hidden = true;
          $("voicePreviewAudio").removeAttribute("src");
          $("voiceNameInput").value = "";
          renderMyVoices();
          showMsg($("myVoiceMsg"), "« " + name + " » gardée dans ta banque de voix — en mémoire, dans ton navigateur, pour cette session seulement.", "ok");
        });
      }
      var voiceDiscardBtn = $("voiceDiscardBtn");
      if (voiceDiscardBtn) {
        voiceDiscardBtn.addEventListener("click", function () {
          if (pendingVoice) { try { URL.revokeObjectURL(pendingVoice.url); } catch (e) {} pendingVoice = null; }
          $("voicePreview").hidden = true;
          $("voicePreviewAudio").removeAttribute("src");
          $("voiceNameInput").value = "";
          $("voiceRecStatus").textContent = "Prise jetée. Prêt pour un nouvel enregistrement.";
      var voiceFileInput=$("voiceFileInput");
      if(voiceFileInput){ voiceFileInput.addEventListener("change",function(){ var f=voiceFileInput.files&&voiceFileInput.files[0]; if(!f) return; var entry={name:f.name,url:URL.createObjectURL(f),duration:null}; myVoices.push(entry); var pr=new Audio(); pr.preload="metadata"; pr.addEventListener("loadedmetadata",function(){entry.duration=pr.duration; renderMyVoices(); pr.src="";}); pr.src=entry.url; renderMyVoices(); showMsg($("myVoiceMsg"),"Voix importée et active : « "+f.name+" » est dans ta banque de voix, prête pour la création de chant ci-dessous.","ok"); var sm=$("sec-songmaker"); if(sm) sm.scrollIntoView({behavior:"smooth",block:"start"}); voiceFileInput.value=""; }); }
        });
      }

      /* ---------- Imitation de voix d'artiste : permission explicite ---------- */
      var artistPermBtn = $("artistPermBtn");
      if (artistPermBtn) {
        artistPermBtn.addEventListener("click", function () {
          artistPermConfirmed = !artistPermConfirmed;
          var state = $("artistPermState"), msg = $("artistPermMsg");
          if (artistPermConfirmed) {
            artistPermBtn.textContent = "Retirer ma confirmation de permission";
            state.textContent = "Permission confirmée pour cette session (gardée dans cette page seulement).";
            showMsg(msg, "Confirmation notée pour cette session. Ça ne débloque rien aujourd'hui : aucun service de clonage de voix n'est branché, donc l'imitation reste techniquement indisponible. La règle s'appliquera le jour où un modèle de voix sera fourni avec la preuve de permission de l'artiste.", "info");
          } else {
            artistPermBtn.textContent = "Je confirme avoir la permission explicite de l'artiste";
            state.textContent = "Permission non confirmée pour cette session.";
            showMsg(msg, "Confirmation retirée. Sans permission explicite de l'artiste, aucun modèle de voix d'artiste ne pourra être utilisé.", "info");
          }
        });
      }

      /* ---------- Créer une chanson complète : assemblage local ---------- */
      function stopSong() {
        ["voice", "inst"].forEach(function (k) {
          var a = songAudios[k];
          if (a) { try { a.pause(); a.currentTime = 0; } catch (e) {} }
        });
        var play = $("songPlayBtn"), stop = $("songStopBtn"), mp3B = $("songMp3Btn"), vidB = $("vidRecBtn");
        if (play) play.disabled = false;
        if (mp3B) mp3B.disabled = false;
        if (vidB) vidB.disabled = !(myVoices.length && myTracks.length);
        if (stop) stop.disabled = true;
      }
      /* ---------- Lecture & export de la chanson assemblée ----------
         Lecture : graphe Web Audio (voix + instrumental, un gain par
         piste) relié aux haut-parleurs et à une destination flux
         réutilisée par l'assemblage vidéo plus bas.
         Export MP3 : les deux fichiers sont décodés, mélangés hors
         ligne (OfflineAudioContext) aux volumes choisis, puis encodés
         en MP3 dans le navigateur (lamejs). Ce MP3 est l'export de la
         chanson assemblée (voix + instrumental) — OMEGA AI assemble et
         exporte, elle ne génère aucun nouvel audio. */
      var songCtx = null, songDest = null;
      var songGains = { voice: null, inst: null };
      function ensureSongCtx() {
        if (songCtx) return true;
        try {
          var AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return false;
          songCtx = new AC();
          songDest = songCtx.createMediaStreamDestination();
          return true;
        } catch (e) { return false; }
      }
      function autoPickInstrumental(){
        if(!myTracks.length) return -1;
        var mood=($("songMood")?$("songMood").value:"").toLowerCase();
        var moodWords={energique:["energy","energique","beat","rap","hip","fort","power"],fete:["fete","party","dance","fun","ete"],calme:["calme","chill","soft","piano","doux"],melancolique:["melancolique","sad","triste","ballad"],sombre:["sombre","dark","intense","deep"]};
        var words=(moodWords[mood]||[]).concat((typeof myArtists!=="undefined"?myArtists:[]).map(function(a){return a.toLowerCase();}));
        var best=0,bestScore=-1;
        myTracks.forEach(function(tr,i){var n=tr.name.toLowerCase();var s=0;words.forEach(function(w){if(w&&n.indexOf(w)!==-1)s+=3;}); if(tr.duration) s+=Math.min(2,tr.duration/60); if(s>bestScore){bestScore=s;best=i;}});
        return best;
      }
      function updateAutoHint(){var h=$("autoInstHint"); if(!h) return; var i=autoPickInstrumental(); if(i>=0&&myTracks[i]) h.textContent="Choix automatique actuel : « "+myTracks[i].name+" » — selon tes artistes d'inspiration et l'ambiance choisie, parmi les instrumentaux existants."; else h.textContent="Importe un instrumental : OMEGA le choisira automatiquement.";}
      function selectedSong() {
        var vi = parseInt($("songVoiceSelect").value, 10);
        var raw=$("songInstSelect").value; var ii = raw==="auto" ? autoPickInstrumental() : parseInt(raw,10);
        if (isNaN(vi) || !myVoices[vi] || isNaN(ii) || !myTracks[ii]) return null;
        return { voice: myVoices[vi], inst: myTracks[ii], auto: raw==="auto" };
      }
      function startSong() {
        var msg = $("songMsg");
        var sel = selectedSong();
        if (!sel) { showMsg(msg, "Choisis d'abord une prise dans ta banque de voix et un instrumental — enregistre ta voix dans « Ma voix » et importe un morceau dans « Ma musique » si les banques sont vides.", "err"); return; }
        stopSong();
        stopVideo(true);
        ensureSongCtx();
        if (songCtx && songCtx.state === "suspended") { try { songCtx.resume(); } catch (e) {} }
        var voice = new Audio(sel.voice.url);
        var inst = new Audio(sel.inst.url);
        voice.volume = $("songVoiceVol").value / 100;
        inst.volume = $("songInstVol").value / 100;
        songAudios.voice = voice;
        songAudios.inst = inst;
        songGains.voice = null; songGains.inst = null;
        if (songCtx) {
          try {
            var sv = songCtx.createMediaElementSource(voice);
            var si = songCtx.createMediaElementSource(inst);
            var gv = songCtx.createGain(), gi = songCtx.createGain();
            gv.gain.value = $("songVoiceVol").value / 100;
            gi.gain.value = $("songInstVol").value / 100;
            sv.connect(gv); si.connect(gi);
            gv.connect(songCtx.destination); gi.connect(songCtx.destination);
            songGains.voice = gv; songGains.inst = gi;
            voice.volume = 1; inst.volume = 1; /* le niveau est porté par les gains, pas en double */
          } catch (e) { songGains.voice = null; songGains.inst = null; }
        }
        var lyrics = $("songLyrics").value.trim();
        $("songLyricsText").textContent = lyrics || "(Aucune parole saisie — la chanson joue sans paroles affichées. Écris-les ci-dessus ou génère-les avec ORACLE.)";
        $("songLyricsDisplay").className = "lyrics-display show";
        var ended = 0;
        function onEnd() {
          ended++;
          if (ended >= 2) {
            stopSong();
            showMsg(msg, "Lecture terminée : « " + sel.voice.name + " » sur « " + sel.inst.name + " », assemblés localement dans ton navigateur.", "ok");
          }
        }
        voice.addEventListener("ended", onEnd);
        inst.addEventListener("ended", onEnd);
        $("songPlayBtn").disabled = true;
        $("songStopBtn").disabled = false;
        showMsg(msg, "Chanson complète en cours : ta voix « " + sel.voice.name + " » par-dessus l'instrumental « " + sel.inst.name + " » — mixage local, paroles affichées ci-dessous.", "ok");
        var p1 = inst.play(), p2 = voice.play();
        [p1, p2].forEach(function (p) {
          if (p && p.catch) p.catch(function () {
            stopSong();
            showMsg(msg, "Le navigateur a bloqué ou interrompu la lecture d'un des deux fichiers. Réessaie — les deux fichiers restent dans ta banque.", "err");
          });
        });
      }
      function encodeMp3(buffer) {
        var enc = new lamejs.Mp3Encoder(2, buffer.sampleRate, 128);
        var left = buffer.getChannelData(0);
        var right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
        var parts = [];
        function f2i16(f) { var s = Math.max(-1, Math.min(1, f)); return s < 0 ? s * 0x8000 : s * 0x7FFF; }
        var block = 1152;
        for (var i = 0; i < left.length; i += block) {
          var n = Math.min(block, left.length - i);
          var l = new Int16Array(n), r = new Int16Array(n);
          for (var j = 0; j < n; j++) { l[j] = f2i16(left[i + j]); r[j] = f2i16(right[i + j]); }
          var d = enc.encodeBuffer(l, r);
          if (d.length) parts.push(new Int8Array(d));
        }
        var end = enc.flush();
        if (end.length) parts.push(new Int8Array(end));
        return new Blob(parts, { type: "audio/mpeg" });
      }
      /* lamejs différé : l'encodeur MP3 (script tiers) n'est téléchargé
         qu'au premier export MP3 demandé — jamais au démarrage de la
         page. Les exports suivants réutilisent le script déjà chargé. */
      var lamejsPromise = null;
      function loadLamejs() {
        if (typeof lamejs !== "undefined" && lamejs.Mp3Encoder) return Promise.resolve();
        if (lamejsPromise) return lamejsPromise;
        lamejsPromise = new Promise(function (resolve, reject) {
          var s = document.createElement("script");
          s.src = "https://cdnjs.cloudflare.com/ajax/libs/lamejs/1.2.1/lame.min.js";
          s.onload = function () {
            if (typeof lamejs !== "undefined" && lamejs.Mp3Encoder) resolve();
            else { lamejsPromise = null; reject(new Error("lamejs indisponible")); }
          };
          s.onerror = function () { lamejsPromise = null; reject(new Error("lamejs indisponible")); };
          document.head.appendChild(s);
        });
        return lamejsPromise;
      }
      function downloadMp3() {
        var msg = $("songMsg");
        var sel = selectedSong();
        if (!sel) { showMsg(msg, "Choisis d'abord une prise dans ta banque de voix et un instrumental — l'export MP3 mélange les deux fichiers choisis.", "err"); return; }
        var btn = $("songMp3Btn");
        btn.disabled = true;
        btn.innerHTML = '<span class="spin"></span> Chargement de l\'encodeur MP3…';
        showMsg(msg, "Chargement de l'encodeur MP3 (lamejs) — il n'est téléchargé que maintenant, au premier export, jamais au démarrage de la page…", "info");
        loadLamejs().then(function () {
        if (!ensureSongCtx()) { showMsg(msg, "Ton navigateur ne permet pas le mixage audio (Web Audio non disponible) — l'export MP3 est impossible ici.", "err"); btn.disabled = false; btn.textContent = "⬇ 4 · Masteriser et télécharger en MP3"; return; }
        btn.innerHTML = '<span class="spin"></span> Encodage MP3…';
        showMsg(msg, "Mastering (normalisation, compression, limiteur) puis encodage MP3 en cours dans ton navigateur — quelques secondes pour une chanson complète…", "info");
        function fetchBuf(url) {
          return fetch(url).then(function (r) { return r.arrayBuffer(); }).then(function (ab) { return songCtx.decodeAudioData(ab); });
        }
        Promise.all([fetchBuf(sel.voice.url), fetchBuf(sel.inst.url)]).then(function (bufs) {
          var sr = 44100;
          var dur = Math.max(bufs[0].duration, bufs[1].duration);
          var off = new OfflineAudioContext(2, Math.ceil(dur * sr), sr);
          // Mastering de base (navigateur) : compression -> limiteur -> normalisation
          var comp = off.createDynamicsCompressor(); comp.threshold.value=-18; comp.knee.value=18; comp.ratio.value=4; comp.attack.value=0.01; comp.release.value=0.24;
          var limiter = off.createDynamicsCompressor(); limiter.threshold.value=-1.5; limiter.knee.value=0; limiter.ratio.value=20; limiter.attack.value=0.002; limiter.release.value=0.18;
          var master = off.createGain(); master.gain.value=0.95;
          comp.connect(limiter); limiter.connect(master); master.connect(off.destination);
          [[bufs[0], $("songVoiceVol").value / 100], [bufs[1], $("songInstVol").value / 100]].forEach(function (pair) {
            var src = off.createBufferSource(); src.buffer = pair[0];
            var g = off.createGain(); g.gain.value = pair[1];
            src.connect(g); g.connect(comp); src.start(0);
          });
          return off.startRendering().then(function(r){
            // Normalisation : ramener le pic a 0.95 (-0.45 dBFS)
            var peak=0; for(var ch=0;ch<r.numberOfChannels;ch++){var d=r.getChannelData(ch); for(var i=0;i<d.length;i++){var a=Math.abs(d[i]); if(a>peak)peak=a;}}
            if(peak>0.01 && Math.abs(peak-0.95)>0.01){var k=0.95/peak; for(var ch2=0;ch2<r.numberOfChannels;ch2++){var d2=r.getChannelData(ch2); for(var j=0;j<d2.length;j++) d2[j]*=k;}}
            return r;
          });
        }).then(function (rendered) {
          var blob = encodeMp3(rendered);
          var url = URL.createObjectURL(blob);
          var out = $("songRecOut");
          out.innerHTML = "";
          var au = document.createElement("audio");
          au.controls = true; au.src = url;
          au.setAttribute("aria-label", "Écouter la chanson assemblée (MP3)");
          out.appendChild(au);
          var a = document.createElement("a");
          a.className = "btn small primary"; a.href = url; a.download = "omega-chanson-assemblee.mp3";
          a.textContent = "Télécharger la chanson assemblée (MP3)";
          out.appendChild(a);
          showMsg(msg, "MP3 prêt : « " + sel.voice.name + " » + « " + sel.inst.name + " », mélangés et encodés en MP3 dans ton navigateur. C'est l'export de la chanson assemblée — aucun nouvel audio généré, rien envoyé à un serveur.", "ok");
        }).catch(function () {
          showMsg(msg, "L'encodage MP3 a échoué (fichier illisible ou format non décodable par ton navigateur). Essaie avec d'autres fichiers de ta banque.", "err");
        }).then(function () {
          btn.disabled = false;
          btn.textContent = "⬇ 4 · Masteriser et télécharger en MP3";
        });
        }, function () {
          btn.disabled = false;
          btn.textContent = "⬇ 4 · Masteriser et télécharger en MP3";
          showMsg(msg, "L'encodeur MP3 (lamejs) n'a pas pu être chargé — vérifie ta connexion, puis réessaie. Aucun fichier n'a été produit.", "err");
        });
      }
      /* ---------- La vidéo de la chanson : assemblage local ----------
         Script vidéo : rédigé par ORACLE (texte). Assemblage : un
         canvas 960×540 fait défiler les images des scènes importées et
         affiche les paroles par groupes, pendant que la chanson
         (voix + instrumental) joue via le graphe Web Audio ; le flux
         du canvas et la piste audio du mixage sont enregistrés
         ensemble (MediaRecorder). Format selon le navigateur : MP4
         sur Safari, WebM sur Chrome/Android. OMEGA AI ne génère
         aucune séquence vidéo — elle assemble images, paroles et
         audio fournis par le client. */
      var vidImages = []; /* { url, img, name } */
      var vidClips = []; /* { url, video, name } — clips importés (ex. Google Flow), dessinés comme visuels de scènes */
      var vidState = { active: false, raf: null, recorder: null, chunks: [], mime: "", startedAt: 0, sceneDur: 5, lines: [], audios: null };
      function vidLines() {
        return $("songLyrics").value.split("\n").map(function (s) { return s.trim(); }).filter(function (s) { return s.length; });
      }
      function drawVideoScene() {
        var cv = $("vidCanvas");
        if (!cv) return;
        var ctx = cv.getContext("2d");
        var W = cv.width, H = cv.height;
        var t = vidState.active ? (Date.now() - vidState.startedAt) / 1000 : 0;
        var sceneIdx = Math.floor(t / vidState.sceneDur);
        var grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, "#0a0e13"); grad.addColorStop(1, "#33200a");
        ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
        var clip = vidClips.length ? vidClips[sceneIdx % vidClips.length] : null;
        var entry = vidImages.length ? vidImages[sceneIdx % vidImages.length] : null;
        var drewVisual = false;
        if (clip && clip.video && clip.video.readyState >= 2 && clip.video.videoWidth) {
          var vid = clip.video;
          if (vid.paused) { var vp = vid.play(); if (vp && vp.catch) vp.catch(function () {}); }
          var vscale = Math.max(W / vid.videoWidth, H / vid.videoHeight);
          var vdw = vid.videoWidth * vscale, vdh = vid.videoHeight * vscale;
          ctx.drawImage(vid, (W - vdw) / 2, (H - vdh) / 2, vdw, vdh);
          drewVisual = true;
        }
        if (!drewVisual && entry && entry.img && entry.img.complete && entry.img.naturalWidth) {
          var img = entry.img;
          var scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
          var dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
          ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
          drewVisual = true;
        }
        if (!drewVisual) {
          ctx.fillStyle = "#f0a22e";
          ctx.font = "600 150px ui-monospace, monospace";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("Ω", W / 2, H / 2 - 40);
        }
        var lines = vidState.lines.length ? vidState.lines : vidLines();
        if (!lines.length) lines = ["(Aucune parole saisie — écris les paroles de la chanson ci-dessus.)"];
        var per = 2;
        var groups = Math.max(1, Math.ceil(lines.length / per));
        var group = sceneIdx % groups;
        var show = lines.slice(group * per, group * per + per);
        ctx.fillStyle = "rgba(6,8,11,.72)";
        ctx.fillRect(0, H - 120, W, 120);
        ctx.fillStyle = "#ffffff";
        ctx.font = "600 30px system-ui, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        show.forEach(function (ln, i) {
          var txt = ln.length > 58 ? ln.slice(0, 57) + "…" : ln;
          ctx.fillText(txt, W / 2, H - 84 + i * 38);
        });
        ctx.fillStyle = "rgba(255,255,255,.78)";
        ctx.font = "20px ui-monospace, monospace";
        ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
        var visuels = vidClips.length || vidImages.length;
        ctx.fillText("Scène " + (sceneIdx + 1) + (visuels ? " · visuel " + ((sceneIdx % visuels) + 1) + "/" + visuels : ""), 18, 30);
      }
      function pickVidMime() {
        if (typeof MediaRecorder === "undefined") return null;
        var candidates = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
        for (var i = 0; i < candidates.length; i++) { try { if (MediaRecorder.isTypeSupported(candidates[i])) return candidates[i]; } catch (e) {} }
        return "";
      }
      function stopVideo(silent) {
        if (vidState.raf) { cancelAnimationFrame(vidState.raf); vidState.raf = null; }
        vidClips.forEach(function (c) { if (c.video) { try { c.video.pause(); } catch (e) {} } });
        if (vidState.audios) {
          [vidState.audios.voice, vidState.audios.inst].forEach(function (a) { if (a) { try { a.pause(); a.currentTime = 0; } catch (e) {} } });
          vidState.audios = null;
        }
        var wasActive = vidState.active;
        vidState.active = false;
        var rec = vidState.recorder;
        vidState.recorder = null;
        if (rec && rec.state !== "inactive") { try { rec.stop(); } catch (e) {} }
        var rb = $("vidRecBtn"), sb = $("vidStopBtn");
        var ready = !!(myVoices.length && myTracks.length);
        if (rb) rb.disabled = !ready;
        if (sb) sb.disabled = true;
        if (wasActive && !silent) showMsg($("vidMsg"), "Assemblage arrêté — le fichier vidéo capturé jusque-là est proposé ci-dessous.", "info");
      }
      function renderVidFile() {
        var out = $("vidOut");
        if (!out) return;
        out.innerHTML = "";
        if (!vidState.chunks.length) { showMsg($("vidMsg"), "L'enregistrement vidéo n'a rien capturé — réessaie en laissant la vidéo jouer quelques secondes.", "err"); return; }
        var mime = vidState.mime || "video/webm";
        var isMp4 = mime.indexOf("mp4") !== -1;
        var blob = new Blob(vidState.chunks, { type: mime });
        var url = URL.createObjectURL(blob);
        var v = document.createElement("video");
        v.controls = true; v.src = url;
        v.setAttribute("aria-label", "Regarder la vidéo de la chanson assemblée");
        out.appendChild(v);
        var a = document.createElement("a");
        a.className = "btn small primary"; a.href = url;
        a.download = "omega-video-chanson." + (isMp4 ? "mp4" : "webm");
        a.textContent = "Télécharger la vidéo (" + (isMp4 ? "MP4" : "WebM") + ")";
        out.appendChild(a);
        showMsg($("vidMsg"), "Vidéo assemblée dans ton navigateur (visuels des scènes — images ou clips importés — + paroles affichées + chanson), format " + (isMp4 ? "MP4" : "WebM") + " — le format dépend du navigateur : MP4 sur Safari, WebM sur Chrome/Android. Aucune séquence vidéo générée par OMEGA, rien envoyé à un serveur.", "ok");
        vidState.chunks = [];
      }
      function startVideo() {
        var msg = $("vidMsg");
        var sel = selectedSong();
        if (!sel) { showMsg(msg, "Choisis d'abord une prise de voix et un instrumental dans « Créer une chanson complète » ci-dessus — la vidéo utilise la même chanson.", "err"); return; }
        var cv0 = $("vidCanvas");
        if (typeof MediaRecorder === "undefined" || !cv0.captureStream) { showMsg(msg, "Ton navigateur ne permet pas l'enregistrement vidéo du canvas (MediaRecorder non disponible).", "err"); return; }
        if (!ensureSongCtx()) { showMsg(msg, "Ton navigateur ne permet pas le mixage audio (Web Audio non disponible).", "err"); return; }
        stopSong();
        stopVideo(true);
        if (songCtx.state === "suspended") { try { songCtx.resume(); } catch (e) {} }
        var voice = new Audio(sel.voice.url);
        var inst = new Audio(sel.inst.url);
        vidState.audios = { voice: voice, inst: inst };
        try {
          var sv = songCtx.createMediaElementSource(voice);
          var si = songCtx.createMediaElementSource(inst);
          var gv = songCtx.createGain(), gi = songCtx.createGain();
          gv.gain.value = $("songVoiceVol").value / 100;
          gi.gain.value = $("songInstVol").value / 100;
          sv.connect(gv); si.connect(gi);
          gv.connect(songCtx.destination); gi.connect(songCtx.destination);
          gv.connect(songDest); gi.connect(songDest);
          voice.volume = 1; inst.volume = 1;
        } catch (e) {
          voice.volume = $("songVoiceVol").value / 100;
          inst.volume = $("songInstVol").value / 100;
        }
        var total = Math.max(sel.voice.duration || 0, sel.inst.duration || 0);
        var scenes = Math.max(vidImages.length, vidClips.length, 1);
        vidState.sceneDur = total > 0 ? Math.max(3, total / scenes) : 5;
        vidState.lines = vidLines();
        vidState.chunks = [];
        var mime = pickVidMime();
        if (mime === null) { showMsg(msg, "Ton navigateur ne permet pas l'enregistrement vidéo (MediaRecorder non disponible).", "err"); return; }
        vidState.mime = mime;
        var canvasStream = cv0.captureStream(30);
        var tracks = canvasStream.getVideoTracks().concat(songDest.stream.getAudioTracks());
        var stream = new MediaStream(tracks);
        try {
          vidState.recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
          if (!vidState.mime) vidState.mime = vidState.recorder.mimeType || "";
        } catch (e) { vidState.recorder = null; }
        if (!vidState.recorder) { showMsg(msg, "L'enregistreur vidéo de ton navigateur n'a pas pu démarrer.", "err"); vidState.audios = null; return; }
        vidState.recorder.addEventListener("dataavailable", function (e) { if (e.data && e.data.size) vidState.chunks.push(e.data); });
        vidState.recorder.addEventListener("stop", renderVidFile);
        vidState.active = true;
        vidState.startedAt = Date.now();
        $("vidOut").innerHTML = "";
        var loop = function () { drawVideoScene(); if (vidState.active) vidState.raf = requestAnimationFrame(loop); };
        vidState.raf = requestAnimationFrame(loop);
        vidState.recorder.start(250);
        $("vidRecBtn").disabled = true;
        $("vidStopBtn").disabled = false;
        showMsg(msg, "Assemblage vidéo en cours : les scènes et les paroles défilent pendant que la chanson joue. La vidéo s'arrête à la fin de la chanson, ou quand tu appuies sur Arrêter.", "ok");
        var ended = 0;
        function onEnd() {
          ended++;
          if (ended >= 2 && vidState.active) stopVideo(true);
        }
        voice.addEventListener("ended", onEnd);
        inst.addEventListener("ended", onEnd);
        var p1 = inst.play(), p2 = voice.play();
        [p1, p2].forEach(function (p) {
          if (p && p.catch) p.catch(function () {
            stopVideo(true);
            showMsg(msg, "Le navigateur a bloqué la lecture d'un des fichiers audio — la vidéo n'a pas pu être assemblée. Réessaie.", "err");
          });
        });
      }
      var songPlayBtn = $("songPlayBtn");
      if (songPlayBtn) songPlayBtn.addEventListener("click", startSong);
      var songMp3Btn = $("songMp3Btn");
      if (songMp3Btn) songMp3Btn.addEventListener("click", downloadMp3);
      var songStopBtn = $("songStopBtn");
      if (songStopBtn) {
        songStopBtn.addEventListener("click", function () {
          stopSong();
          stopVideo(true);
          showMsg($("songMsg"), "Lecture arrêtée.", "info");
        });
      }
      ["songVoiceVol", "songInstVol"].forEach(function (id, k) {
        var el = $(id);
        if (el) el.addEventListener("input", function () {
          var g = k === 0 ? songGains.voice : songGains.inst;
          if (g) { g.gain.value = el.value / 100; return; }
          var a = k === 0 ? songAudios.voice : songAudios.inst;
          if (a) a.volume = el.value / 100;
        });
      });
      var vidScriptBtn = $("vidScriptBtn");
      if (vidScriptBtn) {
        vidScriptBtn.addEventListener("click", function () {
          var lyrics = $("songLyrics").value.trim();
          if (!lyrics) {
            showMsg($("vidMsg"), "Écris ou génère d'abord les paroles de la chanson (champ « Les paroles » ci-dessus) : le script vidéo est rédigé à partir des paroles.", "err");
            $("songLyrics").focus();
            return;
          }
          var prompt = "Rédige le script vidéo complet d'un clip musical pour cette chanson, à partir des paroles ci-dessous. Pour chaque scène, précise : le numéro de la scène, le type de plan et le cadrage, la durée en secondes, le visuel décrit précisément (décor, action, ambiance, couleurs), les paroles ou le texte affichés à l'écran pendant la scène, et la transition vers la scène suivante. Termine par la liste des images à préparer, scène par scène, dans l'ordre. Paroles de la chanson :\n" + lyrics.slice(0, 1500);
          activateTab("ask", true);
          var input = $("askInput");
          if (input) { input.value = prompt; input.focus(); }
          showMsg($("vidMsg"), "Demande préparée dans la console Questions : ORACLE va rédiger le script vidéo complet (scènes, plans, durées, visuels) à partir de tes paroles. Utilise-le comme guide, importe les images de tes scènes ci-dessus, puis lance l'assemblage.", "info");
        });
      }
      var vidImgInput = $("vidImgInput");
      if (vidImgInput) {
        vidImgInput.addEventListener("change", function () {
          var files = Array.prototype.slice.call(vidImgInput.files || []);
          files.forEach(function (file) {
            var entry = { url: URL.createObjectURL(file), img: new Image(), name: file.name };
            entry.img.addEventListener("load", function () {
              var sum = $("vidImgSummary");
              if (sum) sum.textContent = vidImages.length + (vidImages.length > 1 ? " images de scènes importées" : " image de scène importée") + ", dans l'ordre d'import (suis l'ordre de ton script vidéo) : " + vidImages.map(function (e) { return e.name; }).join(" · ") + ". Elles restent dans ton navigateur, aucun envoi serveur.";
              drawVideoScene();
            });
            entry.img.src = entry.url;
            vidImages.push(entry);
          });
          vidImgInput.value = "";
        });
      }
      var vidClipInput = $("vidClipInput");
      if (vidClipInput) {
        vidClipInput.addEventListener("change", function () {
          var files = Array.prototype.slice.call(vidClipInput.files || []);
          files.forEach(function (file) {
            var entry = { url: URL.createObjectURL(file), video: document.createElement("video"), name: file.name };
            entry.video.muted = true;
            entry.video.loop = true;
            entry.video.playsInline = true;
            entry.video.preload = "auto";
            entry.video.addEventListener("loadeddata", function () {
              var sum = $("vidClipSummary");
              if (sum) sum.textContent = vidClips.length + (vidClips.length > 1 ? " clips vidéo importés" : " clip vidéo importé") + ", dans l'ordre d'import (suis l'ordre de ton script vidéo) : " + vidClips.map(function (e) { return e.name; }).join(" · ") + ". Ils deviennent les visuels des scènes pendant l'assemblage et restent dans ton navigateur, aucun envoi serveur.";
              drawVideoScene();
            });
            entry.video.src = entry.url;
            vidClips.push(entry);
            var pp = entry.video.play();
            if (pp && pp.catch) pp.catch(function () {});
          });
          vidClipInput.value = "";
          if (files.length) showMsg($("vidMsg"), files.length + (files.length > 1 ? " clips vidéo ajoutés" : " clip vidéo ajouté") + " au panneau vidéo — ils seront dessinés comme visuels des scènes pendant l'assemblage.", "ok");
        });
      }
      var vidRecBtn = $("vidRecBtn");
      if (vidRecBtn) vidRecBtn.addEventListener("click", startVideo);
      var vidStopBtn = $("vidStopBtn");
      if (vidStopBtn) vidStopBtn.addEventListener("click", function () { stopVideo(false); });
      var songLyricsOracleBtn = $("songLyricsOracleBtn");
      if (songLyricsOracleBtn) {
        songLyricsOracleBtn.addEventListener("click", function () {
          var refs = [];
          if (myArtists.length) refs.push("artistes d'inspiration : " + myArtists.join(", "));
          var vi = parseInt($("songVoiceSelect").value, 10);
          var ii = parseInt($("songInstSelect").value, 10);
          if (!isNaN(ii) && myTracks[ii]) refs.push("instrumental choisi : " + myTracks[ii].name);
          if (!isNaN(vi) && myVoices[vi]) refs.push("voix enregistrée : " + myVoices[vi].name);
          var prompt = "Écris les paroles complètes d'une chanson originale" + (refs.length ? " (" + refs.join(" ; ") + ")" : "") + ". Thème de la chanson : ";
          activateTab("ask", true);
          var input = $("askInput");
          if (input) { input.value = prompt; input.focus(); }
          showMsg($("songMsg"), "Demande de paroles préparée dans la console Questions (ORACLE). Envoie-la, puis copie les paroles reçues dans le champ « Les paroles » ci-dessus pour les afficher pendant la lecture.", "info");
        });
      }
      var songPlanBtn = $("songPlanBtn");
      if (songPlanBtn) {
        songPlanBtn.addEventListener("click", function () {
          var msg = $("songMsg");
          if (!myArtists.length) {
            showMsg(msg, "Ajoute d'abord au moins un artiste dans « Mes artistes d'inspiration » (section « Ta musique, tes inspirations ») : le plan d'instrumental s'inspire des artistes que tu sélectionnes.", "err");
            var target = $("sec-mymusic");
            if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
            return;
          }
          var prompt = "Rédige le plan complet et détaillé d'un nouvel instrumental original inspiré de ces artistes : " + myArtists.join(", ") + ". Le plan doit préciser : tempo (BPM), tonalité, instruments et leur rôle, structure complète (intro, couplets, refrains, pont, outro) avec durées, motifs mélodiques et rythmiques, ambiance et production. C'est un plan écrit prêt à être joué ou enregistré par un musicien ou un producteur — pas un fichier audio.";
          activateTab("ask", true);
          var input = $("askInput");
          if (input) { input.value = prompt; input.focus(); }
          showMsg(msg, "Demande préparée dans la console Questions : ORACLE va rédiger le plan complet de l'instrumental inspiré de " + myArtists.join(", ") + ". Rappel honnête : ce sera un plan écrit détaillé (tempo, tonalité, instruments, structure, motifs, ambiance), pas un fichier audio généré — OMEGA AI ne génère pas d'audio.", "info");
        });
      }
      var moodEl=$("songMood"); if(moodEl) moodEl.addEventListener("change",updateAutoHint);
      /* ---------- Démarrage différé du module chanson + vidéo ----------
         Rien de ce module ne tourne au chargement de la page : le
         premier dessin de l'aperçu vidéo, le rendu de la banque de
         voix et le message d'accueil ne démarrent que lorsque la
         section « Ma voix » / « Créer une chanson » approche de
         l'écran. Les listes de choix (voix / instrumentaux) ne sont
         plus resynchronisées par un minuteur : elles le sont à
         l'ouverture de la section chanson (observateur ci-dessous)
         et à chaque import ou retrait dans « Ma musique » / « Ma
         voix ». Les gestionnaires d'événements, eux, sont déjà en
         place : le module répond dès qu'on s'en sert. */
      function initSongModule() {
        drawVideoScene();
        renderMyVoices();
        refreshSongSelects();
        /* Rafraîchissement à l'ouverture de la section chanson :
           chaque fois qu'elle entre dans l'écran, les listes de
           choix sont resynchronisées — aucun polling. */
        var smSec = document.getElementById("sec-songmaker");
        if (smSec && "IntersectionObserver" in window) {
          var smIo = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) { if (en.isIntersecting) refreshSongSelects(); });
          }, { rootMargin: "200px 0px" });
          smIo.observe(smSec);
        }
        setTimeout(function(){ var m=$("songMsg"); if(m&&!myVoices.length) showMsg(m,"Création de chant active : 1) enregistre ou importe ta voix ci-dessus, 2) importe un instrumental dans « Ma musique », 3) écris tes paroles ici, 4) Créer puis Masteriser → MP3.","info"); if(typeof updateAutoHint==="function") updateAutoHint(); },600);
      }
      if (typeof omegaLazy === "function") {
        omegaLazy("song", initSongModule, document.getElementById("sec-myvoice") || document.getElementById("sec-songmaker"));
      } else { initSongModule(); }

      "use strict";
      /* ---------- Créer avec Google — MusicFX & Flow ----------
         OMEGA prépare les prompts localement, à partir des choix du
         client (aucun appel serveur pour les construire) ; la génération
         se fait chez Google, dans le compte du client ; les fichiers
         rapportés sont importés via « Ma musique » (audio) et le
         panneau vidéo (clips), puis assemblés localement comme le
         reste de la page. */
      function gCopyPrompt(text, msgEl) {
        function done(ok) {
          if (ok) showMsg(msgEl, "Prompt copié — colle-le dans l'outil Google, génère, télécharge le fichier, puis importe-le ici.", "ok");
          else showMsg(msgEl, "La copie automatique a échoué : sélectionne le texte du prompt et copie-le manuellement.", "info");
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
        } else { done(false); }
      }
      var G_MOODS = {
        energique: "energetic, powerful and driving",
        fete: "upbeat, festive and danceable",
        calme: "calm, smooth and laid-back",
        melancolique: "melancholic, emotional and reflective",
        sombre: "dark, intense and cinematic"
      };
      function gArtistsText() {
        var field = $("gStyle");
        var v = field ? field.value.trim() : "";
        if (v) return v;
        return (typeof myArtists !== "undefined" && myArtists.length) ? myArtists.join(", ") : "";
      }
      var gMusicBtn = $("gMusicPromptBtn");
      if (gMusicBtn) gMusicBtn.addEventListener("click", function () {
        var mood = $("gMood").value;
        var tempo = $("gTempo").value.trim().replace(/[^0-9]/g, "");
        var inst = $("gInst").value.trim();
        var style = gArtistsText();
        var parts = ["Instrumental track only, no vocals"];
        parts.push((G_MOODS[mood] || "energetic") + " mood");
        if (tempo) parts.push(tempo + " BPM");
        if (inst) parts.push("featuring " + inst);
        if (style) parts.push("in the spirit of " + style + " (general vibe only)");
        parts.push("clean professional production, loopable");
        $("gMusicPrompt").value = parts.join(", ") + ".";
        var hint = $("gStyleHint");
        if (hint) hint.textContent = (typeof myArtists !== "undefined" && myArtists.length)
          ? "Artistes d'inspiration actuels : " + myArtists.join(", ") + " — utilisés quand le champ style est vide."
          : "Aucun artiste d'inspiration pour le moment : ajoute-les dans « Mes artistes d'inspiration » (section « Ta musique, tes inspirations ») ou écris un style dans le champ.";
        showMsg($("gMusicMsg"), "Prompt MusicFX rédigé — copie-le, ouvre MusicFX, colle-le, génère l'instrumental (30 à 70 s), télécharge-le, puis importe-le dans « Ma musique ». Rappel : MusicFX ne génère ni voix ni style d'artiste précis.", "ok");
      });
      var gMusicCopy = $("gMusicCopyBtn");
      if (gMusicCopy) gMusicCopy.addEventListener("click", function () {
        var t = $("gMusicPrompt").value.trim();
        if (!t) { showMsg($("gMusicMsg"), "Rédige d'abord le prompt MusicFX avec le bouton ci-dessus.", "err"); return; }
        gCopyPrompt(t, $("gMusicMsg"));
      });
      var gMusicOracle = $("gMusicOracleBtn");
      if (gMusicOracle) gMusicOracle.addEventListener("click", function () {
        var mood = $("gMood").value;
        var tempo = $("gTempo").value.trim();
        var inst = $("gInst").value.trim();
        var style = gArtistsText();
        var prompt = "Rédige un prompt en anglais, prêt à coller dans Google MusicFX, pour un instrumental de 30 à 70 secondes. Ambiance : " + mood + (tempo ? " ; tempo : " + tempo + " BPM" : "") + (inst ? " ; instruments : " + inst : "") + (style ? " ; style inspiré de : " + style : "") + ". Une seule phrase descriptive, instrumental seulement (aucune voix, aucune parole), qui décrit l'ambiance, le tempo, les instruments et la production.";
        activateTab("ask", true);
        var input = $("askInput");
        if (input) { input.value = prompt; input.focus(); }
        showMsg($("gMusicMsg"), "Demande préparée dans la console Questions : ORACLE va rédiger une variante du prompt MusicFX. Copie ensuite le prompt reçu et colle-le dans MusicFX.", "info");
      });
      var gFlowUse = $("gFlowUseLyricsBtn");
      if (gFlowUse) gFlowUse.addEventListener("click", function () {
        var lyrics = $("songLyrics") ? $("songLyrics").value.trim() : "";
        if (!lyrics) { showMsg($("gFlowMsg"), "Le champ « Les paroles » de « Créer une chanson complète » est vide : écris les paroles là-bas, ou colle ton script directement ici.", "err"); return; }
        $("gFlowSource").value = lyrics;
        showMsg($("gFlowMsg"), "Paroles de la chanson copiées ici — rédige maintenant les prompts Flow.", "ok");
      });
      var gFlowBtn = $("gFlowPromptBtn");
      if (gFlowBtn) gFlowBtn.addEventListener("click", function () {
        var src = $("gFlowSource").value.trim();
        var msg = $("gFlowMsg");
        if (!src) { showMsg(msg, "Colle d'abord tes paroles ou ton script : les prompts Flow sont rédigés à partir de ce texte.", "err"); $("gFlowSource").focus(); return; }
        var style = $("gFlowStyle").value.trim();
        var blocks = src.split(/\n\s*\n/).map(function (s) { return s.trim(); }).filter(Boolean);
        if (blocks.length < 2) {
          var lines = src.split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
          blocks = [];
          for (var i = 0; i < lines.length; i += 2) blocks.push(lines.slice(i, i + 2).join(" / "));
        }
        blocks = blocks.slice(0, 8);
        var shots = ["Wide establishing shot", "Medium shot, slow push-in", "Close-up", "Tracking shot following the subject", "Low-angle shot", "Slow aerial-style glide", "Over-the-shoulder shot", "Slow zoom-out to a wide shot"];
        var out = ["Prompts for Google Flow — one clip per scene, in order." + (style ? " Visual style for every scene: " + style + "." : "") + " Keep the same character, wardrobe and color palette in every scene."];
        blocks.forEach(function (b, idx) {
          var excerpt = b.replace(/\s+/g, " ").slice(0, 110);
          out.push("Scene " + (idx + 1) + " — " + shots[idx % shots.length] + ": cinematic music-video scene expressing this moment of the song: \"" + excerpt + "\"" + (style ? ". " + style : "") + ". Photorealistic, coherent lighting, 16:9.");
        });
        $("gFlowPrompt").value = out.join("\n");
        showMsg(msg, blocks.length + (blocks.length > 1 ? " scènes rédigées" : " scène rédigée") + " — copie les prompts, génère un clip par scène dans Flow, télécharge les clips, puis importe-les dans le panneau vidéo de « Créer une chanson complète » pour l'assemblage.", "ok");
      });
      var gFlowCopy = $("gFlowCopyBtn");
      if (gFlowCopy) gFlowCopy.addEventListener("click", function () {
        var t = $("gFlowPrompt").value.trim();
        if (!t) { showMsg($("gFlowMsg"), "Rédige d'abord les prompts Flow avec le bouton ci-dessus.", "err"); return; }
        gCopyPrompt(t, $("gFlowMsg"));
      });
      var gFlowOracle = $("gFlowOracleBtn");
      if (gFlowOracle) gFlowOracle.addEventListener("click", function () {
        var src = $("gFlowSource").value.trim();
        var msg = $("gFlowMsg");
        if (!src) { showMsg(msg, "Colle d'abord tes paroles ou ton script : ORACLE rédige les prompts Flow à partir de ce texte.", "err"); $("gFlowSource").focus(); return; }
        var style = $("gFlowStyle").value.trim();
        var prompt = "Rédige les prompts vidéo prêts à coller dans Google Flow (un prompt par scène, dans l'ordre), à partir du texte ci-dessous. Pour chaque scène : le type de plan et le cadrage, le mouvement de caméra, le visuel précis (décor, action, ambiance, couleurs) et la durée suggérée. " + (style ? "Style visuel à appliquer partout : " + style + ". " : "") + "Texte source :\n" + src.slice(0, 1500);
        activateTab("ask", true);
        var input = $("askInput");
        if (input) { input.value = prompt; input.focus(); }
        showMsg(msg, "Demande préparée dans la console Questions : ORACLE va rédiger les prompts Flow scène par scène. Copie-les ensuite dans Flow, un clip par scène.", "info");
      });
      var gImportAudio = $("gImportAudioBtn");
      if (gImportAudio) gImportAudio.addEventListener("click", function () {
        var inp = $("myMusicInput");
        if (inp) inp.click();
        showMsg($("gImportMsg"), "Choisis le fichier audio téléchargé depuis MusicFX : il s'ajoute à « Ma musique » et devient un instrumental sélectionnable dans « Créer une chanson complète » — prêt pour le mix et l'export MP3.", "info");
      });
