export const nasaMoonLesson = {
  videoId: "vUQAc0RYjzc",
  title: "How NASA Unlocks the Moon’s Mysteries",
  publisher: "NASA Goddard Space Flight Center",
  sourceUrl: "https://science.nasa.gov/svs/how-nasa-unlocks-the-moons-mysteries/",
  captionsUrl: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a014300/a014383/LRODiscoveries_CAPTIONS-en_US.vtt",
  captionsSrtUrl: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a014300/a014383/LRODiscoveries_CAPTIONS-en_US.srt",
};

export const publisherLessons = [
  nasaMoonLesson,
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
  if (videoId !== nasaMoonLesson.videoId) return undefined;
  return {
    sourceUrl: nasaMoonLesson.sourceUrl,
    title: nasaMoonLesson.title,
    mediaUrl: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a014300/a014383/14383_LunarDiscoveriesLRO_YouTubeHD.webm",
  };
}

export function findPublisherLesson(videoId: string) {
  return publisherLessons.find((lesson) => lesson.videoId === videoId);
}
