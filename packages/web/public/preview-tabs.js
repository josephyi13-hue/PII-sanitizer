(function () {
  var card = document.querySelector("[data-preview-card]");
  if (!card) {
    return;
  }

  var tabs = Array.prototype.slice.call(card.querySelectorAll('[role="tab"]'));
  var panels = Array.prototype.slice.call(card.querySelectorAll('[role="tabpanel"]'));

  function activate(panelId) {
    tabs.forEach(function (tab) {
      var selected = tab.getAttribute("aria-controls") === panelId;
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      tab.tabIndex = selected ? 0 : -1;
    });
    panels.forEach(function (panel) {
      panel.hidden = panel.id !== panelId;
    });
  }

  tabs.forEach(function (tab, index) {
    tab.addEventListener("click", function () {
      activate(tab.getAttribute("aria-controls"));
    });

    tab.addEventListener("keydown", function (event) {
      var nextIndex = index;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        nextIndex = (index + 1) % tabs.length;
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        nextIndex = (index - 1 + tabs.length) % tabs.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = tabs.length - 1;
      } else {
        return;
      }

      event.preventDefault();
      var nextTab = tabs[nextIndex];
      nextTab.focus();
      activate(nextTab.getAttribute("aria-controls"));
    });
  });
})();
