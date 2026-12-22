-- Datos ficticios para probar tos.sql en una base SQLite vacía.
CREATE TABLE quays (quay_id INTEGER PRIMARY KEY, name TEXT, length_m REAL);
CREATE TABLE vessel_visits (visit_id TEXT PRIMARY KEY, quay_id INTEGER REFERENCES quays,
 vessel_name TEXT, loa_m REAL, first_bollard TEXT, last_bollard TEXT);
CREATE TABLE job_orders (job_id TEXT PRIMARY KEY, visit_id TEXT REFERENCES vessel_visits,
 move_type TEXT, container_no TEXT, origin TEXT, destination TEXT, equipment_id TEXT,
 status TEXT, line_operator TEXT);
INSERT INTO quays VALUES (1,'Muelle 1',620);
INSERT INTO vessel_visits VALUES ('BCN-01',1,'Barcelona Express',228,'B02','B16'),
 ('NAM-01',1,'Maersk Namsos',172,'B17','B27');
INSERT INTO job_orders VALUES
 ('DEMO-01','BCN-01','Descarga','MSCU1234566','Barcelona Express','A03-008-03-04','STS-03','Asignada','MSC'),
 ('DEMO-02','NAM-01','Carga','MSKU0004640','A04','Maersk Namsos','RTG-A04','Pendiente','MAERSK');
