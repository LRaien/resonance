// Плеер для историй на Ink: слоты сохранения, галерея концовок, картинки, переключение языков.
// Если ты не программист, этот файл менять не нужно: все настройки лежат в config.js.
(function () {
  "use strict";
  var NSLOTS = 10;                                   // число слотов сохранения
  var LANGS = CONFIG.languages || [{ id: "ru", file: "story.js" }];
  var STORIES = {}, story, lang, log = [], hist = [], seed = null;
  var $ = function (id) { return document.getElementById(id); };
  var P = CONFIG.gameId + "_";

  // ---------- тексты интерфейса ----------
  var UI = {
    ru: { save: "Сохранить", load: "Загрузить", gal: "Концовки", again: "Заново", close: "Закрыть", yes: "Да", no: "Отмена",
      end: "Конец. Начни заново или загляни в «Концовки».", saveTo: "Сохранить в слот", loadFrom: "Загрузить из слота",
      slot: "Слот", empty: "пусто", over: "Перезаписать слот ", saved: "Сохранено в слот ", saveFail: "Не удалось сохранить: память браузера заполнена или отключена",
      badSave: "Не удалось загрузить: сохранение не подходит к этой версии истории", newEnd: "Открыта концовка: ", noCfg: " (нет в config.js!)",
      galTitle: function (n, m) { return "Концовки: открыто " + n + " из " + m; }, resetG: "Сбросить галерею", resetQ: "Закрыть все концовки снова?",
      newQ: "Начать историю заново? Всё, что не сохранено, пропадёт.", exp: "Скачать сохранения в файл", imp: "Загрузить сохранения из файла",
      impOk: "Сохранения загружены", impFail: "Не удалось прочитать файл сохранений", dlFail: "Не удалось скачать файл",
      startFail: "Не удалось запустить историю: ", langFail: "Не удалось переключить язык: версии истории различаются по структуре" },
    en: { save: "Save", load: "Load", gal: "Endings", again: "Restart", close: "Close", yes: "Yes", no: "Cancel",
      end: "The end. Start over or check the Endings.", saveTo: "Save to slot", loadFrom: "Load from slot",
      slot: "Slot", empty: "empty", over: "Overwrite slot ", saved: "Saved to slot ", saveFail: "Could not save: browser storage is full or disabled",
      badSave: "Could not load: this save does not match this version of the story", newEnd: "Ending unlocked: ", noCfg: " (missing in config.js!)",
      galTitle: function (n, m) { return "Endings: " + n + " of " + m + " unlocked"; }, resetG: "Reset gallery", resetQ: "Lock all endings again?",
      newQ: "Restart the story? Unsaved progress will be lost.", exp: "Download saves as a file", imp: "Load saves from a file",
      impOk: "Saves loaded", impFail: "Could not read the saves file", dlFail: "Could not download the file",
      startFail: "Could not start the story: ", langFail: "Could not switch language: the story versions differ in structure" }
  };
  function t(k) { return (UI[lang.id] || UI.en)[k]; }
  function tr(x) { if (!x || typeof x === "string") return x || ""; return x[lang.id] || x.en || x[Object.keys(x)[0]] || ""; }

  // ---------- память браузера ----------
  function load(k, d) { try { var v = localStorage.getItem(P + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch (e) { return false; } }

  // ---------- мелкие помощники ----------
  function toast(msg) {
    var el = $("toast"); el.textContent = msg; el.hidden = false;
    clearTimeout(toast.h); toast.h = setTimeout(function () { el.hidden = true; }, 3500);
  }
  function btn(parent, cls, text, fn) {
    var b = document.createElement("button"); b.className = cls; b.textContent = text; b.onclick = fn;
    parent.appendChild(b); return b;
  }
  function openModal(title, build) {
    $("m-title").textContent = title; var b = $("m-body"); b.innerHTML = ""; build(b); $("modal").hidden = false;
  }
  function closeModal() { $("modal").hidden = true; }
  function ask(msg, yes) {
    openModal(msg, function (b) {
      var a = document.createElement("div"); a.className = "acts"; b.appendChild(a);
      btn(a, "", t("yes"), function () { closeModal(); yes(); });
      btn(a, "", t("no"), closeModal);
    });
  }
  function applyUI() {
    var nx = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
    document.documentElement.lang = lang.id;
    $("title").textContent = document.title = tr(CONFIG.title);
    $("b-save").textContent = t("save"); $("b-load").textContent = t("load"); $("b-gal").textContent = t("gal");
    $("b-new").textContent = t("again"); $("m-close").textContent = t("close"); $("end").textContent = t("end");
    $("b-lang").textContent = nx.name || nx.id; $("b-lang").hidden = LANGS.length < 2;
  }

  // ---------- загрузка истории нужного языка ----------
  function getStory(l, cb) {
    if (STORIES[l.id]) return cb(STORIES[l.id]);
    var s = document.createElement("script"); s.charset = "utf-8";
    s.onload = function () { STORIES[l.id] = window.storyContent; cb(STORIES[l.id]); };
    s.onerror = function () { cb(null); };
    s.src = l.file; document.head.appendChild(s);
  }

  // ---------- концовки ----------
  function unlock(id) {
    var seen = load("endings", []);
    if (seen.indexOf(id) !== -1) return;
    seen.push(id); store("endings", seen);
    var e = CONFIG.endings.filter(function (x) { return x.id === id; })[0];
    toast(t("newEnd") + (e ? tr(e.title) : id + t("noCfg")));
  }

  // ---------- ход истории ----------
  function advance() {
    var first = log.length;
    while (story.canContinue) {
      var line = story.Continue().trim();
      (story.currentTags || []).forEach(function (tag) {
        var m = /^ending\s*:\s*(\S+)/i.exec(tag); if (m) unlock(m[1]);
        m = /^image\s*:\s*(.+)$/i.exec(tag); if (m) log.push('<img src="' + m[1].trim() + '" alt="">');
      });
      if (line) log.push(line);
    }
    render(first);
  }
  function render(first) {
    var tx = $("text"), ch = $("choices");
    tx.innerHTML = ""; ch.innerHTML = "";
    log.forEach(function (s) { var p = document.createElement("p"); p.innerHTML = s; tx.appendChild(p); });
    story.currentChoices.forEach(function (c) {
      var b = document.createElement("button"); b.innerHTML = c.text;
      b.onclick = function () { choose(c.index); }; ch.appendChild(b);
    });
    $("end").hidden = story.currentChoices.length > 0;
    if (CONFIG.clearOnChoice || !tx.children[first]) window.scrollTo(0, 0); else tx.children[first].scrollIntoView();
  }
  function choose(i) {
    story.ChooseChoiceIndex(i); hist.push(i);
    if (CONFIG.clearOnChoice) log = [];
    advance();
  }
  function start() { story.ResetState(); seed = story.state.storySeed; hist = []; log = []; advance(); }
  // Повторяет путь игрока (список сделанных выборов) в текущей версии истории. Так сохраняются статы при смене языка.
  function replay(h, sd) {
    story.ResetState();
    if (sd != null) { story.state.storySeed = sd; story.state.previousRandom = 0; }
    for (var i = 0; i < h.length; i++) { while (story.canContinue) story.Continue(); story.ChooseChoiceIndex(h[i]); }
    seed = sd; hist = h.slice(); log = []; advance();
  }
  function switchLang() {
    var next = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
    getStory(next, function (json) {
      var old = { s: story, l: lang, log: log, h: hist, sd: seed };
      try {
        story = new inkjs.Story(json); lang = next; replay(hist, seed);
        store("lang", lang.id); applyUI();
      } catch (e) {
        story = old.s; lang = old.l; log = old.log; hist = old.h; seed = old.sd; render(0); toast(t("langFail"));
      }
    });
  }

  // ---------- сохранения ----------
  function slot(i) { return load("slot" + i, null); }
  function save(i) {
    var txt = log.filter(function (s) { return s.indexOf("<img") !== 0; });
    var prev = (txt.length ? txt[txt.length - 1] : "").replace(/<[^>]+>/g, "").slice(0, 80);
    var ok = store("slot" + i, { d: new Date().toLocaleString(lang.id), p: prev, s: story.state.toJson(), l: log, lg: lang.id, h: hist, sd: seed });
    toast(ok ? t("saved") + i : t("saveFail"));
    return ok;
  }
  function loadSlot(i) {
    var d = slot(i); if (!d) return;
    var backup = story.state.toJson(), o = { log: log, h: hist, sd: seed };
    try {
      if ((d.lg || LANGS[0].id) === lang.id) { story.state.LoadJson(d.s); log = d.l || []; hist = d.h || []; seed = d.sd; render(0); }
      else if (d.h) replay(d.h, d.sd);
      else throw new Error("old save");
      closeModal();
    } catch (e) {
      story.state.LoadJson(backup); log = o.log; hist = o.h; seed = o.sd; render(0); toast(t("badSave"));
    }
  }
  function slotsModal(mode) {
    openModal(mode === "save" ? t("saveTo") : t("loadFrom"), function (b) {
      for (var i = 1; i <= NSLOTS; i++) (function (i) {
        var d = slot(i);
        var r = btn(b, "row" + (d ? "" : " empty"), t("slot") + " " + i + (d ? "" : " — " + t("empty")), function () {
          if (mode === "load") return loadSlot(i);
          if (!d) { if (save(i)) slotsModal("save"); return; }
          ask(t("over") + i + "?", function () { save(i); slotsModal("save"); });
        });
        if (d) { [d.d, d.p].forEach(function (x) { var s = document.createElement("small"); s.textContent = x; r.appendChild(s); }); }
        if (mode === "load" && !d) r.disabled = true;
      })(i);
      var a = document.createElement("div"); a.className = "acts"; b.appendChild(a);
      btn(a, "", t("exp"), exportSaves);
      btn(a, "", t("imp"), function () { $("file").click(); });
    });
  }
  function exportSaves() {
    try {
      var o = {};
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf(P) === 0) o[k] = localStorage.getItem(k); }
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: "application/json" }));
      a.download = CONFIG.gameId + "_saves.json"; document.body.appendChild(a); a.click(); a.remove();
    } catch (e) { toast(t("dlFail")); }
  }
  function importSaves(e) {
    var f = e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var o = JSON.parse(r.result), old = load("endings", []);
        Object.keys(o).forEach(function (k) { if (k.indexOf(P) === 0) localStorage.setItem(k, o[k]); });
        var merged = old.concat(load("endings", [])).filter(function (v, i, a) { return a.indexOf(v) === i; });
        store("endings", merged); closeModal(); toast(t("impOk"));
      } catch (err) { toast(t("impFail")); }
    };
    r.readAsText(f); e.target.value = "";
  }

  // ---------- галерея концовок ----------
  function gallery() {
    var seen = load("endings", []);
    var n = CONFIG.endings.filter(function (e) { return seen.indexOf(e.id) !== -1; }).length;
    openModal(t("galTitle")(n, CONFIG.endings.length), function (b) {
      CONFIG.endings.forEach(function (e) {
        var open = seen.indexOf(e.id) !== -1, d = document.createElement("div");
        d.className = "gal" + (open ? "" : " locked");
        if (open) {
          if (e.image) { var im = document.createElement("img"); im.src = e.image; im.alt = ""; im.loading = "lazy"; d.appendChild(im); }
          var h = document.createElement("b"); h.textContent = tr(e.title); d.appendChild(h);
          d.appendChild(document.createElement("br")); d.appendChild(document.createTextNode(tr(e.text)));
        } else d.textContent = "???";
        b.appendChild(d);
      });
      var a = document.createElement("div"); a.className = "acts"; b.appendChild(a);
      btn(a, "", t("resetG"), function () { ask(t("resetQ"), function () { store("endings", []); gallery(); }); });
    });
  }

  // ---------- запуск ----------
  var f = document.createElement("input"); f.type = "file"; f.accept = ".json"; f.hidden = true; f.id = "file"; f.onchange = importSaves;
  document.body.appendChild(f);
  $("b-save").onclick = function () { slotsModal("save"); };
  $("b-load").onclick = function () { slotsModal("load"); };
  $("b-gal").onclick = gallery;
  $("b-new").onclick = function () { ask(t("newQ"), start); };
  $("b-lang").onclick = switchLang;
  $("m-close").onclick = closeModal;
  $("modal").onclick = function (e) { if (e.target === this) closeModal(); };
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });

  var want = load("lang", null) || (navigator.language || "").slice(0, 2).toLowerCase();
  lang = LANGS.filter(function (l) { return l.id === want; })[0] || LANGS[0];
  applyUI();
  getStory(lang, function (json) {
    try { story = new inkjs.Story(json); } catch (e) { $("text").textContent = t("startFail") + (json ? e.message : lang.file); return; }
    start();
  });
})();
