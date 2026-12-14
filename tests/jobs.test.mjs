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
