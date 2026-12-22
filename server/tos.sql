-- Adaptar a los nombres de tablas y columnas del TOS.
-- La escala y el tramo de atraque se identifican por visit_id.
SELECT j.job_id AS "id", j.move_type AS "type", j.container_no AS "container",
       j.origin, j.destination, j.equipment_id AS "equipment", j.status,
       j.line_operator AS "operator", v.vessel_name AS "vessel",
       v.loa_m AS "vesselLengthM", q.name AS "quay", q.length_m AS "quayLengthM",
       v.first_bollard AS "bollardFrom", v.last_bollard AS "bollardTo"
FROM job_orders j
LEFT JOIN vessel_visits v ON v.visit_id = j.visit_id
LEFT JOIN quays q ON q.quay_id = v.quay_id
ORDER BY j.job_id;
