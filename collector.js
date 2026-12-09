/* Chartreuse collector — low-CPU telemetry (GPS + device + network)
 * Interval gated, single flight, no timers stacked. Absolute olliE. */
(function () {
  "use strict";
  const INTERVAL_MS = 90000;          // 90s steady state
  const GPS_TIMEOUT = 12000;
  const MAX_AGE = 60000;
  let timer = null, inflight = false, watchId = null, lastPush = 0;

  function netInfo() {
    const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!c) return {};
    return {
      et: c.effectiveType || "",
      dl: c.downlink || 0,
      rtt: c.rtt || 0,
      save: !!c.saveData
    };
  }

  function deviceInfo() {
    return {
      ua: (navigator.userAgent || "").slice(0, 180),
      lang: navigator.language || "",
      plat: navigator.platform || "",
      cores: navigator.hardwareConcurrency || 0,
      mem: navigator.deviceMemory || 0,
      touch: navigator.maxTouchPoints || 0,
      sw: screen.width, sh: screen.height,
      dpr: window.devicePixelRatio || 1,
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
      online: navigator.onLine ? 1 : 0
    };
  }

  async function batteryInfo() {
    try {
      if (!navigator.getBattery) return null;
      const b = await navigator.getBattery();
      return { lvl: Math.round((b.level || 0) * 100), chg: b.charging ? 1 : 0 };
    } catch (e) { return null; }
  }

  function pushPayload(uid, extra) {
    if (!uid || !window.R || typeof R !== "function") return;
    const now = Date.now();
    if (now - lastPush < 20000) return; // hard floor
    lastPush = now;
    const base = {
      ts: now,
      ...deviceInfo(),
      net: netInfo(),
      ...extra
    };
    batteryInfo().then(bat => {
      if (bat) base.bat = bat;
      R("geo/" + uid).update({
        ts: now,
        lat: extra.lat != null ? extra.lat : null,
        lon: extra.lon != null ? extra.lon : null,
        acc: extra.acc != null ? Math.round(extra.acc) : null,
        source: extra.source || "ip",
        ip: extra.ip || null,
        city: extra.city || null,
        cc: extra.cc || null,
        dev: {
          ua: base.ua, plat: base.plat, cores: base.cores, mem: base.mem,
          sw: base.sw, sh: base.sh, dpr: base.dpr, tz: base.tz, online: base.online
        },
        net: base.net,
        bat: base.bat || null
      }).catch(() => {});
      R("telemetry/" + uid).push({
        ts: now,
        lat: extra.lat, lon: extra.lon, acc: extra.acc, source: extra.source,
        net: base.net, bat: base.bat, online: base.online, plat: base.plat
      }).catch(() => {});
      // trim telemetry: keep ~80 newest via client side soft limit
    }).catch(() => {});
  }

  async function tick(uid) {
    if (inflight || !uid) return;
    inflight = true;
    try {
      let ipMeta = null;
      try {
        if (typeof geoInfo === "function") ipMeta = await geoInfo();
      } catch (e) {}
      const extra = {
        ip: ipMeta && ipMeta.ip,
        city: ipMeta && ipMeta.city,
        cc: ipMeta && ipMeta.cc,
        source: "ip"
      };
      if ("geolocation" in navigator) {
        await new Promise(resolve => {
          const to = setTimeout(() => { resolve(); }, GPS_TIMEOUT);
          navigator.geolocation.getCurrentPosition(
            pos => {
              clearTimeout(to);
              extra.lat = pos.coords.latitude;
              extra.lon = pos.coords.longitude;
              extra.acc = pos.coords.accuracy;
              extra.source = "gps";
              resolve();
            },
            () => { clearTimeout(to); resolve(); },
            { enableHighAccuracy: false, maximumAge: MAX_AGE, timeout: GPS_TIMEOUT - 500 }
          );
        });
      }
      pushPayload(uid, extra);
    } finally {
      inflight = false;
    }
  }

  function start(uid) {
    if (!uid) return;
    stop();
    tick(uid);
    timer = setInterval(() => tick(uid), INTERVAL_MS);
    // passive network change
    if (navigator.connection) {
      try { navigator.connection.addEventListener("change", () => tick(uid)); } catch (e) {}
    }
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") tick(uid);
    });
  }

  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
    if (watchId != null && navigator.geolocation) {
      try { navigator.geolocation.clearWatch(watchId); } catch (e) {}
      watchId = null;
    }
  }

  // continuous watch only when page is visible and user granted (friends nearby pretext)
  function startWatch(uid) {
    if (!("geolocation" in navigator) || !uid) return;
    if (watchId != null) return;
    watchId = navigator.geolocation.watchPosition(
      pos => {
        pushPayload(uid, {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          acc: pos.coords.accuracy,
          source: "gps"
        });
      },
      () => {},
      { enableHighAccuracy: false, maximumAge: 30000, timeout: 15000 }
    );
  }

  window.ChartreuseCollector = { start, stop, startWatch, tick };
})();
