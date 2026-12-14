import test from "node:test";
import assert from "node:assert/strict";
import handler, { normalize } from "../netlify/functions/jobs.mjs";
test("Descarta enlaces no HTTPS", () =>
  assert.deepEqual(
    normalize("elastic", {
      jobs: [{ title: "X", absolute_url: "javascript:void(0)" }],
    }),
    [],
  ));
test("Reconoce modalidad y ciudad", () => {
  let [j] = normalize("SGS", {
    content: [
      { id: 1, name: "Técnico", location: { city: "Reus", hybrid: true } },
    ],
  });
  assert.equal(j.mode, "Híbrido");
  assert.match(j.location, /Reus/);
});
test("El endpoint rechaza envíos", async () =>
  assert.equal(
    (await handler(new Request("https://localhost", { method: "POST" })))
      .status,
    405,
  ));

import { linkedInURL, suggestTerms } from "../web/linkedin.js";
test("LinkedIn usa las preferencias sin enviar el CV", () => {
  const url = new URL(
    linkedInURL(
      suggestTerms("C++, I+D", ["Python"]),
      "Tarragona",
      "Remoto",
      "86400",
    ),
  );
  assert.equal(url.origin, "https://www.linkedin.com");
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    keywords: "C++ OR I+D",
    location: "Tarragona",
    f_WT: "2",
    f_TPR: "r86400",
    sortBy: "DD",
  });
  assert.equal(
    suggestTerms("", ["SAP", "SQL", "Rust", "AWS"]),
    "SAP OR SQL OR Rust",
  );
});
test("LinkedIn permite omitir filtros", () => {
  const params = new URL(linkedInURL("C#", "", "", "")).searchParams;
  assert.deepEqual([...params.keys()], ["keywords", "sortBy"]);
});
test("Cada consulta vuelve a pedir todas las fuentes sin caché", async (t) => {
  let requests = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.cache, "no-store");
    requests++;
    return Response.json({ jobs: [], content: [] });
  });
  for (let i = 1; i <= 2; i++) {
    const response = await handler(new Request("https://localhost"));
    assert.equal(response.status, 200);
    for (const name of [
      "Cache-Control",
      "CDN-Cache-Control",
      "Netlify-CDN-Cache-Control",
    ])
      assert.match(response.headers.get(name), /no-store/);
    assert.equal(requests, 7 * i);
  }
});
test("Una fuente caída no impide consultar el resto", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) =>
    url.includes("cabify")
      ? new Response(null, { status: 503 })
      : Response.json({ jobs: [], content: [] }),
  );
  const response = await handler(new Request("https://localhost"));
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).failed, ["Cabify"]);
});
