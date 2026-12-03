import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatForecast,
  formatBusArrivals,
  haversineMetres,
  formatPlaces,
  executeTool,
  CT_HUB_2,
} from "../src/tools.js";

test("formatForecast picks the requested area", () => {
  const payload = {
    data: {
      items: [
        {
          valid_period: { text: "12 pm to 2 pm" },
          forecasts: [
            { area: "Geylang", forecast: "Fair" },
            { area: "Kallang", forecast: "Light Rain" },
          ],
        },
      ],
    },
  };

  assert.deepEqual(formatForecast(payload, "Kallang"), {
    area: "Kallang",
    forecast: "Light Rain",
    valid_period: "12 pm to 2 pm",
  });
});

test("formatBusArrivals converts durations to whole minutes", () => {
  const payload = {
    services: [
      {
        no: "13",
        next: { duration_ms: 100_798 },
        subsequent: { duration_ms: 1_210_000 },
      },
      { no: "107M", next: { duration_ms: 30_000 }, subsequent: null },
    ],
  };

  assert.deepEqual(formatBusArrivals(payload, "07371"), {
    stop_code: "07371",
    services: [
      { service: "13", next_min: 2, subsequent_min: 20 },
      { service: "107M", next_min: 1, subsequent_min: null },
    ],
  });
});

test("haversineMetres measures CT Hub 2 to Lavender MRT at under 600 m", () => {
  const ctHub2 = { latitude: 1.3115, longitude: 103.8615 };
  const lavenderMrt = { latitude: 1.3073, longitude: 103.8631 };
  const distance = haversineMetres(ctHub2, lavenderMrt);
  assert.ok(distance > 400 && distance < 550, `got ${distance}`);
});

test("formatPlaces reports distance from the origin and open_now", () => {
  const ctHub2 = { latitude: 1.3115, longitude: 103.8615 };
  const places = [
    {
      displayName: { text: "Near Place" },
      rating: 4.5,
      location: { latitude: 1.3073, longitude: 103.8631 },
      currentOpeningHours: { openNow: true },
    },
    {
      displayName: { text: "Closed Place" },
      location: { latitude: 1.3115, longitude: 103.8615 },
      currentOpeningHours: { openNow: false },
    },
    { location: { latitude: 1.3115, longitude: 103.8615 } },
  ];

  const result = formatPlaces(places, ctHub2);
  assert.equal(result[0].name, "Near Place");
  assert.equal(result[0].rating, 4.5);
  assert.ok(result[0].distance_m > 400 && result[0].distance_m < 550);
  assert.equal(result[0].open_now, true);
  assert.equal(result[1].open_now, false);
  assert.equal(result[1].distance_m, 0);
  assert.equal(result[2].open_now, null);
});

test("executeTool find_lunch_places searches around CT Hub 2", async () => {
  const realFetch = globalThis.fetch;
  let sent;
  globalThis.fetch = async (url, init) => {
    sent = JSON.parse(init.body);
    return new Response(JSON.stringify({ places: [] }));
  };
  try {
    await executeTool("find_lunch_places", { query: "laksa" }, { GOOGLE_PLACES_API_KEY: "k" });
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.deepEqual(sent.locationBias.circle.center, CT_HUB_2);
});

test("executeTool find_lunch_places errors clearly without a Places key", async () => {
  const out = JSON.parse(await executeTool("find_lunch_places", { query: "laksa" }, {}));
  assert.match(out.error, /GOOGLE_PLACES_API_KEY/);
});
