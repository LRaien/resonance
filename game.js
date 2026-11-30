// Плеер для историй на Ink: 10 слотов сохранения + галерея концовок.
// Если ты не программист, этот файл менять не нужно: все настройки лежат в config.js.
(function () {
  "use strict";
  var NSLOTS = 10;                 // число слотов сохранения
  var story, log = [];
  var $ = function (id) { return document.getElementById(id); };
  var P = CONFIG.gameId + "_";     // приставка для ключей в памяти браузера

  // ---------- память браузера ----------
  function load(k, d) { try { var v = localStorage.getItem(P + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch (e) { return false; } }

  // ---------- мелкие помощники ----------
  function toast(msg) {
    var t = $("toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.h); toast.h = setTimeout(function () { t.hidden = true; }, 3500);
  }
  function btn(parent, cls, text, fn) {
    var b = document.createElement("button"); b.className = cls; b.textContent = text; b.onclick = fn;
    parent.appendChild(b); return b;
  }
  function openModal(title, build) {
    $("m-title").textContent = title; var b = $("m-body"); b.innerHTML = ""; build(b); $("modal").hidden = false;
  }
  function closeModal() { $("modal").hidden = true; }
  function ask(msg, yes) {         // окошко «Да / Отмена» (вместо confirm, который в некоторых местах блокируется)
    openModal(msg, function (b) {
      var a = document.createElement("div"); a.className = "acts"; b.appendChild(a);
      btn(a, "", "Да", function () { closeModal(); yes(); });
      btn(a, "", "Отмена", closeModal);
    });
  }

  // ---------- концовки ----------
  function unlock(id) {
    var seen = load("endings", []);
    if (seen.indexOf(id) !== -1) return;
    seen.push(id); store("endings", seen);
    var e = CONFIG.endings.filter(function (x) { return x.id === id; })[0];
    toast("Открыта концовка: " + (e ? e.title : id + " (нет в config.js!)"));
  }

  // ---------- ход истории ----------
  function advance() {
    var first = log.length;
    while (story.canContinue) {
      var line = story.Continue().trim();
      (story.currentTags || []).forEach(function (t) {
        var m = /^ending\s*:\s*(\S+)/i.exec(t); if (m) unlock(m[1]);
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
    story.ChooseChoiceIndex(i);
    if (CONFIG.clearOnChoice) log = [];
    advance();
  }
  function start() { story.ResetState(); log = []; advance(); }

  // ---------- сохранения ----------
  function slot(i) { return load("slot" + i, null); }
  function save(i) {
    var prev = (log.length ? log[log.length - 1] : "").replace(/<[^>]+>/g, "").slice(0, 80);
    var ok = store("slot" + i, { d: new Date().toLocaleString("ru-RU"), p: prev, s: story.state.toJson(), l: log });
    toast(ok ? "Сохранено в слот " + i : "Не удалось сохранить: память браузера заполнена или отключена");
    return ok;
  }
  function loadSlot(i) {
    var d = slot(i); if (!d) return;
    var backup = story.state.toJson();
    try { story.state.LoadJson(d.s); }
    catch (e) { story.state.LoadJson(backup); toast("Это сохранение не подходит к текущей версии истории"); return; }
    log = d.l || []; closeModal(); render(0);
  }
  function slotsModal(mode) {
    openModal(mode === "save" ? "Сохранить в слот" : "Загрузить из слота", function (b) {
      for (var i = 1; i <= NSLOTS; i++) (function (i) {
        var d = slot(i);
        var r = btn(b, "row" + (d ? "" : " empty"), "Слот " + i + (d ? "" : " — пусто"), function () {
          if (mode === "load") return loadSlot(i);
          if (!d) { if (save(i)) slotsModal("save"); return; }
          ask("Перезаписать слот " + i + "?", function () { save(i); slotsModal("save"); });
        });
        if (d) { [d.d, d.p].forEach(function (t) { var s = document.createElement("small"); s.textContent = t; r.appendChild(s); }); }
        if (mode === "load" && !d) r.disabled = true;
      })(i);
      var a = document.createElement("div"); a.className = "acts"; b.appendChild(a);
      btn(a, "", "Скачать сохранения в файл", exportSaves);
      btn(a, "", "Загрузить сохранения из файла", function () { $("file").click(); });
    });
  }
  function exportSaves() {
    try {
      var o = {};
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf(P) === 0) o[k] = localStorage.getItem(k); }
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: "application/json" }));
      a.download = CONFIG.gameId + "_saves.json"; document.body.appendChild(a); a.click(); a.remove();
    } catch (e) { toast("Не удалось скачать файл"); }
  }
  function importSaves(e) {
    var f = e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var o = JSON.parse(r.result), old = load("endings", []);
        Object.keys(o).forEach(function (k) { if (k.indexOf(P) === 0) localStorage.setItem(k, o[k]); });
        var merged = old.concat(load("endings", [])).filter(function (v, i, a) { return a.indexOf(v) === i; });
        store("endings", merged); closeModal(); toast("Сохранения загружены");
      } catch (err) { toast("Не удалось прочитать файл сохранений"); }
    };
    r.readAsText(f); e.target.value = "";
  }

  // ---------- галерея концовок ----------
  function gallery() {
    var seen = load("endings", []);
    var n = CONFIG.endings.filter(function (e) { return seen.indexOf(e.id) !== -1; }).length;
    openModal("Концовки: открыто " + n + " из " + CONFIG.endings.length, function (b) {
      CONFIG.endings.forEach(function (e) {
        var open = seen.indexOf(e.id) !== -1, d = document.createElement("div");
        d.className = "gal" + (open ? "" : " locked");
        if (open) {
          var t = document.createElement("b"); t.textContent = e.title; d.appendChild(t);
          d.appendChild(document.createElement("br")); d.appendChild(document.createTextNode(e.text));
        } else d.textContent = "???";
        b.appendChild(d);
      });
      var a = document.createElement("div"); a.className = "acts"; b.appendChild(a);
      btn(a, "", "Сбросить галерею", function () { ask("Закрыть все концовки снова?", function () { store("endings", []); gallery(); }); });
    });
  }

  // ---------- запуск ----------
  $("title").textContent = CONFIG.title; document.title = CONFIG.title;
  var f = document.createElement("input"); f.type = "file"; f.accept = ".json"; f.hidden = true; f.id = "file"; f.onchange = importSaves;
  document.body.appendChild(f);
  $("b-save").onclick = function () { slotsModal("save"); };
  $("b-load").onclick = function () { slotsModal("load"); };
  $("b-gal").onclick = gallery;
  $("b-new").onclick = function () { ask("Начать историю заново? Всё, что не сохранено, пропадёт.", start); };
  $("m-close").onclick = closeModal;
  $("modal").onclick = function (e) { if (e.target === this) closeModal(); };
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });

  try { story = new inkjs.Story(storyContent); }
  catch (e) { $("text").textContent = "Не удалось запустить историю: " + e.message; return; }
  start();
})();
