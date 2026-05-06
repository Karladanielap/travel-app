export function getWeatherSnapshot(destination) {
  const normalized = (destination || "Unknown").toLowerCase();
  const rainChance = normalized.includes("london") ? 0.7 : 0.3;
  const minTempC = normalized.includes("alaska") ? 3 : 16;
  const maxTempC = normalized.includes("dubai") ? 38 : 26;

  return {
    destination,
    rainChance,
    minTempC,
    maxTempC,
    summary: rainChance > 0.6 ? "Likely rain" : "Mostly clear"
  };
}

export function buildPackingAlerts(weather) {
  const alerts = [];
  if (weather.rainChance > 0.6) alerts.push("Rain expected: add umbrella or rain jacket.");
  if (weather.minTempC < 10) alerts.push("Cold conditions: add a warm layer/jacket.");
  if (weather.maxTempC > 32) alerts.push("Hot weather: bring hydration and sun protection.");
  return alerts;
}
