"use client";

export const dynamic = "force-dynamic";

import dynamicImport from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "next-auth";
import { getSession } from "next-auth/react";

import {
  fetchCurrentWeather,
  fetchHachinoheForecast,
  formatObservedTime,
  type CurrentWeather,
  type HachinoheForecast,
} from "@/lib/weather";
import Header from "@/components/Header";
import IosPwaGuideBanner from "@/components/IosPwaGuideBanner";
import WindParticles from "@/components/WindParticles";
import FloatingPostButton from "@/components/FloatingPostButton";
import PostDetailSheet from "@/components/PostDetailSheet";
import WeatherCircle from "@/components/WeatherCircle";
import WindArrow, { degreesToCompass } from "@/components/WindArrow";
import RefreshButton from "@/components/RefreshButton";
import type { MapPost, MapPostGroup } from "@/components/OpenStreetMap";
import AverageIntensityIndicator from "@/components/AverageIntensityIndicator";

const OpenStreetMap = dynamicImport(
  () => import("@/components/OpenStreetMap"),
  {
    ssr: false,
  },
);

type TodayForecast = HachinoheForecast;

const DOMAIN_NOTICE_DISMISSED_KEY = "domain_notice_dismissed_v1";

// AMeDAS自動観測天気（weather値）に対応する絵文字
const AMEDAS_WEATHER_EMOJI: Record<string, string> = {
  晴れ: "☀️",
  くもり: "☁️",
  煙霧: "🌫️",
  霧: "🌫️",
  降水: "🌧️",
  霧雨: "🌦️",
  着氷性の霧雨: "🌧️",
  雨: "🌧️",
  着氷性の雨: "🌧️",
  みぞれ: "🌨️",
  雪: "❄️",
  凍雨: "🌨️",
  霧雪: "🌨️",
  しゅう雨: "🌦️",
  しゅう雪: "🌨️",
  ひょう: "🧊",
  雷: "⛈️",
};

