import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const file = new URL("../LinguaFlow/Resources/YouTubePlayer.html", import.meta.url);
const html = fs.readFileSync(file, "utf8");
assert.match(html, /https:\/\/www\.youtube\.com\/iframe_api/);
assert.match(html, /strict-origin-when-cross-origin/);
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replaceAll("__VIDEO_ID__", "M7lc1UVf-VE")
  .replaceAll("__ORIGIN__", "https://org.linguaflow.candidate")
  .replaceAll("__START__", "9");
const events = [], calls = [];
let config, changed = false;
const player = {
  getVideoUrl: () => "https://www.youtube.com/watch?v=" + (changed ? "aaaaaaaaaaa" : "M7lc1UVf-VE"),
  getCurrentTime: () => 10.25,
  getDuration: () => 60,
  getPlayerState: () => 1,
  seekTo: (...args) => calls.push(["seek", ...args]),
  pauseVideo: () => calls.push(["pause"]),
  playVideo: () => calls.push(["play"]),
  getAvailablePlaybackRates: () => [1, 1.25],
  setPlaybackRate: (...args) => calls.push(["rate", ...args]),
};
let timer, timeout;
let timeoutCleared = false;
const window = {webkit:{messageHandlers:{studyPlayer:{postMessage: x => events.push({...x})}}}, addEventListener(){}};
const context = vm.createContext({window, URL, YT:{Player: function(_, args){config = args; return player;}}, setInterval: callback => {timer=callback;return 1;}, clearInterval(){}, setTimeout: callback => {timeout=callback; return 2;}, clearTimeout: id => {assert.equal(id,2); timeoutCleared=true;}});
vm.runInContext(script, context);
timeout();
assert.equal(events.at(-1).event, "loadingTimeout");
context.onYouTubeIframeAPIReady();
assert.equal(config.playerVars.autoplay, 0);
assert.equal(config.playerVars.controls, 1);
assert.equal(config.playerVars.playsinline, 1);
assert.equal(config.playerVars.origin, "https://org.linguaflow.candidate");
assert.equal(config.playerVars.start, 9);
config.events.onReady();
assert.equal(timeoutCleared,true);
assert.equal(events.at(-1).event,"ready");
timer();
assert.deepEqual(events.at(-1), {event:"time",time:10.25,duration:60,state:1,videoID:"M7lc1UVf-VE"});
context.studySeek(12);
context.studyRate(1.25);
context.studyRate(0.75);
context.studySeek(-1);
assert.deepEqual(calls, [["seek",12,true],["rate",1.25]]);
context.studyHold(10.02);
assert.deepEqual(calls.slice(2), [["pause"],["seek",10.02,true],["pause"]]);
context.studyRepeat(10);
assert.deepEqual(calls.slice(5), [["seek",10,true],["play"]]);
for (const invalid of [-1, NaN, Infinity, 86401]) {
  context.studyHold(invalid);
  context.studyRepeat(invalid);
}
assert.equal(calls.length, 7);
changed = true;
timer();
context.studySeek(15);
assert.equal(events.at(-1).event, "differentVideo");
context.studyHold(15);
context.studyRepeat(15);
assert.equal(calls.length, 7);
context.studyPause();
assert.deepEqual(calls.at(-1), ["pause"]);
config.events.onError({data:153});
assert.deepEqual(events.at(-1), {event:"error",code:153,videoID:"M7lc1UVf-VE"});
console.log("Official iframe bridge contract passed (mock player; not live playback)");
