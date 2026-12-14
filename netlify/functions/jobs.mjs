const boards = {
  ApplusIDIADA1: "Applus IDIADA",
  SGS: "SGS",
  BoschGroup: "Bosch",
  cabify: "Cabify",
  elastic: "Elastic",
  grafanalabs: "Grafana Labs",
  canonical: "Canonical",
};
export function normalize(id, data) {
  const smart = /^[A-Z]/.test(id);
  const rows = smart ? data.content : data.jobs;
  if (!Array.isArray(rows)) throw Error("Datos no disponibles");
  return rows.slice(0, 600).flatMap((j) => {
    const loc = j.location || {};
    const location = smart
      ? [loc.city, loc.region, "España"].filter(Boolean).join(", ")
      : loc.name || "Sin ubicación";
    const title = smart ? j.name : j.title;
    const url = smart
      ? "https://jobs.smartrecruiters.com/" + id + "/" + j.id
      : j.absolute_url;
    if (!title || !url?.startsWith("https://")) return [];
    const mode =
      loc.hybrid || /hybrid|híbrido/i.test(location + " " + title)
        ? "Híbrido"
        : loc.remote ||
            /remote|remoto|home based|home-based/i.test(location + " " + title)
          ? "Remoto"
          : smart
            ? "Presencial"
            : "Sin especificar";
    const body = smart
      ? [j.department?.label, j.function?.label, j.industry?.label].join(" ")
      : (j.content || "")
          .replaceAll("&lt;", "<")
          .replaceAll("&gt;", ">")
          .replace(/<[^>]{0,800}>/g, " ")
          .replace(/\s+/g, " ")
          .slice(0, 1900);
    return [
      {
        company: boards[id],
        title,
        location,
        mode,
        url,
        body,
        date: (j.releasedDate || j.updated_at || "").slice(0, 10),
      },
    ];
  });
}
export default async function handler(req) {
  if (req.method !== "GET") return new Response(null, { status: 405 });
  const results = await Promise.allSettled(
    Object.keys(boards).map(async (id) => {
      const url = /^[A-Z]/.test(id)
        ? "https://api.smartrecruiters.com/v1/companies/" +
          id +
          "/postings?country=es&limit=100"
        : "https://boards-api.greenhouse.io/v1/boards/" +
          id +
          "/jobs?content=true";
      const response = await fetch(url, {
        cache: "no-store",
        headers: { "Cache-Control": "no-cache" },
        signal: AbortSignal.timeout(10500),
      });
      if (!response.ok) throw Error("Fuente no disponible");
      return normalize(id, await response.json());
    }),
  );
  const failed = Object.values(boards).filter(
    (_, i) => results[i].status === "rejected",
  );
  const jobs = results.flatMap((r) => r.value || []);
  return Response.json(
    { jobs, failed, total: results.length, at: new Date().toISOString() },
    {
      status: failed.length === results.length ? 503 : 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
        "Netlify-CDN-Cache-Control": "no-store",
        "CDN-Cache-Control": "no-store",
      },
    },
  );
}
