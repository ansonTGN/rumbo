export function suggestTerms(role, skills) {
  const terms = role
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return [...new Set(terms.length ? terms : skills.slice(0, 3))].join(" OR ");
}
export function linkedInURL(keywords, location, mode, period) {
  const url = new URL("https://www.linkedin.com/jobs/search/");
  const params = url.searchParams;
  params.set("keywords", keywords.trim());
  if (location.trim()) params.set("location", location.trim());
  const workplace = { Presencial: "1", Remoto: "2", Híbrido: "3" }[mode];
  if (workplace) params.set("f_WT", workplace);
  if (["86400", "604800", "2592000"].includes(period))
    params.set("f_TPR", "r" + period);
  params.set("sortBy", "DD");
  return url.href;
}
