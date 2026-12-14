# Rumbo · búsqueda de empleo desde un CV

Aplicación en español para navegador moderno. El motor de perfil y afinidad está en Rust compilado a WebAssembly. La interfaz en JavaScript usa PDF.js localmente y coordina tres agentes especializados basados en reglas, sin modelos generativos ni claves de pago.

## Desplegar desde GitHub

Si has descargado el ZIP y [ansonTGN/rumbo](https://github.com/ansonTGN/rumbo) está vacío, abre la carpeta descomprimida en Ubuntu y ejecuta `bash publicar.sh` con Git y GitHub CLI instalados. El script comprueba la cuenta activa, publica únicamente los archivos del proyecto y verifica el commit. Si ya ves el código en GitHub, pasa directamente a Netlify.

En [Netlify](https://app.netlify.com/start) importa un proyecto desde GitHub, autoriza el repositorio y selecciona la rama main y el directorio raíz. Conserva los valores de netlify.toml. Netlify instala los paquetes npm, ejecuta npm run build, publica dist y empaqueta netlify/functions. No subas únicamente dist, ya que el explorador necesita la función jobs. Cada push a main podrá generar un nuevo despliegue. Vigila los créditos de compilación, ancho de banda y funciones del plan gratuito. La aplicación queda accesible públicamente con la configuración habitual de Netlify aunque el código sea privado.

Después del despliegue abre /.netlify/functions/jobs en el dominio publicado y verifica que devuelve JSON con jobs y failed. Busca por «Engineering» sin PDF para comprobar los resultados y después prueba con un CV. No hay variables de entorno obligatorias.

## Desarrollo

Requiere Bash, Node.js 24, npm, Git, curl y rustup. El script de compilación instala rustup si falta. Usa Rust 1.90.0 y wasm32-unknown-unknown.

```bash
npm ci
npm run build
npm test
node dev.mjs
```

Abre http://127.0.0.1:8787. Tras cada cambio recompila y reinicia el servidor si modificaste la función. El servidor local no emula la caché ni las cabeceras de Netlify.

## Funcionamiento y límites

- El analista extrae texto hasta 10 MB, 40 páginas y 500.000 caracteres. No realiza OCR. Reconoce términos y sinónimos de src/skills.txt. Cada línea define un término y sus alias separados por |. Revisa las coincidencias, especialmente siglas. Puedes añadir cualquier competencia o puesto separado por comas.
- El explorador consulta en paralelo los portales públicos de SmartRecruiters (primeras 100 vacantes en España por empresa de SGS, Bosch y Applus IDIADA) y Greenhouse (hasta 600 por empresa de Cabify, Elastic, Canonical y Grafana Labs). Para añadir empresas modifica boards en netlify/functions/jobs.mjs, que distingue estos dos proveedores por mayúscula o minúscula inicial, y actualiza la ayuda. Las fuentes pueden cambiar o fallar. El navegador recibe una selección de metadatos y, en Greenhouse, hasta 1.900 caracteres de descripción. Caché de 5 minutos en navegador y hasta 30 minutos en CDN con posible revalidación posterior.
- El evaluador deduplica por URL y exige al menos una coincidencia. Suma 9 puntos por término hasta 45, 15 extra por término en el título hasta 30, 15 por ubicación y 10 por palabra solicitada en el título. Las palabras clave amplían el perfil. La modalidad actúa como filtro estricto y puede ser inferida. La ubicación se prioriza y puede filtrarse después. Tarragona y Barcelona incluyen localidades cercanas definidas en src/lib.rs. La afinidad mide coincidencias textuales, sin validar antigüedad, salario, visados o derecho a teletrabajar desde España.
- El PDF no sale del navegador. La función recibe una petición GET sin perfil. Netlify y las webs de destino pueden registrar metadatos de conexión. Se guardan únicamente los datos públicos de los marcadores en localStorage. Para eliminarlos desmarca cada oferta o borra los datos del sitio. Recarga para descartar el perfil. El proyecto no envía candidaturas.
