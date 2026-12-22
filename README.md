<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-oscuro.svg">
  <img src="docs/img/logo.svg" width="96" height="96" alt="">
</picture>

# OpenTerminal

**Tu terminal de contenedores, en 3D y con tus medidas.**<br>
Dibujas el muelle, los bloques y la puerta, y la ves trabajar en el navegador.

[Web](https://openterminal.eu) · [Demo](https://openterminal.eu/demo/) · [Manual](docs/MANUAL.md) · [Conectar un TOS](docs/MANUAL.md#conectar-un-tos)

<img src="docs/img/llegada.webp" width="800" alt="Un portacontenedores entra en el puerto con dos remolcadores y atraca bajo las grúas de muelle">

</div>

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

**Para usarlo**, elige una de estas dos formas. Las dos funcionan sin conexión:

- **Aplicación:** abre la [demo](https://openterminal.eu/demo/) en Chrome o Edge y pulsa el icono de instalar de la barra de direcciones.
- **Archivo:** descarga `OpenTerminal.html` y ábrelo con doble clic.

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
| `npm run site` | Genera la web completa en `site/`, con la demo y la descarga |
| `npm start` | Sirve `dist/` en `http://127.0.0.1:8788` con el conector TOS |
| `npm run check` | Revisa el estilo y los tipos |
| `npm test` | Pasa las pruebas |

## Actualizaciones

- **Aplicación instalada:** se actualiza sola al abrirla con conexión.
- **Archivo descargado:** si hay una versión nueva, muestra **Descargar versión** en la cabecera. Descárgala y sustituye el archivo.

Para sacar una versión, sigue [server/INSTALAR.md](server/INSTALAR.md#avisar-de-versiones-nuevas).

## Cómo está hecho

| Carpeta | Contenido |
| --- | --- |
| `src/model` | Plano, tráfico, grúas, tren e histórico, sin nada de 3D |
| `src/scene` | Escena de Three.js |
| `src/ui` | Paneles, editor e importación |
| `server` | Conector local, servidor de posiciones y empaquetado |
| `web`, `src/web` | Web de presentación y su plano interactivo |
| `docs` | Manual, estado del proyecto e imágenes |
| `tests` | Pruebas del modelo y del conector |

Lo que está hecho y lo que falta se apunta en [docs/ESTADO.md](docs/ESTADO.md).

## Límites y créditos

La referencia de 24 movimientos por hora y grúa se acerca a los 23,5 del [CPPI 2023](https://documents1.worldbank.org/curated/en/099060324114539683/pdf/P17583313892300871be641a5ea7b90e0e6.pdf#page=31). Las velocidades de las STS siguen la gama [Liebherr Post Panamax](https://www.liebherr.com/en-ie/maritime-cranes/products/port-equipment/ship-to-shore-container-cranes-5336498). No se calculan estabilidad, trincaje, mercancías peligrosas ni esfuerzos. No sirve para autorizar izados.

Los buques, las escalas y las órdenes son ficticios. Los logotipos de navieras pertenecen a sus dueños y no se incluye licencia de marca. Los trazados proceden de Wikimedia Commons: [Hapag-Lloyd](https://commons.wikimedia.org/wiki/File:Hapag-Lloyd.svg), [OOCL](https://commons.wikimedia.org/wiki/File:Logo_OOCL.svg), [Maersk](https://commons.wikimedia.org/wiki/File:Maersk_Group_Logo.svg), [COSCO SHIPPING](https://commons.wikimedia.org/wiki/File:COSCO_Shipping_Logo.svg) y [CMA CGM](https://commons.wikimedia.org/wiki/File:CMA_CGM_logo.svg), este último redibujado.

Licencia Apache 2.0. Three.js y Papa Parse usan licencia MIT, incluida en `public/`.
