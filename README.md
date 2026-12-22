# OpenTerminal

Gemelo 3D de una terminal de contenedores que se abre en el navegador. Cada persona configura su muelle, sus bloques, sus grúas, su puerta y sus vías de tren, y el visor traza las calles y los accesos. La operación que se ve en la demo es simulada.

## Ponerlo en marcha

La forma más rápida es abrir `OpenTerminal.html` con doble clic. No necesita servidor ni conexión.

Para trabajar con el código hace falta Node.js 24 o superior.

```sh
npm ci
npm run dev
```

| Orden | Qué hace |
| --- | --- |
| `npm run dev` | Abre el visor de desarrollo y recarga con cada cambio |
| `npm run build` | Genera la web en `dist/` |
| `npm run standalone` | Genera también `OpenTerminal.html` en un solo archivo |
| `npm start` | Sirve `dist/` en `http://127.0.0.1:8788` con el conector TOS. Antes hay que ejecutar `npm run build` |
| `npm run check` | Revisa el estilo y los tipos |
| `npm test` | Pasa las pruebas |

## Configurar tu terminal

Abre **Plano 2D** y escribe las medidas. Las calles, el puente, las farolas, las señales y el vallado se colocan solos según la superficie.

| Medida | Límites |
| --- | --- |
| Muelle | De 200 a 1.600 m |
| Filas de bloques | De 2 a 12 |
| Columnas | De 1 a 7, según el largo del muelle |
| Ancho de calle | De 12 a 17 m |
| Carriles de puerta | De 1 a 4 por sentido |
| Buques | De 1 a 8, con esloras de 120 a 400 m |
| Alturas por bloque | De 1 a 6 |
| Cola por RTG | De 0 a 3 camiones |
| Vías de tren | De 0 a 3 |

En el plano puedes pulsar un bloque o un buque para editarlo y arrastrar buques, calles verticales y la puerta. Si una medida no cabe, el editor la ajusta. Hace falta un bloque de contenedores por cada STS y otro para la puerta.

El plano se guarda en el navegador. **Exportar** crea un archivo JSON para llevarlo a otro equipo. Los planos de la versión anterior se convierten al abrirlos y conservan los nombres y el sentido de las STS.

## Histórico

**Histórico** muestra los movimientos de una franja de hasta 24 horas: descargas, cargas, patio, puerta y tren. Puedes buscar por contenedor, grúa, bloque o buque, descargar la lista en CSV y volver a ver ese momento en 3D. **Volver al directo** regresa a la hora actual.

En la demo los movimientos se calculan a partir de la simulación, así que la misma franja da siempre el mismo resultado con el mismo plano. Los datos de fuera se guardan de verdad:

- El conector local anota cada cambio de una orden en `history.db`.
- El servidor guarda las posiciones externas durante siete días.

## Tren

La vista **Tren** enseña la terminal ferroviaria y su grúa pórtico sobre raíles. En **Automática** la grúa carga y descarga los trenes sola. En **Manual** la conduces tú:

| Tecla | Movimiento |
| --- | --- |
| Flechas izquierda y derecha | Mover el pórtico por la vía |
| Flechas arriba y abajo | Mover el carro |
| R y F | Subir y bajar |
| Espacio | Bloquear o soltar el contenedor |

En el móvil están los mismos mandos en pantalla. **Ver desde la cabina** acerca la cámara al puesto del operador.

## Conectar un TOS

En **Conectar TOS** puedes cargar un CSV, un JSON o un mensaje EDIFACT. Con CSV y JSON puedes elegir qué columna corresponde a cada dato. El archivo se queda en la pestaña del navegador. `examples/example.csv` sirve de prueba. Las órdenes importadas se ven en la lista y en el mapa, y no mueven las grúas de la demo.

Son obligatorios `id`, `container`, `origin` y `destination`. Son opcionales `type`, `operator`, `equipment`, `status`, `stage` y los datos de atraque:

| Campo | Significado | Ejemplo |
| --- | --- | --- |
| `vessel` | Buque | Barcelona Express |
| `vesselLengthM` | Eslora en metros | 228 |
| `quay` | Muelle | Muelle 1 |
| `quayLengthM` | Longitud del muelle en metros | 620 |
| `bollardFrom` | Primer bolardo | B02 |
| `bollardTo` | Último bolardo | B16 |

La zona se reconoce por el nombre del bloque o por su prefijo. `A03-008-03-04` se sitúa en A03.

### Mensajes EDIFACT

Son los mensajes estándar que las terminales intercambian con las navieras. Se leen los campos descritos en los manuales públicos de SMDG:

