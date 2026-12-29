# Instalar OpenTerminal en un servidor

Estos pasos publican el visor en `https://openterminal.eu` con Nginx y un servicio de systemd. Hacen falta Python 3.12, Nginx y un certificado válido para el dominio y para `www`.

## 1. Web y demo

En tu equipo, `bun install --frozen-lockfile && bun run site`. Copia el contenido de `site/` a la carpeta pública. La web queda en `/` y la demo en `/demo/`.

### Avisar de versiones nuevas

No hace falta otro servidor. Junto a la web va `version.json`, con el número de versión.

- **La demo**, también instalada como aplicación desde el navegador, carga la última versión al abrirse con conexión. Para eso `live.conf` manda `Cache-Control: no-cache`.
- **Quien la deja abierta** en `https://openterminal.eu/demo/` ve **Actualizar a** en la cabecera al volver a ella. En otra dirección, como `demo.openterminal.eu`, no sale ese aviso, ni queda una copia para abrirla sin conexión: la versión nueva llega al recargar la página.
- **El archivo único**, `OpenTerminal.html`, lee el número al abrirse. Si es mayor que el suyo, muestra **Descargar versión**, que lleva al repositorio.

1. Sube el número en `package.json` con `bun pm version minor --no-git-tag-version`.
2. Ejecuta `bun run standalone` y sube el repositorio.
3. Ejecuta `bun run site` y copia `site/` como siempre, con `version.json` en último lugar. Así nadie recibe el aviso antes de que esté la descarga.

## 2. Servicio de posiciones

```sh
sudo useradd --system --no-create-home --shell /usr/sbin/nologin porttwin
sudo install -d /opt/porttwin
sudo install -m 644 live.py requirements.txt /opt/porttwin/
sudo python3 -m pip install --target /opt/porttwin -r /opt/porttwin/requirements.txt
sudo install -m 644 porttwin.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now porttwin
```

Si ya hay una versión anterior, copia antes `/opt/porttwin` y la unidad para poder volver, y termina con `sudo systemctl restart porttwin`.

## 3. Nginx

Incluye el contenido de `live.conf` dentro del bloque `server` HTTPS del dominio, y en el de la demo si va en un subdominio. Comprueba con `sudo nginx -t` y recarga.

Si usas otro dominio, cambia `TWIN_ORIGINS` en `porttwin.service`. Admite varios separados por comas.

## 4. Comprobar

```sh
systemctl status porttwin
```

En la aplicación, **Ajustes** muestra `reloj del servidor`.

## Antes de usar datos reales

Cualquiera que abra la web puede leer las posiciones. Para datos de una terminal de verdad, limita el acceso al sitio con usuario y contraseña o con una red privada.
