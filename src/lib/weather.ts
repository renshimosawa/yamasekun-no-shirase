// 気象庁の府県天気予報（青森県）。八戸市は「三八上北」の予報区、気温は八戸の地点を使う。
export const AOMORI_FORECAST_URL =
  "https://www.jma.go.jp/bosai/forecast/data/forecast/020000.json" as const;
const SANPACHI_KAMIKITA_AREA_CODE = "020030";
const HACHINOHE_TEMP_POINT_CODE = "31602";

type JmaForecastArea = {
  area: { name: string; code: string };
  weathers?: string[];
  winds?: string[];
  temps?: string[];
};

type JmaTimeSeries = {
  timeDefines: string[];
  areas: JmaForecastArea[];
};

type JmaForecastReport = {
  publishingOffice: string;
  reportDatetime: string;
  timeSeries: JmaTimeSeries[];
};

export type HachinoheForecast = {
  /** 今日の天気（例: くもり　所により　雪） */
  weather: string | null;
  /** 今日の風（例: 西の風　やや強く） */
  wind: string | null;
  /** 今日の最高気温（℃）。17時発表以降は null */
  maxTemperature: string | null;
  /** 今日の最低気温（℃）。気象庁は当日の最低気温を予報しないため常に null */
  minTemperature: string | null;
};

// 予報の timeDefines（+09:00 付き）から、日本時間の日付（YYYY-MM-DD）と時刻（HH）を取り出す
const toJstDateHour = (timeDefine: string) => ({
  date: timeDefine.slice(0, 10),
  hour: timeDefine.slice(11, 13),
});

const todayInJst = () =>
  new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);

export async function fetchHachinoheForecast(): Promise<HachinoheForecast> {
  // ヘッダーを付けるとプリフライトが発生し、気象庁側で許可されていないため付けない
  const response = await fetch(AOMORI_FORECAST_URL, { cache: "no-store" });

  if (!response.ok) {
    throw new Error(
      `Failed to fetch forecast: ${response.status} ${response.statusText}`
    );
  }

  const reports = (await response.json()) as JmaForecastReport[];
  // [0] が今日・明日・明後日の短期予報、[1] は週間予報
  const shortTerm = reports[0];
  if (!shortTerm) {
    throw new Error("Forecast data is empty");
  }

  const [weatherSeries, , tempSeries] = shortTerm.timeSeries;

  // 先頭の時間帯が今日（17時発表では今夜）の予報
  const area = weatherSeries?.areas.find(
    (a) => a.area.code === SANPACHI_KAMIKITA_AREA_CODE
  );

  // 気温は「その日の 09:00」が日中の最高、「その日の 00:00」が朝の最低。
  // 当日の 00:00 の値は予報ではないので使わない。
  const today = todayInJst();
  const tempPoint = tempSeries?.areas.find(
    (a) => a.area.code === HACHINOHE_TEMP_POINT_CODE
  );
  let maxTemperature: string | null = null;
  tempSeries?.timeDefines.forEach((timeDefine, index) => {
    const { date, hour } = toJstDateHour(timeDefine);
    if (date === today && hour === "09") {
      maxTemperature = tempPoint?.temps?.[index] ?? null;
    }
  });

  return {
    weather: area?.weathers?.[0] ?? null,
    wind: area?.winds?.[0] ?? null,
    maxTemperature,
    minTemperature: null,
  };
}

// 三八上北の予報区に入る市町村（国土地理院の市区町村コード）。
// 気象庁の area.json で、class10 が 020030（三八上北）の class20 から取った
const SANPACHI_KAMIKITA_MUNI_CODES = new Set([
  "02203", // 八戸市
  "02206", // 十和田市
  "02207", // 三沢市
  "02401", // 野辺地町
  "02402", // 七戸町
  "02405", // 六戸町
  "02406", // 横浜町
  "02408", // 東北町
  "02411", // 六ヶ所村
  "02412", // おいらせ町
  "02441", // 三戸町
  "02442", // 五戸町
  "02443", // 田子町
  "02445", // 南部町
  "02446", // 階上町
  "02450", // 新郷村
]);

/**
 * 指定した地点が、八戸の予報（三八上北）の範囲に入るか。
 * 国土地理院の逆ジオコーディングで市町村を引く。取れなかった時は false
 */
