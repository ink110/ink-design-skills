"use strict";
const video = document.querySelector("#tour");
const start = document.querySelector("#start");
const statusLine = document.querySelector("#status");
const chapters = Array.from(document.querySelectorAll("[data-time]"));
function markChapter() {
  const current = chapters
    .filter((b) => Number(b.dataset.time) <= video.currentTime)
    .pop();
  for (const button of chapters) {
    if (button === current) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  }
}
function unavailable() {
  start.hidden = true;
  video.controls = true;
  statusLine.textContent = "浏览器无法播放，请下载 MP4 或打开会员页示例。";
}
async function playFrom(time) {
  try {
    start.hidden = true;
    video.controls = true;
    video.currentTime = time;
    await video.play();
    statusLine.textContent = "";
  } catch (error) {
    if (error.name !== "AbortError") unavailable();
  }
}
if (video.canPlayType("video/mp4") && !video.error) {
  video.controls = false;
  start.hidden = false;
  document.querySelector("aside").hidden = false;
  start.onclick = () => {
    playFrom(0);
    video.focus({ preventScroll: true });
  };
  video.onclick = () => {
    if (!start.hidden) playFrom(0);
  };
  for (const b of chapters) b.onclick = () => playFrom(Number(b.dataset.time));
  video.addEventListener("timeupdate", markChapter);
  video.addEventListener("play", () => {
    start.hidden = true;
    video.controls = true;
  });
  video.addEventListener("ended", () => {
    start.hidden = false;
    video.controls = false;
    start.querySelector("span").textContent = "重新播放";
  });
  video.addEventListener("error", unavailable);
  markChapter();
} else unavailable();
