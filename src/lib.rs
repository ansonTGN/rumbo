// Motor local. Solo se intercambian mensajes JSON con la interfaz del navegador.
use serde::{Deserialize, Serialize};
use std::cell::RefCell;
use std::collections::HashSet;

const TERMS: &str = include_str!("skills.txt");
fn norm(s: &str) -> String {
    let text: String = s
        .to_lowercase()
        .chars()
        .map(|c| match c {
            'á' | 'à' | 'ä' => 'a',
            'é' | 'è' => 'e',
            'í' | 'ï' => 'i',
            'ó' | 'ò' => 'o',
            'ú' | 'ü' => 'u',
            'ñ' => 'n',
            '+' | '#' => c,
            _ if c.is_alphanumeric() => c,
            _ => ' ',
        })
        .collect();
    format!(
        " {} ",
        text.split_whitespace().collect::<Vec<_>>().join(" ")
    )
}
fn hit(text: &str, word: &str) -> bool {
    let key = norm(word);
    key.len() > 2 && text.contains(&key)
}
fn profile(cv: &str) -> Vec<String> {
    let text = norm(cv);
    TERMS
        .lines()
        .filter(|l| l.split('|').any(|w| hit(&text, w)))
        .map(|l| l.split('|').next().unwrap().to_string())
        .collect()
}
#[derive(Deserialize, Serialize, Debug)]
struct Job {
    title: String,
    company: String,
    location: String,
    mode: String,
    url: String,
    date: String,
    #[serde(default, skip_serializing)]
    body: String,
}
#[derive(Deserialize)]
struct Request {
    #[serde(default)]
    cv: Option<String>,
    #[serde(default)]
    skills: Vec<String>,
    #[serde(default)]
    role: String,
    #[serde(default)]
    place: String,
    #[serde(default)]
    mode: String,
    #[serde(default)]
    jobs: Vec<Job>,
}
#[derive(Serialize, Debug)]
struct Match {
    #[serde(flatten)]
    job: Job,
    score: usize,
    hits: Vec<String>,
    headline: Vec<String>,
    near: bool,
}

fn geography(place: &str, loc: &str) -> bool {
    let loc = norm(loc);
    place.split(',').any(|p| match norm(p).trim() {
        "tarragona" => [
            "tarragona",
            "reus",
            "valls",
            "vendrell",
            "santa oliva",
            "albornar",
            "vila seca",
            "la canonja",
            "constantí",
            "arboç",
        ]
        .iter()
        .any(|w| hit(&loc, w)),
        "barcelona" => [
            "barcelona",
            "sant cugat",
            "martorell",
            "badalona",
            "hospitalet",
            "terrassa",
            "sabadell",
        ]
        .iter()
        .any(|w| hit(&loc, w)),
        "espana" | "spain" => hit(&loc, "spain") || hit(&loc, "españa"),
        w => hit(&loc, w),
    })
}
fn rank(q: Request) -> Vec<Match> {
    let mut seen = HashSet::new();
    let mut out = vec![];
    let mut terms = vec![];
    for skill in q.skills.iter().chain(
        q.role
            .split(',')
            .map(str::trim)
            .map(str::to_string)
            .collect::<Vec<_>>()
            .iter(),
    ) {
        if norm(skill).len() <= 2
            || terms
                .iter()
                .any(|(s, _): &(String, Vec<String>)| norm(s) == norm(skill))
        {
            continue;
        }
        let aliases = TERMS
            .lines()
            .find(|line| line.split('|').any(|s| norm(s) == norm(skill)))
            .unwrap_or(skill)
            .split('|')
            .map(norm)
            .collect::<Vec<_>>();
        terms.push((skill.clone(), aliases))
    }
    for job in q.jobs {
        if !job.url.starts_with("https://")
            || job.title.trim().is_empty()
            || (!q.mode.is_empty() && job.mode != q.mode)
        {
            continue;
        }
        let title = norm(&job.title);
        let body = norm(&job.body);
        let mut hits = vec![];
        let mut headline = vec![];
        for (skill, keys) in &terms {
            if keys.iter().any(|s| title.contains(s)) {
                headline.push(skill.clone());
                hits.push(skill.clone())
            } else if keys.iter().any(|s| body.contains(s)) {
                hits.push(skill.clone())
            }
        }
        if hits.is_empty() || !seen.insert(job.url.clone()) {
            continue;
        }
        let near = geography(&q.place, &job.location);
        let focus = q.role.split(',').any(|s| hit(&title, s));
        let score = (hits.len().min(5) * 9
            + headline.len().min(2) * 15
            + 15 * usize::from(near)
            + 10 * usize::from(focus))
        .min(100);
        out.push(Match {
            job,
            score,
            hits,
            headline,
            near,
        });
    }
    out.sort_by(|a, b| b.score.cmp(&a.score).then(b.job.date.cmp(&a.job.date)));
    out
}
fn process(input: &[u8]) -> Result<Vec<u8>, serde_json::Error> {
    let q: Request = serde_json::from_slice(input)?;
    if let Some(cv) = q.cv {
        serde_json::to_vec(&profile(&cv))
    } else {
        serde_json::to_vec(&rank(q))
    }
}
// El cliente reserva una entrada, la escribe, llama a run y copia la salida
// antes de la siguiente reserva. No se aceptan punteros externos.
thread_local! {static BUF:RefCell<Vec<u8>>=const{RefCell::new(Vec::new())};}
#[no_mangle]
pub extern "C" fn reserve(n: usize) -> *mut u8 {
    BUF.with_borrow_mut(|b| {
        b.resize(n, 0);
        b.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn run() -> usize {
    BUF.with_borrow_mut(|b| {
        *b = process(b).unwrap_or_else(|_| b"null".to_vec());
        b.len()
    })
}
#[no_mangle]
pub extern "C" fn output() -> *const u8 {
    BUF.with_borrow(|b| b.as_ptr())
}
#[no_mangle]
pub extern "C" fn clear() {
    BUF.with_borrow_mut(|b| {
        b.fill(0);
        b.clear()
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn boundaries() {
        assert_eq!(
            profile("Javascript trusty. Logística y SQL"),
            ["JavaScript", "SQL", "Logística"]
        )
    }
    #[test]
    fn region() {
        assert!(geography("Tarragona, Barcelona", "Santa Oliva, España"));
        assert!(!geography("", "España"))
    }
    #[test]
    fn ranking() {
        let mut q: Request =
            serde_json::from_str(r#"{"skills":["Rust"],"place":"Barcelona","jobs":[]}"#).unwrap();
        for (title, url) in [
            ("Dev", "1"),
            ("Rust engineer", "2"),
            ("Rust engineer", "2"),
            ("Sales", "3"),
        ] {
            q.jobs.push(Job {
                title: title.into(),
                url: format!("https://test/{url}"),
                location: "Barcelona".into(),
                company: String::new(),
                mode: String::new(),
                date: String::new(),
                body: if title == "Sales" {
                    String::new()
                } else {
                    "rust".into()
                },
            })
        }
        let result = rank(q);
        assert_eq!(result.len(), 2);
        assert_eq!(result[0].score, 39)
    }
}
