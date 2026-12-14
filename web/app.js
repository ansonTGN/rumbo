import { linkedInURL, suggestTerms } from "./linkedin.js";
import "./map.js";
const $ = (id) => document.getElementById(id);
const icons = () => lucide.createIcons();
icons();
$("help").ariaLabel = "Cómo funciona";
$("help").onclick = () => $("guide").showModal();
$("close").onclick = () => $("guide").close();
let engine,
  matches = [],
  saved = [],
  showingSaved = false,
  limit = 12,
  info = "";
try {
  saved = JSON.parse(localStorage.getItem("rumbo-v1") || "[]").filter((j) =>
    j.url.startsWith("https://"),
  );
} catch {}
$("count").textContent = saved.length;
async function agent(message) {
  engine ??= (await WebAssembly.instantiateStreaming(fetch("./rumbo.wasm")))
    .instance.exports;
  const bytes = new TextEncoder().encode(JSON.stringify(message));
  const pos = engine.reserve(bytes.length);
  new Uint8Array(engine.memory.buffer, pos, bytes.length).set(bytes);
  const n = engine.run();
  const answer = new TextDecoder().decode(
    new Uint8Array(engine.memory.buffer, engine.output(), n),
  );
  engine.clear();
  return JSON.parse(answer);
}
function busy(value) {
  for (const id of [
    "go",
    "drop",
    "clear",
    "savedTab",
    "linked",
    "linkedResults",
    "refresh",
    "back",
    "home",
    "searchTab",
    "role",
    "place",
    "skills",
  ])
    $(id).disabled = value;
  document
    .querySelectorAll("[name=mode]")
    .forEach((el) => (el.disabled = value));
}
function reset() {
  previousSettings = undefined;
  $("liQuery").value = "";
  $("ad").value = "";
  $("score").textContent = "";
  lastSearch = undefined;
  matches = [];
  $("skillsBox").hidden = true;
  $("skills").value = "";
  $("filename").textContent = "Arrastra tu CV aquí";
  $("filehint").textContent = "PDF de hasta 10 MB";
  $("pick").textContent = "Seleccionar archivo";
  $("a").textContent = "Identifica competencias";
  $("status").textContent = "";
}
$("clear").onclick = reset;
async function load(file) {
  if (!file || $("drop").disabled) return;
  reset();
  if (
    !file.name.toLowerCase().endsWith(".pdf") ||
    file.size > 10 * 1024 * 1024
  ) {
    $("status").textContent = "Selecciona un PDF de hasta 10 MB.";
    return;
  }
  busy(true);
  $("a").textContent = $("filename").textContent = "Leyendo el PDF…";
  let task;
  try {
    const pdf = await import("./pdf.min.mjs");
    pdf.GlobalWorkerOptions.workerSrc = "./pdf.worker.min.mjs";
    task = pdf.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
      useSystemFonts: true,
    });
    const doc = await task.promise;
    if (doc.numPages > 40) throw Error("pages");
    let text = "";
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      text +=
        " " + (await page.getTextContent()).items.map((v) => v.str).join(" ");
      if (text.length > 500000) throw Error("pages");
    }
    if (text.trim().length < 15) throw Error("ocr");
    const skills = await agent({ cv: text });
    $("skillsBox").hidden = false;
    $("skills").value = skills.join(", ");
    $("filename").textContent = file.name;
    $("filehint").textContent = $("a").textContent =
      skills.length + " competencias detectadas";
    $("pick").textContent = "Cambiar archivo";
    if (!skills.length)
      $("status").textContent =
        "Añade tus competencias manualmente. No hemos reconocido términos del catálogo.";
  } catch (e) {
    reset();
    $("status").textContent =
      {
        pages: "Usa un CV más corto, de hasta 40 páginas.",
        ocr: "El PDF no contiene suficiente texto. Usa OCR o escribe palabras clave.",
      }[e.message] ||
      "No se pudo leer el PDF. Comprueba que sea válido y esté sin contraseña, o busca por palabras clave.";
  } finally {
    busy(false);
    task?.destroy();
  }
}
$("drop").onclick = () => $("file").click();
$("file").onchange = (e) => {
  load(e.target.files[0]);
  e.target.value = "";
};
$("drop").ondragover = (e) => {
  e.preventDefault();
  $("drop").classList.add("over");
};
$("drop").ondragleave = () => $("drop").classList.remove("over");
$("drop").ondrop = (e) => {
  e.preventDefault();
  $("drop").classList.remove("over");
  load(e.dataTransfer.files[0]);
};
function profile() {
  const skills = $("skills")
    .value.split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const role = $("role").value.trim(),
    place = $("place").value.trim(),
    mode = document.querySelector("[name=mode]:checked").value;
  return { skills, role, place, mode };
}
let lastSearch, previousSettings;
$("linked").onclick = $("linkedResults").onclick = () => {
  const q = profile();
  const settings = JSON.stringify(q);
  if (settings !== previousSettings) {
    previousSettings = settings;
    $("liQuery").value = suggestTerms(q.role, q.skills).slice(0, 300);
    const cities = q.place
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    $("cities").replaceChildren(
      ...cities.map((city) => new Option(city, city)),
    );
    $("liPlace").value = cities[0] || "";
    $("liMode").value = q.mode;
    $("score").textContent = "";
  }
  $("linkedinDialog").showModal();
};
$("closeLinked").onclick = () => $("linkedinDialog").close();
$("openLinked").onclick = () => {
  if (!$("liQuery").value.trim()) {
    $("liHint").textContent = "Escribe un puesto o una competencia.";
    $("liQuery").focus();
    return;
  }
  const url = linkedInURL(
    $("liQuery").value,
    $("liPlace").value,
    $("liMode").value,
    $("period").value,
  );
  window.open(url, "_blank", "noopener,noreferrer");
  $("liHint").textContent =
    "Comprueba los filtros en LinkedIn. Si no se abre, permite las ventanas emergentes para Rumbo.";
};
$("ad").oninput = () => ($("score").textContent = "");
$("compare").onclick = async () => {
  const q = profile();
  const [title, ...lines] = $("ad").value.trim().split(/\r?\n/);
  if (!title || (!q.skills.length && !q.role)) {
    $("score").textContent =
      "Necesitas el texto de una oferta y un CV o puesto en Rumbo.";
    return;
  }
  try {
    const [match] = await agent({
      ...q,
      mode: "",
      jobs: [
        {
          title,
          body: lines.join(" "),
          location: "",
          mode: "",
          company: "LinkedIn",
          url: "https://www.linkedin.com/jobs/",
          date: "",
        },
      ],
    });
    $("score").textContent = match
      ? match.score +
        "/85 puntos por texto · " +
        match.hits.join(", ") +
        ". Sin valorar ubicación ni modalidad."
      : "0/85 puntos por texto. No hay términos coincidentes.";
  } catch {
    $("score").textContent = "No se ha podido analizar la oferta.";
  }
};
$("go").onclick = () => search(false);
$("refresh").onclick = () => search(true);
async function search(refresh) {
  const query = refresh ? lastSearch : profile();
  if (!query.skills.length && !/[\p{L}\p{N}]/u.test(query.role)) {
    $("status").textContent =
      "Selecciona un CV o escribe un puesto para comenzar.";
    $("role").focus();
    return;
  }
  busy(true);
  $("status").textContent = "";
  $("b").textContent = "Consultando empresas…";
  $("c").textContent = "Esperando ofertas";
  $("go").textContent = "Buscando ofertas…";
  if (refresh) {
    $("info").textContent = "Consultando de nuevo las fuentes…";
    $("list").replaceChildren();
    $("more").hidden = true;
    $("filters").hidden = true;
    $("heading").textContent = "Actualizando ofertas…";
  }
  try {
    const res = await fetch("/.netlify/functions/jobs?t=" + Date.now(), {
      cache: "no-store",
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) throw Error();
    const { jobs, failed, total, at } = await res.json();
    $("b").textContent = jobs.length + " ofertas consultadas";
    $("c").textContent = "Comparando perfil…";
    matches = await agent({ ...query, jobs });
    lastSearch = query;
    $("c").textContent = matches.length + " coincidencias";
    info =
      jobs.length +
      " ofertas consultadas en " +
      (total - failed.length) +
      " empresas · Consulta del " +
      new Date(at).toLocaleString("es-ES") +
      (failed.length ? " · Sin respuesta de " + failed.join(", ") : "");
    openList(false, refresh);
  } catch {
    const error =
      "No se pudo completar la búsqueda. Comprueba la conexión e inténtalo de nuevo.";
    if (refresh) {
      matches = [];
      $("heading").textContent = "Actualización interrumpida";
      $("info").textContent = error;
    } else $("status").textContent = error;
    $("b").textContent = "Consulta interrumpida";
    $("c").textContent = "Sin resultados nuevos";
  } finally {
    busy(false);
    $("go").innerHTML = '<i data-lucide="search"></i> Buscar ofertas ahora';
    icons();
  }
}
function openList(savedOnly, refresh = false) {
  $("actions").hidden = savedOnly;
  $("filters").hidden = false;
  showingSaved = savedOnly;
  $("search").hidden = true;
  $("results").hidden = false;
  $("searchTab").classList.toggle("active", !savedOnly);
  $("savedTab").classList.toggle("active", savedOnly);
  if (!refresh) $("near").checked = false;
  if (!refresh) $("filter").value = "";
  limit = 12;
  $("near").parentElement.hidden = savedOnly;
  $("info").textContent = savedOnly
    ? "Estas ofertas se conservan en este navegador. Comprueba su vigencia en la web de la empresa."
    : info;
  render();
  window.scrollTo(0, 0);
}
$("savedTab").onclick = () => openList(true);
$("home").onclick =
  $("searchTab").onclick =
  $("back").onclick =
    () => {
      $("results").hidden = true;
      $("search").hidden = false;
      $("searchTab").classList.add("active");
      $("savedTab").classList.remove("active");
      window.scrollTo(0, 0);
    };
function render() {
  const clean = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const items = (showingSaved ? saved : matches).filter(
    (j) =>
      (!$("near").checked || j.near) &&
      clean([j.company, j.title, j.location].join(" ")).includes(
        clean($("filter").value),
      ),
  );
  $("heading").textContent =
    (showingSaved ? "Ofertas guardadas" : "Ofertas para ti") +
    " · " +
    items.length;
  $("list").replaceChildren();
  if (!items.length)
    $("list").textContent =
      showingSaved && !saved.length
        ? "Usa el marcador de una oferta para guardarla aquí."
        : "Sin coincidencias. Prueba a ampliar los filtros o busca con otros términos.";
  for (const j of items.slice(0, limit)) {
    const card = document.createElement("article");
    function add(tag, text) {
      const el = document.createElement(tag);
      el.textContent = text;
      card.append(el);
      return el;
    }
    const save = add("button", "");
    const selected = saved.some((v) => v.url === j.url);
    save.classList.toggle("marked", selected);
    save.ariaLabel = save.title = selected
      ? "Quitar de guardadas"
      : "Guardar oferta";
    save.innerHTML = '<i data-lucide="bookmark"></i>';
    save.onclick = () => {
      const next = selected
        ? saved.filter((v) => v.url !== j.url)
        : [
            {
              company: j.company,
              title: j.title,
              url: j.url,
              location: j.location,
              mode: j.mode,
              date: j.date,
            },
            ...saved,
          ];
      try {
        localStorage.setItem("rumbo-v1", JSON.stringify(next));
        saved = next;
        $("count").textContent = next.length;
        render();
      } catch {
        $("info").textContent = "El navegador no permite guardar ofertas.";
      }
    };
    add(
      "span",
      j.company + (showingSaved ? "" : " · " + j.score + "/100 de afinidad"),
    );
    add("h2", j.title);
    add(
      "p",
      [j.location, j.mode, j.date ? "Actualización " + j.date : ""]
        .filter(Boolean)
        .join(" · "),
    );
    if (!showingSaved)
      add(
        "p",
        "Coincidencias: " +
          j.hits.join(", ") +
          (j.near ? " · Ubicación preferida" : ""),
      );
    const link = add("a", "Ver oferta ↗");
    link.href = j.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    $("list").append(card);
  }
  $("more").hidden = items.length <= limit;
  icons();
}
$("more").onclick = () => {
  limit += 12;
  render();
};
$("filter").oninput = $("near").onchange = () => {
  limit = 12;
  render();
};
