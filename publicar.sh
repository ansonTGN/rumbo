#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
for tool in git gh; do
  command -v "$tool" >/dev/null || { echo "Instala Git y GitHub CLI con sudo apt install git gh"; exit 1; }
done
gh auth status --hostname github.com >/dev/null 2>&1 || gh auth login --hostname github.com --web --git-protocol https
owner=$(gh api --hostname github.com user --jq .login)
if [[ "${owner,,}" != "ansontgn" ]]; then echo "Selecciona la cuenta ansonTGN con gh auth switch --user ansonTGN."; exit 1; fi
remote=https://github.com/ansonTGN/rumbo.git
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
# Usa el gestor de credenciales de GitHub CLI solo durante este proceso.
git_remote() {
  git -C "$tmp" -c credential.helper= -c 'credential.https://github.com.helper=!gh auth git-credential' "$@"
}
git init -q -b main "$tmp"
git -C "$tmp" remote add origin "$remote"
refs=$(git_remote ls-remote origin)
if [[ -n "$refs" ]]; then echo "El repositorio ya tiene contenido. Se cancela la publicación sin sobrescribirlo."; exit 1; fi
files=(.gitignore Cargo.toml Cargo.lock rust-toolchain.toml package.json package-lock.json netlify.toml README.md dev.mjs build.sh publicar.sh src/lib.rs src/skills.txt tests/jobs.test.mjs netlify/functions/jobs.mjs web/{app.js,linkedin.js,index.html,map.js,mark.svg,style.css})
for f in "${files[@]}"; do
  [[ -f "$f" && ! -L "$f" ]] || { echo "Falta un archivo del proyecto: $f"; exit 1; }
  install -D -m 644 "$f" "$tmp/$f"
done
git -C "$tmp" add -- "${files[@]}"
git -C "$tmp" -c user.name="$owner" -c user.email="30243085+$owner@users.noreply.github.com" commit -m "Rumbo: búsqueda de empleo desde un CV con Rust y WebAssembly"
git_remote push origin HEAD:refs/heads/main
head=$(git_remote ls-remote origin refs/heads/main | cut -f1)
[[ "$head" == "$(git -C "$tmp" rev-parse HEAD)" ]] || { echo "No se pudo verificar el commit."; exit 1; }
echo "Publicación verificada en https://github.com/ansonTGN/rumbo/commit/$head"
