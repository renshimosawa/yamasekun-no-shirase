-- 気象値ごとに、値を取ったアメダスの観測所番号（例: 31602）を残す。
-- 観測所によって測っている項目が違うため、項目ごとに「その項目を測っている一番近い観測所」から取っている。
-- この列を追加する前の投稿は null（すべての項目を、投稿場所に一番近い観測所から取っていた）。
alter table "public"."posts" add column if not exists "temperature_station" text;
alter table "public"."posts" add column if not exists "wind_station" text;
alter table "public"."posts" add column if not exists "pressure_station" text;
alter table "public"."posts" add column if not exists "weather_station" text;

comment on column "public"."posts"."temperature_station" is 'temperature を取ったアメダス観測所番号';
comment on column "public"."posts"."wind_station" is 'wind と wind_direction を取ったアメダス観測所番号';
comment on column "public"."posts"."pressure_station" is 'pressure と normal_pressure を取ったアメダス観測所番号';
comment on column "public"."posts"."weather_station" is 'weather を取ったアメダス観測所番号';
