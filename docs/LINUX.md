# Instalar OpenTerminal en Linux y conectarlo al TOS

Para el departamento de informática de la terminal. Los pasos están probados en un Debian 13 limpio, salvo el de PostgreSQL, con una base de datos inventada que imita las tablas de N4. **Todavía no se ha probado con ningún TOS real.**

## Cómo queda montado

```text
TOS ── archivos ──────────► carpeta ─┐
TOS ── base, solo lectura ► puente ──┴► conector ► nginx, HTTPS ► navegadores
```

- El **conector** guarda la lista de órdenes y sirve la página. Solo escucha en el propio servidor. Anota los cambios en **PostgreSQL**.
- El **puente** es opcional. Lee la base del TOS cada minuto y entrega la lista al conector.
- **nginx** da acceso a los demás equipos, con HTTPS y contraseña.

OpenTerminal no escribe en el TOS. Sirve para consultar. No lo uses para autorizar izados ni para mandar sobre máquinas.

## Antes de empezar

| Qué | Cuánto |
| --- | --- |
| Servidor | Debian 13 o Ubuntu 24.04, 2 núcleos, 2 GB de memoria y 20 GB de disco. Puede ser virtual |
| Red | El servidor llega al TOS. Los puestos llegan al servidor por el 443 |
| Puestos | Un navegador actual con aceleración gráfica. El 3D lo dibuja cada puesto, no el servidor |
| Nombre y certificado | Un nombre interno, como `terminal3d.ejemplo.local`, y un certificado de vuestra entidad |
| Del TOS | Una carpeta con exportaciones o un usuario de base de datos de solo lectura |

Las medidas del servidor son una estimación holgada, no el resultado de una prueba de carga.

## Instalar

Todo se hace como `root`. Cambia la versión por la de tu paquete.

### 1. Node.js 24, nginx y PostgreSQL

```sh
apt-get update
apt-get install -y ca-certificates curl nginx openssl postgresql
curl -fsSL https://deb.nodesource.com/setup_24.x -o nodesource.sh
less nodesource.sh
bash nodesource.sh
apt-get install -y nodejs
node -v
```

Tiene que salir `v24` o posterior.

### 2. Comprobar y descomprimir el paquete

```sh
sha256sum -c openterminal-1.1.0.tar.gz.sha256
tar xzf openterminal-1.1.0.tar.gz -C /opt
ln -sfn openterminal-1.1.0 /opt/openterminal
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
QUAY_FOLDER=/srv/openterminal/tos
PGHOST=/var/run/postgresql
PGDATABASE=openterminal
PGUSER=openterminal
TZ=Europe/Madrid
FIN
umask 022
```

`TZ` es la zona horaria de la terminal. Si está mal, las escalas salen a otra hora.

### 5. Arrancar

```sh
install -m 644 /opt/openterminal/server/openterminal.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now openterminal
systemctl status openterminal
```

### 6. Comprobar con un archivo de ejemplo

```sh
install -o openterminal -g openterminal -m 640 /opt/openterminal/examples/example.csv /srv/openterminal/tos/
sleep 25
curl -s -H "X-Quay-Client: viewer" http://127.0.0.1:8788/api/jobs
```

Salen dos órdenes que empiezan por `DEMO`. El archivo pasa a `/srv/openterminal/tos/leidos`. Para quitarlas, `systemctl restart openterminal`.

### 7. Dar acceso a los puestos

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

### 8. El plano de tu terminal

1. En un puesto, abre la página, entra en **Diseñar** y pon las medidas de la terminal.
2. Ponle a cada bloque **el mismo nombre que usa el TOS**. Sin eso, una orden no se puede situar.
3. Pulsa **Exportar JSON** y copia el archivo al servidor con el nombre `plano.json`:

```sh
install -m 640 -g openterminal plano.json /etc/openterminal/plano.json
echo QUAY_PLAN=/etc/openterminal/plano.json >> /etc/openterminal/openterminal.env
systemctl restart openterminal
```

