(function () {
  "use strict";

  var RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isSaveData = !!(navigator.connection && navigator.connection.saveData);
  if (isSaveData) document.documentElement.classList.add("sd");

  var menuBtn = document.getElementById("menuBtn");
  var mobileMenu = document.getElementById("mobileMenu");

  var menuTimer = 0;
  function openMenu() {
    clearTimeout(menuTimer);
    var wasOpen = mobileMenu.classList.contains("open") &&
      !mobileMenu.classList.contains("closing");
    mobileMenu.classList.remove("closing");
    mobileMenu.classList.add("open");
    /* Pill refraction map must exist before the first open frame:
       menu is display:flex now, so a pill is measurable; buildGlass
       is hoisted and size-cached, so repeat opens are free. */
    buildGlass();
    menuBtn.classList.add("x");
    menuBtn.setAttribute("aria-expanded", "true");
    menuBtn.setAttribute("aria-label", "Close menu");
    if (!wasOpen && !RM) { /* restart the spring from the button */
      mobileMenu.classList.remove("anim");
      void mobileMenu.offsetWidth;
      mobileMenu.classList.add("anim");
    }
  }
  function closeMenu() {
    if (!mobileMenu.classList.contains("open") ||
        mobileMenu.classList.contains("closing")) return;
    menuBtn.classList.remove("x");
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.setAttribute("aria-label", "Open menu");
    if (RM) { mobileMenu.classList.remove("open", "anim"); return; }
    mobileMenu.classList.add("closing");
    menuTimer = setTimeout(function () {
      mobileMenu.classList.remove("open", "closing", "anim");
    }, 230);
  }

  menuBtn.addEventListener("click", function () {
    if (mobileMenu.classList.contains("open") &&
        !mobileMenu.classList.contains("closing")) closeMenu();
    else openMenu();
  });

  mobileMenu.addEventListener("click", function (e) {
    if (e.target.closest("a")) closeMenu();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeMenu();
  });

  document.addEventListener("click", function (e) {
    if (mobileMenu.classList.contains("open") && !e.target.closest("header")) closeMenu();
  });

  /* Chill Mode: colourful toggle -> music + backgroundless floating
     golden ring bottom-right on every platform. Audio loads only
     on first turn-on. */
  var chillBtn = document.getElementById("chillBtn");
  var chillRing = document.getElementById("chillRing");
  var chillAudio = document.getElementById("chillAudio");
  var chillOn = false, fadeTimer = 0, ringTimer = 0;

  function fadeAudio(to, done) {
    clearInterval(fadeTimer);
    var from = chillAudio.volume, t0 = Date.now(), dur = 1200;
    fadeTimer = setInterval(function () {
      var k = Math.min(1, (Date.now() - t0) / dur);
      chillAudio.volume = from + (to - from) * k;
      if (k >= 1) { clearInterval(fadeTimer); if (done) done(); }
    }, 40);
  }

  function showRing() {
    clearTimeout(ringTimer);
    chillRing.classList.remove("out");
    chillRing.hidden = false;
  }

  function hideRing() {
    if (chillRing.hidden) return;
    if (RM) { chillRing.hidden = true; return; }
    chillRing.classList.add("out");
    clearTimeout(ringTimer);
    ringTimer = setTimeout(function () {
      chillRing.hidden = true;
      chillRing.classList.remove("out");
    }, 330);
  }

  function setChill(on) {
    chillOn = on;
    chillBtn.setAttribute("aria-pressed", on ? "true" : "false");
    chillBtn.setAttribute("aria-label",
      on ? "Turn off Chill Mode music" : "Turn on Chill Mode music");
    if (on) {
      chillAudio.volume = 0;
      var played = chillAudio.play();
      if (played && played.catch) played.catch(function () {
        /* Autoplay/codec refusal: reset toggle honestly. */
        chillOn = false;
        chillBtn.setAttribute("aria-pressed", "false");
        hideRing();
      });
      fadeAudio(0.9);
      showRing();
      if ("mediaSession" in navigator) {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: "Chill Mode", artist: "MD Ibrahim",
            album: "MD Ibrahim Khalilullah — Portfolio"
          });
          navigator.mediaSession.setActionHandler("pause", function () { setChill(false); });
          navigator.mediaSession.setActionHandler("play", function () { setChill(true); });
        } catch (_) {}
      }
    } else {
      hideRing();
      fadeAudio(0, function () { chillAudio.pause(); });
    }
  }

  chillBtn.addEventListener("click", function () { setChill(!chillOn); });

  var navLinksEl = document.getElementById("navLinks");
  var lens = document.getElementById("navLens");
  var bloom = document.getElementById("navBloom");
  var navAnchors = Array.prototype.slice.call(navLinksEl.querySelectorAll("a"));
  var pnav = navLinksEl.closest("nav");
  /* Liquid-glass refraction: a convex pill-lens displacement map
     (strongest at rim, zero centre) generated on canvas, fed to an SVG
     feDisplacementMap backdrop-filter so content bends at the nav edges
     like macOS Liquid Glass. Chromium only; others keep frosted CSS.
     Maps rebuild only on size change, never per frame. */
  var refract = !isSaveData && window.CSS && CSS.supports &&
    CSS.supports("backdrop-filter", "url(#glassNav)");
  var navEl = document.querySelector(".nav");

  function glassMap(w, h, depth, scale) {
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var ctx = c.getContext("2d");
    var img = ctx.createImageData(w, h);
    var d = img.data;
    /* Pill geometry (nav/lens): corner radius h/2. depth must stay
       <= r so the bend reaches zero at the inner rim boundary. */
    var r = h / 2;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        /* Closest point on the inner rect (pill: centre spine), then
           signed distance to the rim: 0 at the edge, negative inside. */
        var sx = Math.max(r, Math.min(w - r, x));
        var sy = Math.max(r, Math.min(h - r, y));
        var vx = x - sx, vy = y - sy;
        var dist = Math.sqrt(vx * vx + vy * vy) || 0.0001;
        var inside = r - dist;
        var t = Math.max(0, Math.min(1, inside / depth));
        /* Smooth convex profile: full bend at rim, easing to none inside. */
        var bend = (1 - t) * (1 - t) * (3 - 2 * (1 - t));
        var mag = bend * scale * 0.42;
        var dx = -(vx / dist) * mag;
        var dy = -(vy / dist) * mag;
        var i = (y * w + x) * 4;
        d[i] = 128 + (dx / scale) * 255;
        d[i + 1] = 128 + (dy / scale) * 255;
        d[i + 2] = 128;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL();
  }

  function applyGlass(el, mapId, dispId, depth, scale) {
    /* Layout size, not getBoundingClientRect: transforms (lens stretch)
       must not skew the displacement map. */
    var w = el.offsetWidth;
    var h = el.offsetHeight;
    if (!w || !h) return;
    var key = w + "x" + h;
    if (applyGlass._k && applyGlass._k[mapId] === key) return;
    (applyGlass._k = applyGlass._k || {})[mapId] = key;
    var fe = document.getElementById(mapId);
    var disp = document.getElementById(dispId);
    if (!fe || !disp) return;
    fe.setAttribute("width", w);
    fe.setAttribute("height", h);
    disp.setAttribute("scale", scale);
    fe.setAttribute("href", glassMap(w, h, depth, scale));
  }

  function buildGlass() {
    if (!refract) return;
    var small = window.innerWidth < 640;
    applyGlass(navEl, "glassNavMap", "glassNavDisp", small ? 14 : 20, small ? 20 : 26);
    if (lens.style.width) {
      applyGlass(lens, "glassLensMap", "glassLensDisp", 13, 18);
    }
    /* All six mobile pills share one geometry (equal size), so one
       displacement map serves every pill. Menu is display:none until
       opened, so only measure while open; resize while closed is
       picked up on next open via the size cache. */
    if (mobileMenu.classList.contains("open")) {
      var pill = mobileMenu.querySelector("a");
      if (pill) applyGlass(pill, "glassPillMap", "glassPillDisp", 15, 24);
    }
  }

  if (refract) {
    document.documentElement.classList.add("refract");
    buildGlass();
    var glassT = 0;
    window.addEventListener("resize", function () {
      clearTimeout(glassT);
      glassT = setTimeout(buildGlass, 160);
    });
  }


  /* Magnifying lens clone: a scaled copy of the menu row inside the pill
     (backdrop filters cannot zoom the link text above them). Built once
     from the real links; aria-hidden spans, never focusable, clicks pass
     through to the real links underneath. syncZoom() is called in the
     same tick as every lens move so clone and pill cannot swim apart;
     glide stretch / drag swell are inherited from the lens transform. */
  var zoom = document.createElement("span");
  zoom.className = "lzoom";
  zoom.setAttribute("aria-hidden", "true");
  navAnchors.forEach(function (a) {
    var s = document.createElement("span");
    s.textContent = a.textContent.trim();
    zoom.appendChild(s);
  });
  lens.appendChild(zoom);

  function syncZoom(x, wd) {
    zoom.style.setProperty("--lx", x + "px");
    zoom.style.setProperty("--lw", wd + "px");
  }

  var mobileAnchors = Array.prototype.slice.call(mobileMenu.querySelectorAll("a[href^='#']"));
  var curAnchor = null;
  var curX = 0;

  function placeLens(a, instant) {
    if (!a.offsetParent) {
      lens.style.opacity = 0;
      bloom.style.opacity = 0;
      return;
    }
    var r = a.getBoundingClientRect();
    var pr = pnav.getBoundingClientRect();
    var x = r.left - pr.left;
    var wd = r.width;
    var dist = Math.abs(x - curX);
    var stretch = instant || RM ? 1 : 1 + Math.min(dist / 500, 0.3);

    lens.style.width = wd + "px";
    lens.style.transform = "translate(" + x + "px,-50%) scaleX(" + stretch + ")";
    lens.style.opacity = 1;
    syncZoom(x, wd);

    bloom.style.width = wd + 56 + "px";
    bloom.style.transform = "translate(" + (x - 28) + "px,-50%)";
    bloom.style.opacity = 0.75;

    if (!instant && !RM) {
      bloom.style.opacity = 0.3;
      clearTimeout(placeLens._t);
      placeLens._t = setTimeout(function () { bloom.style.opacity = 0.75; }, 180);
      setTimeout(function () { lens.style.transform = "translate(" + x + "px,-50%)"; }, 70);
    }
    curX = x;
    if (refract) buildGlass();
  }

  function setActive(a) {
    curAnchor = a;
    /* Real text under the settled pill is hidden (only the zoomed clone
       reads); delayed past the glide so the target word does not vanish
       before the pill arrives, and cancelled by any newer move/drag. */
    navAnchors.forEach(function (link) { link.classList.remove("lens-on"); });
    clearTimeout(setActive._t);
    if (a) {
      setActive._t = setTimeout(function () {
        if (curAnchor === a && !dragging) a.classList.add("lens-on");
      }, RM ? 0 : 460);
    }
    var idx = navAnchors.indexOf(a);
    navAnchors.forEach(function (link, j) {
      var on = j === idx;
      link.classList.toggle("on", on);
      if (on) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    mobileAnchors.forEach(function (link, j) {
      link.classList.toggle("on", j === idx);
    });
    if (a) placeLens(a);
    else {
      lens.style.opacity = 0;
      bloom.style.opacity = 0;
    }
  }

  navAnchors.forEach(function (a) {
    a.addEventListener("click", function () { setActive(a); });
    a.draggable = false;
  });

  mobileMenu.addEventListener("click", function (e) {
    var a = e.target.closest("a[href^='#']");
    if (a) setActive(navAnchors[mobileAnchors.indexOf(a)]);
  });

  var sections = navAnchors.map(function (a) {
    return document.querySelector(a.getAttribute("href"));
  });
  var spyTicking = false;
  var dragging = false;

  function spy() {
    spyTicking = false;
    if (dragging) return;
    var y = window.scrollY + 160;
    var match = null;
    sections.forEach(function (sec, i) {
      if (sec && sec.offsetTop <= y) match = navAnchors[i];
    });
    if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) {
      match = navAnchors[navAnchors.length - 1];
    }
    if (match) {
      if (match !== curAnchor) setActive(match);
    } else if (curAnchor) {
      setActive(null);
    }
  }

  window.addEventListener("scroll", function () {
    if (!spyTicking) {
      spyTicking = true;
      requestAnimationFrame(spy);
    }
  }, { passive: true });

  window.addEventListener("resize", function () {
    if (curAnchor) placeLens(curAnchor, true);
  });
  spy();

  var dId = null, dStartX = 0, dNear = null, dRaf = 0, dClientX = 0, dSup = false, dMin = 0, dMax = 0;

  function dragPosition(x) {
    var pr = pnav.getBoundingClientRect();
    var px = x - pr.left;
    var best = null, bestDist = 1e9, bestRect = null;
    navAnchors.forEach(function (a) {
      var r = a.getBoundingClientRect();
      var d = Math.abs(r.left - pr.left + r.width / 2 - px);
      if (d < bestDist) { bestDist = d; best = a; bestRect = r; }
    });
    var w = bestRect.width;
    var clamped = Math.max(dMin, Math.min(px - w / 2, dMax - w));
    dNear = best;
    lens.style.width = w + "px";
    lens.style.transform = "translate(" + clamped + "px,-50%)" + (RM ? "" : " scaleY(1.08)");
    lens.style.opacity = 1;
    syncZoom(clamped, w);
    bloom.style.width = w + 56 + "px";
    bloom.style.transform = "translate(" + (clamped - 28) + "px,-50%)";
    bloom.style.opacity = 0.75;
    navAnchors.forEach(function (a) { a.classList.toggle("on", a === best); });
    curX = clamped;
  }

  function dragEnd(commit) {
    dragging = false;
    document.body.classList.remove("navdrag");
    pnav.classList.remove("grabbing");
    lens.classList.remove("drag");
    bloom.classList.remove("drag");
    var target = dNear;
    dNear = null;
    if (commit && target) {
      dSup = true;
      setTimeout(function () { dSup = false; }, 350);
      setActive(target);
      target.click();
    } else if (curAnchor) {
      setActive(curAnchor);
    }
  }

  function onPointerUp(e) {
    if (dId === null || e.pointerId !== dId) return;
    dId = null;
    if (!dragging) return;
    if (dRaf) { cancelAnimationFrame(dRaf); dRaf = 0; }
    if (e.type === "pointerup") { dragPosition(e.clientX); dragEnd(true); }
    else dragEnd(false);
  }

  pnav.addEventListener("pointerdown", function (e) {
    if ((e.pointerType === "mouse" && e.button) || !navAnchors[0].offsetParent) return;
    dId = e.pointerId;
    dStartX = e.clientX;
  });

  pnav.addEventListener("pointermove", function (e) {
    if (dId === null || e.pointerId !== dId) return;
    if (!dragging) {
      if (Math.abs(e.clientX - dStartX) < 4) return;
      dragging = true;
      clearTimeout(placeLens._t);
      clearTimeout(setActive._t);
      navAnchors.forEach(function (link) { link.classList.remove("lens-on"); });
      var pr = pnav.getBoundingClientRect();
      dMin = navAnchors[0].getBoundingClientRect().left - pr.left;
      dMax = navAnchors[navAnchors.length - 1].getBoundingClientRect().right - pr.left;
      document.body.classList.add("navdrag");
      pnav.classList.add("grabbing");
      lens.classList.add("drag");
      bloom.classList.add("drag");
      try { pnav.setPointerCapture(dId); } catch (_) {}
    }
    e.preventDefault();
    dClientX = e.clientX;
    if (!dRaf) {
      dRaf = requestAnimationFrame(function () {
        dRaf = 0;
        dragPosition(dClientX);
      });
    }
  });

  pnav.addEventListener("pointerup", onPointerUp);
  pnav.addEventListener("pointercancel", onPointerUp);
  pnav.addEventListener("click", function (e) {
    if (dSup && e.isTrusted) {
      e.preventDefault();
      e.stopPropagation();
      dSup = false;
    }
  }, true);

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && dragging) {
      dId = null;
      dragEnd(false);
    }
  });

  var filterBtns = document.querySelectorAll(".fbtn");
  var projectCards = Array.prototype.slice.call(document.querySelectorAll(".proj[data-category]"));
  var filterNote = document.getElementById("filterNote");

  filterBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var cat = btn.getAttribute("data-filter");
      filterBtns.forEach(function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      var visible = [];
      projectCards.forEach(function (card) {
        var match = cat === "all" || card.getAttribute("data-category") === cat;
        card.hidden = !match;
        if (match) visible.push(card);
      });
      filterNote.textContent = "Showing " + visible.length + " of " + projectCards.length + " projects" +
        (cat === "all" ? "" : " · " + btn.textContent.trim());

    });
  });

  var msgForm = document.getElementById("msgForm");
  var copyStatus = document.getElementById("copyStatus");

  msgForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = document.getElementById("fName").value.trim();
    var msg = document.getElementById("fMsg").value.trim();
    if (!msg) {
      copyStatus.textContent = "Write a message first, then copy it.";
      return;
    }
    var payload = (name ? "From: " + name + "\n\n" : "") + msg +
      "\n\n— Sent via the portfolio of MD Ibrahim Khalilullah (https://github.com/Ibrahimdalxa)";

    function ok() { copyStatus.textContent = "Copied. Paste it into a GitHub issue or discussion."; }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = payload;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); ok(); }
      catch (_) { copyStatus.textContent = "Copy failed — select the text in the box and copy it manually."; }
      document.body.removeChild(ta);
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(payload).then(ok, fallback);
    } else {
      fallback();
    }
  });

  document.getElementById("year").textContent = new Date().getFullYear();


  var GH_USER = "Ibrahimdalxa";
  var CACHE_KEY = "gh-portfolio-cache-v1";
  var CACHE_TTL = 3600000;
  var LANG_COLORS = {
    JavaScript: "#f1e05a",
    Kotlin: "#a97bff",
    HTML: "#ff7a59",
    CSS: "#6cb6ff",
    TypeScript: "#3178c6",
    Python: "#3572A5"
  };

  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function setText(el, val) {
    if (el && val != null && el.textContent !== String(val)) el.textContent = String(val);
  }

  function applyUser(user) {
    if (!user) return;
    if (user.name) {
      qsa("[data-gh-name]").forEach(function (el) { setText(el, user.name); });
      setText(document.getElementById("heroName"), user.name);
    }
    if (user.avatar_url) {
      qsa("[data-gh-avatar]").forEach(function (img) {
        if (img.getAttribute("src") !== user.avatar_url) img.setAttribute("src", user.avatar_url + "&s=400");
      });
    }
    if (typeof user.public_repos === "number") {
      qsa("[data-gh-repo-count]").forEach(function (el) { setText(el, user.public_repos); });
      setText(qs("[data-gh-browse-all]"), "Browse all " + user.public_repos + " repositories");
      setText(qs("[data-gh-view-all]"), "View all " + user.public_repos + " repositories");
      var contactLine = qs("[data-gh-contact-line]");
      if (contactLine) setText(contactLine, contactLine.textContent.replace(/^\d+/, user.public_repos));
    }
    if (user.created_at) {
      var d = new Date(user.created_at);
      if (!isNaN(d.getTime())) {
        var joined = d.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
        qsa("[data-gh-joined]").forEach(function (el) { setText(el, joined); });
        setText(qs("[data-gh-joined-stat]"), joined);
      }
    }
  }

  function applyRepos(repos) {
    if (!repos || !repos.length) return;
    var byName = {};
    repos.forEach(function (r) {
      if (r && r.name) byName[r.name.toLowerCase()] = r;
    });

    var featured = {};
    qsa(".proj[data-repo]").forEach(function (card) {
      var key = (card.getAttribute("data-repo") || "").toLowerCase();
      featured[key] = true;
      var repo = byName[key];
      if (!repo) return;

      if (repo.description && String(repo.description).trim()) {
        setText(qs("[data-gh-desc]", card), String(repo.description).trim());
      }
      if (repo.language) {
        var langEl = qs("[data-gh-lang]", card);
        if (langEl) {
          var dot = qs("[data-gh-lang-dot]", card);
          if (dot && LANG_COLORS[repo.language]) dot.style.background = LANG_COLORS[repo.language];
          var txtNode = langEl.lastChild;
          if (txtNode && txtNode.nodeType === 3) txtNode.nodeValue = repo.language;
          else langEl.appendChild(document.createTextNode(repo.language));
        }
      }
      if (typeof repo.stargazers_count === "number") {
        setText(qs("[data-gh-stars]", card), "★ " + repo.stargazers_count);
      }
      if (repo.updated_at) {
        var upd = new Date(repo.updated_at);
        if (!isNaN(upd.getTime())) {
          setText(qs("[data-gh-updated]", card), "Updated " + upd.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }));
        }
      }
    });

    var moreList = document.getElementById("moreReposList");
    if (moreList) {
      var others = repos.filter(function (r) { return r && r.name && !featured[r.name.toLowerCase()]; });
      if (others.length) {
        var viewAllItem = null;
        qsa("li", moreList).forEach(function (li) {
          if (li.querySelector("[data-gh-view-all]")) viewAllItem = li;
        });
        moreList.innerHTML = "";
        others.forEach(function (r) {
          var li = document.createElement("li");
          var a = document.createElement("a");
          a.href = r.html_url || ("https://github.com/" + GH_USER + "/" + r.name);
          a.target = "_blank";
          a.rel = "noopener";
          var dot = document.createElement("span");
          dot.className = "ldot";
          dot.setAttribute("aria-hidden", "true");
          dot.style.background = LANG_COLORS[r.language] || "#75828f";
          a.appendChild(dot);
          var suffix = "";
          if (r.stargazers_count > 0) suffix = " · ★ " + r.stargazers_count;
          else if (r.language) suffix = " · " + r.language;
          a.appendChild(document.createTextNode(r.name + suffix));
          li.appendChild(a);
          moreList.appendChild(li);
        });
        if (viewAllItem) moreList.appendChild(viewAllItem);
      }
    }
  }

  function showLive(ts) {
    var ind = document.getElementById("liveIndicator");
    var txt = document.getElementById("liveText");
    if (!ind || !txt) return;
    var stamp = "";
    var d = new Date(ts);
    if (!isNaN(d.getTime())) {
      stamp = " · Updated " + d.toLocaleDateString(void 0, { day: "numeric", month: "short", year: "numeric" }) +
        ", " + d.toLocaleTimeString(void 0, { hour: "numeric", minute: "2-digit" });
    }
    txt.textContent = "Live from GitHub" + stamp;
    ind.classList.add("show");
  }

  function hydrate(data, ts) {
    try {
      applyUser(data.user);
      applyRepos(data.repos);
      showLive(ts);
    } catch (_) {}
  }

  function readCache() {
    try {
      var raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.ts || !parsed.user || !parsed.repos || Date.now() - parsed.ts > CACHE_TTL) return null;
      return parsed;
    } catch (_) { return null; }
  }

  var cached = readCache();
  if (cached) {
    hydrate(cached, cached.ts);
    return;
  }
  if (!("fetch" in window) || isSaveData) return;

  Promise.all([
    fetch("https://api.github.com/users/" + GH_USER).then(function (res) {
      if (!res.ok) throw Error(res.status);
      return res.json();
    }),
    fetch("https://api.github.com/users/" + GH_USER + "/repos?per_page=100&sort=updated").then(function (res) {
      if (!res.ok) throw Error(res.status);
      return res.json();
    })
  ]).then(function (results) {
    var user = results[0], repos = results[1];
    if (!user || !user.login || !Array.isArray(repos)) return;
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), user: user, repos: repos }));
    } catch (_) {}
    hydrate({ user: user, repos: repos }, Date.now());
  }).catch(function () {});
})();

