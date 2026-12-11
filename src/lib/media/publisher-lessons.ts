export const nasaMoonLesson = {
  videoId: "vUQAc0RYjzc",
  title: "How NASA Unlocks the Moon’s Mysteries",
  publisher: "NASA Goddard Space Flight Center",
  sourceUrl: "https://svs.gsfc.nasa.gov/14383/",
  captionsUrl: "https://svs.gsfc.nasa.gov/vis/a010000/a014300/a014383/LRODiscoveries_CAPTIONS.en_US.vtt",
};

export const publisherLessons = [
  nasaMoonLesson,
  {
    videoId: "eigL8om7ulM",
    title: "Roadmap to the Moon: LRO to Artemis",
    publisher: "NASA Goddard Space Flight Center",
    sourceUrl: "https://svs.gsfc.nasa.gov/14595/",
    captionsUrl: "https://svs.gsfc.nasa.gov/vis/a010000/a014500/a014595/14595_RoadmaptoTheMoon_Captions.en_US.vtt",
  },
  {
    videoId: "ncd11lvOhZo",
    title: "How Astronauts Will Observe the Moon with Artemis II",
    publisher: "NASA Goddard Space Flight Center",
    sourceUrl: "https://svs.gsfc.nasa.gov/14952/",
    captionsUrl: "https://svs.gsfc.nasa.gov/vis/a010000/a014900/a014952/MARIE_HENDERSON_YT_CAPTION.en_US.vtt",
  },
];

export function findPublisherLesson(videoId: string) {
  return publisherLessons.find((lesson) => lesson.videoId === videoId);
}
