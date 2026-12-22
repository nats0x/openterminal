-- Navis N4. Escalas previstas y en curso.
-- Punto de partida sin probar en una terminal real: compruébala con quien administra N4.
SELECT ves.name AS vessel,
       avd.eta AS eta,
       avd.etd AS etd,
       MIN(q.id) AS quay
FROM argo_carrier_visit cv
JOIN argo_visit_details avd ON avd.gkey = cv.cvcvd_gkey
JOIN vsl_vessel_visit_details vvd ON vvd.vvd_gkey = cv.cvcvd_gkey
JOIN vsl_vessels ves ON ves.gkey = vvd.vessel_gkey
LEFT JOIN vsl_vessel_berthings ber ON ber.vvd_gkey = vvd.vvd_gkey
LEFT JOIN argo_quay q ON q.gkey = ber.quay
WHERE cv.phase IN ('20INBOUND', '30ARRIVED', '40WORKING') AND avd.eta IS NOT NULL
GROUP BY cv.gkey, ves.name, avd.eta, avd.etd
