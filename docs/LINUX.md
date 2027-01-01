# Instalar OpenTerminal en Linux y conectarlo al TOS

Para el departamento de informática de la terminal. Los pasos de instalación se probaron en un Debian 13 limpio, salvo el de Bun y PostgreSQL y el de **Poner en marcha**, que son posteriores, con una base de datos inventada que imita las tablas de N4. **Todavía no se ha probado con ningún TOS real.**

## Cómo queda montado

![Arquitectura mínima: el TOS, un servidor con nginx, Bun y PostgreSQL, y los puestos](../web/img/wiki/arquitectura-minima.svg)

- El **conector** lee el TOS, guarda la lista de órdenes y sirve la página. Solo escucha en el propio servidor. Anota los cambios en **PostgreSQL**.
- **nginx** da acceso a los demás equipos, con HTTPS y contraseña.

OpenTerminal lee del TOS sin escribir en él. Es una herramienta de consulta y no debe usarse para autorizar izados ni para mandar sobre máquinas.

## Antes de empezar

| Qué | Cuánto |
| --- | --- |
| Sistema | Debian 13 o Ubuntu 24.04, en una máquina física o virtual |
| Servidor | Para 1 M TEU al año, 2 núcleos, 2 GB de memoria y 30 GB de disco como mínimo |
| Red | Paso del servidor al TOS, y de los puestos al servidor por el 443 |
| Puestos | Un navegador actual con aceleración gráfica, porque el 3D lo dibuja cada puesto |
| Nombre y certificado | Un nombre interno, como `terminal3d.ejemplo.local`, y un certificado de vuestra entidad |
| Del TOS | Una carpeta con exportaciones o un usuario de base de datos de solo lectura |