export async function isInHachinoheForecastArea(
  latitude: number,
  longitude: number
): Promise<boolean> {
  try {
    const url = new URL(
      "https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress"
    );
    url.searchParams.set("lat", latitude.toString());
    url.searchParams.set("lon", longitude.toString());
    const res = await fetch(url.toString(), { cache: "no-store" });
    if (!res.ok) return false;
    const data = (await res.json()) as { results?: { muniCd?: string } | null };
    const muniCd = data.results?.muniCd?.trim();
    return muniCd ? SANPACHI_KAMIKITA_MUNI_CODES.has(muniCd) : false;
  } catch {
    return false;
  }
}

// JMA AMeDAS types
interface AmedasStation {
  type: string;
  elems: string;
  lat: [number, number]; // [degrees, minutes]
  lon: [number, number]; // [degrees, minutes]
  alt: number;
  kjName: string;
  knName: string;
  enName: string;
}

type AmedasTable = Record<string, AmedasStation>;

type AmedasObservation = {
  windDirection?: [number, number]; // [16-direction value, quality flag]
  wind?: [number, number]; // [wind speed m/s, quality flag]
  temp?: [number, number];
  pressure?: [number, number]; // [hPa, quality flag]
  normalPressure?: [number, number]; // [sea-level corrected hPa, quality flag]
  weather?: [number, number]; // [weather code, quality flag] (hourly entries only)
  [key: string]: unknown;
};

type AmedasPointData = Record<string, AmedasObservation>;

// AMeDAS auto-observed weather codes
const AMEDAS_WEATHER_NAMES: Record<number, string> = {
  0: "晴れ",
  1: "くもり",
  2: "煙霧",
  3: "霧",
  4: "降水",
  5: "霧雨",
  6: "着氷性の霧雨",
  7: "雨",
  8: "着氷性の雨",
  9: "みぞれ",
  10: "雪",
  11: "凍雨",
  12: "霧雪",
  13: "しゅう雨",
  14: "しゅう雪",
  15: "ひょう",
  16: "雷",
};

// AMeDAS 16-direction to degrees (0=calm, 1=NNE, 2=NE, ..., 16=N)
const AMEDAS_DIR_TO_DEG: (number | null)[] = [
  null,  // 0: calm
  22.5,  // 1: NNE
  45,    // 2: NE
  67.5,  // 3: ENE
  90,    // 4: E
  112.5, // 5: ESE
  135,   // 6: SE
  157.5, // 7: SSE
  180,   // 8: S
  202.5, // 9: SSW
  225,   // 10: SW
  247.5, // 11: WSW
  270,   // 12: W
  292.5, // 13: WNW
  315,   // 14: NW
  337.5, // 15: NNW
  0,     // 16: N
];

function toDecimalDeg(d: [number, number]): number {
  return d[0] + d[1] / 60;
}

