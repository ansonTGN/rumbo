# Rumbo · Búsqueda de empleo a partir de un CV

**Proyecto exploratorio** · Rust y WebAssembly · Interfaz en español · Despliegue en Netlify

Rumbo explora una pregunta concreta. **¿Qué utilidad puede tener un buscador de empleo que compara las vacantes con el CV en el propio navegador y explica por qué las ordena así?**

El prototipo identifica competencias en un PDF, consulta portales de empleo bajo demanda y señala los términos que coinciden con cada oferta. También prepara búsquedas en LinkedIn y permite evaluar localmente el texto de una vacante externa.

> [!IMPORTANT]
> La afinidad es una medida experimental de coincidencia textual. Aún no se ha validado con evaluaciones humanas ni con resultados de contratación. Revisa siempre los requisitos, la ubicación y la vigencia en el anuncio original.

[Guía de uso](#guía-de-uso) · [Arquitectura](#arquitectura) · [Afinidad](#cómo-se-calcula-la-afinidad) · [Instalación](#desarrollo-local) · [Despliegue](#despliegue-en-netlify)

## Guía de uso

1. **Prepara tu perfil.** Arrastra un CV en PDF o escribe un puesto. Revisa las competencias detectadas y añade o elimina términos separados por comas.
2. **Elige ubicación y modalidad.** Puedes incluir varias ciudades. Por defecto se priorizan Tarragona y Barcelona. La modalidad actúa como filtro estricto.
3. **Pulsa Buscar ofertas ahora.** Verás las coincidencias, la hora de consulta y las empresas que no hayan respondido. Puedes filtrar por empresa, puesto o lugar y guardar anuncios en el navegador.
4. **Pulsa Actualizar ofertas** para consultar otra vez las fuentes sin perder los filtros. Si la actualización falla por completo, Rumbo retira los resultados anteriores y avisa del error.

### Buscar en LinkedIn

Abre **Buscar en LinkedIn**. Rumbo propone las palabras clave del puesto o, si lo dejas vacío, las tres primeras competencias del perfil. Puedes editar la expresión, elegir una ciudad y ajustar la modalidad y el periodo de publicación.

Al pulsar **Ver ofertas en LinkedIn**, se abre una pestaña de LinkedIn con los filtros y el orden por fecha solicitados. Por ejemplo, puedes buscar `SAP OR logística` en Tarragona durante las últimas 24 horas. LinkedIn controla los resultados, puede pedir autenticación y puede modificar o ignorar los parámetros de la URL. [Consulta los filtros de LinkedIn](https://www.linkedin.com/help/linkedin/answer/a507441).

Para analizar un anuncio, vuelve a Rumbo y despliega **Comparar una oferta con mi perfil**. Pega el título en la primera línea y la descripción debajo. El análisis se ejecuta en tu dispositivo. Esta integración no extrae automáticamente las vacantes de LinkedIn ni las mezcla con las consultas de empresas.

## Arquitectura

Tres agentes especializados siguen reglas deterministas. JavaScript coordina el flujo, Rust se compila a WebAssembly y una función de Netlify consulta las fuentes públicas. El sistema funciona sin claves de modelos generativos.

| Agente | Responsabilidad | Implementación |
| --- | --- | --- |
| Analista | Leer el texto con PDF.js y reconocer competencias y sinónimos | [Interfaz](web/app.js) y [diccionario](src/skills.txt) |
| Explorador | Consultar fuentes en paralelo, normalizar campos y preparar búsquedas externas | [Función de Netlify](netlify/functions/jobs.mjs) y [LinkedIn](web/linkedin.js) |
| Evaluador | Filtrar por modalidad, eliminar duplicados por URL, puntuar y ordenar | [Motor en Rust](src/lib.rs) |

```mermaid
flowchart TD
    A[CV o palabras clave] --> B[Perfil en el navegador]
    B --> C[Buscar o actualizar]
    C --> D[Función de Netlify]
    D --> E[SmartRecruiters y Greenhouse]
    E --> F[Ofertas normalizadas]
    F --> G[Evaluador local en Rust]
    B --> G
    B --> H[Filtros revisados por el usuario]
    H --> I[LinkedIn en otra pestaña]
    I -->|Texto pegado por el usuario| G
    G --> J[Afinidad y coincidencias]
```

### Cobertura y actualización

| Fuente | Empresas | Alcance por consulta |
| --- | --- | --- |
| SmartRecruiters | Applus IDIADA, SGS y Bosch | Hasta 100 anuncios por empresa en España. Se usa el título y la información de categoría disponible. |
| Greenhouse | Cabify, Elastic, Canonical y Grafana Labs | Hasta 600 anuncios internacionales por empresa. Se analizan el título y hasta 1.900 caracteres de la descripción. |
| LinkedIn | Según la búsqueda elegida | Consulta independiente en el sitio de LinkedIn. Evaluación manual opcional. |

Solo los botones de búsqueda y actualización solicitan vacantes. Cargar un CV, filtrar o abrir las guardadas no genera consultas a las empresas. La función solicita datos nuevos y desactiva la caché del navegador y de la CDN para sus respuestas. **La hora de consulta indica cuándo respondió Rumbo.** La vigencia y las fechas de los anuncios dependen de cada proveedor.

## Cómo se calcula la afinidad

Una oferta debe contener al menos un término coincidente. Se normalizan mayúsculas, acentos y separadores. En caso de empate se prioriza la fecha más reciente comunicada por el proveedor.

| Señal | Regla | Máximo |
| --- | --- | ---: |
| Perfil | 9 puntos por término distinto reconocido en el título o el texto | 45 |
| Título | 15 puntos adicionales por término del perfil en el título | 30 |
| Ubicación | 15 puntos si coincide con una zona preferida | 15 |
| Puesto objetivo | 10 puntos si una expresión solicitada aparece en el título | 10 |
| **Total** | | **100** |

**Ejemplo reproducible.** Con las competencias Rust, Python y SQL, sin puesto objetivo, la oferta «Desarrollador Rust» que menciona SQL en la descripción y está en la ciudad preferida recibe **48 puntos**. Suma 18 por dos términos, 15 por Rust en el título y 15 por ubicación.

El texto pegado desde LinkedIn se puntúa sobre **85** porque se omite la ubicación. Tampoco se aplica el filtro de modalidad. Las dos escalas no son directamente comparables.

## Privacidad y límites

- PDF.js procesa localmente documentos con texto de hasta 10 MB, 40 páginas y 500.000 caracteres. Los documentos escaneados requieren OCR previo.
- El PDF y el perfil completo permanecen en el navegador. La consulta a Netlify incluye una marca de tiempo. Al abrir LinkedIn, los términos y filtros revisados se incluyen en la URL y pueden aparecer en el historial.
- Las ofertas guardadas se conservan en `localStorage`. Para borrarlas, desmarca los anuncios o elimina los datos del sitio. El perfil se descarta al recargar.
- La cobertura es parcial. El diccionario puede confundir siglas, la modalidad puede ser inferida y dos anuncios de la misma vacante con URL distintas pueden aparecer por separado. Rumbo no envía candidaturas.

## Desarrollo local

Necesitas Git, Bash, Node.js 24 con npm y curl. El [script de compilación](build.sh) instala rustup si falta y prepara Rust 1.90.0 con el destino `wasm32-unknown-unknown`.

```bash
git clone https://github.com/ansonTGN/rumbo.git
cd rumbo
npm ci
npm run build
npm test
node dev.mjs
```

Abre [Rumbo en local](http://127.0.0.1:8787). Vuelve a compilar después de modificar el código y reinicia el servidor si cambias la función. El servidor de desarrollo no reproduce toda la infraestructura de Netlify.

Las pruebas de [Rust](src/lib.rs) y [JavaScript](tests/jobs.test.mjs) cubren reconocimiento, ubicación, clasificación, filtros de LinkedIn, actualización y fallos parciales. Las pruebas automatizadas simulan las respuestas de las empresas para evitar depender de datos cambiantes.

## Despliegue en Netlify

1. En [Netlify](https://app.netlify.com/start), importa el repositorio de GitHub y selecciona la rama `main`.
2. Mantén la raíz como directorio base. [netlify.toml](netlify.toml) define el comando `npm run build`, la salida `dist` y las funciones en `netlify/functions`.
3. Despliega y comprueba la búsqueda con una palabra clave como `SAP`. Pulsa **Actualizar ofertas** y revisa la hora y las fuentes disponibles.

El despliegue necesita la función de consulta además de los archivos estáticos. Cada actualización consume recursos de red y ejecución. Revisa el consumo del plan gratuito si compartes el sitio públicamente.

## Próximos experimentos

- Medir cuántas de las diez primeras ofertas considera relevantes cada participante voluntario y comparar el resultado con una búsqueda simple por palabras clave.
- Evaluar por separado las ofertas con descripción completa y las que solo aportan categorías para detectar sesgos de cobertura.
- Estudiar la deduplicación entre portales y la detección de restricciones geográficas en vacantes remotas.

Para proponer mejoras, abre una [incidencia](https://github.com/ansonTGN/rumbo/issues) con un ejemplo sintético. Evita adjuntar CV reales o datos de contacto.
