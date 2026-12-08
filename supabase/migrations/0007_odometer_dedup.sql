-- 0007: prevent concurrent duplicate odometer readings at the database level.
-- (vehicle_id, km, observed_at) triples are never legitimate duplicates:
-- corrections share a date only via explicit isCorrection entries, which are
-- distinct rows by note; equal km+date from concurrent submits is a double-tap.
delete from odometer_readings a
using odometer_readings b
where a.id > b.id
  and a.vehicle_id = b.vehicle_id
  and a.km = b.km
  and a.observed_at = b.observed_at;

create unique index if not exists odometer_vehicle_km_date_unique
  on odometer_readings (vehicle_id, km, observed_at);