/** 2地点間の距離（km） */
export function haversineDist(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function amedasBlockUrl(stationId: string, date: Date): string {
  const jst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const y = jst.getUTCFullYear();
  const m = String(jst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(jst.getUTCDate()).padStart(2, "0");
  const blockHour = String(Math.floor(jst.getUTCHours() / 3) * 3).padStart(2, "0");
  return `https://www.jma.go.jp/bosai/amedas/data/point/${stationId}/${y}${m}${d}_${blockHour}.json`;
}

// JMAが公開する「最新観測時刻」を取得（取れなければ現在時刻にフォールバック）。
// これを基準にブロックを決めることで、クロックずれやブロック切替直後でも
// 確実に最新の配信データを掴める。
async function fetchAmedasLatestTime(): Promise<Date> {
  try {
    const res = await fetch(
      "https://www.jma.go.jp/bosai/amedas/data/latest_time.txt",
      { cache: "no-store" }
    );
    if (res.ok) {
      const text = (await res.text()).trim();
      const parsed = new Date(text);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed;
      }
    }
  } catch {
    // fall back to local clock
  }
  return new Date();
}

/** 値を取った観測所。分析の時に、どの観測所のデータかを判別するために残す */
export type AmedasStationRef = {
  /** アメダスの観測所番号（例: 31602） */
  id: string;
  /** 観測所名（例: 八戸） */
  name: string;
  /** 指定した地点からの距離（km） */
  distanceKm: number;
};

/** 項目ごとに、値を取った観測所。値が取れなかった項目は null */
export type CurrentWeatherStations = {
  temperature: AmedasStationRef | null;
  /** 風向と風速 */
  wind: AmedasStationRef | null;
  /** 気圧と海面気圧 */
  pressure: AmedasStationRef | null;
  weather: AmedasStationRef | null;
};

export type CurrentWeather = {
  temperature: number | null;
  windDirection: number | null;
  windSpeed: number | null;
  pressure: number | null;
  normalPressure: number | null;
  weather: string | null;
  /** 気温の観測時刻（日本時間、例: 2026-12-26T09:40:00+09:00）。10分ごとに更新 */
  observedAt: string | null;
  /** 天気の観測時刻。天気は1時間ごとの観測なので observedAt より古いことがある */
  weatherObservedAt: string | null;
  stations: CurrentWeatherStations;
};

const EMPTY_STATIONS: CurrentWeatherStations = {
  temperature: null,
  wind: null,
  pressure: null,
  weather: null,
};

const EMPTY_WEATHER: CurrentWeather = {
  temperature: null,
  windDirection: null,
  windSpeed: null,
  pressure: null,
  normalPressure: null,
  weather: null,
  observedAt: null,
  weatherObservedAt: null,
  stations: EMPTY_STATIONS,
};

// AMeDAS の観測キー（日本時間の YYYYMMDDHHmmss）を ISO 形式にする
function amedasKeyToIso(key: string): string {
  return `${key.slice(0, 4)}-${key.slice(4, 6)}-${key.slice(6, 8)}T${key.slice(8, 10)}:${key.slice(10, 12)}:00+09:00`;
}

// field に値が入っている最新の観測キー
function latestKeyWith(
  data: AmedasPointData,
  keys: string[],
  field: keyof AmedasObservation
): string | null {
  for (const key of keys) {
    const value = data[key][field];
    if (Array.isArray(value) && typeof value[0] === "number") {
      return key;
    }
  }
  return null;
}

/** 観測時刻（ISO）を「9:40」の形にする */
export function formatObservedTime(iso: string): string {
  const hour = Number(iso.slice(11, 13));
  const minute = iso.slice(14, 16);
  return `${hour}:${minute}`;
}

// Pick the latest (entries sorted desc) value for a field across observations
function pickLatest(
  data: AmedasPointData,
  keys: string[],
  field: keyof AmedasObservation
): number | null {
  for (const key of keys) {
    const value = data[key][field];
    if (Array.isArray(value) && typeof value[0] === "number") {
      return value[0];
    }
  }
  return null;
}

type WeatherElement = keyof CurrentWeatherStations;

// amedastable.json の elems は観測項目ごとの有無で、
// 0 気温 / 1 降水量 / 2 風 / 3 日照 / 4 日照の種類 / 5 積雪 / 6 湿度 / 7 気圧 の順。
// 天気は elems に欄が無いが、気圧を測っている観測所（気象台など）だけが観測している。
const ELEMS_INDEX: Record<WeatherElement, number> = {
  temperature: 0,
  wind: 2,
  pressure: 7,
  weather: 7,
};

/** element を測っている観測所のうち、指定した地点に一番近いもの */
function nearestStationFor(
  table: AmedasTable,
  latitude: number,
  longitude: number,
  element: WeatherElement
): AmedasStationRef | null {
  let nearest: AmedasStationRef | null = null;
  for (const [id, st] of Object.entries(table)) {
    if (st.elems[ELEMS_INDEX[element]] !== "1") continue;
    const distanceKm = haversineDist(
      latitude,
      longitude,
      toDecimalDeg(st.lat),
      toDecimalDeg(st.lon)
    );
    if (!nearest || distanceKm < nearest.distanceKm) {
      nearest = { id, name: st.kjName, distanceKm };
    }
  }
  return nearest;
}

// 最新の観測時刻のブロックを取り、まだ配信されていなければ1つ前のブロックを取る
async function fetchStationData(
  stationId: string,
  latestTime: Date
): Promise<AmedasPointData | null> {
  for (let offset = 0; offset <= 1; offset++) {
    const date = new Date(latestTime.getTime() - offset * 3 * 60 * 60 * 1000);
    try {
      const res = await fetch(amedasBlockUrl(stationId, date), { cache: "no-store" });
      if (res.ok) {
        return (await res.json()) as AmedasPointData;
      }
    } catch {
      // try previous block
    }
  }
  return null;
}

/**
 * 指定した地点の現在の気象データを、アメダスから取る。
 * 観測所によって測っている項目が違うため、項目ごとに
 * 「その項目を測っている一番近い観測所」を選ぶ。どの観測所の値かは stations に残す。
 */
export async function fetchCurrentWeather(
  latitude: number,
  longitude: number
): Promise<CurrentWeather> {
  const tableRes = await fetch(
    "https://www.jma.go.jp/bosai/amedas/const/amedastable.json",
    { cache: "no-store" }
  );
  if (!tableRes.ok) return EMPTY_WEATHER;
  const table = (await tableRes.json()) as AmedasTable;

  const candidates: Record<WeatherElement, AmedasStationRef | null> = {
    temperature: nearestStationFor(table, latitude, longitude, "temperature"),
    wind: nearestStationFor(table, latitude, longitude, "wind"),
    pressure: nearestStationFor(table, latitude, longitude, "pressure"),
    weather: nearestStationFor(table, latitude, longitude, "weather"),
  };

  // 同じ観測所は1回だけ取る
  const latestTime = await fetchAmedasLatestTime();
  const stationIds = Array.from(
    new Set(
      Object.values(candidates)
        .filter((st): st is AmedasStationRef => st !== null)
        .map((st) => st.id)
    )
  );
  const dataById = new Map<string, AmedasPointData | null>(
    await Promise.all(
      stationIds.map(
        async (id) => [id, await fetchStationData(id, latestTime)] as const
      )
    )
  );

  // element の観測所のデータと、新しい順の観測キー
  const sourceFor = (element: WeatherElement) => {
    const station = candidates[element];
    const data = station ? dataById.get(station.id) : null;
    if (!station || !data) return null;
    return { station, data, keys: Object.keys(data).sort().reverse() };
  };

  const temperatureSource = sourceFor("temperature");
  const windSource = sourceFor("wind");
  const pressureSource = sourceFor("pressure");
  const weatherSource = sourceFor("weather");

  const temperature = temperatureSource
    ? pickLatest(temperatureSource.data, temperatureSource.keys, "temp")
    : null;
  const windDirCode = windSource
    ? pickLatest(windSource.data, windSource.keys, "windDirection")
    : null;
  const windSpeed = windSource
    ? pickLatest(windSource.data, windSource.keys, "wind")
    : null;
  const pressure = pressureSource
    ? pickLatest(pressureSource.data, pressureSource.keys, "pressure")
    : null;
  const normalPressure = pressureSource
    ? pickLatest(pressureSource.data, pressureSource.keys, "normalPressure")
    : null;
  const weatherCode = weatherSource
    ? pickLatest(weatherSource.data, weatherSource.keys, "weather")
    : null;
  const weather =
    weatherCode !== null ? (AMEDAS_WEATHER_NAMES[weatherCode] ?? null) : null;

  const observedKey = temperatureSource
    ? latestKeyWith(temperatureSource.data, temperatureSource.keys, "temp")
    : null;
  const weatherKey = weatherSource
    ? latestKeyWith(weatherSource.data, weatherSource.keys, "weather")
    : null;

  // 値が取れなかった項目は、観測所も null にする（その観測所の値は使っていないため）
  return {
    temperature,
    windDirection:
      windDirCode !== null ? (AMEDAS_DIR_TO_DEG[windDirCode] ?? null) : null,
    windSpeed,
    pressure,
    normalPressure,
    weather,
    observedAt: observedKey ? amedasKeyToIso(observedKey) : null,
    weatherObservedAt: weatherKey ? amedasKeyToIso(weatherKey) : null,
    stations: {
      temperature: temperature !== null ? (temperatureSource?.station ?? null) : null,
      wind:
        windDirCode !== null || windSpeed !== null
          ? (windSource?.station ?? null)
          : null,
      pressure:
        pressure !== null || normalPressure !== null
          ? (pressureSource?.station ?? null)
          : null,
      weather: weather !== null ? (weatherSource?.station ?? null) : null,
    },
  };
}

export async function fetchCurrentTemperature(
  latitude: number,
  longitude: number
): Promise<number | null> {
  const weather = await fetchCurrentWeather(latitude, longitude);
  return weather.temperature;
}