Lo verán todos los puestos que no tengan un plano propio guardado en su navegador.

## Conectar el TOS

Empieza por archivos. Es lo que menos permisos pide y enseña si los nombres de los bloques cuadran. Pasa a la base de datos cuando los archivos lleguen tarde o no traigan la posición del patio.

| Camino | Cuándo | Guía |
| --- | --- | --- |
| Archivos en una carpeta | El TOS ya exporta EDIFACT, CSV o JSON | [TOS.md](TOS.md) |
| Puente a la base de datos | Hace falta la posición del patio al minuto | Aquí, más abajo |
| Envío por HTTP | Ya hay un programa de integración propio | `POST /api/jobs`, desde el propio servidor, con `Authorization: Bearer` y el `QUAY_TOKEN` |

Usa un solo camino para las órdenes. El puente sustituye la lista entera en cada vuelta y borraría las que lleguen por la carpeta. `POST /api/jobs?full` hace lo mismo.

### Qué datos hacen falta

| Dato | Obligatorio | Ejemplo |
| --- | --- | --- |
| `id` | Sí | `WI-884213`. No puede cambiar ni repetirse |
| `container` | Sí | `MSCU1234566`. Cuatro letras y siete cifras |
| `origin`, `destination` | Sí | `A0304`, `Puerta` o el nombre del barco |
| `type` | No | `Descarga`, `Carga`, `Entrada`, `Salida`, `Patio` |
| `status` | No | `Pendiente`, `Completada`, `Anulada` |
| `equipment`, `line`, `vessel` | No | `STS03`, `MSC`, `Barcelona Express` |

En las escalas hacen falta `eta` y `vessel`. Mejor si vienen también `imo`, `etd` y `quay`.

La posición se sitúa por el principio del texto. Con un bloque llamado `A03` valen `A03`, `A03-008-03-04` y `A03.08.03`. Si tras el nombre no hay separador, tiene que haber un cambio entre letra y cifra: `1A0304` cae en el bloque `1A`, pero `A030803` no cae en `A03`. En ese caso, separa el bloque en la consulta.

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

Con eso están hechas `server/sql/n4-ordenes.sql` y `server/sql/n4-escalas.sql`. Revisa tres cosas con quien administre N4:

1. La posición planificada y los movimientos de puerta. La consulta usa `inv_wi.pos_slot` y los tipos `RECV` y `DLVR`, y esos nombres no aparecen en las fuentes consultadas.
2. Si `inv_wi` conserva las órdenes terminadas. Si es así, hay que excluirlas. Compara el total con la pantalla de N4.
3. En qué hora guarda las fechas la base. El puente las toma como hora local de la terminal.

Si Kaleris lleva vuestro N4 en la nube, puede que no haya acceso a la base. En ese caso pide exportaciones o su API.

### CATOS y OPUS Terminal

No se ha encontrado ninguna descripción pública de sus tablas. No las adivines: pide al fabricante, o a quien administre la base, **dos vistas de solo lectura** con estas columnas:

```sql
ot_ordenes (id, type, container, origin, destination, equipment, status, line, vessel)
ot_escalas (vessel, imo, eta, etd, quay)
```

`ot_ordenes` tiene que dar las órdenes pendientes y las terminadas en la última media hora. Las consultas ya están en `server/sql/vista-ordenes.sql` y `server/sql/vista-escalas.sql`.

Si la base es Oracle y te toca buscar a ti, empieza por las columnas con nombre de contenedor, bloque o bahía:

```sql
SELECT owner, table_name, column_name FROM all_tab_columns
WHERE REGEXP_LIKE(column_name, 'CNTR|CONT|BLOCK|BAY|BERTH|VSL|JOB')
ORDER BY owner, table_name;
```

