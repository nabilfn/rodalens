-- Curated import: Honda City 1.5 GN2 (MY) maintenance rules + price references
-- Source: Honda Malaysia official maintenance schedule https://www.honda.com.my/doc/maintenance/2496
-- Accessed 2026-12-07. Admin-only workflow (docs/templates/CURATED_DATA_IMPORT.md).
-- Import to STAGING first; production after owner review.

-- ---- maintenance_rules (8 verified rows) ----
insert into maintenance_rules (make, model, variant, year_from, year_to, category_code, interval_km, interval_months, source_title, source_url, source_date, verification_status, notes) values
('Honda','City','1.5',2023,2026,'engine_oil',10000,6,'Honda Malaysia maintenance schedule — CITY 1.5 2023YM-2026YM','https://www.honda.com.my/doc/maintenance/2496','2026-12-07','verified','Engine oil + drain plug washer every service. Whichever of km/months comes first.'),
('Honda','City','1.5',2023,2026,'oil_filter',20000,12,'Honda Malaysia maintenance schedule — CITY 1.5 2023YM-2026YM','https://www.honda.com.my/doc/maintenance/2496','2026-12-07','verified','Replace every second service.'),
('Honda','City','1.5',2023,2026,'air_filter',30000,18,'Honda Malaysia maintenance schedule — CITY 1.5 2023YM-2026YM','https://www.honda.com.my/doc/maintenance/2496','2026-12-07','verified','Air cleaner element; inspect at 10k services.'),
('Honda','City','1.5',2023,2026,'cabin_filter',30000,18,'Honda Malaysia maintenance schedule — CITY 1.5 2023YM-2026YM','https://www.honda.com.my/doc/maintenance/2496','2026-12-07','verified','Dust & pollen filter.'),
('Honda','City','1.5',2023,2026,'transmission_fluid',40000,24,'Honda Malaysia maintenance schedule — CITY 1.5 2023YM-2026YM','https://www.honda.com.my/doc/maintenance/2496','2026-12-07','verified','CVT fluid (petrol CVT variants only; e:HEV excluded).'),
('Honda','City','1.5',2023,2026,'brake_fluid',60000,36,'Honda Malaysia maintenance schedule — CITY 1.5 2023YM-2026YM','https://www.honda.com.my/doc/maintenance/2496','2026-12-07','verified','Replace 60,000 km or 36 months.'),
('Honda','City','1.5',2023,2026,'coolant',200000,120,'Honda Malaysia maintenance schedule — CITY 1.5 2023YM-2026YM','https://www.honda.com.my/doc/maintenance/2496','2026-12-07','verified','Inspect at services; replace at 200,000 km or 120 months.')
on conflict do nothing;

-- Brake pads: NO rule imported (condition-based per official schedule — unknown stays unknown).

-- ---- price_references (published installed prices; single source group) ----
insert into price_references (category_code, make, model, variant, year_from, year_to, scope, region, observed_on, amount_sen, quantity, source_group, source_title, source_url, evidence_note, status, duplicate_key) values
('engine_oil','Honda','City','1.5',2023,2026,'installed','national','2026-10-08',17863,1,'honda-malaysia-official','Honda Malaysia published service price — City 1.5 GN2','https://www.honda.com.my/doc/maintenance/2496','Published service-package price incl labour + tax after 15% member discount, as of 8 Oct 2026. Manufacturer asking price, not an independent workshop quote.','eligible','engine_oil|city|installed|national|honda-malaysia-official'),
('oil_filter','Honda','City','1.5',2023,2026,'installed','national','2026-10-08',4770,1,'honda-malaysia-official','Honda Malaysia published service price — City 1.5 GN2','https://www.honda.com.my/doc/maintenance/2496','Published parts+labour price as of 8 Oct 2026.','eligible','oil_filter|city|installed|national|honda-malaysia-official'),
('air_filter','Honda','City','1.5',2023,2026,'installed','national','2026-10-08',9829,1,'honda-malaysia-official','Honda Malaysia published service price — City 1.5 GN2','https://www.honda.com.my/doc/maintenance/2496','Published parts+labour price as of 8 Oct 2026.','eligible','air_filter|city|installed|national|honda-malaysia-official'),
('cabin_filter','Honda','City','1.5',2023,2026,'installed','national','2026-10-08',10475,1,'honda-malaysia-official','Honda Malaysia published service price — City 1.5 GN2','https://www.honda.com.my/doc/maintenance/2496','Published parts+labour price as of 8 Oct 2026.','eligible','cabin_filter|city|installed|national|honda-malaysia-official'),
('transmission_fluid','Honda','City','1.5',2023,2026,'installed','national','2026-10-08',20890,1,'honda-malaysia-official','Honda Malaysia published service price — City 1.5 GN2','https://www.honda.com.my/doc/maintenance/2496','Published CVT fluid parts+labour price as of 8 Oct 2026.','eligible','transmission_fluid|city|installed|national|honda-malaysia-official'),
('brake_fluid','Honda','City','1.5',2023,2026,'installed','national','2026-10-08',4378,1,'honda-malaysia-official','Honda Malaysia published service price — City 1.5 GN2','https://www.honda.com.my/doc/maintenance/2496','Published parts+labour price as of 8 Oct 2026.','eligible','brake_fluid|city|installed|national|honda-malaysia-official'),
('coolant','Honda','City','1.5',2023,2026,'installed','national','2026-10-08',8136,1,'honda-malaysia-official','Honda Malaysia published service price — City 1.5 GN2','https://www.honda.com.my/doc/maintenance/2496','Published replacement price as of 8 Oct 2026.','eligible','coolant|city|installed|national|honda-malaysia-official')
on conflict (duplicate_key) do nothing;
