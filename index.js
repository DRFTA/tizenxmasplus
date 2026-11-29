(function () {
  const TARGET_URL = 'https://christmasplus.tv/home';

  // Redirect to the target URL if not already on the domain
  if (window.location.hostname !== 'christmasplus.tv') {
    window.location.replace(TARGET_URL);
    return;
  }

  // Inject basic D-pad focus visibility and Tizen Back-button handling
  window.addEventListener('DOMContentLoaded', function () {
    const style = document.createElement('style');
    style.textContent = `
      *:focus {
        outline: 3px solid #ff3b3b !important;
        outline-offset: 2px !important;
      }
    `;
    document.head.appendChild(style);

    // Handle Tizen TV Return/Back button (keyCode 10009)
    document.addEventListener('keydown', function (e) {
      if (e.keyCode === 10009) {
        if (window.history.length > 1) {
          window.history.back();
        } else if (typeof tizen !== 'undefined' && tizen.application) {
          tizen.application.getCurrentApplication().exit();
        }
      }
    });
  });
})();