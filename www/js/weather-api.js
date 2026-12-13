/* ============================================================
   weather-api.js — Open-Meteo (без API-ключа)
   @farmideveloper · Ambient Dashboard
   ============================================================ */
(function () {
  'use strict';

  const WMO = {
    0:  { desc: 'Ясно',                icon: '☀️',  scene: 'sun' },
    1:  { desc: 'Преимущественно ясно', icon: '🌤️', scene: 'sun' },
    2:  { desc: 'Переменная облачность', icon: '⛅', scene: 'cloudy' },
    3:  { desc: 'Пасмурно',            icon: '☁️',  scene: 'cloudy' },
    45: { desc: 'Туман',               icon: '🌫️', scene: 'cloudy' },
    48: { desc: 'Иней, туман',         icon: '🌫️', scene: 'cloudy' },
    51: { desc: 'Морось',              icon: '🌦️', scene: 'rain' },
    53: { desc: 'Морось',              icon: '🌦️', scene: 'rain' },
    55: { desc: 'Сильная морось',      icon: '🌧️', scene: 'rain' },
    56: { desc: 'Ледяная морось',      icon: '🌧️', scene: 'rain' },
    57: { desc: 'Ледяная морось',      icon: '🌧️', scene: 'rain' },
    61: { desc: 'Небольшой дождь',     icon: '🌦️', scene: 'rain' },
    63: { desc: 'Дождь',               icon: '🌧️', scene: 'rain' },
    65: { desc: 'Сильный дождь',       icon: '🌧️', scene: 'rain' },
    66: { desc: 'Ледяной дождь',       icon: '🌧️', scene: 'rain' },
    67: { desc: 'Сильный ледяной дождь', icon: '🌧️', scene: 'rain' },
    71: { desc: 'Небольшой снег',      icon: '🌨️', scene: 'snow' },
    73: { desc: 'Снег',                icon: '❄️',  scene: 'snow' },
    75: { desc: 'Сильный снег',        icon: '❄️',  scene: 'snow' },
    77: { desc: 'Снежные зёрна',       icon: '🌨️', scene: 'snow' },
    80: { desc: 'Ливень',              icon: '🌦️', scene: 'rain' },
    81: { desc: 'Ливень',              icon: '🌧️', scene: 'rain' },
    82: { desc: 'Сильный ливень',      icon: '🌧️', scene: 'rain' },
    85: { desc: 'Снегопад',            icon: '🌨️', scene: 'snow' },
    86: { desc: 'Сильный снегопад',    icon: '❄️',  scene: 'snow' },
    95: { desc: 'Гроза',               icon: '⛈️',  scene: 'rain' },
    96: { desc: 'Гроза с градом',      icon: '⛈️',  scene: 'rain' },
    99: { desc: 'Сильная гроза с градом', icon: '⛈️', scene: 'rain' },
  };

  let current = null;

  function interpretCode(code) {
    return WMO[code] || { desc: 'Неизвестно', icon: '🌡️', scene: 'sun' };
  }

  async function searchCity(query) {
    if (!query || query.trim().length < 2) return [];
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.trim())}&count=6&language=ru&format=json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Ошибка поиска города');
    const data = await res.json();
    return (data.results || []).map(r => ({
      id: r.id,
      name: r.name,
      country: r.country || '',
      admin1: r.admin1 || '',
      latitude: r.latitude,
      longitude: r.longitude,
      timezone: r.timezone || 'auto',
    }));
  }

  async function fetchWeather(lat, lon) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}`
      + `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m`
      + `&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Ошибка загрузки погоды');
    const data = await res.json();
    const c = data.current;
    const info = interpretCode(c.weather_code);

    current = {
      temperature: Math.round(c.temperature_2m),
      apparent: Math.round(c.apparent_temperature),
      humidity: c.relative_humidity_2m,
      wind: Math.round(c.wind_speed_10m),
      code: c.weather_code,
      desc: info.desc,
      icon: info.icon,
      scene: info.scene,
      lat, lon,
    };
    return current;
  }

  async function reverseGeocode(lat, lon) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${lat},${lon}&count=1&language=ru&format=json`;
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      if (data.results && data.results[0]) {
        return {
          name: data.results[0].name,
          country: data.results[0].country || '',
          latitude: lat,
          longitude: lon,
        };
      }
    } catch (_) { /* ignore */ }
    return null;
  }

  window.WeatherAPI = {
    searchCity,
    fetchWeather,
    reverseGeocode,
    interpretCode,
    getCurrent: () => current,
  };

})();
