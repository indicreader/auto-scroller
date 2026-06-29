// InfiniteScroll Pro - Options Dashboard Controller

document.addEventListener("DOMContentLoaded", () => {
  // Navigation elements
  const navButtons = document.querySelectorAll(".nav-btn");
  const tabContents = document.querySelectorAll(".tab-content");

  // Setting input elements
  const defaultSpeedSlider = document.getElementById("defaultSpeed");
  const speedBadge = document.getElementById("speedBadge");
  const doubleClickCheckbox = document.getElementById("doubleClickToggle");
  const debugModeCheckbox = document.getElementById("debugModeToggle");
  const defaultPageLimitInput = document.getElementById("defaultPageLimit");
  const blacklistTextarea = document.getElementById("blacklistTextarea");
  
  // Actions
  const saveBlacklistBtn = document.getElementById("saveBlacklistBtn");
  const saveStatusText = document.getElementById("saveStatus");

  // 1. Sidebar Tab Switching
  navButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      // Remove active from all buttons
      navButtons.forEach(b => b.classList.remove("active"));
      // Add active to current button
      btn.classList.add("active");

      // Hide all tabs
      tabContents.forEach(tab => tab.classList.remove("active"));
      // Show targeted tab
      const targetId = btn.getAttribute("data-target");
      document.getElementById(targetId).classList.add("active");
    });
  });

  // 2. Load configurations from storage
  chrome.storage.local.get({
    scrollSpeed: 30,
    pageLimit: 0,
    doubleClickToggle: true,
    debugMode: false,
    blacklist: []
  }, (items) => {
    // Populate slider & badge
    defaultSpeedSlider.value = items.scrollSpeed;
    speedBadge.textContent = items.scrollSpeed;

    // Populate checkboxes
    doubleClickCheckbox.checked = items.doubleClickToggle;
    debugModeCheckbox.checked = items.debugMode;

    // Populate default page limit
    defaultPageLimitInput.value = items.pageLimit;

    // Populate blacklist exclusions textarea
    blacklistTextarea.value = items.blacklist.join("\n");
  });

  // 3. Listen to input modifications (Autosave general settings)
  defaultSpeedSlider.addEventListener("input", (e) => {
    const val = parseInt(e.target.value);
    speedBadge.textContent = val;
  });

  defaultSpeedSlider.addEventListener("change", (e) => {
    const val = parseInt(e.target.value);
    chrome.storage.local.set({ scrollSpeed: val });
  });

  doubleClickCheckbox.addEventListener("change", (e) => {
    chrome.storage.local.set({ doubleClickToggle: e.target.checked });
  });

  debugModeCheckbox.addEventListener("change", (e) => {
    chrome.storage.local.set({ debugMode: e.target.checked });
  });

  defaultPageLimitInput.addEventListener("change", (e) => {
    let val = parseInt(e.target.value);
    if (isNaN(val) || val < 0) val = 0;
    defaultPageLimitInput.value = val;
    chrome.storage.local.set({ pageLimit: val });
  });

  // 4. Manual Save for Blacklist area
  saveBlacklistBtn.addEventListener("click", () => {
    const textValue = blacklistTextarea.value;
    // Split lines, trim white space, filter empty values
    const blacklistArray = textValue
      .split("\n")
      .map(line => line.trim())
      .filter(line => line.length > 0);

    chrome.storage.local.set({ blacklist: blacklistArray }, () => {
      // Show saved feedback status
      saveStatusText.classList.add("show");
      setTimeout(() => {
        saveStatusText.classList.remove("show");
      }, 2000);
    });
  });
});
