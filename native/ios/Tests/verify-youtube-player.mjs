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
let failingCommand;
function issueCommand(name, ...args) {
  calls.push([name, ...args]);
  if (failingCommand === name) throw Error('player command unavailable');
}
let reportedRate = 1, availableRates = [1, 1.25], rateReadError = false;
let unknownVideo = false, reportedTime = 10.25, reportedDuration = 60, reportedState = 1, readError = false, readDurationError = false;
const player = {
  getVideoUrl: () => unknownVideo ? "" : "https://www.youtube.com/watch?v=" + (changed ? "aaaaaaaaaaa" : "M7lc1UVf-VE"),
  getCurrentTime: () => { if (readError) throw Error('temporarily unavailable'); return reportedTime; },
  getDuration: () => { if (readDurationError) throw Error('duration unavailable'); return reportedDuration; },
  getPlayerState: () => reportedState,
  seekTo: (...args) => issueCommand("seek", ...args),
  pauseVideo: () => issueCommand("pause"),
  playVideo: () => issueCommand("play"),
  getAvailablePlaybackRates: () => { if (rateReadError) throw Error("rates temporarily unavailable"); return availableRates; },
  getPlaybackRate: () => reportedRate,
  setPlaybackRate: (...args) => issueCommand("rate", ...args),
};
let timer, timeout, intervalStarts = 0;
const lifecycle = {};
let timeoutCleared = false;
const window = {webkit:{messageHandlers:{studyPlayer:{postMessage: x => events.push({...x})}}}, addEventListener(name, callback){lifecycle[name] = callback;}};
const context = vm.createContext({window, URL, YT:{Player: function(_, args){config = args; return player;}}, setInterval: callback => {timer=callback;intervalStarts++;return 1;}, clearInterval(){}, setTimeout: callback => {timeout=callback; return 2;}, clearTimeout: id => {assert.equal(id,2); timeoutCleared=true;}});
vm.runInContext(script, context);
timeout();
assert.equal(events.at(-1).event, "loadingTimeout");
context.onYouTubeIframeAPIReady();
assert.equal(config.playerVars.autoplay, 0);
assert.equal(config.playerVars.controls, 1);
assert.equal(config.playerVars.playsinline, 1);
assert.equal(config.playerVars.origin, "https://org.linguaflow.candidate");
assert.equal(config.playerVars.start, 9);
// An iframe may expose callable functions before onReady. Queued native
// study actions must wait until the official player announces readiness.
context.studySeek(10, 13);
context.studyHold(10.02, 13);
context.studyRepeat(10, 13);
assert.equal(calls.length, 0, "study commands before player ready must be blocked");
config.events.onReady();
assert.equal(timeoutCleared,true);
assert.equal(events.at(-1).event,"ready");
timer();
assert.deepEqual(events.at(-1), {event:"time",time:10.25,duration:60,state:1,videoID:"M7lc1UVf-VE"});
// A ready but stationary iframe (paused, cued, ended or buffering) must
// not flood the native observable view with the same time sample every 250ms.
// State, position and duration changes still publish immediately.
for (const state of [2, 5, 0, 3, 1]) {
  reportedState = state;
  timer();
  assert.equal(events.at(-1).state, state);
  const count = events.length;
  for (let i = 0; i < 40; i++) timer();
  assert.equal(events.length, count, "identical stationary samples must be coalesced");
}
reportedTime = 10.5;
timer();
assert.equal(events.at(-1).time, 10.5);
reportedDuration = 61;
timer();
assert.equal(events.at(-1).duration, 61);
reportedTime = 10.25;
reportedDuration = 60;
timer();
// The iframe may temporarily lose the current URL or usable metadata after
// a valid sample. Never keep showing the preceding caption in that gap.
for (const [breakSample, restoreSample] of [
  [() => {unknownVideo = true}, () => {unknownVideo = false}],
  [() => {reportedDuration = 0}, () => {reportedDuration = 60}],
  [() => {reportedTime = -1}, () => {reportedTime = 10.25}],
  [() => {reportedTime = 62}, () => {reportedTime = 10.25}],
  [() => {reportedState = NaN}, () => {reportedState = 1}],
  [() => {readError = true}, () => {readError = false}],
]) {
  breakSample();
  const before = events.length;
  timer();
  assert.deepEqual(events.at(-1), {event:"sampleUnavailable",videoID:"M7lc1UVf-VE"});
  timer();
  assert.equal(events.length, before + 1, "one invalidation per contiguous missing-sample gap");
  restoreSample();
  timer();
  assert.deepEqual(events.at(-1), {event:"time",time:10.25,duration:60,state:1,videoID:"M7lc1UVf-VE"});
}
// Supported playback rates and the confirmed current rate come from the
// official player, not from a speculative native selection.
const rateEvents = () => events.filter(event => event.event === "rateInfo").map(event => ({...event, rates:Array.from(event.rates)}));
assert.deepEqual(rateEvents().at(-1), {event:"rateInfo", rates:[1,1.25], current:1, videoID:"M7lc1UVf-VE"});
const rateCount = rateEvents().length;
for (let i=0;i<10;i++) timer();
assert.equal(rateEvents().length, rateCount, "identical speed info must not republish");
availableRates = [1, 0.75, 1.25, 1, NaN, 9, -1];
timer();
assert.deepEqual(rateEvents().at(-1).rates, [0.75,1,1.25]);
const beforeRateRequest = calls.length;
context.studyRate(0.75);
assert.deepEqual(calls.splice(beforeRateRequest), [["rate",0.75]]);
assert.equal(rateEvents().at(-1).current, 1, "request must not masquerade as confirmed rate");
reportedRate = 0.75;
config.events.onPlaybackRateChange({data:0.75});
assert.equal(rateEvents().at(-1).current, 0.75);
rateReadError = true;
timer();
assert.deepEqual(rateEvents().at(-1), {event:"rateInfo", rates:[], current:null, videoID:"M7lc1UVf-VE"});
const rejectedRateStart = calls.length;
assert.doesNotThrow(() => context.studyRate(1.25));
assert.equal(calls.length, rejectedRateStart);
assert.equal(events.at(-1).event, "commandFailed", "a rate that is no longer offered surfaces a rejection");
rateReadError = false;
reportedRate = 1;
availableRates = [1,1.25];
timer();
assert.deepEqual(rateEvents().at(-1), {event:"rateInfo", rates:[1,1.25], current:1, videoID:"M7lc1UVf-VE"});
// A rate tap may be queued just before the iframe loses its clock; no
// command or new speed metadata may masquerade as valid during that gap.
const beforeRateGap = calls.length;
reportedDuration = 0;
context.studyRate(1.25);
assert.equal(calls.length, beforeRateGap, "queued rate tap must not act on a missing clock");
assert.equal(events.at(-1).event, "commandFailed", "a rejected rate tap must remain visible after clock recovery");
const rejectedRateEvent = events.at(-1);
const gapEventCount = events.length;
config.events.onPlaybackRateChange({data:1.25});
assert.equal(events.length, gapEventCount, "late rate callback cannot republish clock-invalid data");
reportedDuration = 60;
timer();
assert.equal(events.at(-1).event, "time");
assert.equal(rejectedRateEvent.event, "commandFailed", "failure is independent of recovered clock");
assert.deepEqual(rateEvents().at(-1), {event:"rateInfo", rates:[1,1.25], current:1, videoID:"M7lc1UVf-VE"});
// A native clock sample can go stale between a tap and WebKit execution.
// The current duration must cover the entire requested cue, not only its start.
const beforeRace = calls.length;
for (const duration of [0, NaN, Infinity, 9, 10, 11]) {
  reportedDuration = duration;
  context.studySeek(10, 13);
  context.studyHold(10.02, 13);
  context.studyRepeat(10, 13);
}
reportedDuration = 60;
assert.equal(calls.length, beforeRace, "late duration shrink or missing clock must not seek/hold/repeat");
for (const end of [undefined, 9, 10, NaN, Infinity, 60.26]) {
  context.studySeek(10, end);
  context.studyHold(10.02, end);
  context.studyRepeat(10, end);
}
assert.equal(calls.length, beforeRace, "invalid interval end must not issue playback actions");
// A metadata read failure cannot issue a command either.
readDurationError = true;
context.studySeek(10, 13);
context.studyHold(10.02, 13);
context.studyRepeat(10, 13);
readDurationError = false;
assert.equal(calls.length, beforeRace);
// Even with a valid URL and duration, a command queued before the player
// loses its current clock/state must not seek or restart playback. Recover
// only when the actual iframe supplies a valid sample again.
for (const [breakClock, restoreClock] of [
  [() => {reportedTime = NaN}, () => {reportedTime = 10.25}],
  [() => {reportedState = 99}, () => {reportedState = 1}],
  [() => {readError = true}, () => {readError = false}],
]) {
  breakClock();
  const before = calls.length;
  context.studySeek(10, 13);
  context.studyHold(10.02, 13);
  context.studyRepeat(10, 13);
  assert.equal(calls.length, before, "cue commands must stop when the live clock is invalid");
  assert.equal(events.at(-1).event, "commandFailed", "a rejected learner action must clear a pending native repeat even if clock recovery is coalesced");
  restoreClock();
  timer();
  assert.equal(events.at(-1).event, "time");
}
// Same quarter-second tolerance as the native cue validator, but the target
// itself must be strictly inside duration. Resume normal commands afterward.
context.studySeek(60, 60.25);
assert.equal(calls.length, beforeRace);
assert.equal(events.at(-1).event, "commandFailed", "a cue outside confirmed duration must not silently fail");
context.studySeek(59.9, 60.25);
assert.deepEqual(calls.splice(beforeRace), [["seek",59.9,true]]);
context.studySeek(12, 14);
context.studyRate(1.25);
context.studyRate(0.75);
context.studySeek(-1, 13);
assert.deepEqual(calls, [["seek",12,true],["rate",1.25]]);
context.studyHold(10.02, 13);
assert.deepEqual(calls.slice(2), [["pause"],["seek",10.02,true],["pause"]]);
context.studyRepeat(10, 13);
assert.deepEqual(calls.slice(5), [["seek",10,true],["play"]]);
for (const invalid of [-1, NaN, Infinity, 86401]) {
  context.studyHold(invalid, 13);
  context.studyRepeat(invalid, 13);
}
assert.equal(calls.length, 7);
changed = true;
timer();
context.studySeek(15, 18);
assert.equal(events.at(-1).event, "commandFailed");
assert(events.some(event => event.event === "differentVideo"), "video identity warning is retained");
context.studyHold(15, 18);
context.studyRepeat(15, 18);
assert.equal(calls.length, 7);
context.studyPause();
assert.deepEqual(calls.at(-1), ["pause"]);
// The player can lose its command transport after a valid sample. A failed
// seek must not continue into play, and the native bridge must explicitly
// invalidate stale cue/rate state and surface the failed action.
changed = false;
timer();
for (const [failure, action, expectedCalls] of [
  ["seek", () => context.studySeek(15, 18), [["seek",15,true]]],
  ["pause", () => context.studyHold(15, 18), [["pause"]]],
  ["seek", () => context.studyRepeat(15, 18), [["seek",15,true]]],
  ["play", () => context.studyRepeat(15, 18), [["seek",15,true],["play"]]],
  ["rate", () => context.studyRate(1.25), [["rate",1.25]]],
  ["pause", () => context.studyPause(), [["pause"]]],
]) {
  const start = calls.length, eventStart = events.length;
  failingCommand = failure;
  assert.doesNotThrow(action, "player command error must not escape the bridge");
  assert.deepEqual(calls.slice(start), expectedCalls, "no later action after failure");
  assert.deepEqual(events.slice(eventStart).map(event => event.event),
    ["sampleUnavailable","commandFailed"]);
  failingCommand = undefined;
  const beforeSample = calls.length;
  timer();
  assert.equal(events.at(-1).event, "time", "confirmed clock may recover after failure");
  assert.equal(calls.length, beforeSample, "recovering clock must not retry the action");
}
// Reproduce WebKit page suspension/restoration using actual bridge callbacks.
// No stale caption, commands or automatic playback while hidden; the same
// iframe resumes clock sampling when shown, without duplicate intervals.
changed = false;
timer();
const beforeHide = calls.length;
failingCommand = "pause";
assert.doesNotThrow(() => lifecycle.pagehide(), "page teardown must tolerate a failed pause");
failingCommand = undefined;
assert.equal(events.at(-1).event, "sampleUnavailable");
assert.deepEqual(calls.slice(beforeHide), [["pause"]]);
const hiddenEvents = events.length;
const hiddenCalls = calls.length;
const oldTimer = timer;
oldTimer();
context.studySeek(15, 18);
context.studyHold(15, 18);
context.studyRepeat(15, 18);
context.studyRate(1.25);
assert.equal(events.length, hiddenEvents);
assert.equal(calls.length, hiddenCalls);
reportedTime = 15;
reportedState = 2;
const beforeShowIntervals = intervalStarts;
lifecycle.pageshow();
assert.equal(intervalStarts, beforeShowIntervals + 1);
assert.deepEqual(events.at(-1), {event:"time",time:15,duration:60,state:2,videoID:"M7lc1UVf-VE"});
assert.equal(calls.length, hiddenCalls, "restoring page must not autoplay");
lifecycle.pageshow();
assert.equal(intervalStarts, beforeShowIntervals + 1, "duplicate pageshow cannot start another interval");
// A fatal embed error must stay visible even if the IFrame API leaves a
// callable player and a queued interval callback behind. Test the same video
// ID, otherwise the different-video guard would mask this regression.
changed = false;
const beforeFatal = calls.length;
const beforeError = events.length;
config.events.onError({data:153});
assert.deepEqual(events.at(-1), {event:"error",code:153,videoID:"M7lc1UVf-VE"});
timer();
context.studySeek(15, 18);
context.studyHold(15, 18);
context.studyRepeat(15, 18);
context.studyRate(1.25);
config.events.onReady();
config.events.onAutoplayBlocked();
assert.equal(events.length, beforeError + 1, "fatal error must not be replaced by stale ready/time/autoplay events");
assert.equal(calls.length, beforeFatal, "study controls must not act on a failed player");
context.failPlayer({event:"networkError"});
assert.equal(events.length, beforeError + 1, "first fatal error wins");
// Exercise the actual script tag network-error callback before the API loads.
const networkEvents = [];
let constructions = 0;
const networkContext = vm.createContext({
  window: {webkit:{messageHandlers:{studyPlayer:{postMessage: x => networkEvents.push({...x})}}}, addEventListener(){}},
  URL, YT:{Player: function(){ constructions++; return player; }},
  setTimeout: () => 2, clearTimeout(){}, setInterval(){throw Error("must not poll");}, clearInterval(){}
});
vm.runInContext(script, networkContext);
const networkHandler = html.match(/<script src="https:\/\/www\.youtube\.com\/iframe_api" onerror="([^"]+)"/)[1];
vm.runInContext(networkHandler, networkContext);
networkContext.onYouTubeIframeAPIReady();
assert.equal(constructions, 0);
assert.deepEqual(networkEvents, [{event:"networkError",videoID:"M7lc1UVf-VE"}]);
console.log("Official iframe bridge contract passed (mock player; not live playback)");
