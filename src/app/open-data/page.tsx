import type { Metadata } from "next";
import Link from "next/link";

const SITE_URL = "https://yamasekun.jp";
const API_EXAMPLE_PATH =
  "/api/open-data/posts/?from=2026-11-01&to=2026-11-18&municipality=青森県八戸市";

export const metadata: Metadata = {
  title: "オープンデータについて | ヤマセ君の知らせ",
  description:
    "ヤマセ君の知らせに投稿されたにおいのデータを、CC BY 4.0 のオープンデータとして公開しています。公開する内容と使い方を説明します。",
  alternates: { canonical: "/open-data/" },
};

const linkClassName =
  "text-blue-800 underline underline-offset-4 hover:decoration-2";

const API_PARAMETERS = [
  {
    name: "from / to",
    description:
      "期間。日本時間の日付を YYYY-MM-DD で指定します。省略すると今日までの 7 日間です。",
  },
  {
    name: "municipality",
    description: "市区町村。「青森県八戸市」のように都道府県から指定します。",
  },
  {
    name: "smell_type",
    description:
      "においの種類。hoya（ホヤ）、iron（鉄）、umineko（ウミネコ）、dog_food（ドッグフード）、livestock（家畜）から、カンマ区切りで複数指定できます。",
  },
  {
    name: "min_intensity / max_intensity",
    description: "においの強さの範囲（0〜3）。",
  },
  {
    name: "order",
    description: "並び順。asc（古い順）か desc（新しい順）。省略すると desc です。",
  },
  {
    name: "limit / offset",
    description:
      "1 回で返す件数（最大 1000、省略すると 100）と、読み飛ばす件数。続きは応答の pagination.next の URL で取得できます。",
  },
];

const AMEDAS_TABLE_URL =
  "https://www.jma.go.jp/bosai/amedas/const/amedastable.json";

// 応答の一番外側の項目
const RESPONSE_FIELDS = [
  {
    name: "license",
    description: "ライセンスの名前（name）と URL（url）。",
  },
  {
    name: "attribution",
    description: "使うときに表示する出典。",
  },
  {
    name: "query",
    description: "実際に使った条件。省略した条件には、既定の値が入ります。",
  },
  {
    name: "pagination",
    description:
      "total は条件に合う投稿の件数、count はこの応答に入っている件数、next は次のページの URL です。最後のページでは next が null になります。",
  },
  {
    name: "data",
    description: "投稿の一覧。1 件ごとの項目は次のとおりです。",
  },
];

// data に入る投稿 1 件ごとの項目
const RECORD_FIELDS = [
  { name: "id", description: "投稿の ID。" },
  {
    name: "posted_at",
    description: "投稿日時。UTC（協定世界時）で、ISO 8601 形式です。",
  },
  {
    name: "intensity",
    description: "においの強さ。0〜3 で、0 は「におわない」という投稿です。",
  },
  {
    name: "smell_type",
    description:
      "においの種類（hoya、iron、umineko、dog_food、livestock）。intensity が 0 の投稿では null です。",
  },
  {
    name: "smell_type_label",
    description: "においの種類の日本語名（ホヤ、鉄など）。",
  },
  {
    name: "emoji",
    description:
      "intensity が 0 の投稿で、投稿者が選んだ絵文字。それ以外の投稿では null です。",
  },
  {
    name: "latitude / longitude",
    description: "投稿場所の緯度と経度。小数第 3 位（約 100m）に丸めています。",
  },
  {
    name: "municipality",
    description: "投稿場所の都道府県と市区町村（例：青森県八戸市）。",
  },
  {
    name: "district",
    description: "投稿場所の町名・字（例：内丸一丁目）。",
  },
  {
    name: "weather",
    description: "天気（例：晴れ、雪）。アメダスが自動で観測した天気です。",
  },
  { name: "temperature", description: "気温（℃）。" },
  { name: "wind", description: "風速（m/s）。" },
  {
    name: "wind_direction",
    description:
      "風向。風が吹いてくる向きを、北を 0 として時計回りの角度（22.5° きざみ）で表します。北東の風なら 45、西の風なら 270 です。風が無い時は null です。",
  },
  { name: "pressure", description: "現地気圧（hPa）。" },
  {
    name: "normal_pressure",
    description: "海面気圧（hPa）。現地気圧を海面の高さに換算した値です。",
  },
  {
    name: "temperature_station",
    description: "temperature を取ったアメダス観測所の番号（例：31602）。",
  },
  {
    name: "wind_station",
    description: "wind と wind_direction を取ったアメダス観測所の番号。",
  },
  {
    name: "pressure_station",
    description: "pressure と normal_pressure を取ったアメダス観測所の番号。",
  },
  {
    name: "weather_station",
    description: "weather を取ったアメダス観測所の番号。",
  },
];

