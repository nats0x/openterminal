-- Navis N4. Órdenes pendientes y movimientos hechos en la última media hora.
-- Punto de partida sin probar en una terminal real: compruébala con quien administra N4.
-- Escrita para Oracle, SQL Server y MySQL, pero solo se ha ejecutado en MariaDB con datos inventados.
-- «:since» lo rellena el puente. No salen en las fuentes consultadas, así que confírmalos antes:
-- wi.pos_slot, la posición planificada, y los tipos RECV y DLVR, la entrada y la salida por puerta.
SELECT CONCAT('WI-', wi.gkey) AS id,
       CASE wi.move_kind WHEN 'DSCH' THEN 'Descarga' WHEN 'LOAD' THEN 'Carga'
            WHEN 'RECV' THEN 'Entrada' WHEN 'DLVR' THEN 'Salida' ELSE 'Patio' END AS type,
       u.id AS container,
       CASE WHEN wi.move_kind = 'DSCH' THEN COALESCE(ves.name, wi.carrier_locid)
            WHEN wi.move_kind = 'RECV' THEN 'Puerta'
            ELSE COALESCE(ufv.last_pos_slot, 'Sin indicar') END AS origin,
       CASE WHEN wi.move_kind = 'LOAD' THEN COALESCE(ves.name, wi.carrier_locid)
            WHEN wi.move_kind = 'DLVR' THEN 'Puerta'
            ELSE COALESCE(wi.pos_slot, 'Sin indicar') END AS destination,
       pow.name AS equipment,
       'Pendiente' AS status,
       lin.id AS line,
       ves.name AS vessel
FROM inv_wi wi
JOIN inv_unit_yrd_visit uyv ON uyv.gkey = wi.uyv_gkey
JOIN inv_unit_fcy_visit ufv ON ufv.gkey = uyv.ufv_gkey
JOIN inv_unit u ON u.gkey = ufv.unit_gkey
LEFT JOIN ref_bizunit_scoped lin ON lin.gkey = u.line_op
LEFT JOIN argo_carrier_visit cv ON cv.id = wi.carrier_locid AND cv.carrier_mode = 'VESSEL'
LEFT JOIN vsl_vessel_visit_details vvd ON vvd.vvd_gkey = cv.cvcvd_gkey
LEFT JOIN vsl_vessels ves ON ves.gkey = vvd.vessel_gkey
LEFT JOIN inv_wq wq ON wq.gkey = wi.work_queue_gkey
LEFT JOIN xps_craneshift cs ON cs.gkey = wq.first_shift_gkey
LEFT JOIN xps_pointofwork pow ON pow.gkey = cs.owner_pow_gkey
WHERE wi.move_kind NOT IN ('DSCH', 'LOAD') OR cv.phase = '40WORKING'
UNION ALL
SELECT CONCAT('MV-', me.mve_gkey),
       CASE me.move_kind WHEN 'DSCH' THEN 'Descarga' WHEN 'LOAD' THEN 'Carga'
            WHEN 'RECV' THEN 'Entrada' WHEN 'DLVR' THEN 'Salida' ELSE 'Patio' END,
       u.id,
       CASE WHEN me.move_kind = 'DSCH' THEN COALESCE(ves.name, cv.id)
            WHEN me.move_kind = 'RECV' THEN 'Puerta'
            ELSE COALESCE(me.fm_pos_slot, 'Sin indicar') END,
       CASE WHEN me.move_kind = 'LOAD' THEN COALESCE(ves.name, cv.id)
            WHEN me.move_kind = 'DLVR' THEN 'Puerta'
            ELSE COALESCE(me.to_pos_slot, 'Sin indicar') END,
       che.full_name,
       'Completada',
       lin.id,
       ves.name
FROM inv_move_event me
JOIN inv_unit_fcy_visit ufv ON ufv.gkey = me.ufv_gkey
JOIN inv_unit u ON u.gkey = ufv.unit_gkey
LEFT JOIN ref_bizunit_scoped lin ON lin.gkey = u.line_op
LEFT JOIN argo_carrier_visit cv ON cv.gkey = me.carrier_gkey
LEFT JOIN vsl_vessel_visit_details vvd ON vvd.vvd_gkey = cv.cvcvd_gkey
LEFT JOIN vsl_vessels ves ON ves.gkey = vvd.vessel_gkey
LEFT JOIN xps_che che
       ON che.gkey = CASE WHEN me.move_kind = 'DSCH' THEN me.che_fetch ELSE me.che_put END
WHERE me.t_put >= :since
