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
  for (const id of ["go", "drop", "clear", "savedTab"]) $(id).disabled = value;
}
function reset() {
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
$("go").onclick = async () => {
  const skills = $("skills")
    .value.split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const role = $("role").value.trim(),
    place = $("place").value.trim(),
    mode = document.querySelector("[name=mode]:checked").value;
  if (!skills.length && !/[\p{L}\p{N}]/u.test(role)) {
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
  try {
    const res = await fetch("/.netlify/functions/jobs", {
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) throw Error();
    const { jobs, failed, total, at } = await res.json();
    $("b").textContent = jobs.length + " ofertas consultadas";
    $("c").textContent = "Comparando perfil…";
    matches = await agent({ jobs, skills, role, place, mode });
    $("c").textContent = matches.length + " coincidencias";
    info =
      jobs.length +
      " ofertas consultadas en " +
      (total - failed.length) +
      " empresas · " +
      new Date(at).toLocaleString("es-ES") +
      (failed.length ? " · Sin respuesta de " + failed.join(", ") : "");
    openList(false);
  } catch {
    $("status").textContent =
      "No se pudo completar la búsqueda. Comprueba la conexión e inténtalo de nuevo.";
    $("b").textContent = "Consulta interrumpida";
    $("c").textContent = "Sin resultados nuevos";
  } finally {
    busy(false);
    $("go").innerHTML = '<i data-lucide="search"></i> Buscar ofertas';
    icons();
  }
};
function openList(savedOnly) {
  showingSaved = savedOnly;
  $("search").hidden = true;
  $("results").hidden = false;
  $("searchTab").classList.toggle("active", !savedOnly);
  $("savedTab").classList.toggle("active", savedOnly);
  $("near").checked = false;
  $("filter").value = "";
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