La arquitectura recomendada, con copias y una máquina de pruebas, y el cálculo están en [Requisitos de instalación](wiki/es/instalar.md). Para tener dos servidores, sigue [Dos servidores](#dos-servidores) al terminar.

## Instalar

Todo se hace como `root`. Cambia la versión por la de tu paquete.

### 1. Bun 1.5.0, nginx y PostgreSQL

```sh
apt-get update
apt-get install -y ca-certificates curl nginx openssl postgresql unzip
bun=bun-linux-x64
url=https://github.com/oven-sh/bun/releases/download/bun-v1.5.0
curl -fLO $url/$bun.zip
curl -fsSL $url/SHASUMS256.txt | grep " $bun.zip$" | sha256sum -c
unzip -jo $bun.zip -d /usr/local/bin
bun -v
```

La comprobación tiene que decir `OK`, y la última orden, `1.5.0`. En un servidor ARM, la primera línea es `bun=bun-linux-aarch64`. Bun es un solo archivo y `apt` no lo actualiza: usa la versión que diga esta guía y no ejecutes `bun upgrade`.

### 2. Comprobar y descomprimir el paquete

```sh
sha256sum -c openterminal-1.9.1.tar.gz.sha256
tar xzf openterminal-1.9.1.tar.gz -C /opt
ln -sfn openterminal-1.9.1 /opt/openterminal
```

### 3. Usuario y carpetas

```sh
useradd --system --home-dir /var/lib/openterminal --shell /usr/sbin/nologin openterminal
install -d -m 750 -g openterminal /etc/openterminal
install -d -m 755 /srv/openterminal
install -d -m 2770 -o openterminal -g openterminal /srv/openterminal/tos
runuser -u postgres -- createuser openterminal
runuser -u postgres -- createdb -O openterminal openterminal
```

Las dos últimas crean la base del histórico. El conector entra por el socket local con su propio usuario, así que no lleva contraseña. Las tablas se crean solas. Si PostgreSQL se para, las órdenes se siguen viendo, pero los cambios de ese rato no quedan en el histórico.

### 4. Ajustes

```sh
umask 077
cat > /etc/openterminal/openterminal.env <<FIN
PORT=8788
QUAY_TOKEN=$(openssl rand -hex 24)
PGHOST=/var/run/postgresql
PGDATABASE=openterminal
PGUSER=openterminal
FIN
umask 022
```

### 5. Arrancar

```sh
install -m 644 /opt/openterminal/server/openterminal.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now openterminal
systemctl status openterminal
```

El conector crea la clave de instalación, que hace falta en el último paso. Está en un fichero que solo puede leer él:

```sh
cat /var/lib/openterminal/clave-instalacion
```

### 6. Dar acceso a los puestos

```sh
install -d -m 750 -g www-data /etc/nginx/openterminal
printf 'control:%s\n' "$(openssl passwd -6)" > /etc/nginx/openterminal/usuarios
chgrp www-data /etc/nginx/openterminal/usuarios
chmod 640 /etc/nginx/openterminal/usuarios
```

Pide la contraseña dos veces. Copia tu certificado en `/etc/nginx/openterminal/servidor.crt` y su clave en `servidor.key`, con permisos `600`. Después:

```sh
install -m 644 /opt/openterminal/server/openterminal.nginx.conf /etc/nginx/conf.d/openterminal.conf
nano /etc/nginx/conf.d/openterminal.conf
nginx -t
systemctl reload-or-restart nginx
```

En el archivo cambia `terminal3d.ejemplo.local` por tu nombre, en los dos sitios. Abre en el cortafuegos solo los puertos 80 y 443, y solo para la red de la terminal. No publiques el servidor en internet.

### 7. Poner en marcha

Abre la página desde un puesto. La primera vez sale **Poner en marcha**, que pide la clave de instalación y sigue seis pasos: plano y zona horaria, conexión, órdenes, atraques, nombres y comprobación. Lo que se guarda vale para todos los puestos.

La guía de cada paso está en la wiki, en [Conectar un TOS](https://openterminal.eu/wiki/tos/). Lo que hay que preparar en el servidor está en el apartado siguiente.

## Conectar el TOS

Todo esto se elige en **Poner en marcha**. Aquí está lo que tiene que hacer el departamento de informática.

| Camino | Cuándo | Qué preparar |
| --- | --- | --- |
| Base de datos | Hace falta la posición del patio al minuto | Un usuario de solo lectura y, según el motor, un controlador |
| Archivos en una carpeta | El TOS ya exporta EDIFACT, CSV o JSON | La carpeta y los envíos. Está en [TOS.md](TOS.md) |
| Envío por HTTP | Ya hay un programa de integración propio | `POST /api/jobs`, desde el propio servidor, con `Authorization: Bearer` y el `QUAY_TOKEN` |

Usa un solo camino para las órdenes. La lectura de la base sustituye la lista entera en cada vuelta y borraría las que lleguen por otro lado. `POST /api/jobs?full` hace lo mismo.

### El usuario de solo lectura

El asistente escribe el SQL para crearlo, con permiso `SELECT` solo sobre las tablas o vistas que se van a leer. Quien administra el TOS lo revisa y lo ejecuta, a ser posible en una **réplica** y no en la base de producción. El nombre es libre y la contraseña la pone cada terminal.

Al probar la conexión, el asistente avisa si ese usuario puede escribir. OpenTerminal no lo hace en ningún caso: solo admite una sentencia `SELECT` o `WITH`, con límite de tiempo y de filas. En PostgreSQL, Oracle y MySQL la lanza además en una transacción de solo lectura. SQL Server no las tiene, así que ahí la transacción se deshace siempre.

### El controlador de la base

Para PostgreSQL no hace falta instalar nada. Las demás necesitan un paquete: `oracledb` para Oracle, `mssql` para SQL Server o `mysql2` para MySQL y MariaDB.

```sh
cd /opt/openterminal
bun install --omit=dev --no-save oracledb
```

Si el servidor no sale a internet, hazlo en otro equipo con el mismo paquete descomprimido y copia la carpeta `node_modules`. Después, `systemctl restart openterminal`.

### La carpeta

El servicio solo puede escribir en `/srv/openterminal/tos`. Si usas otra, dale permiso con `systemctl edit openterminal`:

```ini
[Service]
ReadWritePaths=/ruta/de/la/carpeta
```

Para probar sin el TOS, copia ahí un archivo de ejemplo antes de llegar al tercer paso:

```sh
install -o openterminal -g openterminal -m 640 /opt/openterminal/examples/example.csv /srv/openterminal/tos/
```

### Qué datos hacen falta

| Dato | Obligatorio | Ejemplo |
| --- | --- | --- |
| `id` | Sí | `WI-884213`. No puede cambiar ni repetirse |
| `container` | Sí | `MSCU1234566`. Cuatro letras y siete cifras |
| `origin`, `destination` | Sí | `A0304`, `Puerta` o el nombre del barco |
| `type` | No | `Descarga`, `Carga`, `Entrada`, `Salida`, `Patio` |
| `status` | No | `Pendiente`, `Asignada`, `En curso`, `Completada`, `Anulada` |
| `equipment`, `line`, `vessel` | No | `STS03`, `MSC`, `Barcelona Express` |

En las escalas hacen falta `vessel` y `eta`. Para dibujarlas en el plan de atraques, también `etd`, `quay`, `bollardFrom` y `bollardTo`. Se aprovechan además `imo`, `mmsi`, `callsign`, `length`, `etb`, `ata`, `atd`, `voyageIn`, `voyageOut`, `service`, `status`, `cranes`, `discharge` y `load`.

Las columnas y los valores pueden llamarse de otra manera. En el asistente se elige qué columna es cada dato y qué es en el plano cada grúa, bloque, muelle, bolardo, estado y tipo del TOS.

### Qué tablas mirar en Navis N4

Estos nombres salen de consultas publicadas por terceros, no de Kaleris: [nest-n4-dashboard](https://github.com/ESCALOS/nest-n4-dashboard), [Works](https://github.com/KwasiUI/Works), [CTMS](https://github.com/FaysalAhmedRaju/CTMS) y [mcp-db-demo](https://github.com/UNES97/mcp-db-demo). Pueden cambiar con la versión.

| Qué se saca | Tabla | Columnas |
| --- | --- | --- |
| Órdenes pendientes | `inv_wi` | `gkey`, `uyv_gkey`, `move_kind`, `carrier_locid`, `est_move_time`, `work_queue_gkey` |
| Grúa de cada orden | `inv_wq`, `xps_craneshift`, `xps_pointofwork` | `first_shift_gkey`, `owner_pow_gkey`, `name` |
| Movimientos hechos | `inv_move_event` | `mve_gkey`, `ufv_gkey`, `move_kind`, `t_put`, `che_fetch`, `che_put`, `fm_pos_slot`, `to_pos_slot` |
| Contenedor | `inv_unit` | `gkey`, `id`, `line_op` |
| Dónde está | `inv_unit_fcy_visit`, `inv_unit_yrd_visit` | `unit_gkey`, `ufv_gkey`, `last_pos_slot`, `transit_state` |
| Escalas | `argo_carrier_visit`, `argo_visit_details` | `phase`, `cvcvd_gkey`, `eta`, `etd` |
| Barco y muelle | `vsl_vessel_visit_details`, `vsl_vessels`, `vsl_vessel_berthings`, `argo_quay` | `vessel_gkey`, `name`, `quay`, `id` |
| Naviera y equipo | `ref_bizunit_scoped`, `xps_che` | `id`, `full_name` |

Con eso están hechas las consultas de N4 que ofrece el asistente, `server/sql/n4-ordenes.sql` y `server/sql/n4-escalas.sql`. Revisa tres cosas con quien administre N4:

1. La posición planificada y los movimientos de puerta. La consulta usa `inv_wi.pos_slot` y los tipos `RECV` y `DLVR`, y esos nombres no aparecen en las fuentes consultadas.
2. Si `inv_wi` conserva las órdenes terminadas. Si es así, hay que excluirlas. Compara el total con la pantalla de N4.
3. En qué hora guarda las fechas la base. OpenTerminal las toma como hora local de la terminal.

Si Kaleris lleva vuestro N4 en la nube, puede que no haya acceso a la base. En ese caso pide exportaciones o su API.

### CATOS y OPUS Terminal

No se ha encontrado ninguna descripción pública de sus tablas. No las adivines: pide al fabricante, o a quien administre la base, **dos vistas de solo lectura** con estas columnas:

```sql
ot_ordenes (id, type, container, origin, destination, equipment, status, line, vessel)
ot_escalas (vessel, imo, mmsi, eta, etb, ata, etd, atd, quay, bollardFrom, bollardTo,
            length, voyageIn, voyageOut, service, status, cranes, discharge, load)
```

Las columnas que no tengáis se quitan. `ot_ordenes` tiene que dar las órdenes pendientes y las terminadas en la última media hora. El asistente enseña un `CREATE VIEW` para rellenar.

Si la base es Oracle y te toca buscar a ti, empieza por las columnas con nombre de contenedor, bloque o bahía:

```sql
SELECT owner, table_name, column_name FROM all_tab_columns
WHERE REGEXP_LIKE(column_name, 'CNTR|CONT|BLOCK|BAY|BERTH|VSL|JOB')
ORDER BY owner, table_name;
```

OPUS Terminal M [ofrece](https://www.cyberlogitec.com/en/sub/insight/article_view.php?idx=351) REST, SOAP, colas de mensajes y FTP. Si es la vuestra, pregunta primero por eso.

### Sin el asistente

Quien prefiera ficheros de configuración puede dejar el plano, la zona horaria y la carpeta en `/etc/openterminal/openterminal.env`, con `QUAY_PLAN`, `TZ` y `QUAY_FOLDER`, y leer la base con el servicio `openterminal-puente`. Lo guardado en el asistente manda sobre `QUAY_PLAN` y `TZ`. No uses a la vez el puente y una base conectada desde el asistente: si pasas al asistente, para antes el puente con `systemctl disable --now openterminal-puente`.

1. Crea el usuario de solo lectura, como se explica arriba.
2. Instala el controlador si la base no es PostgreSQL.
3. Copia las consultas y adáptalas:

   ```sh
   install -m 640 -g openterminal server/sql/n4-ordenes.sql /etc/openterminal/ordenes.sql
   install -m 640 -g openterminal server/sql/n4-escalas.sql /etc/openterminal/escalas.sql
   ```

4. Guarda los datos de acceso. `TOS_DB` es `postgres`, `oracle`, `sqlserver` o `mysql`, y `TOS_NAME` es el servicio de Oracle o el nombre de la base:

   ```sh
   umask 077
   cat > /etc/openterminal/puente.env <<'FIN'
   TOS_DB=postgres
   TOS_HOST=replica-tos.ejemplo.local
   TOS_NAME=tos
   TOS_USER=openterminal_lectura
   TOS_PASSWORD='cambia-esto'
   TOS_ORDERS=/etc/openterminal/ordenes.sql
   TOS_CALLS=/etc/openterminal/escalas.sql
   TOS_EVERY=60
   FIN
   umask 022
   ```

   `TOS_PORT` solo hace falta si el puerto no es el habitual. Con PostgreSQL, `TOS_TLS=1` cifra la conexión.
5. Haz una lectura suelta:

   ```sh
   systemd-run --wait --pipe -q -p User=openterminal -p WorkingDirectory=/opt/openterminal \
     -p EnvironmentFile=/etc/openterminal/openterminal.env \
     -p EnvironmentFile=/etc/openterminal/puente.env \
     /usr/local/bin/bun server/bridge.js --once
   ```

   Dice cuántas órdenes ha leído, cuántas no traían datos suficientes y cuánto ha tardado la consulta.
6. Si las cifras cuadran, déjalo puesto:

   ```sh
   install -m 644 server/openterminal-puente.service /etc/systemd/system/
   systemctl daemon-reload
   systemctl enable --now openterminal-puente
   ```

Las consultas de N4 para copiar son las mismas que ofrece el asistente.

### Qué se ha probado

La lectura se ha ejecutado contra PostgreSQL y MariaDB, con datos inventados. Las conexiones a Oracle y a SQL Server están escritas, pero **sin probar**.

## Para que funcione bien

- **Una réplica, no producción.** Si no la hay, mide la consulta con quien administre la base antes de dejarla fija. Si tarda más de un par de segundos, sube **Leer cada** en el segundo paso.
- **Los nombres, lo primero.** Es lo que más fallos da. En el quinto paso no dejes ningún bloque ni grúa sin emparejar.
- **Incluye lo terminado hace poco.** Una orden que desaparece sin pasar por `Completada` no queda en el histórico como hecha.
- **Una semana en paralelo.** Compara cada turno diez órdenes al azar con la pantalla del TOS antes de enseñarlo en la sala de control.
- **Vigila la hora de la última lectura.** Sale en **Poner en marcha**, en el paso **Comprobar**. Si el TOS se cae, se queda la última lista, no una vacía.
- **Un responsable a cada lado.** Una persona del TOS que avise antes de cambiar columnas o de actualizar, y otra que cuide este servidor.

## Dos servidores

![Arquitectura redundada: dos servidores iguales leen la réplica del TOS, y los puestos entran por una IP virtual](../web/img/wiki/arquitectura-redundada.svg)

Cada servidor lee el TOS por su cuenta y guarda su propio histórico, así que no hay que replicar PostgreSQL. **keepalived** lleva la IP virtual de uno a otro. Con dos máquinas simuladas y keepalived 2.3, el cambio tardó unos 3 segundos al parar el conector y al cortar la red, y falta probarlo en dos servidores de verdad.

**1. El segundo servidor.** Instálalo con los pasos 1 a 6 de [Instalar](#instalar) y la misma versión.

**2. Los ajustes.** Termina **Poner en marcha** en el primero y copia sus ajustes al segundo. Llevan contraseñas, así que hazlo por SSH. Desde el primero:

```sh
cd /
tar czf - etc/openterminal etc/nginx/openterminal \
  etc/nginx/conf.d/openterminal.conf var/lib/openterminal |
  ssh root@10.0.0.12 'systemctl stop openterminal &&
    tar xzf - -C / &&
    systemctl start openterminal &&
    systemctl reload nginx'
```

**3. keepalived.** En los dos, instálalo junto con la comprobación de que el conector y nginx responden:

```sh
apt-get install -y keepalived curl
cat > /usr/local/bin/openterminal-vivo <<'FIN'
#!/bin/sh
curl -fs -o /dev/null -m 2 http://127.0.0.1:8788/ && curl -ks -o /dev/null -m 2 https://127.0.0.1/
FIN
chmod 755 /usr/local/bin/openterminal-vivo
```

**4. La IP virtual.** En los dos, escribe `/etc/keepalived/keepalived.conf` con tus direcciones y el nombre de tu tarjeta de red. `10.0.0.10` es la IP virtual. En el segundo servidor, intercambia `10.0.0.11` y `10.0.0.12` y pon `priority 100`:

```text
global_defs {
  script_user nobody
  enable_script_security
}
vrrp_script openterminal {
  script "/usr/local/bin/openterminal-vivo"
  interval 2
  timeout 5
  fall 2
  rise 2
}
vrrp_instance openterminal {
  state BACKUP
  nopreempt
  interface eth0
  virtual_router_id 51
  priority 110
  advert_int 1
  unicast_src_ip 10.0.0.11
  unicast_peer {
    10.0.0.12
  }
  virtual_ipaddress {
    10.0.0.10/24
  }
  track_script {
    openterminal
  }
}
```

**5. Arranque.** Arranca keepalived en los dos con `systemctl enable --now keepalived`, permite el protocolo VRRP (112) entre ellos en el cortafuegos y apunta el nombre de la web a la IP virtual.

Para mantenerlos iguales:

- Los cambios de **Poner en marcha** se guardan en el servidor que tenga la IP virtual, así que repite después la copia del paso 2 desde ese servidor.
- Si el TOS deja ficheros en una carpeta o envía órdenes por HTTP, tiene que hacerlo en los dos.
- El histórico de cada servidor tiene un hueco mientras estuvo parado, y por eso conviene guardar la copia de los dos.
- Para actualizar, empieza por el que no tenga la IP virtual y comprueba que funciona antes de seguir con el otro.

## Mantenimiento

**Ver qué pasa**

```sh
journalctl -u openterminal -f
```

**Copia del histórico.** Se puede hacer con el servicio en marcha:

```sh
install -d -m 700 /var/backups/openterminal
runuser -u postgres -- pg_dump -Fc openterminal > /var/backups/openterminal/$(date +%F).dump
```

Guarda también `/etc/openterminal` y `/var/lib/openterminal`, donde están los ajustes del asistente. Llevan contraseñas, así que cifra la copia. El histórico no se borra solo. Esto quita lo de hace más de dos años:

```sh
runuser -u postgres -- psql openterminal -c "DELETE FROM change WHERE t < extract(epoch FROM now() - interval '2 years')"
```

**Certificado.** El día que caduca, los puestos dejan de entrar. Mira la fecha, cambia los dos archivos antes de que llegue y recarga nginx:

```sh
openssl x509 -enddate -noout -in /etc/nginx/openterminal/servidor.crt
systemctl reload nginx
```

**Archivos leídos.** Se quedan en `leidos` hasta que alguien los borre, y con exportaciones grandes llenan el disco en unas semanas. Esto borra cada día los que lleven más de 30 días:

```sh
echo 'e /srv/openterminal/tos/leidos - - - 30d' > /etc/tmpfiles.d/openterminal.conf
systemd-tmpfiles --clean /etc/tmpfiles.d/openterminal.conf
```

**Actualizar.** Descomprime la versión nueva al lado, repite el `bun install` si instalaste el controlador de otra base, y cambia el enlace. Si la que tienes funciona con Node.js, sigue [Pasar de Node.js a Bun](#pasar-de-nodejs-a-bun).

```sh
tar xzf openterminal-1.9.1.tar.gz -C /opt
ln -sfn openterminal-1.9.1 /opt/openterminal
systemctl restart openterminal
```

**Volver atrás.** Apunta el enlace a la carpeta de antes y reinicia.

### Pasar de Node.js a Bun

Los ajustes, las contraseñas y el histórico no cambian.

1. Instala Bun, como en el [primer paso](#1-bun-150-nginx-y-postgresql). Node.js puede seguir instalado.
2. Descomprime la versión nueva en `/opt` y, si la base del TOS no es PostgreSQL, instala en ella su [controlador](#el-controlador-de-la-base).
3. Cambia el enlace y el servicio:

   ```sh
   ln -sfn openterminal-1.9.1 /opt/openterminal
   install -m 644 /opt/openterminal/server/openterminal.service /etc/systemd/system/
   systemctl daemon-reload
   systemctl restart openterminal
   systemctl status openterminal
   ```

   En `status` tiene que salir `/usr/local/bin/bun`. Si usas el servicio `openterminal-puente`, copia también su archivo y reinícialo.
4. Cuando lleve unos días bien, quita Node.js con `apt-get remove nodejs`, si no lo usa otro programa.

Para volver atrás, apunta el enlace a la carpeta de antes y copia otra vez el servicio desde ella.

## Si algo falla

| Qué pasa | Por qué |
| --- | --- |
| `Host no permitido` | Falta en nginx la línea `proxy_set_header Host 127.0.0.1:8788` |
| Error 500 al entrar y `Permission denied` en el registro de nginx | nginx no puede leer el archivo de contraseñas. Repite los permisos del paso 6 |
| La lista está vacía tras reiniciar | Es normal con la carpeta: la lista está en memoria. Con la base vuelve en la primera lectura |
| No se reconoce el origen ni el destino | Su bloque está sin emparejar en el quinto paso |
| Un archivo acaba en `errores` | Al lado hay un `.txt` con el motivo |
| No sale **Poner en marcha** o no acepta la clave | Mira en el registro si el conector puede escribir en `/var/lib/openterminal`. En nginx tienen que estar los dos bloques de `/api/setup` |
| Nadie responde en la base | Mira el puerto y el cortafuegos |
| La base rechaza la contraseña | Cada intento tarda más que el anterior, hasta seis horas, para no bloquear la cuenta. Se prueba al momento al guardar la contraseña nueva en el asistente o, si se ha arreglado en la base, al leer otra vez en **Comprobar**. Con el servicio `openterminal-puente`, al reiniciarlo: `systemctl restart openterminal-puente` |
| El servicio se reinicia solo cada pocos segundos | La vista del TOS trae columnas con mucho texto y no caben en memoria. Deja solo las que se usan |
| Las escalas salen a otra hora | La zona horaria del primer paso no es la de la terminal, o la base guarda en UTC |
| El 3D va a tirones | El puesto no tiene aceleración gráfica activa en el navegador |