// 天気文字列を絵文字に変換。
// AMeDASのweather値は完全一致、気象庁の予報文（例: くもり　所により　雪）は部分一致で判定。
const weatherToEmoji = (weather: string): string => {
  const exact = AMEDAS_WEATHER_EMOJI[weather];
  if (exact) return exact;

  const has = (...keys: string[]) => keys.some((k) => weather.includes(k));

  // 荒天・特殊現象を優先
  if (has("雷")) return "⛈️";
  if (has("ひょう", "雹")) return "🧊";
  if (has("みぞれ")) return "🌨️";
  if (has("雪")) return has("晴") ? "🌨️" : "❄️";
  if (has("霧雨")) return "🌦️";
  if (has("霧", "もや", "煙霧")) return "🌫️";

  // 雨（晴との組み合わせで通り雨・一時雨を表現）
  if (has("大雨", "豪雨", "暴風雨")) return "🌧️";
  if (has("雨", "降水")) return has("晴") ? "🌦️" : "🌧️";

  // 晴れ・曇りの組み合わせ
  if (has("晴") && has("曇", "くもり")) return "⛅";
  if (has("曇", "くもり")) return "☁️";
  if (has("快晴", "晴")) return "☀️";

  return "⛅";
};

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [authStatus, setAuthStatus] = useState<
    "loading" | "authenticated" | "unauthenticated"
  >("loading");
  // 予報は補助。表示の主は現在の観測値（アメダス）で、予報が取れなくても表示は止めない
  const [forecast, setForecast] = useState<TodayForecast | null>(null);

  useEffect(() => {
    let isMounted = true;

    const loadForecast = async () => {
      try {
        const data = await fetchHachinoheForecast();
        if (!isMounted) return;
        setForecast(data);
      } catch (err) {
        console.error("Failed to fetch forecast", err);
      }
    };

    loadForecast();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadSession = async () => {
      try {
        const sessionData = await getSession();
        if (!isMounted) return;

        if (sessionData) {
          setSession(sessionData);
          setAuthStatus("authenticated");
        } else {
          setSession(null);
          setAuthStatus("unauthenticated");
        }
      } catch (error) {
        if (!isMounted) return;
        console.error("[auth] Failed to load session", error);
        setSession(null);
        setAuthStatus("unauthenticated");
      }
    };

    void loadSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const [currentTemp, setCurrentTemp] = useState<number | null>(null);
  const [currentWindDir, setCurrentWindDir] = useState<number | null>(null);
  const [currentWindSpeed, setCurrentWindSpeed] = useState<number | null>(null);
  const [currentWeather, setCurrentWeather] = useState<string | null>(null);
  const [observedAt, setObservedAt] = useState<string | null>(null);
  const [weatherObservedAt, setWeatherObservedAt] = useState<string | null>(
    null,
  );
  const [isLoadingTemp, setIsLoadingTemp] = useState(true);
  // 風のエフェクトは自動では動かさず、利用者がボタンで付けた時だけ表示する
  const [isWindEffectOn, setIsWindEffectOn] = useState(false);

  const applyCurrentWeather = useCallback((weather: CurrentWeather) => {
    setCurrentTemp(weather.temperature);
    setCurrentWindDir(weather.windDirection);
    setCurrentWindSpeed(weather.windSpeed);
    setCurrentWeather(weather.weather);
    setObservedAt(weather.observedAt);
    setWeatherObservedAt(weather.weatherObservedAt);
  }, []);
  const [tempError, setTempError] = useState<string | null>(null);

  useEffect(() => {
    const loadCurrentWeather = async () => {
      try {
        const weather = await fetchCurrentWeather(40.5086, 141.482);
        applyCurrentWeather(weather);
      } catch (err) {
        setTempError(
          err instanceof Error ? err.message : "気温の取得に失敗しました。",
        );
      } finally {
        setIsLoadingTemp(false);
      }
    };

    void loadCurrentWeather();
  }, [applyCurrentWeather]);

  const weatherCard = useMemo(() => {
    if (isLoadingTemp) {
      return {
        weather: "⛅",
        temperatureLabel: "--",
        temperatureTooltip: "気温を取得中...",
        tooltip: "天気情報を取得中...",
      } as const;
    }

    // 天気は現在の観測値を優先し、観測が無い時だけ予報で補う
    const forecastWeather = forecast?.weather ?? null;
    const shownWeather = currentWeather ?? forecastWeather;
    // 天気は1時間ごとの観測なので、気温・風と時刻が違う時は観測時刻を添える
    const weatherTimeNote =
      weatherObservedAt && weatherObservedAt !== observedAt
        ? `（${formatObservedTime(weatherObservedAt)}観測）`
        : "";
    const weatherLine = currentWeather
      ? `現在の天気: ${currentWeather}${weatherTimeNote}`
      : forecastWeather
        ? `天気（予報）: ${forecastWeather}`
        : tempError
          ? `エラー: ${tempError}`
          : "天気情報が利用できません。";
    const forecastWindLine = forecast?.wind
      ? `\n風の予報: ${forecast.wind}`
      : "";

    return {
      weather: shownWeather ? weatherToEmoji(shownWeather) : "⚠️",
      temperatureLabel:
        currentTemp !== null
          ? `${currentTemp.toFixed(1)}℃`
          : (tempError ?? "--"),
      temperatureTooltip:
        currentTemp !== null
          ? `現在気温: ${currentTemp.toFixed(1)}℃`
          : (tempError ?? "気温の取得に失敗しました。"),
      tooltip: `${weatherLine}${forecastWindLine}`,
    } as const;
  }, [
    forecast,
    currentTemp,
    currentWeather,
    observedAt,
    weatherObservedAt,
    isLoadingTemp,
    tempError,
  ]);

  const [posts, setPosts] = useState<MapPost[]>([]);
  const [isLoadingPosts, setIsLoadingPosts] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<MapPostGroup | null>(null);
  const [indicatorRefreshToken, setIndicatorRefreshToken] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showDomainNotice, setShowDomainNotice] = useState(false);
  const [followUserRequestToken, setFollowUserRequestToken] = useState(0);
  const [hasGeolocationFix, setHasGeolocationFix] = useState(false);

  useEffect(() => {
    const dismissed = localStorage.getItem(DOMAIN_NOTICE_DISMISSED_KEY);
    setShowDomainNotice(dismissed !== "1");
  }, []);

  const fetchPosts = useCallback(async () => {
    setIsLoadingPosts(true);
    setPostError(null);
    try {
      const response = await fetch("/api/posts", {
        method: "GET",
        cache: "no-store",
      });

      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error ?? "投稿の取得に失敗しました。");
      }

      const data = (await response.json()) as { posts: MapPost[] };
      setPosts(data.posts ?? []);
      setIndicatorRefreshToken((prev) => prev + 1);
    } catch (error) {
      console.error("Failed to fetch posts", error);
      setPostError(
        error instanceof Error ? error.message : "投稿の取得に失敗しました。",
      );
    } finally {
      setIsLoadingPosts(false);
    }
  }, []);

  useEffect(() => {
    void fetchPosts();
  }, [fetchPosts]);

  const refreshAllData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      // 予報を更新（失敗しても現在の天気と投稿の更新は続ける）
      try {
        setForecast(await fetchHachinoheForecast());
      } catch (err) {
        console.error("Failed to refresh forecast", err);
      }

      // 現在の天気・気温・風を更新
      try {
        const weather = await fetchCurrentWeather(40.5086, 141.482);
        applyCurrentWeather(weather);
        setTempError(null);
      } catch (err) {
        setTempError(
          err instanceof Error ? err.message : "気温の取得に失敗しました。",
        );
      }

      // 投稿データを更新
      await fetchPosts();
    } catch (err) {
      console.error("Failed to refresh data", err);
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchPosts, applyCurrentWeather]);

  return (
    <div className="font-sans relative min-h-[100svh] w-screen overflow-hidden">
      <div className="absolute inset-0">
        <OpenStreetMap
          posts={posts}
          onMarkerSelect={setSelectedGroup}
          followUserRequestToken={followUserRequestToken}
          onGeolocationFixChange={setHasGeolocationFix}
        />
      </div>
      {isWindEffectOn && (
        <WindParticles degrees={currentWindDir} speed={currentWindSpeed} />
      )}
      <Header session={session} status={authStatus} />

      <IosPwaGuideBanner />
      <aside className="pointer-events-none absolute left-6 top-48 z-[1000] flex flex-col gap-4">
        <WeatherCircle
          icon={weatherCard.weather}
          label="天気"
          tooltip={weatherCard.tooltip}
        />
        <WeatherCircle
          icon={weatherCard.temperatureLabel}
          label="気温"
          tooltip={weatherCard.temperatureTooltip}
        />
        <WeatherCircle
          icon={
            <span className="flex flex-col items-center justify-center leading-none">
              <WindArrow degrees={currentWindDir} size={22} />
              {currentWindSpeed !== null && (
                <span className="mt-0.5 text-[9px] font-medium text-white/90">
                  {currentWindSpeed.toFixed(1)}m/s
                </span>
              )}
            </span>
          }
          label="風"
          tooltip={
            currentWindDir !== null
              ? `風向: ${degreesToCompass(currentWindDir)}（${Math.round(currentWindDir)}°）${currentWindSpeed !== null ? `\n風速: ${currentWindSpeed.toFixed(1)}m/s` : ""}${forecast?.wind ? `\n予報: ${forecast.wind}` : ""}`
              : (forecast?.wind ?? weatherCard.tooltip)
          }
        />
        {observedAt && (
          <p className="w-16 rounded-full bg-black/70 py-1 text-center text-[10px] font-medium text-white shadow-lg backdrop-blur">
            {formatObservedTime(observedAt)}現在
          </p>
        )}
      </aside>
      <div className="pointer-events-auto absolute right-6 top-48 z-[1000] flex flex-col gap-2">
        {hasGeolocationFix && (
          <button
            type="button"
            onClick={() => {
              setFollowUserRequestToken((prev) => prev + 1);
            }}
            className="rounded-full bg-white/90 backdrop-blur-sm border border-gray-200 p-3 shadow-lg hover:shadow-xl transition-all duration-200 active:scale-95 transform"
            aria-label="現在地に戻る"
            title="現在地に戻る"
          >
            <svg
              className="w-5 h-5 text-gray-700"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
          </button>
        )}
        <button
          type="button"
          onClick={() => setIsWindEffectOn((prev) => !prev)}
          aria-pressed={isWindEffectOn}
          aria-label="風の動きを表示"
          title={isWindEffectOn ? "風の動きを止める" : "風の動きを表示"}
          className={`rounded-full border p-3 shadow-lg backdrop-blur-sm transition-all duration-200 hover:shadow-xl active:scale-95 transform ${
            isWindEffectOn
              ? "border-blue-700 bg-blue-700 text-white"
              : "border-gray-200 bg-white/90 text-gray-700"
          }`}
        >
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 8h10a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7"
            />
          </svg>
        </button>
        <RefreshButton onRefresh={refreshAllData} isLoading={isRefreshing} />
      </div>
      <div className="w-full pointer-events-auto absolute bottom-8 left-0 z-[4000] px-4">
        <FloatingPostButton
          onSubmitted={fetchPosts}
          isLoading={isLoadingPosts}
          error={postError}
          session={session}
          status={authStatus}
        />
      </div>
      <AverageIntensityIndicator
        refreshToken={indicatorRefreshToken}
        className="absolute bottom-4 right-0 z-[1000]"
      />
      <PostDetailSheet
        group={selectedGroup}
        onClose={() => setSelectedGroup(null)}
      />
    </div>
  );
}
