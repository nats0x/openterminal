<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-oscuro.svg">
  <img src="docs/img/logo.svg" width="96" height="96" alt="">
</picture>

# OpenTerminal

**Simulador 3D de terminales de contenedores en el navegador**

[Web](https://openterminal.eu) · [Abrir la demo](https://demo.openterminal.eu/) · [Manual](docs/MANUAL.md) · [Conectar un TOS](docs/MANUAL.md#conectar-un-tos)

<img src="docs/img/llegada.webp" width="800" alt="Un portacontenedores entra en el puerto con dos remolcadores y atraca bajo las grúas de muelle">

</div>

## Para qué sirve

- Ver muelle, patio, puerta y tren en la misma pantalla.
- Buscar un contenedor y repetir su movimiento en 3D.
- Situar en el plano las órdenes de tu TOS, desde EDIFACT, CSV o JSON. Solo lee.
- Dibujar otra distribución de la terminal y verla en 3D.

No sustituye al TOS ni controla máquinas. La interfaz está en español e inglés.

> **In English:** OpenTerminal is a browser-based 3D simulator of a container terminal: vessels, STS and yard cranes, trucks, gate and rail. You draw your own layout, and it reads COPRAR, COARRI, CODECO, BAPLIE, CSV and JSON files from a terminal operating system (TOS). The interface is available in English and Spanish.

## Dibuja tu terminal

Escribe el largo del muelle, las filas, los buques y las vías. Las calles, las grúas y los accesos se recolocan solos.

<img src="docs/img/plano.gif" width="800" alt="El plano se estira de 620 a 1.200 metros y se le añaden buques, filas y vías de tren">

## Mírala trabajar

<img src="docs/img/gruas.webp" width="800" alt="Las grúas de muelle descargan un buque sobre camiones">

<table>
<tr>
<td width="50%"><img src="docs/img/tren.webp" alt="La locomotora se suelta, rodea los vagones y se engancha por el otro extremo"><br><b>Tren.</b> La grúa puede ir sola o la llevas tú.</td>
<td width="50%"><img src="docs/img/noche.webp" alt="La terminal pasa del atardecer a la noche y se encienden las farolas"><br><b>Día y noche</b></td>
</tr>
<tr>
<td><img src="docs/img/historico.jpg" alt="Panel del histórico con la lista de movimientos"><br><b>Histórico</b> de 24 horas</td>
<td><img src="docs/img/tos.jpg" alt="Panel para conectar un TOS"><br><b>Conectar un TOS</b></td>
</tr>
</table>

En la demo todo es inventado. Las órdenes de un TOS se ven en la lista y en el mapa, y todavía no mueven las grúas.

## Empezar

**Para probarlo**, abre la [demo](https://demo.openterminal.eu/).

**Para montarlo en una terminal**, sigue [server/INSTALAR.md](server/INSTALAR.md) y el apartado [Conectar un TOS](docs/MANUAL.md#conectar-un-tos) del manual.

**Para trabajar con el código** hace falta Node.js 24 o superior:

```sh
npm ci
npm run dev
```

| Orden | Qué hace |
| --- | --- |
| `npm run dev` | Abre el visor y lo recarga con cada cambio |
| `npm run build` | Genera la demo en `dist/` |
| `npm run standalone` | Genera también `OpenTerminal.html`, en un solo archivo |
| `npm run site` | Genera la web completa en `site/`, con la demo |
| `npm start` | Sirve `dist/` en `http://127.0.0.1:8788` con el conector TOS |
| `npm run check` | Revisa el estilo y los tipos |
| `npm test` | Pasa las pruebas |

## Cómo está hecho

| Carpeta | Contenido |
| --- | --- |
| `src/model` | Plano, tráfico, grúas, tren e histórico, sin nada de 3D |
| `src/scene` | Escena de Three.js |
| `src/ui` | Paneles, editor e importación |
| `server` | Conector local, servidor de posiciones y empaquetado |
| `web`, `src/web` | Web de presentación |
| `docs` | Manual, estado del proyecto e imágenes |
| `tests` | Pruebas del modelo y del conector |

Lo que está hecho y lo que falta se apunta en [docs/ESTADO.md](docs/ESTADO.md).

## Licencia y créditos

Puedes usar, modificar y distribuir OpenTerminal, también en una empresa, siempre que nombres al autor: **[nats0x](https://github.com/nats0x)**. El texto completo está en [LICENSE](LICENSE).

Los logotipos de navieras pertenecen a sus dueños y no se incluye licencia de marca. Los trazados proceden de Wikimedia Commons: [MSC](https://commons.wikimedia.org/wiki/File:Mediterranean_Shipping_Company_logo.svg), [Hapag-Lloyd](https://commons.wikimedia.org/wiki/File:Hapag-Lloyd.svg), [OOCL](https://commons.wikimedia.org/wiki/File:Logo_OOCL.svg), [Maersk](https://commons.wikimedia.org/wiki/File:Maersk_Group_Logo.svg), [COSCO SHIPPING](https://commons.wikimedia.org/wiki/File:COSCO_Shipping_Logo.svg) y [CMA CGM](https://commons.wikimedia.org/wiki/File:CMA_CGM_logo.svg), este último redibujado.

Three.js y Papa Parse usan licencia MIT, incluida en `public/`.
