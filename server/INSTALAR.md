# Instalar OpenTerminal en un servidor

Estos pasos publican el visor en `https://openterminal.eu` con Nginx y un servicio de systemd. Hacen falta Python 3.12, Nginx y un certificado válido para el dominio y para `www`.

## 1. Web y demo

En tu equipo, `npm ci && npm run site`. Copia el contenido de `site/` a la carpeta pública. La web queda en `/` y la demo en `/demo/`.

### Avisar de versiones nuevas

No hace falta otro servidor. Junto a la web van `OpenTerminal.html`, que es la descarga, y `version.json`, con el número de versión.

- **La demo y la aplicación instalada** cargan siempre la última versión al abrirse con conexión. Si alguien la deja abierta, ve **Actualizar a** en la cabecera al volver a ella.
- **El archivo descargado** lee el número al abrirse y muestra **Descargar versión** si es mayor que el suyo.

1. Sube el número en `package.json` con `npm version minor --no-git-tag-version`.
2. Ejecuta `npm run site` y copia `site/` como siempre, con `version.json` en último lugar. Así nadie recibe el aviso antes de que esté la descarga.

## 2. Servicio de posiciones e histórico

```sh
sudo useradd --system --no-create-home --shell /usr/sbin/nologin porttwin
sudo install -d /opt/porttwin
sudo install -m 644 live.py history.py requirements.txt /opt/porttwin/
sudo python3 -m pip install --target /opt/porttwin -r /opt/porttwin/requirements.txt
sudo install -m 644 porttwin.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now porttwin
```

Si ya hay una versión anterior, copia antes `/opt/porttwin` y la unidad para poder volver, y termina con `sudo systemctl restart porttwin`.

La base de datos se crea sola en `/var/lib/porttwin/history.db`. Guarda una posición por equipo cada cinco segundos o más y borra lo que tiene más de siete días.

## 3. Nginx

Incluye el contenido de `live.conf` dentro del bloque `server` HTTPS del dominio, comprueba con `sudo nginx -t` y recarga.

Si usas otro dominio, cambia `TWIN_ORIGINS` en `porttwin.service`. Admite varios separados por comas.

## 4. Comprobar

```sh
systemctl status porttwin
curl -s "https://openterminal.eu/history?from=$(($(date +%s)-60))&to=$(date +%s)"
```

La segunda orden debe responder `{"tracks": {}, "step": 5}` si todavía no hay equipos enviando posiciones. En el visor, **Luz y capas** muestra `reloj del servidor`.

## Antes de usar datos reales

Cualquiera que abra la web puede leer las posiciones y su histórico. Para datos de una terminal de verdad, limita el acceso al sitio con usuario y contraseña o con una red privada.
