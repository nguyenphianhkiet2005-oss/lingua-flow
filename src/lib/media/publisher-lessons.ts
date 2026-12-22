export const nasaMoonLesson = {
  videoId: "vUQAc0RYjzc",
  title: "How NASA Unlocks the Moon’s Mysteries",
  publisher: "NASA Goddard Space Flight Center",
  sourceUrl: "https://science.nasa.gov/svs/how-nasa-unlocks-the-moons-mysteries/",
  captionsUrl: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a014300/a014383/LRODiscoveries_CAPTIONS-en_US.vtt",
  captionsSrtUrl: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a014300/a014383/LRODiscoveries_CAPTIONS-en_US.srt",
};

const osirisInterviewPage = "https://science.nasa.gov/svs/osiris-rex-social-media-interviews/";
const osirisInterviewAssets = "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a013200/a013207/";

// Two separate NASA/GSFC scientist interviews on the same publisher page.
// A shared article URL requires an explicit choice of the exact video ID.
export const nasaBennuFirstSight = {
  videoId: "EI9vWvtl9lA",
  title: "OSIRIS-REx: Amy Simon on First Seeing Bennu",
  publisher: "NASA Goddard Space Flight Center",
  sourceUrl: osirisInterviewPage,
  captionsUrl: osirisInterviewAssets + "amy_first_sight-en_US.vtt",
  captionsSrtUrl: osirisInterviewAssets + "amy_first_sight-en_US.srt",
};
export const nasaBennuSpectrometers = {
  videoId: "HOWy7EY4sHs",
  title: "OSIRIS-REx: Amy Simon on Two Spectrometers",
  publisher: "NASA Goddard Space Flight Center",
  sourceUrl: osirisInterviewPage,
  captionsUrl: osirisInterviewAssets + "amy_two_spectrometers-en_US.vtt",
  captionsSrtUrl: osirisInterviewAssets + "amy_two_spectrometers-en_US.srt",
};

export const publisherLessons = [
  nasaMoonLesson,
  nasaBennuFirstSight,
  nasaBennuSpectrometers,
  {
    videoId: "eigL8om7ulM",
    title: "Roadmap to the Moon: LRO to Artemis",
    publisher: "NASA Goddard Space Flight Center",
    sourceUrl: "https://science.nasa.gov/svs/roadmap-to-the-moon-lro-to-artemis/",
    captionsUrl: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a014500/a014595/14595_RoadmaptoTheMoon_Captions-en_US.vtt",
    captionsSrtUrl: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a014500/a014595/14595_RoadmaptoTheMoon_Captions-en_US.srt",
  },
  {
    videoId: "ncd11lvOhZo",
    title: "How Astronauts Will Observe the Moon with Artemis II",
    publisher: "NASA Goddard Space Flight Center",
    sourceUrl: "https://science.nasa.gov/svs/how-astronauts-will-observe-the-moon-with-artemis-ii/",
    captionsUrl: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a014900/a014952/MARIE_HENDERSON_YT_CAPTION-en_US.vtt",
    captionsSrtUrl: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a014900/a014952/MARIE_HENDERSON_YT_CAPTION-en_US.srt",
  },
];

// Only the specific publisher-hosted edition listed alongside the matching
// YouTube video and timed captions on its official page. Never proxy user URLs.
export function findPublisherPlayback(videoId: string) {
  const approved = [
    { lesson: nasaMoonLesson, mediaUrl: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a014300/a014383/14383_LunarDiscoveriesLRO_YouTubeHD.webm" },
    { lesson: nasaBennuFirstSight, mediaUrl: osirisInterviewAssets + "13207_Amy_Simon_First_Sights.webm" },
    { lesson: nasaBennuSpectrometers, mediaUrl: osirisInterviewAssets + "13207_Amy_Simon_Spectrometers.webm" },
  ].find(entry => entry.lesson.videoId === videoId);
  if (!approved) return undefined;
  return { sourceUrl: approved.lesson.sourceUrl, title: approved.lesson.title, mediaUrl: approved.mediaUrl };
}

export function findPublisherLesson(videoId: string) {
  return publisherLessons.find((lesson) => lesson.videoId === videoId);
}

/** Recognize only reviewed publisher article URLs, never fetch a pasted URL. */
export function findPublisherPageLessons(value: string) {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password || url.port) return [];
    const path = url.pathname.replace(/\/$/, "");
    return publisherLessons.filter(lesson => {
      const approved = new URL(lesson.sourceUrl);
      return url.origin === approved.origin && path === approved.pathname.replace(/\/$/, "");
    });
  } catch {
    return [];
  }
}
