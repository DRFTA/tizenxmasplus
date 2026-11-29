(function () {
  var TARGET_URL = 'https://christmasplus.tv/home';
  var SEEK_STEP_SECONDS = 10;

  // 1. Redirect to target site if still on TizenBrew host
  if (window.location.hostname !== 'christmasplus.tv') {
    window.location.replace(TARGET_URL);
    return;
  }

  // Locate the active or primary HTML5 <video> element on the page
  function getActiveVideo() {
    var videos = document.querySelectorAll('video');
    if (!videos || videos.length === 0) return null;

    var fallback = null;
    for (var i = 0; i < videos.length; i++) {
      var v = videos[i];
      var rect = v.getBoundingClientRect();
      var isVisible = rect.width > 0 && rect.height > 0 && window.getComputedStyle(v).visibility !== 'hidden';

      if (!v.paused && !v.ended) {
        return v;
      }
      if (!fallback && isVisible) {
        fallback = v;
      }
    }
    return fallback || videos[0];
  }

  // Brief on-screen HUD toast so media actions are visibly confirmed on TV
  function showMediaToast(text) {
    var id = '__tizenMediaToast';
    var toast = document.getElementById(id);
    if (!toast) {
      toast = document.createElement('div');
      toast.id = id;
      toast.style.cssText = [
        'position:fixed',
        'top:28px',
        'right:28px',
        'z-index:2147483647',
        'padding:10px 18px',
        'border-radius:8px',
        'background:rgba(15,15,20,0.88)',
        'color:#ffffff',
        'font-family:sans-serif',
        'font-size:20px',
        'font-weight:700',
        'border:2px solid #ff2a2a',
        'box-shadow:0 6px 20px rgba(0,0,0,0.6)',
        'pointer-events:none',
        'opacity:0',
        'transition:opacity 0.15s ease'
      ].join(';');
      (document.body || document.documentElement).appendChild(toast);
    }

    toast.textContent = text;
    toast.style.opacity = '1';

    if (window.__tizenToastTimer) {
      clearTimeout(window.__tizenToastTimer);
    }
    window.__tizenToastTimer = setTimeout(function () {
      toast.style.opacity = '0';
    }, 1200);
  }

  // Handle Samsung Tizen media remote keys against the HTML5 video element
  function handleMediaKey(code) {
    var video = getActiveVideo();
    if (!video) return false;

    if (code === 415) { // Play
      if (video.paused) {
        var playPromise = video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(function () {});
        }
      }
      showMediaToast('▶ Play');
      return true;
    }

    if (code === 19) { // Pause
      if (!video.paused) {
        video.pause();
      }
      showMediaToast('❚❚ Pause');
      return true;
    }

    if (code === 413) { // Stop
      video.pause();
      try {
        video.currentTime = 0;
      } catch (err) {}
      showMediaToast('■ Stop');
      return true;
    }

    if (code === 412) { // Rewind (-10s)
      var nextRewind = Math.max(0, (video.currentTime || 0) - SEEK_STEP_SECONDS);
      try {
        video.currentTime = nextRewind;
      } catch (err) {}
      showMediaToast('⏪ -' + SEEK_STEP_SECONDS + 's');
      return true;
    }

    if (code === 417) { // Fast-Forward (+10s)
      var duration = isFinite(video.duration) ? video.duration : Infinity;
      var nextForward = Math.min(duration, (video.currentTime || 0) + SEEK_STEP_SECONDS);
      try {
        video.currentTime = nextForward;
      } catch (err) {}
      showMediaToast('⏩ +' + SEEK_STEP_SECONDS + 's');
      return true;
    }

    return false;
  }

  function initTVNavigation() {
    if (window.__tizenSpatialNavLoaded) return;
    window.__tizenSpatialNavLoaded = true;

    // 2. Inject high-visibility TV focus ring styles
    var style = document.createElement('style');
    style.textContent = [
      '*:focus {',
      '  outline: 4px solid #ff2a2a !important;',
      '  outline-offset: 3px !important;',
      '  box-shadow: 0 0 14px rgba(255, 42, 42, 0.85) !important;',
      '  transition: outline 0.1s ease !important;',
      '}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);

    // 3. Collect visible focusable elements (links, buttons, cards, inputs)
    function getFocusableElements() {
      var selector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"]), [role="button"], video';
      var nodes = document.querySelectorAll(selector);
      var visible = [];
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        var rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && window.getComputedStyle(el).visibility !== 'hidden') {
          if (!el.hasAttribute('tabindex')) {
            el.setAttribute('tabindex', '0');
          }
          visible.push(el);
        }
      }
      return visible;
    }

    // 4. Spatial navigation engine (finds nearest candidate in D-pad direction)
    function moveFocus(direction) {
      var elements = getFocusableElements();
      if (!elements.length) return;

      var current = document.activeElement;
      if (!current || elements.indexOf(current) === -1) {
        elements[0].focus();
        elements[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      var curRect = current.getBoundingClientRect();
      var curX = curRect.left + curRect.width / 2;
      var curY = curRect.top + curRect.height / 2;

      var bestCandidate = null;
      var bestScore = Infinity;

      for (var i = 0; i < elements.length; i++) {
        var candidate = elements[i];
        if (candidate === current) continue;

        var rect = candidate.getBoundingClientRect();
        var candX = rect.left + rect.width / 2;
        var candY = rect.top + rect.height / 2;
        var dx = candX - curX;
        var dy = candY - curY;

        var valid = false;
        var primaryDist = 0;
        var secondaryDist = 0;

        if (direction === 'left' && dx < -5) {
          valid = true;
          primaryDist = Math.abs(dx);
          secondaryDist = Math.abs(dy);
        } else if (direction === 'right' && dx > 5) {
          valid = true;
          primaryDist = Math.abs(dx);
          secondaryDist = Math.abs(dy);
        } else if (direction === 'up' && dy < -5) {
          valid = true;
          primaryDist = Math.abs(dy);
          secondaryDist = Math.abs(dx);
        } else if (direction === 'down' && dy > 5) {
          valid = true;
          primaryDist = Math.abs(dy);
          secondaryDist = Math.abs(dx);
        }

        if (valid) {
          var score = primaryDist + secondaryDist * 2.5;
          if (score < bestScore) {
            bestScore = score;
            bestCandidate = candidate;
          }
        }
      }

      if (bestCandidate) {
        bestCandidate.focus();
        bestCandidate.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      } else if (direction === 'down') {
        window.scrollBy(0, 300);
      } else if (direction === 'up') {
        window.scrollBy(0, -300);
      }
    }

    // 5. Bind Tizen Remote Keycodes (Media Keys, Arrows, Enter/OK, Return/Back)
    document.addEventListener('keydown', function (e) {
      var code = e.keyCode;

      if (code === 415 || code === 19 || code === 413 || code === 412 || code === 417) {
        if (handleMediaKey(code)) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
      }

      if (code === 37) {        // Left
        e.preventDefault();
        moveFocus('left');
      } else if (code === 38) { // Up
        e.preventDefault();
        moveFocus('up');
      } else if (code === 39) { // Right
        e.preventDefault();
        moveFocus('right');
      } else if (code === 40) { // Down
        e.preventDefault();
        moveFocus('down');
      } else if (code === 13) { // OK / Enter
        var active = document.activeElement;
        if (active && active !== document.body) {
          e.preventDefault();
          active.click();
        }
      } else if (code === 10009 || code === 27) { // Tizen Return / Back
        e.preventDefault();
        if (window.history.length > 1) {
          window.history.back();
        } else if (typeof tizen !== 'undefined' && tizen.application) {
          tizen.application.getCurrentApplication().exit();
        }
      }
    }, true);

    setTimeout(function () {
      var initial = getFocusableElements();
      if (initial.length > 0 && (!document.activeElement || document.activeElement === document.body)) {
        initial[0].focus();
      }
    }, 1200);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTVNavigation);
  } else {
    initTVNavigation();
  }
})();