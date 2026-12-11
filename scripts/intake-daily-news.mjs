import { readFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const feedUrl = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson";
const rightsPolicy = "https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits";
const [, , destination = "daily-news-intake/review-queue.json", fixture] = process.argv;

const feed = fixture
  ? JSON.parse(await readFile(fixture, "utf8"))
  : await fetch(feedUrl, { signal: AbortSignal.timeout(15000), redirect: "error" }).then((response) => {
    if (!response.ok) throw new Error(`USGS feed returned HTTP ${response.status}`);
    return response.json();
  });

const collectedAt = fixture ? new Date(feed?.metadata?.generated) : new Date();
if (feed?.type !== "FeatureCollection" || !Array.isArray(feed.features) || !Number.isFinite(collectedAt.getTime())) {
  throw new Error("Invalid USGS GeoJSON feed");
}
const maxAge = 24 * 60 * 60 * 1000;
const seen = new Set();
const drafts = [];

for (const feature of feed.features) {
  const { id, properties } = feature ?? {};
  const { mag, time, type } = properties ?? {};
  const now = collectedAt.getTime();
  if (type !== "earthquake" || typeof id !== "string" || !/^[a-z0-9]{4,32}$/i.test(id) ||
      !Number.isFinite(mag) || mag < 4.5 || mag > 10 || !Number.isSafeInteger(time) ||
      time < now - maxAge || time > now || seen.has(id)) continue;

  seen.add(id);
  const sourceUrl = `https://earthquake.usgs.gov/earthquakes/eventpage/${id}/executive`;
  const eventDate = new Date(time).toISOString().slice(0, 10);
  const viMagnitude = String(mag).replace(".", ",");
  drafts.push({
    id: `usgs-${id}`,
    headline: `Reading a magnitude ${mag} earthquake report`,
    subject: "Science",
    eventDate,
    updatedAt: collectedAt.toISOString().slice(0, 10),
    sourceName: "U.S. Geological Survey",
    sourceUrl,
    rightsNote: `Original learning material based on USGS event data. Verify attribution and source facts before review approval. ${rightsPolicy}`,
    rights: {
      sourceUrl,
      license: "U.S. public domain for USGS-produced data",
      attributionRequired: true,
      attributionText: "Earthquake data courtesy of the U.S. Geological Survey.",
      adaptationAllowed: true,
      redistributionAllowed: true,
    },
    status: "pending_review",
    version: 1,
    englishByLevel: {
      A2: `The U.S. Geological Survey recorded an earthquake on ${eventDate} (UTC). It reported a magnitude of ${mag}.`,
      B1: `The U.S. Geological Survey lists an earthquake on ${eventDate} (UTC) with a magnitude of ${mag}. A magnitude describes the size of the earthquake. Shaking can vary from one location to another.`,
    },
    vietnameseExplanation: `USGS ghi nhận một trận động đất vào ngày ${eventDate} theo giờ UTC với độ lớn ${viMagnitude}. Độ lớn mô tả quy mô của trận động đất, còn cường độ rung lắc có thể thay đổi theo địa điểm.`,
    context: "The source lists a single event. Its reported magnitude may be revised as measurements are updated.",
    vocabulary: [{ term: "magnitude", meaning: "độ lớn" }, { term: "record", meaning: "ghi nhận" }],
    grammar: ["Use the simple past recorded or reported for a completed action at a known time."],
    quiz: [
      { domain: "language", question: "What is the past tense of record? / Dạng quá khứ của record là gì?", answer: "recorded" },
      { domain: "subject", question: "What magnitude did the source report? / Nguồn ghi nhận độ lớn bao nhiêu?", answer: String(mag) },
    ],
    whyItMatters: "Earthquake reports contain numbers and dates that readers can practice interpreting in English.",
  });
}

drafts.sort((first, second) => first.id.localeCompare(second.id));
const output = resolve(destination);
await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify({ source: feedUrl, collectedAt: collectedAt.toISOString(), drafts }, null, 2) + "\n", "utf8");
console.log(`Prepared ${drafts.length} Daily News drafts for review.`);
