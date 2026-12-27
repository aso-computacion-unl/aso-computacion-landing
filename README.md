<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/brand/logo-white-sky.svg">
  <img src="src/assets/brand/logo-color.svg" alt="Logo de ASO Computación" width="120">
</picture>

# ASO Computación · Sitio web

Sitio de la Asociación de Estudiantes de la carrera de Computación de la Universidad Nacional de Loja.

[![CI](https://github.com/aso-computacion-unl/aso-computacion-landing/actions/workflows/ci.yml/badge.svg)](https://github.com/aso-computacion-unl/aso-computacion-landing/actions/workflows/ci.yml)
[![Licencia: MIT](https://img.shields.io/badge/licencia-MIT-2bb2e4.svg)](LICENSE)

### 🌐 [aso-computacion-landing.pages.dev](https://aso-computacion-landing.pages.dev)

<img src="docs/assets/screenshots/hero.jpg" alt="Portada del sitio: «Computación se arma contigo.» en letras enormes sobre azul, los botones Entrar al foro y Ver lo que hicimos, y el isotipo de la ASO en volumen" width="860">

</div>

## Qué es

El sitio donde los estudiantes de Computación ven qué se viene, se inscriben y encuentran a quienes hacen la carrera con ellos. La portada cuenta, al bajar, cómo una idea se vuelve actividad, y termina en las **inscripciones** abiertas (un afiche por actividad, con los cupos que quedan en vivo). Después vienen el **foro**, **lo que ya hicimos**, las **novedades**, quiénes somos, la **directiva** vigente, las preguntas frecuentes, las redes y los aliados, más la página de **privacidad** (`/privacidad`) enlazada desde el pie. Está en español (`/`) y en inglés (`/en/`); el contenido cargado en el admin no se traduce (ver [docs/REFERENCIA.md](docs/REFERENCIA.md#languages)).

La inscripción y el foro **no viven aquí**: el sitio muestra los afiches y enlaza a la página del evento (`/inscripciones/<slug>`) y al foro (`/foro`) en el panel de administración, que es quien guarda las inscripciones y las cuentas. El sitio no envía ni guarda nada de lo que escribe una persona.

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/historia.jpg" alt="Un momento de la historia: «Alguien lo propone.» y, entre los corchetes del isotipo, la pregunta «¿Y si hacemos un taller de Git?»"><br><sub><b>La historia:</b> cómo una idea se vuelve actividad.</sub></td>
    <td width="50%"><img src="docs/assets/screenshots/inscripciones.jpg" alt="Sección Inscripciones sobre dorado, sin actividades próximas: «Ahora no hay inscripciones abiertas.» y la invitación «¿Y si hacemos _?»"><br><sub><b>Inscripciones:</b> un afiche por actividad; sin ninguna, una invitación a proponer.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/foro.jpg" alt="Sección Foro: la frase «No entiendo un tema.» abierta entre los corchetes, con una pregunta y su respuesta de ejemplo"><br><sub><b>Foro:</b> tres frases que cualquiera diría, y lo que pasa después.</sub></td>
    <td width="50%"><img src="docs/assets/screenshots/actividades.jpg" alt="Sección «Lo que ya hicimos.»: los nombres de las actividades a la izquierda y la foto de la elegida entre los corchetes"><br><sub><b>Actividades:</b> lo que ya hicimos, con sus fotos.</sub></td>
  </tr>
</table>

<div align="center">
  <img src="docs/assets/screenshots/movil.jpg" alt="El sitio en tres teléfonos: la portada, el foro y una actividad abierta con su foto" width="860">
  <br><sub>Pensado también para el teléfono. Capturas con el contenido publicado el 26 de diciembre de 2026.</sub>
</div>

## Cómo se actualiza

El contenido no vive en este repositorio: la directiva lo edita desde un panel de administración, sin tocar código. El sitio es estático y lee ese contenido **al construirse**; al publicar, se reconstruye en segundos, y además se reconstruye una vez al día (para que «hoy» avance y las actividades pasen de próximas a historial). Si el panel no estuviera disponible, la construcción de producción **falla a propósito** y el sitio anterior sigue publicado: nunca se publica contenido de ejemplo. La copia incluida en el repositorio solo se usa en local, en la CI y en las vistas previas.

```mermaid
flowchart LR
    A["La directiva edita<br/>en el panel"] --> B["Publica"]
    B --> C["Cloudflare Pages<br/>reconstruye el sitio"]
    C --> D(["Sitio actualizado"])
    E["Reconstrucción diaria"] --> C
    F["Panel caído"] -.-> G["La construcción falla:<br/>sigue el sitio anterior"]
    H["Visitante"] -- "cupos, inscripción y foro" --> I["Panel (admin)"]
```

El panel tiene su propio repositorio: [aso-computacion-admin](https://github.com/aso-computacion-unl/aso-computacion-admin). Cómo encajan el panel y el sitio (flujo de datos, API pública, inscripciones, roles) está en [su documento de arquitectura](https://github.com/aso-computacion-unl/aso-computacion-admin/blob/main/docs/ARQUITECTURA.md).

## Cómo está hecho

El sitio lee el contenido del panel una vez, al construirse, y genera páginas estáticas. Después, el navegador del visitante solo le pregunta al panel por los cupos; inscribirse y el foro ocurren en el panel.

```mermaid
flowchart LR
    A["Panel<br/>/api/public/content"] -- "al construir" --> B["Build de Astro<br/>src/data/content.ts"]
    B --> C[("Sitio estático<br/>Cloudflare Pages")]
    C --> D(["Visitante"])
    D -- "cupos en vivo" --> E["Panel<br/>/api/public/events/seats"]
    D -- "Inscribirme · Foro" --> F["Panel<br/>/inscripciones/&lt;slug&gt; · /foro"]
```

El detalle, con un diagrama por tema, está en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md): el flujo del contenido (y qué foto gana, la del panel o la de demo), la CI y la publicación, el mapa de la página, el movimiento (la historia y el isotipo en 3D) y el camino a la inscripción. Cómo se ve y por qué está en [DESIGN.md](DESIGN.md).

## Tecnologías

[Astro](https://astro.build) · [Tailwind CSS](https://tailwindcss.com) · [GSAP](https://gsap.com), [three.js](https://threejs.org) y [Lenis](https://lenis.darkroom.engineering) (movimiento, cargados solo cuando hacen falta) · [Cloudflare Pages](https://pages.cloudflare.com)

Calidad: TypeScript, Vitest, Playwright con axe-core y Lighthouse CI, ESLint, Prettier y Dependabot; todo corre en la CI (ver [docs/REFERENCIA.md](docs/REFERENCIA.md#quality-gates)).

## Probarlo en local

Requiere Node.js 22.23.4 o superior y [pnpm](https://pnpm.io) 10.33.2 (`.nvmrc` y el campo `packageManager` de `package.json` fijan ambas versiones).

```sh
pnpm install
pnpm dev       # http://localhost:4321
pnpm test      # pruebas unitarias (Vitest)
pnpm lint      # ESLint; pnpm check (tipos) y pnpm format:check completan lo que corre la CI
pnpm build     # genera ./dist
pnpm test:e2e  # Playwright + axe sobre el último build (la primera vez: pnpm exec playwright install chromium)
```

Sin la variable `ADMIN_CONTENT_URL`, el sitio usa la copia del contenido incluida en el repositorio, así que funciona sin configurar nada (con la etiqueta «Ejemplo» en lo que lo es). Si levanta `pnpm dev` antes de que el panel responda, el servidor vuelve a preguntarle solo en la siguiente visita. En producción (la rama `main` en Cloudflare Pages) un build que caería a esa copia falla a propósito y el sitio anterior sigue publicado; ver [docs/DEPLOY.md](docs/DEPLOY.md).

Para ver borradores y contenido programado antes de publicarlos hay un build de vista previa (`PREVIEW_BUILD=1` con `PREVIEW_TOKEN` y `ADMIN_PREVIEW_URL`). Muestra la barra «Vista previa — no publicar», no se indexa y se detiene si el código venció; solo se usa en local o en un proyecto aparte protegido. Ver [docs/DEPLOY.md](docs/DEPLOY.md#preview-builds).

## Cómo colaborar

Este es un proyecto de la comunidad y cualquier persona puede aportar con una propuesta de cambio (Pull Request) hacia `main`. Para errores o ideas, abra un issue.

- Guía de contribución: [CONTRIBUTING.md](CONTRIBUTING.md), con el entorno local, el flujo de trabajo y una guía para cada rol (frontend, QA y backend)
- Vulnerabilidades: se reportan en privado, según [SECURITY.md](SECURITY.md)

## Documentación

La documentación del sitio y del panel se lee en un solo lugar, con buscador: el **[portal de documentación](https://aso-computacion-unl.github.io/aso-computacion-admin/)**. Se construye desde el repositorio del panel y recoge los documentos de este repositorio cada lunes y en cada cambio del panel.

**Por dónde empezar:** [PRODUCT.md](PRODUCT.md) y [DESIGN.md](DESIGN.md), luego la [arquitectura del sistema](https://github.com/aso-computacion-unl/aso-computacion-admin/blob/main/docs/ARQUITECTURA.md) y, para aportar, [CONTRIBUTING.md](CONTRIBUTING.md).

| Documento | Para qué sirve |
|-----------|----------------|
| [README.md](README.md) | Esta presentación del proyecto |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Entorno local, flujo de trabajo y guía por rol (frontend, QA y backend) |
| [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) | La landing en diagramas: contenido y fotos, publicación, mapa de la página, movimiento e inscripción |
| [DESIGN.md](DESIGN.md) | Cómo se ve, se mueve y habla la ASO: color, tipografía, isotipo, afiches, voz y lo que se descartó |
| [docs/DEPLOY.md](docs/DEPLOY.md) | Publicación en Cloudflare Pages, reconstrucciones automáticas e inscripciones |
| [docs/REFERENCIA.md](docs/REFERENCIA.md) | Referencia técnica: contenido, copia de respaldo, mapeo a la página, pruebas y calidad |
| [Arquitectura del sistema](https://github.com/aso-computacion-unl/aso-computacion-admin/blob/main/docs/ARQUITECTURA.md) | Cómo encajan el panel y este sitio (vive en el repo del panel) |
| [PRODUCT.md](PRODUCT.md) | Qué es el producto, para quién y sus compromisos de marca |
| [SECURITY.md](SECURITY.md) | Cómo reportar una vulnerabilidad |
| [AGENTS.md](AGENTS.md) | Indicaciones para agentes de IA que trabajan en el repositorio |

## Licencia

Publicado bajo la [licencia MIT](LICENSE).