/* Hanging ID card: rubber-band lanyard, immersive edition.
   2D spring physics (elastic pull, overshoot, rotational inertia lag, air
   damping), SVG strap ribbons that stretch/thin/sag with woven texture,
   3D tilt + tracking specular/hologram/shadow, cursor-proximity lean,
   entrance drop, release sparkles. Click/Enter = flip. PC only;
   rAF pauses offscreen/hidden; reduced-motion = static + snap back. */
(function () {
  "use strict";
  var hang = document.getElementById("idHang");
  var move = document.getElementById("idMove");
  var tilt = document.getElementById("idTilt");
  var card = document.getElementById("idCard");
  var straps = document.getElementById("idStraps");
  var sparks = document.getElementById("idSparks");
  if (!hang || !move || !card) return;
  if (!window.matchMedia("(min-width:1100px) and (hover:hover) and (pointer:fine)").matches) return;
  var RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var rib = [document.getElementById("idRibL"), document.getElementById("idRibR")];
  var wea = [document.getElementById("idWeaL"), document.getElementById("idWeaR")];
  var sti = [document.getElementById("idStiL"), document.getElementById("idStiR")];
  var gol = [document.getElementById("idGolL"), document.getElementById("idGolR")];
  var weave = document.getElementById("idweave");
  /* anchors in strap-SVG coords (0 = card centre column); clip rest 106px down */
  var AX = [-30, 30], CLIP_Y = 106, NAT = 112;
  var x = 0, y = RM ? 0 : -168, vx = 0, vy = 0;      /* entrance: start tucked at nav */
  var rot = 0, rotV = 0, rx = 0, ry = 0;             /* rotation + inertia, 3D tilt */
  var tx = 0, ty = 0, dragging = false, raf = 0, last = 0, t0 = performance.now();
  var entered = RM, enterAt = t0 + 420;               /* drop after a beat */
  var proxX = 0, proxY = 0, proxTX = 0, proxTY = 0;  /* magnetic cursor lean */
  var hover = 0, hoverT = 0;                          /* hover lift 0..1 */

  function strap(i, cx, cy, tension) {
    var ax = AX[i], ay = 2;
    var dx = cx - ax, dy = cy - ay;
    var len = Math.hypot(dx, dy) || 1;
    var ux = dx / len, uy = dy / len, px = -uy, py = ux;
    var w = 17 - 5 * tension;                          /* thins under tension */
    var slack = Math.max(0, NAT - len);
    var sag = Math.min(30, slack * 0.45) * (1 - tension);
    var bow = (i === 0 ? -1 : 1) * Math.min(13, slack * 0.2);
    var mx = (ax + cx) / 2 + px * bow, my = (ay + cy) / 2 + sag;
    var hw = w / 2;
    function pt(bx, by, s) { return (bx + px * hw * s).toFixed(1) + " " + (by + py * hw * s).toFixed(1); }
    var d = "M" + pt(ax, ay, 1) + " Q" + (mx + px * hw).toFixed(1) + " " + (my + py * hw).toFixed(1) +
      " " + pt(cx, cy, 1) + " L" + pt(cx, cy, -1) +
      " Q" + (mx - px * hw).toFixed(1) + " " + (my - py * hw).toFixed(1) +
      " " + pt(ax, ay, -1) + " Z";
    rib[i].setAttribute("d", d); wea[i].setAttribute("d", d);
    var c = "M" + ax + " " + ay + " Q" + mx.toFixed(1) + " " + my.toFixed(1) + " " + cx.toFixed(1) + " " + cy.toFixed(1);
    sti[i].setAttribute("d", c); gol[i].setAttribute("d", c);
    sti[i].style.strokeDasharray = (5 + tension * 4) + " " + (5 + tension * 3); /* stitching stretches */
  }
  function render(now) {
    var dist = Math.hypot(x, y);
    var strapLen = Math.hypot(x, CLIP_Y + y - 2);
    var tension = Math.max(0, Math.min(1, (strapLen - NAT) / 190)); /* true stretch */
    if (dragging) tension = Math.max(tension, Math.min(1, dist / 300));
    var speed = Math.hypot(vx, vy);
    /* tremble at near-max tension while held */
    var jx = 0, jy = 0;
    if (dragging && tension > 0.72) {
      var amp = (tension - 0.72) * 5;
      jx = Math.sin(now * 0.09) * amp; jy = Math.cos(now * 0.11) * amp * 0.7;
    }
    var sq = 1 + 0.028 * tension + Math.min(0.02, speed / 45000); /* stretch squash */
    var lift = 1 + hover * 0.018;
    move.style.transform = "translate(" + (x + jx).toFixed(1) + "px," + (y + jy - hover * 3).toFixed(1) +
      "px) rotate(" + rot.toFixed(2) + "deg) scale(" + ((2 - sq) * lift).toFixed(3) + "," + (sq * lift).toFixed(3) + ")";
    tilt.style.transform = "rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg)";
    if (straps) straps.style.transform = "translate(" + (-x * 0.045).toFixed(1) + "px," + (-y * 0.03).toFixed(1) + "px)"; /* parallax */
    strap(0, x + jx - 4, CLIP_Y + y + jy, tension);
    strap(1, x + jx + 4, CLIP_Y + y + jy, tension);
    if (weave) weave.setAttribute("patternTransform",
      "rotate(35) scale(1 " + (1 + tension * 1.1).toFixed(2) + ")"); /* fabric weave stretches */
    var st = hang.style;
    st.setProperty("--shine", (18 + rot * 1.7 + ry * 1.2).toFixed(1) + "%");
    st.setProperty("--shinex", (32 + ry * 2.4 + proxX * 1.2).toFixed(1) + "%");
    st.setProperty("--shiney", (16 - rx * 2.2 + proxY * 1.4).toFixed(1) + "%");
    st.setProperty("--holo", (20 + rot * 10 + ry * 7).toFixed(0) + "deg");
    st.setProperty("--holob", (1 + Math.min(0.35, Math.abs(ry) / 45)).toFixed(2));
    st.setProperty("--ring", (rot * 1.5 + vx * 0.05).toFixed(1) + "deg");
    st.setProperty("--glow", (tension > 0.55 ? Math.pow(tension - 0.55, 2) * 42 : 0).toFixed(1) + "px");
    st.setProperty("--shx", (-x * 0.13 - rot * 1.2).toFixed(1) + "px");
    st.setProperty("--shy", (26 + Math.max(0, y) * 0.11 + dist * 0.05 - hover * 5).toFixed(1) + "px");
    st.setProperty("--shb", (38 + dist * 0.1 + hover * 8).toFixed(1) + "px");
    st.setProperty("--sha", (0.55 - Math.min(0.16, dist / 1600) - hover * 0.07).toFixed(2));
  }
  function step(t) {
    raf = requestAnimationFrame(step);
    var dt = Math.min(0.033, (t - last) / 1000 || 0.016); last = t;
    var gx = 0, gy = 0, k, c;
    if (!entered && t < enterAt && !dragging) { render(t); return; } /* held at nav */
    if (dragging) { gx = tx; gy = ty; k = 110; c = 15; }
    else if (RM) { k = 220; c = 30; }
    else if (!entered) { k = 40; c = 3.4; }                          /* entrance bounce */
    else {
      var s = (t - t0) / 1000;
      gx = Math.sin(s * 0.9) * 4.5 + proxX;
      gy = Math.cos(s * 0.9) * 1.6 + proxY;
      k = 52; c = 4.6;                                               /* rubber-band overshoot */
    }
    var sp = Math.hypot(vx, vy), drag = 0.0016 * sp;                 /* air damping */
    vx += (k * (gx - x) - c * vx - drag * vx) * dt;
    vy += (k * (gy - y) - c * vy - drag * vy) * dt;
    x += vx * dt; y += vy * dt;
    if (!entered && Math.abs(y) < 3 && Math.abs(vy) < 26) entered = true;
    /* rotational inertia: angle springs after strap direction, slight overshoot */
    var rTarget = Math.max(-19, Math.min(19, vx * 0.022 + x * 0.035));
    rotV += (62 * (rTarget - rot) - 9.5 * rotV) * dt;
    rot += rotV * dt;
    /* 3D tilt from velocity + proximity */
    var ryT = Math.max(-18, Math.min(18, vx * -0.03 - x * 0.02 + proxX * 0.55));
    var rxT = Math.max(-13, Math.min(13, vy * 0.016 - proxY * 0.5));
    ry += (ryT - ry) * Math.min(1, dt * 7);
    rx += (rxT - rx) * Math.min(1, dt * 7);
    proxX += (proxTX - proxX) * Math.min(1, dt * 4);
    proxY += (proxTY - proxY) * Math.min(1, dt * 4);
    hover += (hoverT - hover) * Math.min(1, dt * 8);
    render(t);
  }
  function start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } }
  function flip() {
    var on = card.classList.toggle("flipped");
    card.setAttribute("aria-pressed", on ? "true" : "false");
  }
  function burst() {
    if (RM || !sparks || !sparks.animate) return;
    var cx = 85 + x, cy = 104 + 150 + y;
    for (var i = 0; i < 11; i++) {
      var p = document.createElement("i"), sz = 3 + Math.random() * 3.5;
      p.style.cssText = "left:" + cx + "px;top:" + cy + "px;width:" + sz + "px;height:" + sz + "px";
      sparks.appendChild(p);
      var a = Math.random() * Math.PI * 2, d = 42 + Math.random() * 78;
      var dx = Math.cos(a) * d, dy = Math.sin(a) * d - 26;
      p.animate([
        { transform: "translate(-50%,-50%) scale(1)", opacity: 0.95 },
        { transform: "translate(calc(-50% + " + dx.toFixed(0) + "px),calc(-50% + " + (dy + 46).toFixed(0) + "px)) scale(.15)", opacity: 0 }
      ], { duration: 620 + Math.random() * 320, easing: "cubic-bezier(.17,.67,.35,1)" })
        .onfinish = (function (el) { return function () { el.remove(); }; })(p);
    }
  }
  card.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); }
  });
  card.addEventListener("pointerenter", function () { hoverT = 1; });
  card.addEventListener("pointerleave", function () { hoverT = 0; });
  /* magnetic awareness: lean gently toward a nearby cursor */
  var proxQueued = false;
  addEventListener("pointermove", function (e) {
    if (dragging || RM || proxQueued) return;
    proxQueued = true;
    requestAnimationFrame(function () {
      proxQueued = false;
      var r = card.getBoundingClientRect();
      var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      var d = Math.hypot(dx, dy);
      if (d < 280 && d > 1) {
        var f = (1 - d / 280) * 11;
        proxTX = dx / d * f; proxTY = dy / d * f * 0.7;
      } else { proxTX = 0; proxTY = 0; }
    });
  }, { passive: true });
  setTimeout(function () { hang.classList.add("idtouched"); }, 10000); /* hint auto-fade */
  card.addEventListener("pointerdown", function (e) {
    if (e.button !== 0) return;
    e.preventDefault(); dragging = true; entered = true; start();
    hang.classList.add("idtouched");
    var sx = e.clientX, sy = e.clientY, ox = x, oy = y, moved = 0, down = performance.now();
    tx = x; ty = y;
    card.setPointerCapture(e.pointerId);
    function moveFn(ev) {
      var ddx = ox + (ev.clientX - sx), ddy = oy + (ev.clientY - sy);
      moved = Math.max(moved, Math.hypot(ev.clientX - sx, ev.clientY - sy));
      var d = Math.hypot(ddx, ddy); /* nonlinear resistance, soft cap ~300px */
      if (d > 170) {
        var eff = 170 + 130 * (1 - Math.exp(-(d - 170) / 130));
        ddx *= eff / d; ddy *= eff / d;
      }
      var r = hang.getBoundingClientRect(); /* soft viewport bounds */
      ddx = Math.max(-r.left + 30, Math.min(innerWidth - r.right - 30, ddx));
      ddy = Math.max(-150, Math.min(innerHeight - r.top - 480, ddy));
      tx = ddx; ty = ddy;
    }
    function up() {
      card.removeEventListener("pointermove", moveFn);
      card.removeEventListener("pointerup", up);
      card.removeEventListener("pointercancel", up);
      dragging = false; /* velocity carries into the spring: rubber-band snap */
      if (moved < 6 && performance.now() - down < 450) flip();
      else if (Math.hypot(x, y) > 75) burst();
    }
    card.addEventListener("pointermove", moveFn);
    card.addEventListener("pointerup", up);
    card.addEventListener("pointercancel", up);
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else start();
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (en) {
      if (en[0].isIntersecting) start();
      else { cancelAnimationFrame(raf); raf = 0; }
    }).observe(hang);
  }
  render(performance.now()); start();
})();