| Mensaje | Versiones | Qué se carga |
| --- | --- | --- |
| COPRAR | [D.95B](https://smdg.org/wp-content/uploads/MIGs/ContainerMsgs/SMDG-COPRAR162.pdf) y [D.00B](https://smdg.org/wp-content/uploads/MIGs/ContainerMsgs/SMDG-COPRAR213.pdf) | Órdenes de carga y descarga |
| COARRI | [D.95B](https://smdg.org/wp-content/uploads/MIGs/ContainerMsgs/SMDG-COARRI162.pdf) y [D.00B](https://smdg.org/wp-content/uploads/MIGs/ContainerMsgs/SMDG-COARRI213.pdf) | Cargas y descargas hechas |
| CODECO | [D.95B](https://smdg.org/wp-content/uploads/MIGs/ContainerMsgs/SMDG-CODECO162.pdf) y [D.00B](https://smdg.org/wp-content/uploads/MIGs/ContainerMsgs/SMDG-CODECO213.pdf) | Entradas y salidas por la puerta |
| BAPLIE | [D.95B](https://smdg.org/wp-content/uploads/MIGs/BAPLIE/Baplie221-03.pdf) (2.2) y [D.13B](https://smdg.org/wp-content/uploads/MIGs/BAPLIE/BAPLIE3.1.1-02.pdf) (3.1) | Contenedores a bordo y su celda |

En `examples/` hay mensajes ficticios para probar. Se ha comprobado contra los manuales, no con archivos de un TOS real. Otras versiones y otros tipos de aviso se rechazan con un mensaje.

- Si llega el COARRI de un contenedor que ya estaba en un COPRAR con el mismo viaje, la orden pasa a Completada en el conector.
- La carga suelta y los contenedores sin matrícula no se cargan, y se indica cuántos son.
- Estos mensajes no traen la posición en el patio. En el mapa se localiza el buque si se llama igual en el plano.
- El límite es de 2.000 contenedores y 2 MB por archivo.

### Enviar órdenes al conector

`npm start` muestra un token temporal. Con él se envían las órdenes desde el mismo equipo:

```sh
read -rs -p "Token " QUAY_TOKEN
curl -fsS http://127.0.0.1:8788/api/jobs \
  -H "Authorization: Bearer $QUAY_TOKEN" \
  -H 'Content-Type: text/csv' --data-binary @examples/example.csv
```

También admite JSON y EDIFACT. Si una orden ya existe, se sustituye entera. Un lote con errores se rechaza completo. Las órdenes activas viven en memoria, con un máximo de 2.000, y el histórico queda en disco.

### Leer una base SQLite

```sh
sqlite3 tos.sqlite < server/demo.sql
QUAY_TOS_DB=tos.sqlite npm start
```

El conector abre la base en modo de solo lectura y usa la consulta de `server/tos.sql`. Adáptala a tus tablas y conserva los nombres de salida.

| Variable | Uso |
| --- | --- |
| `PORT` | Puerto, 8788 si no se indica |
| `QUAY_TOKEN` | Token fijo de escritura |
| `QUAY_MAPPING` | Archivo de equivalencias exportado desde el asistente |
| `QUAY_TOS_DB` | Base SQLite de solo lectura |
| `OPENTERMINAL_HISTORY` | Ruta del histórico, `history.db` si no se indica |

El conector solo escucha en el propio equipo. No lo publiques en internet.

## Posiciones en vivo y servidor

`server/live.py` da la hora, reparte las posiciones de equipos externos y guarda su histórico. La instalación está en [server/INSTALAR.md](server/INSTALAR.md).

Las posiciones entran por un socket local, en metros desde el centro del muelle. X crece hacia la derecha del plano y Z hacia el agua.

```python
import json, socket, time

s = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM)
position = {"id": "RTG-01", "x": 40, "z": -60, "ts": time.time()}
s.sendto(json.dumps(position).encode(), "/run/porttwin/feed.sock")
```

Admite 100 equipos a la vez. A los 5 segundos sin datos el equipo aparece sin señal y a los 30 desaparece. El canal solo muestra posiciones y no controla máquinas. La web pública no pide contraseña para leer, así que úsala solo con datos de prueba.

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `src/model` | Plano, tráfico, grúas, tren e histórico, sin nada de 3D |
| `src/scene` | Escena de Three.js |
| `src/ui` | Paneles, editor e importación |
| `server` | Conector local, servidor de posiciones y empaquetado |
| `tests` | Pruebas del modelo y del conector |

## Límites de la simulación

La referencia de 24 movimientos por hora y grúa se acerca a los 23,5 del [CPPI 2023](https://documents1.worldbank.org/curated/en/099060324114539683/pdf/P17583313892300871be641a5ea7b90e0e6.pdf#page=31). Las velocidades de las STS siguen la gama [Liebherr Post Panamax](https://www.liebherr.com/en-ie/maritime-cranes/products/port-equipment/ship-to-shore-container-cranes-5336498). No se calculan estabilidad, trincaje, mercancías peligrosas ni esfuerzos. No sirve para autorizar izados.

Los buques, las escalas y las órdenes son ficticios. Los logotipos de navieras pertenecen a sus dueños y no se incluye licencia de marca. Los trazados proceden de Wikimedia Commons: [Hapag-Lloyd](https://commons.wikimedia.org/wiki/File:Hapag-Lloyd.svg), [OOCL](https://commons.wikimedia.org/wiki/File:Logo_OOCL.svg), [Maersk](https://commons.wikimedia.org/wiki/File:Maersk_Group_Logo.svg), [COSCO SHIPPING](https://commons.wikimedia.org/wiki/File:COSCO_Shipping_Logo.svg) y [CMA CGM](https://commons.wikimedia.org/wiki/File:CMA_CGM_logo.svg), este último redibujado.

Licencia Apache 2.0. Three.js y Papa Parse usan licencia MIT, incluida en `public/`.
