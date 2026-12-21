(function () {
  "use strict";

  var RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isSaveData = !!(navigator.connection && navigator.connection.saveData);
  if (isSaveData) document.documentElement.classList.add("sd");

  /* =========================================================
     Mobile Menu
     ========================================================= */
  var menuBtn = document.getElementById("menuBtn");
  var mobileMenu = document.getElementById("mobileMenu");

  function closeMenu() {
    mobileMenu.classList.remove("open");
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.setAttribute("aria-label", "Open menu");
  }

  menuBtn.addEventListener("click", function () {
    var open = mobileMenu.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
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

  /* =========================================================
     Glass Pill Nav Lens, Scroll Spy & Drag
     ========================================================= */
  var navLinksEl = document.getElementById("navLinks");
  var lens = document.getElementById("navLens");
  var bloom = document.getElementById("navBloom");
  var navAnchors = Array.prototype.slice.call(navLinksEl.querySelectorAll("a"));
  var pnav = navLinksEl.closest("nav");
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
  }

  function setActive(a) {
    curAnchor = a;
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

  /* =========================================================
     Project Filtering
     ========================================================= */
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

      if (window.gsap && !RM && !isSaveData && visible.length) {
        window.gsap.fromTo(visible,
          { opacity: 0, y: 16 },
          { opacity: 1, y: 0, duration: 0.36, stagger: 0.06, ease: "power2.out", clearProps: "transform,opacity" }
        );
      }
    });
  });

  /* =========================================================
     Contact Message Form & Year
     ========================================================= */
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

  /* =========================================================
     3D Pointer Tilt & Specular Highlight (Desktop Fine Pointer)
     ========================================================= */
  function initTilt() {
    if (RM || isSaveData || !window.matchMedia("(pointer: fine)").matches) return;
    var tiltEls = document.querySelectorAll("[data-tilt]");

    tiltEls.forEach(function (el) {
      var maxDeg = parseFloat(el.getAttribute("data-tilt")) || 6;
      var raf = 0;
      var lastE = null;

      el.addEventListener("pointerenter", function () {
        el.style.willChange = "transform";
      });

      el.addEventListener("pointermove", function (e) {
        lastE = e;
        if (raf) return;
        raf = requestAnimationFrame(function () {
          raf = 0;
          if (!lastE) return;
          var r = el.getBoundingClientRect();
          var px = (lastE.clientX - r.left) / r.width;
          var py = (lastE.clientY - r.top) / r.height;
          var rx = (0.5 - py) * maxDeg;
          var ry = (px - 0.5) * maxDeg;
          el.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
          el.style.setProperty("--my", (py * 100).toFixed(1) + "%");
          el.style.transform = "perspective(950px) rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg) translateY(-3px)";
        });
      });

      el.addEventListener("pointerleave", function () {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        lastE = null;
        el.style.transform = "";
        el.style.willChange = "auto";
      });
    });
  }

  /* =========================================================
     GSAP + ScrollTrigger Spatial Entrances & Parallax
     ========================================================= */
  function initMotion() {
    if (RM || isSaveData || !window.gsap || !window.ScrollTrigger) return;
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;
    gsap.registerPlugin(ScrollTrigger);

    gsap.from(".hero-stagger", {
      y: 26,
      opacity: 0,
      rotateX: 5,
      duration: 0.72,
      stagger: 0.08,
      ease: "power3.out",
      clearProps: "transform,opacity"
    });

    gsap.utils.toArray(".reveal-up").forEach(function (el) {
      gsap.from(el, {
        y: 24,
        opacity: 0,
        duration: 0.65,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: el,
          start: "top 88%",
          once: true
        }
      });
    });

    [".sgrid", ".skills-grid", ".ledger", ".services-grid", ".cgrid"].forEach(function (containerSel) {
      var container = document.querySelector(containerSel);
      if (!container) return;
      var items = container.querySelectorAll(".reveal-stagger");
      if (!items.length) return;

      gsap.from(items, {
        y: 28,
        opacity: 0,
        rotateX: 4,
        duration: 0.62,
        stagger: 0.09,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: container,
          start: "top 86%",
          once: true
        }
      });
    });

    gsap.utils.toArray(".orb[data-parallax]").forEach(function (orb) {
      var factor = parseFloat(orb.getAttribute("data-parallax")) || 0.12;
      gsap.to(orb, {
        y: function () { return window.innerHeight * factor * 0.8; },
        ease: "none",
        scrollTrigger: {
          trigger: document.body,
          start: "top top",
          end: "bottom bottom",
          scrub: 1.2
        }
      });
    });
  }

  initTilt();
  initMotion();

  /* =========================================================
     Live GitHub API Hydration with 1h Session Cache
     ========================================================= */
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