export default function OpenDataPage() {
  return (
    <div className="min-h-[100svh] bg-white text-slate-900">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-4 pb-16 pt-10 text-base leading-relaxed sm:px-8">
        <p>
          <Link href="/" className={linkClassName}>
            ← 地図に戻る
          </Link>
        </p>

        <header className="flex flex-col gap-3">
          <h1 className="text-2xl font-bold sm:text-3xl">オープンデータについて</h1>
          <p>
            ヤマセ君の知らせに投稿されたデータは、誰でも自由に使えるオープンデータとして公開しています。
          </p>
        </header>

        <section className="flex flex-col gap-3" aria-labelledby="published">
          <h2 id="published" className="text-xl font-bold">
            公開する内容
          </h2>
          <ul className="list-disc space-y-1 pl-6">
            <li>においの強さ（0〜3）と種類</li>
            <li>「におわない」と投稿したときに選んだ絵文字</li>
            <li>投稿日時</li>
            <li>
              おおよその投稿場所（緯度経度を約 100m 単位に丸めたもの）と、市区町村・町名
            </li>
            <li>
              投稿時点の気象データ（項目ごとに、その項目を測っている、投稿場所に一番近いアメダス観測所の値）と、値を取った観測所の番号
            </li>
          </ul>
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="not-published">
          <h2 id="not-published" className="text-xl font-bold">
            公開しない内容
          </h2>
          <ul className="list-disc space-y-1 pl-6">
            <li>自由入力欄のコメント</li>
            <li>
              投稿者のアカウントの情報など、誰が投稿したかが分かる情報。同じ人の投稿どうしを結びつける情報も含めません。
            </li>
          </ul>
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="target">
          <h2 id="target" className="text-xl font-bold">
            対象となる投稿
          </h2>
          <p>
            これまでの投稿も含め、すべての投稿が対象です。その日の投稿は
            <Link href="/mypage" className={linkClassName}>
              マイページ
            </Link>
            から削除でき、削除するとオープンデータからも消えます。反映には最大 15 分ほどかかります。
          </p>
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="license">
          <h2 id="license" className="text-xl font-bold">
            利用条件
          </h2>
          <p>
            <a
              href="https://creativecommons.org/licenses/by/4.0/deed.ja"
              className={linkClassName}
            >
              クリエイティブ・コモンズ 表示 4.0 国際（CC BY 4.0）
            </a>
            で公開しています。商用利用も含めて自由に使えます。使うときは、次のように出典を表示してください。
          </p>
          <p className="rounded-lg border border-slate-500 bg-slate-100 px-4 py-3 font-medium">
            出典：ヤマセ君の知らせ（{SITE_URL}）
          </p>
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="api">
          <h2 id="api" className="text-xl font-bold">
            データの取得方法
          </h2>
          <p>
            次の URL に条件を付けてアクセスすると、JSON 形式でデータを取得できます。登録や API キーは不要です。
          </p>
          <p className="break-all rounded-lg border border-slate-500 bg-slate-100 px-4 py-3 font-mono">
            <a href={API_EXAMPLE_PATH} className={linkClassName}>
              {SITE_URL}
              {API_EXAMPLE_PATH}
            </a>
          </p>
          <h3 className="mt-2 text-lg font-bold">指定できる条件</h3>
          <dl className="flex flex-col gap-3">
            {API_PARAMETERS.map((parameter) => (
              <div key={parameter.name}>
                <dt className="font-mono font-bold">{parameter.name}</dt>
                <dd className="pl-4">{parameter.description}</dd>
              </div>
            ))}
          </dl>
          <p>
            条件はすべて省略できます。不正な値を指定すると、理由を書いたエラーを返します。
          </p>

          <h3 className="mt-2 text-lg font-bold">応答の項目</h3>
          <dl className="flex flex-col gap-3">
            {RESPONSE_FIELDS.map((field) => (
              <div key={field.name}>
                <dt className="font-mono font-bold">{field.name}</dt>
                <dd className="pl-4">{field.description}</dd>
              </div>
            ))}
          </dl>

          <h4 className="mt-2 font-bold">data に入る投稿の項目</h4>
          <dl className="flex flex-col gap-3">
            {RECORD_FIELDS.map((field) => (
              <div key={field.name}>
                <dt className="font-mono font-bold">{field.name}</dt>
                <dd className="pl-4">{field.description}</dd>
              </div>
            ))}
          </dl>
          <p>
            weather から normal_pressure までの気象データは、投稿した時点のアメダスの観測値です。取得できなかった項目は null になります。
          </p>
          <p>
            アメダスは観測所によって測っている項目が違うため、項目ごとに、その項目を測っている観測所のうち投稿場所に一番近いものから値を取っています。観測所の番号から、気象庁の
            <a href={AMEDAS_TABLE_URL} className={linkClassName}>
              アメダス観測所の一覧（JSON）
            </a>
            で観測所名と位置を調べられます。
          </p>
          <p>
            観測所の番号は、この項目を追加する前の投稿では null です。その頃は、すべての項目を投稿場所に一番近い観測所から取っていたため、その観測所が測っていない項目は null になっています。
          </p>
        </section>
      </main>
    </div>
  );
}
