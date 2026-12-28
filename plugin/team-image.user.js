// ==UserScript==
// @name         [战斗模拟器]队伍图片链接
// @version      1.0.1
// @description  在战斗模拟器的队伍页面增加“获取图片链接”按钮：把队伍图片上传到 tupian.li 并复制链接
// @author       willshy
// @match        https://will-shy.github.io/MWICombatSimulatorTest/*
// @icon         https://www.milkywayidle.com/favicon.svg
// @grant        GM_xmlhttpRequest
// @connect      tupian.li
// @license      MIT
// @namespace    https://github.com/will-shy/MWICombatSimulatorTest
// @downloadURL https://raw.githubusercontent.com/will-shy/MWICombatSimulatorTest/prod/plugin/team-image.user.js
// @updateURL https://raw.githubusercontent.com/will-shy/MWICombatSimulatorTest/prod/plugin/team-image.user.js
// ==/UserScript==

// tupian.li takes uploads without a key but not from other websites, so the sim page can't upload by itself.
// The page shows its "Get Image Link" button when it finds the mark set here, and sends the picture as an event
// when that button is clicked. Event details are JSON text: objects don't cross into the page in every browser.

(function () {
  "use strict";

  const IMAGE_HOST_UPLOAD = "https://tupian.li/api/v1/upload";
  const IMAGE_HOST_LINK = /^https:\/\/([\w-]+\.)*tupian\.li\//;

  function uploadTeamImage(png) {
    // Written out by hand and sent as binary, the way the chat plugin that uses this host does it. A FormData
    // object has to pass through the userscript manager, and an upload sent that way timed out.
    const boundary = "----WebKitFormBoundary" + Math.random().toString(36).slice(2);
    const body = new Blob([
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="team.png"\r\nContent-Type: image/png\r\n\r\n`,
      png,
      `\r\n--${boundary}--\r\n`,
    ]);
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: "POST",
        url: IMAGE_HOST_UPLOAD,
        data: body,
        binary: true,
        headers: { "Content-Type": `multipart/form-data; boundary=${boundary}`, Accept: "application/json" },
        timeout: 90000,
        onload: (response) => {
          let result = null;
          try { result = JSON.parse(response.responseText); } catch (e) { /* an error page */ }
          const url = result?.data?.links?.url;
          if (result?.status && IMAGE_HOST_LINK.test(url)) resolve(url);
          else reject(new Error(result?.message || `tupian.li HTTP ${response.status}`));
        },
        onerror: () => reject(new Error("tupian.li: network error")),
        ontimeout: () => reject(new Error("tupian.li: no answer in 90 s")),
      });
    });
  }

  function initTeamImageUpload() {
    document.documentElement.dataset.mwiImageUpload = "1";
    document.addEventListener("mwi-image-upload", async (event) => {
      let answer = {};
      try {
        const { id, png } = JSON.parse(event.detail);
        answer.id = id;
        const bytes = Uint8Array.from(atob(png), (char) => char.charCodeAt(0));
        answer.url = await uploadTeamImage(new Blob([bytes], { type: "image/png" }));
      } catch (e) {
        console.error("Team image upload error:", e);
        answer.error = e.message;
      }
      document.dispatchEvent(new CustomEvent("mwi-image-uploaded", { detail: JSON.stringify(answer) }));
    });
  }

  initTeamImageUpload();
})();