OPUS Terminal M [ofrece](https://www.cyberlogitec.com/en/sub/insight/article_view.php?idx=351) REST, SOAP, colas de mensajes y FTP. Si es la vuestra, pregunta primero por eso.

### Poner en marcha el puente

1. Pide un usuario que solo pueda leer esas tablas o vistas, a ser posible en una **réplica** y no en la base de producción.
2. Para PostgreSQL no hace falta instalar nada. Para las demás, instala su conector: `oracledb` para Oracle, `mssql` para SQL Server o `mysql2` para MySQL y MariaDB.

   ```sh
   cd /opt/openterminal
   npm install --omit=dev --no-save oracledb
   ```

   Si el servidor no sale a internet, hazlo en otro equipo con el mismo paquete descomprimido y copia la carpeta `node_modules`.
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
   TOS_USER=ot_lectura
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
     /usr/bin/node server/bridge.js --once
   ```

   Dice cuántas órdenes ha leído, cuántas no traían datos suficientes y cuánto ha tardado la consulta.
6. Si las cifras cuadran, déjalo puesto:

   ```sh
   install -m 644 server/openterminal-puente.service /etc/systemd/system/
   systemctl daemon-reload
   systemctl enable --now openterminal-puente
   ```

El puente se ha ejecutado contra PostgreSQL 17 y MariaDB, con datos inventados. Las conexiones a Oracle y a SQL Server están escritas, pero **sin probar**. La de Oracle no va cifrada.

## Para que funcione bien

- **Una réplica, no producción.** Si no la hay, mide la consulta con quien administre la base antes de dejarla fija. Si tarda más de un par de segundos, sube `TOS_EVERY`.
- **Los nombres de los bloques, lo primero.** Es lo que más fallos da. Saca la lista de bloques del TOS y compárala con el plano.
- **Incluye lo terminado hace poco.** Una orden que desaparece sin pasar por `Completada` no queda en el histórico como hecha.
- **Una semana en paralelo.** Compara cada turno diez órdenes al azar con la pantalla del TOS antes de enseñarlo en la sala de control.
- **Vigila la hora del último envío.** Sale en **Conectar TOS**, en **Conexión automática**. Si el TOS se cae, se queda la última lista, no una vacía.
- **Un responsable a cada lado.** Una persona del TOS que avise antes de cambiar columnas o de actualizar, y otra que cuide este servidor.

## Mantenimiento

**Ver qué pasa**

```sh
journalctl -u openterminal -u openterminal-puente -f
```

**Copia del histórico.** Se puede hacer con el servicio en marcha:

```sh
install -d -m 700 /var/backups/openterminal
runuser -u postgres -- pg_dump -Fc openterminal > /var/backups/openterminal/$(date +%F).dump
```

Guarda también `/etc/openterminal`. Lleva contraseñas, así que cífrala. El histórico no se borra solo: vigila lo que ocupa.

**Actualizar.** Descomprime la versión nueva al lado, repite el `npm install` si instalaste el conector de otra base, y cambia el enlace:

```sh
tar xzf openterminal-1.2.0.tar.gz -C /opt
ln -sfn openterminal-1.2.0 /opt/openterminal
systemctl restart openterminal
```

**Volver atrás.** Apunta el enlace a la carpeta de antes y reinicia.

## Si algo falla

| Qué pasa | Por qué |
| --- | --- |
| `Host no permitido` | Falta en nginx la línea `proxy_set_header Host 127.0.0.1:8788` |
| Error 500 al entrar y `Permission denied` en el registro de nginx | nginx no puede leer el archivo de contraseñas. Repite los permisos del paso 7 |
| La lista está vacía tras reiniciar | Es normal con la carpeta: la lista está en memoria. Con el puente vuelve en la primera lectura |
| No se reconoce el origen ni el destino | El bloque del plano no se llama igual que en el TOS |
| Un archivo acaba en `errores` | Al lado hay un `.txt` con el motivo |
| `connect ECONNREFUSED` en el puente | No llega a la base. Mira el puerto y el cortafuegos |
| Las escalas salen a otra hora | `TZ` no es la zona de la terminal, o la base guarda en UTC |
| El 3D va a tirones | El puesto no tiene aceleración gráfica activa en el navegador |
