/*
 * guide.js: interactive machinery for CSCI 2541 study guides.
 * Master copy lives in .claude/skills/building-study-guides/; the site serves
 * a copy at /assets/guides/guide.js. Edit the master, then re-copy.
 *
 * Components (markup documented in template.html):
 *   nav.toc               filled with links to every section.q[id]
 *   .sqlx                 live SQLite (sql.js), with Check against a hidden key
 *   .pyx                  live Python (Pyodide), with Check by stdout or asserts
 *   ol.choices            click-to-check multiple choice, per-option "why"
 *   .fill                 fill-in check: set / letters / number / text
 *   .stepper              reveal .step children one at a time (first shown)
 *   .mermaid              rendered by Mermaid if present
 *   details.answer        opening it also reveals every choice's "why"
 *
 * Checkers never print the expected answer. They say what is different
 * (column count, row count, one row that should not be there) so the
 * student still has something to do.
 */
(function () {
  "use strict";
  var SQLJS = "https://cdn.jsdelivr.net/npm/sql.js@1.17.0/dist/";
  var PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
  var MERMAID = "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";

  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function btn(label, primary) {
    var b = el("button", "gbtn" + (primary ? " primary" : ""), label);
    b.type = "button";
    return b;
  }
  function scriptText(root, sel) {
    var s = root.querySelector(sel);
    return s ? s.textContent.replace(/^\n/, "") : "";
  }
  function feedback(fb, kind, text) { fb.className = "fb " + kind; fb.textContent = text; }
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement("script");
      s.src = src; s.onload = res;
      s.onerror = function () { rej(new Error("Could not load " + src + " (are you offline?)")); };
      document.head.appendChild(s);
    });
  }

  /* Shared editor behaviour: Tab indents, Ctrl/Cmd+Enter runs. */
  function editor(root, onRun) {
    var ta = root.querySelector("textarea") || el("textarea");
    ta.classList.add("lx-editor");
    ta.spellcheck = false;
    ta.setAttribute("autocapitalize", "off");
    ta.setAttribute("autocomplete", "off");
    ta.rows = parseInt(root.dataset.rows || String(Math.max(3, ta.value.split("\n").length + 1)), 10);
    ta.dataset.starter = ta.value;
    ta.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); onRun(); }
      else if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        ta.setRangeText("  ", ta.selectionStart, ta.selectionEnd, "end");
      }
    });
    if (!ta.parentNode) root.appendChild(ta);
    return ta;
  }

  /* ------------------------------------------------------------ TOC -- */
  function toc() {
    $all("nav.toc").forEach(function (nav) {
      if (nav.children.length) return;
      $all("section.q[id], section.overview[id]").forEach(function (s) {
        var h = s.querySelector("h2, h3");
        var num = s.querySelector("h2 .num");
        var label = num ? num.textContent : s.classList.contains("overview") ? "Overview" : (h ? h.textContent : s.id);
        var a = el("a", null, label);
        a.href = "#" + s.id;
        if (h) a.title = h.textContent.replace(num ? num.textContent : "", "").trim();
        nav.appendChild(a);
      });
    });
  }

  /* ------------------------------------------------------------ SQL -- */
  var sqlPromise = null;
  function sqljs() {
    if (!sqlPromise) {
      sqlPromise = loadScript(SQLJS + "sql-wasm.js").then(function () {
        return window.initSqlJs({ locateFile: function (f) { return SQLJS + f; } });
      });
    }
    return sqlPromise;
  }
  function freshDb(SQL, setupSql) {
    var db = new SQL.Database();
    db.exec("PRAGMA foreign_keys = ON;");
    if (setupSql.trim()) db.exec(setupSql);
    return db;
  }
  function norm(v) {
    if (v === null) return "NULL";
    if (typeof v === "number") return String(Math.round(v * 1e6) / 1e6);
    if (v instanceof Uint8Array) return "<blob>";
    return String(v);
  }
  function renderRel(res, caption) {
    var wrap = el("div", "relwrap");
    var t = el("table", "rel");
    if (caption) t.appendChild(el("caption", null, caption));
    var hr = t.createTHead().insertRow();
    res.columns.forEach(function (c) { hr.appendChild(el("th", null, c)); });
    var tb = t.createTBody();
    res.values.forEach(function (row) {
      var tr = tb.insertRow();
      row.forEach(function (v) {
        var td = el("td", v === null ? "null" : (typeof v === "number" ? "num" : null), v === null ? "NULL" : String(v));
        tr.appendChild(td);
      });
    });
    wrap.appendChild(t);
    return wrap;
  }
  /* Result of the last statement that returned rows, or null. */
  function lastResult(db, sql) {
    var res = db.exec(sql);
    return res.length ? res[res.length - 1] : null;
  }
  function compare(got, want, ordered) {
    if (!want) return { ok: false, msg: "This exercise's key returned no rows; tell the course staff." };
    if (!got) return { ok: false, msg: "Your SQL ran but returned no result table. The question wants a SELECT whose result can be compared." };
    if (got.columns.length !== want.columns.length) {
      return { ok: false, msg: "Your result has " + got.columns.length + " column" + (got.columns.length === 1 ? "" : "s") +
        "; the expected result has " + want.columns.length + ". Check your SELECT list." };
    }
    if (got.values.length !== want.values.length) {
      return { ok: false, msg: "Your result has " + got.values.length + " row" + (got.values.length === 1 ? "" : "s") +
        "; the expected result has " + want.values.length + "." };
    }
    var g = got.values.map(function (r) { return r.map(norm).join("\u0001"); });
    var w = want.values.map(function (r) { return r.map(norm).join("\u0001"); });
    if (ordered && g.join("\u0002") === w.join("\u0002")) return { ok: true };
    var pool = {};
    w.forEach(function (k) { pool[k] = (pool[k] || 0) + 1; });
    for (var i = 0; i < g.length; i++) {
      if (pool[g[i]]) { pool[g[i]]--; continue; }
      return { ok: false, msg: "Right number of rows, but this one should not be in the result: (" +
        got.values[i].map(norm).join(", ") + ")." };
    }
    if (ordered) return { ok: false, msg: "Right rows, wrong order. Look at your ORDER BY." };
    return { ok: true };
  }

  function sqlx(root) {
    var setupSql = scriptText(root, "script.setup");
    var keySql = scriptText(root, "script.key");
    var checkSql = scriptText(root, "script.check");
    var ordered = root.dataset.check === "ordered";
    var db = null;

    var ta = editor(root, run);
    var bar = el("div", "lx-bar");
    var bRun = btn("▶ Run", true), bCheck = btn("Check"), bTables = btn("Tables"), bReset = btn("Reset");
    bar.appendChild(bRun);
    if (keySql) bar.appendChild(bCheck);
    if (setupSql.trim()) bar.appendChild(bTables);
    bar.appendChild(bReset);
    bar.appendChild(el("span", "lx-kbd", "Ctrl/⌘+Enter runs"));
    var fb = el("div", "fb");
    var out = el("div", "lx-out");
    root.appendChild(bar); root.appendChild(fb); root.appendChild(out);

    function ensure() {
      return sqljs().then(function (SQL) { if (!db) db = freshDb(SQL, setupSql); return SQL; });
    }
    function fail(e) {
      out.replaceChildren(el("div", "lx-err", String(e && e.message || e)));
    }
    function run() {
      feedback(fb, "", "");
      out.replaceChildren(el("div", "lx-msg", "Running…"));
      ensure().then(function () {
        var res = db.exec(ta.value);
        out.replaceChildren();
        if (!res.length) {
          var n = db.getRowsModified();
          out.appendChild(el("div", "lx-msg", n > 0 ? "OK: " + n + " row(s) changed." : "OK."));
          return;
        }
        var last = res[res.length - 1];
        out.appendChild(renderRel(last));
        out.appendChild(el("div", "lx-count", last.values.length + " row(s)"));
      }).catch(fail);
    }
    function check() {
      feedback(fb, "note", "Checking…");
      sqljs().then(function (SQL) {
        // Both sides run on their own fresh copy, so INSERT/UPDATE/DELETE
        // exercises compare the database state the check query reads.
        var mine = freshDb(SQL, setupSql), theirs = freshDb(SQL, setupSql), got, want;
        try {
          got = lastResult(mine, ta.value);
          if (checkSql) got = lastResult(mine, checkSql);
        } catch (e) {
          mine.close(); theirs.close();
          feedback(fb, "bad", "Your SQL raised an error: " + (e.message || e));
          return;
        }
        want = lastResult(theirs, keySql);
        if (checkSql) want = lastResult(theirs, checkSql);
        mine.close(); theirs.close();
        var r = compare(got, want, ordered);
        feedback(fb, r.ok ? "ok" : "bad", r.ok ? "✓ Matches the expected result." : r.msg);
      }).catch(function (e) { feedback(fb, "bad", String(e.message || e)); });
    }
    function tables() {
      ensure().then(function () {
        var names = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid");
        var box = el("div", "lx-tables side");
        (names[0] ? names[0].values : []).forEach(function (r) {
          var res = db.exec('SELECT * FROM "' + String(r[0]).replace(/"/g, '""') + '"');
          var cols = res[0] || { columns: db.exec('SELECT name FROM pragma_table_info(?)', [r[0]])[0].values.map(function (x) { return x[0]; }), values: [] };
          box.appendChild(renderRel(cols, r[0]));
        });
        out.replaceChildren(box);
      }).catch(fail);
    }
    bRun.addEventListener("click", run);
    bCheck.addEventListener("click", check);
    bTables.addEventListener("click", tables);
    bReset.addEventListener("click", function () {
      ta.value = ta.dataset.starter;
      feedback(fb, "", "");
      sqljs().then(function (SQL) {
        if (db) db.close();
        db = freshDb(SQL, setupSql);
        out.replaceChildren(el("div", "lx-msg", "Query and database reset."));
      }).catch(fail);
    });
    root._guide = { check: check, editor: ta, fb: fb, key: keySql };
    if ("autorun" in root.dataset) run();
  }

  /* --------------------------------------------------------- Python -- */
  var pyPromise = null;
  function pyodide() {
    if (!pyPromise) {
      pyPromise = loadScript(PYODIDE + "pyodide.js").then(function () {
        return window.loadPyodide({ indexURL: PYODIDE });
      });
    }
    return pyPromise;
  }
  function quiet() {}
  var pyQueue = Promise.resolve();   // stdout is global, so runs go one at a time
  function runPy(code, prelude, test, packages) {
    var job = pyQueue.then(function () {
      return pyodide().then(function (py) {
        var out = [];
        py.setStdout({ batched: function (s) { out.push(s); } });
        py.setStderr({ batched: function (s) { out.push(s); } });
        var prep = Promise.resolve();
        if (packages.length) {
          prep = py.loadPackage("micropip", { messageCallback: quiet }).then(function () {
            return py.pyimport("micropip").install(packages);
          });
        }
        return prep
          .then(function () { return py.loadPackagesFromImports(prelude + "\n" + code + "\n" + test, { messageCallback: quiet }); })
          .then(function () {
            var ns = py.globals.get("dict")();
            ns.set("__name__", "__main__");   // Flask(__name__) and if __name__ == ... need it
            var chain = Promise.resolve();
            if (prelude.trim()) chain = chain.then(function () { return py.runPythonAsync(prelude, { globals: ns }); });
            chain = chain.then(function () { return py.runPythonAsync(code, { globals: ns }); });
            return chain.then(function () {
              var studentOut = out.join("\n");
              if (!test.trim()) return { out: studentOut };
              return py.runPythonAsync(test, { globals: ns }).then(
                function () { return { out: studentOut, testOk: true }; },
                function (e) { return { out: studentOut, testOk: false, testErr: e }; });
            }, function (e) { return { out: out.join("\n"), err: e }; });
          });
      });
    });
    pyQueue = job.catch(function () {});
    return job;
  }
  function pyErr(e) {
    // Keep the end of the traceback: the line that failed and the exception.
    var lines = String(e && e.message || e).trim().split("\n");
    var i = lines.length - 1;
    while (i > 0 && !/^\s*File "<exec>"/.test(lines[i])) i--;
    return (i > 0 ? lines.slice(i) : lines.slice(-3)).join("\n");
  }
  function lastLine(e) {
    var lines = String(e && e.message || e).trim().split("\n");
    return lines[lines.length - 1].replace(/^AssertionError:?\s*/, "");
  }

  function pyx(root) {
    var prelude = scriptText(root, "script.setup");
    var test = scriptText(root, "script.test");
    var expect = root.querySelector("script.expect") ? scriptText(root, "script.expect") : null;
    var packages = (root.dataset.packages || "").split(/[\s,]+/).filter(Boolean);
    var ta = editor(root, run);
    var bar = el("div", "lx-bar");
    var bRun = btn("▶ Run", true), bCheck = btn("Check"), bReset = btn("Reset");
    bar.appendChild(bRun);
    if (test.trim() || expect !== null) bar.appendChild(bCheck);
    bar.appendChild(bReset);
    bar.appendChild(el("span", "lx-kbd", "Ctrl/⌘+Enter runs"));
    var fb = el("div", "fb");
    var out = el("div", "lx-out");
    root.appendChild(bar); root.appendChild(fb); root.appendChild(out);

    function loading() {
      out.replaceChildren(el("div", "lx-msg", pyPromise ? "Running…" :
        "Loading Python (about 10 MB the first time)…"));
    }
    function show(r) {
      out.replaceChildren();
      if (r.out) out.appendChild(el("pre", "lx-stdout", r.out));
      if (r.err) out.appendChild(el("pre", "lx-err", pyErr(r.err)));
      if (!r.out && !r.err) out.appendChild(el("div", "lx-msg", "Ran with no output."));
    }
    function run() {
      feedback(fb, "", ""); loading();
      runPy(ta.value, prelude, "", packages).then(show, function (e) { out.replaceChildren(el("div", "lx-err", String(e.message || e))); });
    }
    function check() {
      feedback(fb, "note", "Checking…"); loading();
      runPy(ta.value, prelude, test, packages).then(function (r) {
        show(r);
        if (r.err) { feedback(fb, "bad", "Your code raised an error before it could be checked."); return; }
        if (expect !== null) {
          var a = r.out.replace(/[ \t]+$/gm, "").trim(), b = expect.replace(/[ \t]+$/gm, "").trim();
          if (a !== b) { feedback(fb, "bad", "The output is not what was expected. Compare it line by line with what the question asks for."); return; }
        }
        if (test.trim() && !r.testOk) { feedback(fb, "bad", lastLine(r.testErr) || "A check failed."); return; }
        feedback(fb, "ok", "✓ Passes the checks.");
      }, function (e) { feedback(fb, "bad", String(e.message || e)); });
    }
    bRun.addEventListener("click", run);
    bCheck.addEventListener("click", check);
    bReset.addEventListener("click", function () { ta.value = ta.dataset.starter; feedback(fb, "", ""); out.replaceChildren(); });
    root._guide = { check: check, editor: ta, fb: fb, key: scriptText(root, "script.key") };
  }

  /* -------------------------------------------------------- choices -- */
  function choices(ol) {
    $all(":scope > li", ol).forEach(function (li) {
      var why = li.querySelector(".why");
      var b = el("button", "opt");
      b.type = "button";
      Array.prototype.slice.call(li.childNodes).forEach(function (n) { if (n !== why) b.appendChild(n); });
      li.insertBefore(b, why || null);
      if ("key" in li.dataset) li.classList.add("key");
      b.addEventListener("click", function () {
        li.classList.add("key" in li.dataset ? "right" : "wrong", "shown", "clicked");
      });
    });
  }
  function revealChoices(details) {
    var q = details.closest("section") || document;
    $all("ol.choices > li", q).forEach(function (li) {
      li.classList.add("shown", "revealed");
      if ("key" in li.dataset) li.classList.add("right");
    });
  }

  /* ----------------------------------------------------------- fill -- */
  function tokens(s, mode) {
    s = String(s).toLowerCase();
    if (mode === "letters") return s.replace(/[^a-z0-9]/g, "").split("").sort();
    return s.split(/[\s,{}()\[\]]+/).filter(Boolean).sort();
  }
  function fillMatch(v, ans, mode, tol) {
    if (mode === "number") {
      var x = parseFloat(String(v).replace(/[, ]/g, "")), y = parseFloat(ans);
      return !isNaN(x) && Math.abs(x - y) <= tol;
    }
    if (mode === "set" || mode === "letters") {
      var a = tokens(v, mode), b = tokens(ans, mode);
      a = a.filter(function (t, i) { return a.indexOf(t) === i; });
      b = b.filter(function (t, i) { return b.indexOf(t) === i; });
      return a.join("|") === b.join("|");
    }
    var clean = function (s) { return String(s).toLowerCase().replace(/\s+/g, " ").trim(); };
    return ans.split("|").some(function (alt) { return clean(alt) === clean(v); });
  }
  function fill(root) {
    var mode = root.dataset.mode || "text";
    var ans = root.dataset.answer || "";
    var tol = parseFloat(root.dataset.tol || "1e-9");
    var input = root.querySelector("input") || el("input");
    input.type = "text"; input.spellcheck = false;
    input.setAttribute("autocapitalize", "off"); input.setAttribute("autocomplete", "off");
    if (!input.parentNode) root.appendChild(input);
    var b = btn("Check");
    var fb = el("div", "fb");
    root.appendChild(b); root.appendChild(fb);
    var ifs = $all(".if", root);
    ifs.forEach(function (n) { n.hidden = true; });
    function check() {
      var v = input.value;
      if (!v.trim()) { feedback(fb, "note", "Type an answer first."); return; }
      if (fillMatch(v, ans, mode, tol)) { feedback(fb, "ok", "✓ Right."); return; }
      // Author-written feedback for a known wrong answer, if this is one.
      for (var i = 0; i < ifs.length; i++) {
        if (fillMatch(v, ifs[i].dataset.value, mode, tol)) { feedback(fb, "bad", ifs[i].textContent.trim()); return; }
      }
      if (mode === "set" || mode === "letters") {
        var a = tokens(v, mode), w = tokens(ans, mode);
        var missing = w.some(function (t) { return a.indexOf(t) < 0; });
        var extra = a.some(function (t) { return w.indexOf(t) < 0; });
        feedback(fb, "bad", "Not yet: " + (missing && extra ? "something is missing and something does not belong." :
          missing ? "something is missing." : "something in there does not belong."));
        return;
      }
      feedback(fb, "bad", "Not yet.");
    }
    b.addEventListener("click", check);
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); check(); } });
    root._guide = { check: check, input: input, fb: fb };
  }

  /* -------------------------------------------------------- stepper -- */
  function stepper(root) {
    var steps = $all(".step", root);
    if (!steps.length) return;
    var at = 0;
    var bar = el("div", "step-bar");
    var bBack = btn("← Back"), bNext = btn("Next step →", true), bAll = btn("Show all");
    var count = el("span", "step-count");
    bar.appendChild(bBack); bar.appendChild(bNext); bar.appendChild(bAll); bar.appendChild(count);
    root.insertBefore(bar, root.firstChild);
    function go(n) {
      at = Math.max(0, Math.min(steps.length, n));
      steps.forEach(function (s, i) {
        s.classList.toggle("hidden", i >= at);
        s.classList.toggle("now", i === at - 1 && at < steps.length);
      });
      bBack.disabled = at === 0;
      bNext.disabled = bAll.disabled = at === steps.length;
      count.textContent = "Step " + at + " of " + steps.length;
    }
    bBack.addEventListener("click", function () { go(at - 1); });
    bNext.addEventListener("click", function () { go(at + 1); });
    bAll.addEventListener("click", function () { go(steps.length); });
    go(parseInt(root.dataset.start || "1", 10));   // data-start="0" hides every step
  }

  /* -------------------------------------------------------- mermaid -- */
  function mermaid() {
    if (!document.querySelector(".mermaid")) return;
    var dark = document.documentElement.dataset.theme === "dark" ||
      (document.documentElement.dataset.theme !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    import(MERMAID).then(function (m) {
      m.default.initialize({ startOnLoad: false, theme: dark ? "dark" : "neutral" });
      return m.default.run({ querySelector: ".mermaid" });
    }).catch(function (e) { console.error("mermaid:", e); });
  }

  function init() {
    toc();
    $all(".sqlx").forEach(sqlx);
    $all(".pyx").forEach(pyx);
    $all("ol.choices").forEach(choices);
    $all(".fill").forEach(fill);
    $all(".stepper").forEach(stepper);
    $all("details.answer").forEach(function (d) {
      d.addEventListener("toggle", function () { if (d.open) revealChoices(d); });
    });
    mermaid();
    // Opening a link to #q3 lands on the question, after layout settles.
    if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
