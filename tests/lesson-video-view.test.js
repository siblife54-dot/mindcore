const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("lesson-video-view.js", "utf8");
const lesson = fs.readFileSync("lesson.html", "utf8");
assert(lesson.indexOf('src="./lesson-video-view.js"') >= 0);
assert(lesson.indexOf('src="./lesson-video-view.js"') < lesson.indexOf('src="./app.js"'));

function element() {
  const element = {
    classes: new Set(), children: [], attributes: {}, properties: {}, hidden: false,
    setAttribute(name, value) { this.attributes[name] = value; },
    removeAttribute(name) { delete this.attributes[name]; },
    addEventListener(name, handler) { this[name] = handler; },
    append(child) { this.children.push(child); },
    after(next) { this.nextSibling = next; },
    focus() { this.focused = true; }
  };
  element.classList = { add: (name) => element.classes.add(name), remove: (name) => element.classes.delete(name) };
  element.style = { setProperty: (name, value) => { element.properties[name] = value; } };
  return element;
}

function fixture({ platform = "telegram", device = "android", initData = "signed", backVisible = false } = {}) {
  const body = element(), html = element(), root = element(), inGroup = element();
  root.parentElement = body;
  inGroup.parentElement = root;
  const frames = [element(), element()];
  frames[0].parentElement = root;
  frames[1].parentElement = inGroup;
  const iframes = frames.map((frame) => Object.freeze({ parentElement: frame, src: "https://video.example.test/embed" }));
  frames.forEach((frame, index) => frame.append(iframes[index]));
  root.querySelectorAll = () => iframes;
  const events = new Map(), listeners = new Map();
  const document = {
    body, documentElement: html, createElement: element,
    addEventListener(name, callback) { listeners.set(name, callback); }
  };
  const back = {
    isVisible: backVisible, show() { this.isVisible = true; }, hide() { this.isVisible = false; },
    onClick(callback) { this.click = callback; }, offClick(callback) { assert.equal(this.click, callback); delete this.click; }
  };
  const telegram = {
    platform: device, initData, BackButton: back, safeAreaInset: { top: 11 }, contentSafeAreaInset: { top: 17 },
    onEvent(name, callback) { events.set(name, callback); },
    offEvent(name, callback) { assert.equal(events.get(name), callback); events.delete(name); },
    requestFullscreen() { assert.fail("The Mini App itself must stay in its current mode"); },
    exitFullscreen() { assert.fail("The Mini App itself must stay in its current mode"); }
  };
  const priorState = { course: "original" };
  const history = {
    state: priorState, pushed: 0, backs: 0,
    pushState(state) { this.pushed++; this.state = state; },
    replaceState(state) { this.state = state; },
    back() { this.backs++; this.state = priorState; listeners.get("popstate")(); }
  };
  const window = {
    history, innerWidth: 390, innerHeight: 700, scrollX: 0, scrollY: 480,
    visualViewport: { width: 390, height: 700, addEventListener() {}, removeEventListener() {} },
    addEventListener(name, callback) { listeners.set(name, callback); }, removeEventListener(name) { listeners.delete(name); },
    setTimeout, clearTimeout, scrollTo(value) { this.restored = value; },
    MindCoreI18n: { t: (key) => key }, CourseAppPlatform: { getTelegramWebApp: () => telegram, detectPlatform: () => platform }
  };
  vm.runInNewContext(source, { window, document });
  window.LessonVideoView.init(root);
  return { html, inGroup, frames, iframes, events, back, history, priorState, window, telegram };
}

for (const options of [{ device: "ios" }, { device: "tdesktop" }, { platform: "browser" }, { initData: "" }]) {
  const { frames, history } = fixture(options);
  assert(frames.every((frame) => !frame.nextSibling));
  assert.equal(history.pushed, 0);
}

const { html, inGroup, frames, iframes, events, back, history, priorState, window, telegram } = fixture();
const launch = (index) => frames[index].nextSibling.children[0];
const close = (index) => frames[index].children[1];
assert.equal(launch(1).attributes["aria-label"], "lesson.videoFullscreen");
assert.equal(close(1).attributes["aria-label"], "lesson.videoExitFullscreen");
launch(1).click();
assert(html.classes.has("lesson-video-view-open"));
assert(inGroup.classes.has("lesson-video-view__ancestor"));
assert.equal(frames[1].children[0], iframes[1]);
assert.equal(frames[1].attributes.role, "dialog");
assert.equal(frames[1].properties["--lesson-video-view-safe-top"], "17px");
assert(back.isVisible && !close(1).hidden && close(1).focused);
window.visualViewport.width = 740;
telegram.viewportHeight = 360;
events.get("viewportChanged")();
assert.equal(frames[1].properties["--lesson-video-view-width"], "740px");
assert.equal(frames[1].properties["--lesson-video-view-height"], "360px");
launch(0).click();
assert.equal(history.pushed, 1, "Only one player can be expanded");
back.click();
assert.equal(history.backs, 1);
assert.equal(history.state, priorState);
assert(!back.isVisible && close(1).hidden && launch(1).focused);
assert.equal(window.restored.top, 480);
assert.equal(events.size, 0);
assert.equal(frames[1].children[0], iframes[1]);
assert(!html.classes.has("lesson-video-view-open") && !inGroup.classes.has("lesson-video-view__ancestor"));
launch(0).click();
close(0).click();
assert.equal(history.backs, 2);
assert.equal(frames[0].children[0], iframes[0]);

const preexistingBack = fixture({ backVisible: true });
preexistingBack.frames[0].nextSibling.children[0].click();
preexistingBack.frames[0].children[1].click();
assert(preexistingBack.back.isVisible && !preexistingBack.back.click);
console.log("Android lesson video platform, in-place viewport, Back and cleanup tests passed");
