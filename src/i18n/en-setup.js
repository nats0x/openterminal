// Texts of «Poner en marcha» and of the connection to the TOS, by their Spanish original.
export default {
  "Poner en marcha": "Set up",
  "Plano, TOS y nombres": "Plan, TOS and names",
  "Plano, conexión al TOS y nombres": "Plan, connection to the TOS and names",
  "Importar órdenes": "Import orders",
  "El conector lee la base o la carpeta de tu TOS. Se prepara en Poner en marcha.":
    "The connector reads the database or the folder of your TOS. Prepare it in Set up.",
  "En el TOS: {name}": "In the TOS: {name}",
  Servicio: "Service",
  Viaje: "Voyage",

  // Frame
  "Tu terminal": "Your terminal",
  Conexión: "Connection",
  "Órdenes de trabajo": "Work orders",
  Atraques: "Berths",
  Nombres: "Names",
  Comprobar: "Check",
  Pasos: "Steps",
  Atrás: "Back",
  Siguiente: "Next",
  "Sin conexión con el conector.": "No connection to the connector.",
  "El servidor responde {n}.": "The server answers {n}.",
  "Clave de instalación": "Installation key",
  "Está en un fichero del servidor, y el conector dice en cuál al arrancar. Pídesela a quien lo haya instalado.":
    "It is in a file on the server, and the connector says which one when it starts. Ask whoever installed it.",
  Clave: "Key",
  Entrar: "Enter",
  "Esa no es la clave de instalación.": "That is not the installation key.",
  Copiar: "Copy",
  Copiado: "Copied",
  "Pulsa Ctrl C": "Press Ctrl C",

  // Terminal
  "El plano y la hora que verán todos los puestos.":
    "The plan and the time that every computer will see.",
  "Nombre de la terminal": "Name of the terminal",
  "Zona horaria": "Time zone",
  "{quay} m de muelle, {blocks} bloques y {cranes} grúas de muelle.":
    "{quay} m of quay, {blocks} blocks and {cranes} quay cranes.",
  "Este es el plano de ejemplo. Dibuja el tuyo, o abre el fichero si ya lo tienes.":
    "This is the sample plan. Draw yours, or open the file if you already have it.",
  "Dibujar el plano": "Draw the plan",
  "Abrir un fichero": "Open a file",
  "Escribe el nombre de la terminal.": "Enter the name of the terminal.",
  "No existe esa zona horaria.": "That time zone does not exist.",

  // Connection
  "OpenTerminal lee del TOS y nunca escribe en él. Mejor una réplica que la base de producción.":
    "OpenTerminal reads from the TOS and never writes to it. A replica is better than the production database.",
  "De dónde salen los datos": "Where the data come from",
  "Base de datos del TOS": "Database of the TOS",
  "Carpeta con ficheros": "Folder with files",
  "Lo conecto más adelante": "I will connect it later",
  Motor: "Engine",
  Servidor: "Server",
  Puerto: "Port",
  Base: "Database",
  "Nombre del servicio": "Service name",
  Esquema: "Schema",
  "Leer cada (segundos)": "Read every (seconds)",
  "Cifrar la conexión": "Encrypt the connection",
  "Aceptar su certificado sin comprobarlo": "Accept its certificate without checking it",
  "Usuario de solo lectura": "Read-only user",
  "Quien administra el TOS tiene que crear un usuario que solo pueda leer. El nombre y la contraseña los pones tú, y aquí abajo sale lo que hay que ejecutar.":
    "Whoever manages the TOS has to create a user that can only read. You choose the name and the password, and what to run is shown below.",
  Usuario: "User",
  Contraseña: "Password",
  Guardada: "Saved",
  Generar: "Generate",
  Ocultar: "Hide",
  "Qué va a leer": "What it will read",
  "Dos vistas: ot_ordenes y ot_escalas": "Two views: ot_ordenes and ot_escalas",
  "Tablas de Navis N4": "Navis N4 tables",
  "Otras tablas": "Other tables",
  "Tablas o vistas": "Tables or views",
  BASE: "DATABASE",
  CONTRASEÑA: "PASSWORD",
  "Al copiarlo va también la contraseña.": "The copy includes the password.",
  "Mejor si cambias el % por la dirección de este servidor.":
    "Better if you change the % to the address of this server.",
  "Rellena el esquema: en Oracle, las tablas llevan delante el de su dueño.":
    "Fill in the schema: in Oracle, tables go after the one of their owner.",
  "Falta el controlador de {name}. Instálalo en el servidor, en la carpeta de OpenTerminal, y vuelve a entrar.":
    "The {name} driver is missing. Install it on the server, in the OpenTerminal folder, and come back.",
  "Falta el controlador de {name}. En la carpeta de OpenTerminal, ejecuta: {command}":
    "The {name} driver is missing. In the OpenTerminal folder, run: {command}",
  "Probar conexión": "Test connection",
  "Probando…": "Testing…",
  "La conexión funciona.": "The connection works.",
  "Este usuario puede escribir en el TOS. OpenTerminal no lo hace, pero pide uno que solo pueda leer.":
    "This user can write to the TOS. OpenTerminal does not, but ask for one that can only read.",
  "Carpeta del servidor": "Folder on the server",
  "El TOS deja ahí sus ficheros CSV, JSON o EDIFACT. Los leídos pasan a la subcarpeta leidos.":
    "The TOS leaves its CSV, JSON or EDIFACT files there. Once read, they go to the subfolder leidos.",
  "Se guarda el plano y los barcos siguen siendo simulados. Puedes volver aquí desde el menú.":
    "The plan is saved and the vessels are still simulated. You can come back here from the menu.",
  "Rellena el servidor, la base y el usuario.": "Fill in the server, the database and the user.",
  "Escribe la contraseña del usuario.": "Enter the password of the user.",
  "Escribe la ruta entera de la carpeta, desde la raíz.":
    "Enter the full path of the folder, from the root.",
  "No existe la carpeta {path} en el servidor.": "There is no folder {path} on the server.",
  "Esa carpeta guarda los ajustes. Elige otra.": "That folder keeps the settings. Choose another.",
  "El conector no puede leer y mover ficheros en {path}. Revisa sus permisos.":
    "The connector cannot read and move files in {path}. Check its permissions.",
  "Escribe los nombres de las tablas separados por comas.":
    "Enter the names of the tables separated by commas.",
  "Hay un dato no válido.": "One of the values is not valid.",
  "Escribe el servidor sin espacios ni barras.": "Enter the server without spaces or slashes.",
  "El puerto es un número entre 1 y 65535.": "The port is a number between 1 and 65535.",
  "El TOS se puede leer cada 15 a 3600 segundos.": "The TOS can be read every 15 to 3600 seconds.",
  "Ruta no encontrada": "Path not found",

  // What the database answers
  "La consulta tarda más de {n} segundos. Pide una vista más ligera o una réplica.":
    "The query takes more than {n} seconds. Ask for a lighter view or a replica.",
  "Nadie responde en {host}:{port}. Revisa el puerto y el cortafuegos.":
    "Nothing answers at {host}:{port}. Check the port and the firewall.",
  "No se encuentra el servidor {host}. Revisa el nombre.":
    "The server {host} cannot be found. Check the name.",
  "{host}:{port} no contesta. Suele ser el cortafuegos.":
    "{host}:{port} does not reply. It is usually the firewall.",
  "El usuario o la contraseña no son correctos.": "The user or the password is not correct.",
  "La base ha bloqueado la cuenta de este usuario. Pide que la desbloqueen.":
    "The database has locked the account of this user. Ask for it to be unlocked.",
  "No hay ninguna base llamada {database}, o el usuario no puede entrar en ella.":
    "There is no database called {database}, or the user cannot enter it.",
  "La base no acepta el cifrado. Quita «Cifrar la conexión» o pide que lo activen.":
    "The database does not accept encryption. Clear “Encrypt the connection” or ask for it to be enabled.",
  "El certificado del servidor no se puede comprobar. Si es de vuestra entidad, marca «Aceptar su certificado sin comprobarlo».":
    "The certificate of the server cannot be checked. If it is your own, tick “Accept its certificate without checking it”.",
  "El usuario no tiene permiso para leer una de las tablas. {detail}":
    "The user has no permission to read one of the tables. {detail}",
  "Falta una tabla o una vista, o el usuario no la ve. {detail}":
    "A table or a view is missing, or the user cannot see it. {detail}",
  "La consulta intenta escribir y aquí solo se puede leer.":
    "The query tries to write, and here you can only read.",
  "La base responde: {detail}": "The database answers: {detail}",

  // Orders and berths
  "Lo que hay por mover y lo que se acaba de mover. Di qué columna es cada dato.":
    "What is still to be moved and what has just been moved. Say which column is each value.",
  "Los barcos que vienen, con su hora y su sitio en el muelle. Con los dos bolardos salen dibujados en el plan de atraques.":
    "The vessels that are coming, with their time and their place at the quay. With both bollards they are drawn in the berth plan.",
  "No tengo escalas": "I have no calls",
  "De dónde salen": "Where they come from",
  "Vista {name}": "View {name}",
  "Otra consulta": "Another query",
  Consulta: "Query",
  "Cómo tiene que ser la vista": "What the view must be like",
  "La crea quien administra el TOS. Pon cada columna de vuestras tablas en el sitio de los puntos y quita las que no tengáis.":
    "Whoever manages the TOS creates it. Put each column of your tables in place of the dots and remove those you do not have.",
  "Es un punto de partida, sin probar en un N4 real. Revísalo con quien administra el vuestro.":
    "It is a starting point, not tested on a real N4. Review it with whoever manages yours.",
  ":since se cambia al leer por la hora de hace media hora.":
    ":since becomes the time half an hour ago when it is read.",
  "Leer unas filas": "Read a few rows",
  "Leyendo…": "Reading…",
  "Fichero de muestra": "Sample file",
  "No hay ningún CSV ni JSON en la carpeta. Deja uno y vuelve a leer. Los mensajes EDIFACT no necesitan este paso.":
    "There is no CSV or JSON in the folder. Leave one and read again. EDIFACT messages do not need this step.",
  "La consulta funciona, pero ahora no da ninguna fila. Puedes seguir si las columnas llevan los nombres de la vista, o volver a leer cuando haya trabajo.":
    "The query works, but it gives no rows now. You can go on if the columns have the names of the view, or read again when there is work.",
  "Filas leídas": "Rows read",
  "Más datos": "More values",
  "Vacía en estas filas": "Empty in these rows",
  "No se entiende esta hora: {value}": "This time is not understood: {value}",
  "{value} no es una matrícula": "{value} is not a container number",
  "Lee antes unas filas.": "Read a few rows first.",
  "Falta elegir la columna de los datos con asterisco.":
    "Choose the column of the values with an asterisk.",
  "Elige los dos bolardos o ninguno.": "Choose both bollards or neither.",
  "Grúas asignadas": "Assigned cranes",
  Indicativo: "Call sign",
  "Atraque previsto (ETB)": "Expected berthing (ETB)",
  "Llegada real (ATA)": "Actual arrival (ATA)",
  "Salida real (ATD)": "Actual departure (ATD)",
  "Viaje de entrada": "Inbound voyage",
  "Viaje de salida": "Outbound voyage",
  "Movimientos de descarga": "Discharge moves",
  "Movimientos de carga": "Load moves",
  "Falta la consulta.": "The query is missing.",
  "La consulta es demasiado larga.": "The query is too long.",
  "Separa los números de las palabras con un espacio.":
    "Put a space between the numbers and the words.",
  "No se entiende la consulta: revisa las comillas y los comentarios.":
    "The query is not understood: check the quotes and the comments.",
  "Escribe una sola consulta, sin punto y coma en medio.":
    "Enter a single query, with no semicolon in the middle.",
  "La consulta tiene que empezar por SELECT o por WITH.":
    "The query has to start with SELECT or with WITH.",
  "La consulta lleva {word}, y aquí solo se puede leer.":
    "The query has {word}, and here you can only read.",
  "Ya no llega la columna {name}.": "The column {name} no longer comes.",
  "Llegan más de {n} escalas. Pide solo las recientes y las que están por venir.":
    "More than {n} calls come. Ask only for the recent ones and those to come.",
  "Llegan más de {n} órdenes. Pide solo las pendientes y las recién hechas.":
    "More than {n} orders come. Ask only for the pending ones and those just done.",
  "Cada fila trae demasiado texto. Pide solo las columnas que se van a usar.":
    "Each row brings too much text. Ask only for the columns that will be used.",
  "Faltan columnas: hacen falta la orden, el contenedor, el origen y el destino.":
    "Columns are missing: the order, the container, the origin and the destination are needed.",

  // Names
  "A la izquierda, cómo llama tu TOS a cada cosa. A la derecha, lo que es en el plano. Revisa lo que está sin emparejar.":
    "On the left, what your TOS calls each thing. On the right, what it is on the plan. Review what is not matched.",
  "Leyendo los nombres del TOS…": "Reading the names in the TOS…",
  "Volver a leer los nombres": "Read the names again",
  "No ha llegado ningún nombre que emparejar.": "No name has come to be matched.",
  "{good} de {total} nombres emparejados. Los demás se ven como los escribe el TOS.":
    "{good} of {total} names matched. The others are shown as the TOS writes them.",
  "1 sin emparejar": "1 not matched",
  "{n} sin emparejar": "{n} not matched",
  "Todo emparejado": "All matched",
  "Grúas y equipos": "Cranes and equipment",
  "Bloques y puerta": "Blocks and gate",
  Muelles: "Quays",
  Bolardos: "Bollards",
  "Estados de una orden": "Order statuses",
  "Tipos de movimiento": "Types of move",
  "Sin reconocer": "Not recognised",
  "Grúas de muelle": "Quay cranes",
  "Grúas de patio": "Yard cranes",
  Tractoras: "Terminal tractors",
  Bloques: "Blocks",
  Zonas: "Areas",
  "El buque de la orden": "The vessel of the order",
  "el buque de la orden": "the vessel of the order",
  "En el TOS": "In the TOS",
  "En el plano": "On the plan",
  "Qué es {name}": "What {name} is",
  "Elige…": "Choose…",
  "Dejarlo como viene": "Leave it as it comes",
  "Cambiar muchos con una regla": "Change many with a rule",
  "{n} es un número y {x} cualquier texto. {n:2} lo escribe con dos cifras. Las mayúsculas, los guiones y los espacios dan igual.":
    "{n} is a number and {x} any text. {n:2} writes it with two digits. Capitals, hyphens and spaces make no difference.",
  "Cambia un nombre": "Changes one name",
  "Cambia {n} nombres": "Changes {n} names",
  "Ningún nombre encaja.": "No name fits.",
  "Quitar la regla": "Remove the rule",
  "Hay una regla a medias. Termínala o quítala.":
    "There is an unfinished rule. Finish it or remove it.",
  "Rellena las dos partes de la regla.": "Fill in both parts of the rule.",
  "La regla es demasiado larga.": "The rule is too long.",
  "Falta cerrar una llave.": "A brace is not closed.",
  "Usa {a} para un número y {b} para cualquier texto.":
    "Use {a} for a number and {b} for any text.",
  "Una regla admite hasta tres huecos, cada uno con su letra.":
    "A rule takes up to three gaps, each with its own letter.",
  "El resultado usa un hueco que no está en el nombre del TOS.":
    "The result uses a gap that is not in the name of the TOS.",
  "Cómo se parten las posiciones": "How positions are split",
  "Tal como vienen": "As they come",
  "Todo seguido, contando letras y cifras": "All together, counting letters and digits",
  "Con separadores, por trozos": "With separators, by parts",
  "Se saltan": "Skip",
  Bahía: "Bay",
  Fila: "Row",
  Altura: "Tier",
  bloque: "block",
  bahía: "bay",
  fila: "row",
  altura: "tier",
  Asignada: "Assigned",

  // Check
  "Lo que se vería ahora mismo con estos ajustes.":
    "What you would see right now with these settings.",
  "El plano está listo. El TOS queda sin conectar, y puedes volver cuando quieras.":
    "The plan is ready. The TOS is not connected, and you can come back whenever you like.",
  "Órdenes leídas": "Orders read",
  "Fuera: {list}.": "Left out: {list}.",
  "sin orden, contenedor, origen o destino": "without order, container, origin or destination",
  "con una matrícula mal escrita": "with a wrong container number",
  "con el número de orden repetido": "with a repeated order number",
  "con otro dato que no se entiende": "with another value that is not understood",
  "Se sitúan en el plano": "Placed on the plan",
  "Escalas leídas": "Calls read",
  "{n} con un dato que no se entiende.": "{n} with a value that is not understood.",
  "Con sitio en el muelle": "With a place at the quay",
  "Las demás no traen las horas o los bolardos, y salen aparte en el plan.":
    "The others lack the times or the bollards, and are listed apart in the plan.",
  "Sitios que no están en el plano": "Places that are not on the plan",
  "Volver a los nombres": "Back to the names",
  "Leer otra vez": "Read again",
  "En marcha. Última lectura a las {time}: {orders} órdenes y {calls} escalas.":
    "Running. Last read at {time}: {orders} orders and {calls} calls.",
  "Guardar los cambios": "Save the changes",
  Empezar: "Start",
  "Falta elegir de dónde se leen los datos.": "Choose where the data are read from.",
  "Falta el paso de las órdenes o el de los atraques.":
    "The step of the orders or the one of the berths is missing.",
  "Las pantallas tendrán este plano cuando se guarden los cambios.":
    "The screens will have this plan when the changes are saved.",
  "Volver al plano de las pantallas": "Back to the plan of the screens",
  "Este cambio solo se guarda con «Siguiente», y al volver atrás se pierde.":
    "This change is only kept with “Next”, and going back loses it.",
  "El plano que se va a guardar no es el que hay dibujado en este equipo, y ese se quita. Si lo quieres, sácalo antes a un archivo desde Diseñar.":
    "The plan about to be saved is not the one drawn on this computer, and that one goes away. To keep it, save it to a file from Design first.",
};
