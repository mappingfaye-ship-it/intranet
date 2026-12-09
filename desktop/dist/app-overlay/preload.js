/* empty bridge — page talks to firebase itself; keep isolated */
const { contextBridge } = require("electron");
contextBridge.exposeInMainWorld("chartreuseDesktop", {
  isDesktop: true,
  platform: process.platform
});
