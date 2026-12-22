<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-oscuro.svg">
  <img src="docs/img/logo.svg" width="96" height="96" alt="">
</picture>

# OpenTerminal

**Simulador 3D de terminales de contenedores, en el navegador y con tus medidas.**<br>
Barcos, grúas STS y RTG, camiones, puerta y tren trabajando a la vez.

**Beta.** Está en desarrollo: puede fallar y cambiar de una versión a otra.

[Web](https://openterminal.eu) · [Abrir la demo](https://demo.openterminal.eu/) · [Manual](docs/MANUAL.md) · [Conectar un TOS](docs/MANUAL.md#conectar-un-tos)

<img src="docs/img/llegada.webp" width="800" alt="Un portacontenedores entra en el puerto con dos remolcadores y atraca bajo las grúas de muelle">

</div>

## Para qué sirve

- **Ver la operación entera.** Muelle, patio, puerta y tren en la misma pantalla.
- **Repasar un movimiento.** Buscas el contenedor y vuelves a ver la maniobra en 3D.
- **Localizar las órdenes de tu TOS.** Lee sus ficheros EDIFACT, CSV o JSON y las enseña en el plano. Solo lee.
- **Probar un reparto.** Cambias muelles, bloques, grúas o vías y ves cómo queda.

Es una herramienta de consulta para gente de operaciones y planificación. No sustituye al TOS ni controla máquinas.

> **In English (beta):** OpenTerminal is a browser-based 3D simulator of a container terminal: vessels, STS and RTG cranes, trucks, gate and rail. It draws your own yard layout and reads COPRAR, COARRI, CODECO, BAPLIE, CSV and JSON files from a terminal operating system (TOS). Built with Three.js. The interface is in Spanish.

## Dibuja tu terminal

Escribe el largo del muelle, las filas, los buques y las vías. Las calles, las grúas y los accesos se recolocan solos.

<img src="docs/img/plano.gif" width="800" alt="El plano se estira de 620 a 1.200 metros y se le añaden buques, filas y vías de tren">

## Mírala trabajar

Los buques atracan con su carga y zarpan cuando terminan. Las grúas de muelle, las de patio, los camiones y el tren se coordinan sin chocar.

<img src="docs/img/gruas.webp" width="800" alt="Las grúas de muelle descargan un buque sobre camiones">

<table>
<tr>
<td width="50%"><img src="docs/img/tren.webp" alt="La locomotora se suelta, rodea los vagones y se engancha por el otro extremo"><br><b>Tren.</b> La locomotora rodea los vagones para salir en cabeza. La grúa puedes llevarla tú.</td>
<td width="50%"><img src="docs/img/noche.webp" alt="La terminal pasa del atardecer a la noche y se encienden las farolas"><br><b>Día y noche.</b> La luz sigue la hora de Madrid o la que elijas.</td>
</tr>
<tr>
<td><img src="docs/img/historico.jpg" alt="Panel del histórico con la lista de movimientos"><br><b>Histórico.</b> Busca un movimiento de las últimas 24 horas y vuelve a verlo en 3D.</td>
<td><img src="docs/img/tos.jpg" alt="Panel para conectar un TOS"><br><b>Tu TOS.</b> Lee COPRAR, COARRI, CODECO, BAPLIE, CSV y JSON.</td>
</tr>
</table>

En la demo, los buques, las escalas y los movimientos son inventados. Las órdenes de un TOS se ven en la lista y en el mapa, y todavía no mueven las grúas.

## Empezar

**Para probarlo**, abre la [demo](https://demo.openterminal.eu/) en un navegador actual. No pide registro.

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

## Colabora

OpenTerminal está en beta y se agradece la ayuda: código, conocimiento de operaciones, traducciones o pruebas con ficheros de un TOS. Abre una [incidencia](https://github.com/nats0x/openterminal/issues) o escribe a [hello@openterminal.eu](mailto:hello@openterminal.eu). No adjuntes ficheros con datos reales de tu terminal.

## Licencia y créditos

Puedes usar, modificar y distribuir OpenTerminal, también en una empresa, siempre que nombres al autor: **[nats0x](https://github.com/nats0x)**. El texto completo está en [LICENSE](LICENSE).

Los buques, las escalas y las órdenes son ficticios. Los logotipos de navieras pertenecen a sus dueños y no se incluye licencia de marca. Los trazados proceden de Wikimedia Commons: [Hapag-Lloyd](https://commons.wikimedia.org/wiki/File:Hapag-Lloyd.svg), [OOCL](https://commons.wikimedia.org/wiki/File:Logo_OOCL.svg), [Maersk](https://commons.wikimedia.org/wiki/File:Maersk_Group_Logo.svg), [COSCO SHIPPING](https://commons.wikimedia.org/wiki/File:COSCO_Shipping_Logo.svg) y [CMA CGM](https://commons.wikimedia.org/wiki/File:CMA_CGM_logo.svg), este último redibujado.

Three.js y Papa Parse usan licencia MIT, incluida en `public/`.
