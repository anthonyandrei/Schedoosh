(() => {
  const origin = "https://schedoosh.vercel.app";
  const selects = () => Array.from(document.querySelectorAll("select"));
  const control = (pattern) =>
    selects().find((s) =>
      pattern.test(
        [
          s.id,
          s.name,
          s.getAttribute("aria-label"),
          s.labels?.[0]?.innerText,
          s.options[0]?.text,
        ].join(" ")
      )
    );
  const campus = control(/campus/i);
  const term = control(/academic.?session|session|term/i);
  const course = control(/course(?!.*finder)/i);
  const searches = Array.from(
    document.querySelectorAll("button,input[type=button],input[type=submit]")
  ).filter(
    (b) =>
      /^(search|show|view|find)( courses?| sections?| classes?| offerings?)?$/i.test(
        (b.innerText || b.value || b.title || "").trim()
      ) && b.getClientRects().length
  );
  const search =
    searches.length === 1
      ? searches[0]
      : searches.find((button) => button.form && button.form === course?.form);
  const finderPage =
    /course[\s_-]*finder/i.test(
      location.pathname + location.hash + " " + document.title
    ) ||
    Array.from(document.querySelectorAll("h1,h2,h3,h4,h5,h6")).some((h) =>
      /course finder/i.test(h.innerText)
    );
  if (
    !finderPage ||
    location.origin !== "https://archershub.dlsu.edu.ph" ||
    !campus ||
    !term ||
    !course ||
    !search ||
    new Set([campus, term, course]).size !== 3
  )
    return alert(
      "Sign in to ArchersHub and open Course Finder before using this bookmark."
    );
  const context = () => ({
    campus: campus.selectedOptions[0]?.text.trim(),
    term: term.selectedOptions[0]?.text.trim(),
    termId: Number(term.value),
  });
  const initial = context();
  if (
    !initial.campus ||
    !initial.term ||
    !(Number(campus.value) > 0 && initial.termId > 0)
  )
    return alert(
      "Choose a campus and academic session in Course Finder first."
    );
  const id = crypto.randomUUID();
  const planner = window.open(origin + "/#finder=" + id, "_blank");
  if (!planner || planner.closed)
    return alert(
      "Allow popups for ArchersHub, then click Connect to Schedoosh again."
    );
  let active = true,
    ready = false,
    busy = false,
    cancel;
  const started = Date.now();
  const send = (body) => planner.postMessage({ id, ...body }, origin);
  function stop(reason) {
    if (!active) return;
    active = false;
    clearInterval(timer);
    window.removeEventListener("message", receive);
    window.removeEventListener("pagehide", leave);
    window.removeEventListener("beforeunload", leave);
    for (const s of [campus, term]) s.removeEventListener("change", changed);
    cancel?.();
    if (!planner.closed) send({ kind: "end", reason });
  }
  function leave() {
    stop("closed");
  }
  function changed() {
    stop("changed");
  }
  function check() {
    if (!active) return false;
    if (
      planner.closed ||
      ![course, campus, term, search].every((el) => el.isConnected) ||
      document.querySelector("input[type=password]")?.getClientRects().length
    ) {
      leave();
      return false;
    }
    if (JSON.stringify(context()) !== JSON.stringify(initial)) {
      changed();
      return false;
    }
    return true;
  }
  const timer = setInterval(() => {
    if (!check()) return;
    if (ready) send({ kind: "status", context: initial });
    else if (Date.now() - started > 30000) {
      leave();
      alert(
        "Schedoosh could not connect. Allow popups and run the bookmark again."
      );
    }
  }, 2000);

  function columns(table) {
    return Array.from(table.querySelectorAll("thead th"), (th) =>
      th.innerText.trim().toLowerCase()
    );
  }
  function read(table, variant) {
    const headers = columns(table);
    const rows = [];
    for (const tr of table.querySelectorAll("tbody tr")) {
      const cells = Array.from(tr.cells);
      if (
        !cells.length ||
        (/no (matching |available )?(records|data|results|classes|sections)/i.test(
          tr.innerText
        ) &&
          cells.length === 1)
      )
        continue;
      const cell = (re) => cells[headers.findIndex((h) => re.test(h))];
      const value = (re) => cell(re)?.innerText.trim() || "";
      const section = value(/^section\b/);
      if (!section) throw Error("layout");
      const remark = cell(/remark|note/);
      let remarks = remark?.innerText.trim() || "";
      if (/…|\.\.\.|read more|show more/i.test(remarks))
        remarks += " (shortened in Course Finder)";
      const enrolled = value(/enlisted|enrolled|taken/);
      const capacity = value(/capacity|slots|limit/);
      rows.push({
        variant,
        section,
        professor: value(/main teacher|instructor|professor|faculty|teacher/),
        type: value(/type/),
        units: value(/units?|credits?/),
        schedule: value(/schedule|meeting/),
        availability:
          enrolled && capacity && !enrolled.includes("/")
            ? enrolled + "/" + capacity
            : enrolled || capacity || value(/avail|seats/),
        remarks,
      });
    }
    return rows;
  }
  // Require a fresh table body write, even when the returned text is identical.
  function load(option, variant) {
    if (search.disabled || !option.isConnected) throw Error("layout");
    course.selectedIndex = option.index;
    course.dispatchEvent(new Event("change", { bubbles: true }));
    return new Promise((resolve, reject) => {
      const finish = (error, rows) => {
        observer.disconnect();
        clearTimeout(timeout);
        cancel = undefined;
        if (error) reject(error);
        else resolve(rows);
      };
      let result;
      const observer = new MutationObserver((records) => {
        if (!check()) return;
        if (course.selectedIndex !== option.index) return finish("changed");
        const tables = Array.from(document.querySelectorAll("table")).filter(
          (t) =>
            columns(t).some((h) => /^section\b/.test(h)) &&
            t.getClientRects().length
        );
        if (tables.length !== 1) return;
        const table = tables[0];
        const body = table.tBodies[0];
        if (!body) return;
        if (
          records.some(
            (r) =>
              (r.target === body && r.addedNodes.length > 0) ||
              Array.from(r.addedNodes).some((n) => n.contains(body))
          )
        )
          result = body;
        if (
          result !== body ||
          !body.rows.length ||
          search.disabled ||
          table.closest('[aria-busy="true"]') ||
          Array.from(
            document.querySelectorAll(
              '[role="progressbar"],.dataTables_processing,.dt-processing'
            )
          ).some((el) => el.getClientRects().length) ||
          /^(loading|processing)/i.test(body.innerText.trim())
        )
          return;
        try {
          finish(null, read(table, variant));
        } catch {
          finish("layout");
        }
      });
      const timeout = setTimeout(() => finish("timeout"), 15000);
      cancel = () => finish("closed");
      observer.observe(document.body, {
        subtree: true,
        childList: true,

        attributes: true,
        attributeFilter: ["disabled", "aria-busy", "hidden", "style", "class"],
      });
      search.click();
    });
  }
  async function receive(event) {
    const msg = event.data;
    if (
      event.origin !== origin ||
      event.source !== planner ||
      msg?.id !== id ||
      !check()
    )
      return;
    const size = Object.keys(msg).length;
    if (msg.kind === "disconnect" && size === 2) return leave();
    if (msg.kind === "ready" && size === 2) {
      ready = true;
      send({ kind: "status", context: initial });
      return;
    }
    if (
      !ready ||
      busy ||
      msg.kind !== "lookup" ||
      size !== 4 ||
      typeof msg.code !== "string" ||
      !/^[-A-Z0-9]{3,12}$/.test(msg.code) ||
      !Number.isSafeInteger(msg.request) ||
      msg.request < 1
    )
      return;
    const request = msg.request;
    busy = true;
    try {
      const options = Array.from(course.options).filter(
        (o) =>
          o.value &&
          o.text
            .trim()
            .split(/\s+[-–]\s+/)[0]
            .toUpperCase() === msg.code
      );
      if (!options.length)
        return send({ kind: "error", request, reason: "unknown" });
      const rows = [];
      for (const option of options) {
        if (!check()) return;
        rows.push(
          ...(await load(
            option,
            option.text.trim().replace(/^\S+\s+[-–]\s+/, "")
          ))
        );
      }
      if (check()) send({ kind: "result", request, rows });
    } catch (reason) {
      if (active)
        stop(
          reason === "timeout"
            ? "timeout"
            : reason === "changed"
              ? "changed"
              : "layout"
        );
    } finally {
      busy = false;
    }
  }
  window.addEventListener("message", receive);
  window.addEventListener("pagehide", leave);
  window.addEventListener("beforeunload", leave);
  for (const s of [campus, term]) s.addEventListener("change", changed);
})();
