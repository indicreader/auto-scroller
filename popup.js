// InfiniteScroll Pro - Popup Controller

document.addEventListener("DOMContentLoaded", () => {
  // Elements
  const powerCard = document.querySelector(".power-card");
  const powerBtn = document.getElementById("powerBtn");
  const statusText = document.getElementById("statusText");
  const speedSlider = document.getElementById("speedSlider");
  const speedVal = document.getElementById("speedVal");
  const pagerToggle = document.getElementById("pagerToggle");
  const pagerModeRow = document.getElementById("pagerModeRow");
  const pagerLimitRow = document.getElementById("pagerLimitRow");
  const pageLimitInput = document.getElementById("pageLimitInput");
  const applyLimitBtn = document.getElementById("applyLimitBtn");
  const modeClick = document.getElementById("modeClick");
  const modeAppend = document.getElementById("modeAppend");
  const currentDomainText = document.getElementById("currentDomain");
  const domainToggleBtn = document.getElementById("domainToggleBtn");
  const optionsBtn = document.getElementById("optionsBtn");
  const speedTicks = document.querySelectorAll(".speed-ticks span");

  let currentTabId = null;
  let currentUrl = "";
  let currentHost = "";
  let isSiteEnabled = true;

  // 1. Get active tab information
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs.length === 0) return;
    const tab = tabs[0];
    currentTabId = tab.id;
    currentUrl = tab.url || "";
    
    try {
      if (currentUrl.startsWith("http") || currentUrl.startsWith("https")) {
        const urlObj = new URL(currentUrl);
        currentHost = urlObj.hostname;
        currentDomainText.textContent = currentHost;
      } else {
        currentDomainText.textContent = "System Page";
        domainToggleBtn.style.display = "none";
      }
    } catch (e) {
      currentDomainText.textContent = "Unknown Site";
      domainToggleBtn.style.display = "none";
    }

    // Load configurations
    loadSettings();
  });

  // 2. Load configurations from storage
  function loadSettings() {
    chrome.storage.local.get({
      scrollingActive: false,
      scrollSpeed: 30,
      autoPager: true,
      pagerMode: "click",
      pageLimit: 0,
      doubleClickToggle: true,
      debugMode: false,
      blacklist: []
    }, (items) => {
      // Set slider & speed badge
      speedSlider.value = items.scrollSpeed;
      speedVal.textContent = items.scrollSpeed;
      updateTickHighlight(items.scrollSpeed);

      // Set pager limit
      pageLimitInput.value = items.pageLimit;

      // Set pager toggles
      pagerToggle.checked = items.autoPager;
      togglePagerModeVisibility(items.autoPager);

      // Set pager modes
      setPagerModeUI(items.pagerMode);

      // Check if current domain is blacklisted
      if (currentHost) {
        isSiteEnabled = !items.blacklist.includes(currentHost);
        updateDomainBtnUI(isSiteEnabled);
      }

      // Query content script for exact runtime status (to handle manual pauses via double click)
      if (currentTabId && isSiteEnabled) {
        chrome.tabs.sendMessage(currentTabId, { action: "getStatus" }, (response) => {
          if (chrome.runtime.lastError || !response) {
            // Content script not ready or injected, use storage state
            updatePowerUI(items.scrollingActive);
          } else {
            // Update UI based on actual tab state
            updatePowerUI(response.isScrolling && !response.isPaused);
          }
        });
      } else {
        updatePowerUI(false);
      }
    });
  }

  // 3. Update the Power Button / Status UI
  function updatePowerUI(active) {
    if (active) {
      powerCard.classList.add("active");
      statusText.textContent = "RUNNING";
      statusText.className = "status-value running";
    } else {
      powerCard.classList.remove("active");
      statusText.textContent = "PAUSED";
      statusText.className = "status-value paused";
    }
  }

  // Toggle Pager settings visual visibility
  function togglePagerModeVisibility(visible) {
    if (visible) {
      pagerModeRow.classList.add("show");
      pagerLimitRow.classList.add("show");
    } else {
      pagerModeRow.classList.remove("show");
      pagerLimitRow.classList.remove("show");
    }
  }

  // Set the visual state of the click vs append button group
  function setPagerModeUI(mode) {
    if (mode === "click") {
      modeClick.classList.add("active");
      modeAppend.classList.remove("active");
    } else {
      modeClick.classList.remove("active");
      modeAppend.classList.add("active");
    }
  }

  // Update domain toggle button appearance
  function updateDomainBtnUI(enabled) {
    if (enabled) {
      domainToggleBtn.textContent = "Active";
      domainToggleBtn.className = "btn btn-secondary";
    } else {
      domainToggleBtn.textContent = "Disabled";
      domainToggleBtn.className = "btn btn-secondary disabled-state";
    }
  }

  // Highlight the closest preset tick on the slider
  function updateTickHighlight(val) {
    speedTicks.forEach(tick => {
      const speed = parseInt(tick.getAttribute("data-speed"));
      if (speed === val) {
        tick.classList.add("active");
      } else {
        tick.classList.remove("active");
      }
    });
  }

  // Send message to the current content tab
  function sendMessageToTab(msg) {
    if (currentTabId && isSiteEnabled) {
      chrome.tabs.sendMessage(currentTabId, msg, () => {
        // Suppress any console error warnings
        if (chrome.runtime.lastError) {}
      });
    }
  }

  // Sync settings back to content script
  function syncConfig() {
    chrome.storage.local.get({
      autoPager: true,
      pagerMode: "click",
      pageLimit: 0,
      doubleClickToggle: true,
      debugMode: false
    }, (items) => {
      sendMessageToTab({
        action: "updateConfig",
        autoPager: items.autoPager,
        pagerMode: items.pagerMode,
        pageLimit: items.pageLimit,
        doubleClickToggle: items.doubleClickToggle,
        debugMode: items.debugMode
      });
    });
  }

  // --- Event Listeners ---

  // Power Button Toggled
  powerBtn.addEventListener("click", () => {
    const isCurrentlyActive = powerCard.classList.contains("active");
    const newActiveState = !isCurrentlyActive;
    
    // Save to storage
    chrome.storage.local.set({ scrollingActive: newActiveState }, () => {
      updatePowerUI(newActiveState);
      
      // Notify active tab
      sendMessageToTab({
        action: newActiveState ? "start" : "stop",
        speed: parseInt(speedSlider.value),
        resetCounter: newActiveState
      });
    });
  });

  // Speed Slider input (instant read-out update)
  speedSlider.addEventListener("input", (e) => {
    const val = parseInt(e.target.value);
    speedVal.textContent = val;
    updateTickHighlight(val);
  });

  // Speed Slider changed (save + propagate to page)
  speedSlider.addEventListener("change", (e) => {
    const val = parseInt(e.target.value);
    chrome.storage.local.set({ scrollSpeed: val }, () => {
      sendMessageToTab({ action: "updateSpeed", speed: val });
    });
  });

  // Preset Speed Ticks click
  speedTicks.forEach(tick => {
    tick.addEventListener("click", () => {
      const val = parseInt(tick.getAttribute("data-speed"));
      speedSlider.value = val;
      speedVal.textContent = val;
      updateTickHighlight(val);
      
      chrome.storage.local.set({ scrollSpeed: val }, () => {
        sendMessageToTab({ action: "updateSpeed", speed: val });
      });
    });
  });

  // Auto Pager Toggle Changed
  pagerToggle.addEventListener("change", (e) => {
    const enabled = e.target.checked;
    chrome.storage.local.set({ autoPager: enabled }, () => {
      togglePagerModeVisibility(enabled);
      syncConfig();
    });
  });

  // Mode Selection
  modeClick.addEventListener("click", () => {
    chrome.storage.local.set({ pagerMode: "click" }, () => {
      setPagerModeUI("click");
      syncConfig();
    });
  });

  modeAppend.addEventListener("click", () => {
    chrome.storage.local.set({ pagerMode: "append" }, () => {
      setPagerModeUI("append");
      syncConfig();
    });
  });

  // Page Load Limit input event handler
  pageLimitInput.addEventListener("change", (e) => {
    let val = parseInt(e.target.value);
    if (isNaN(val) || val < 0) val = 0;
    pageLimitInput.value = val;
    chrome.storage.local.set({ pageLimit: val }, () => {
      syncConfig();
    });
  });

  // Apply Limit OK Button Handler
  applyLimitBtn.addEventListener("click", () => {
    let val = parseInt(pageLimitInput.value);
    if (isNaN(val) || val < 0) val = 0;
    pageLimitInput.value = val;
    
    // Save state and enable scrolling immediately
    chrome.storage.local.set({ 
      pageLimit: val,
      scrollingActive: true
    }, () => {
      updatePowerUI(true);
      
      // Notify content script to start scrolling and reset counter with new limit
      if (currentTabId && isSiteEnabled) {
        chrome.tabs.sendMessage(currentTabId, {
          action: "startWithLimit",
          limit: val,
          speed: parseInt(speedSlider.value)
        }, () => {
          if (chrome.runtime.lastError) {}
        });
      }
    });
  });

  // Domain Toggle Button
  domainToggleBtn.addEventListener("click", () => {
    if (!currentHost) return;

    chrome.storage.local.get({ blacklist: [] }, (data) => {
      let blacklist = data.blacklist;
      isSiteEnabled = !isSiteEnabled;
      
      if (isSiteEnabled) {
        // Remove from blacklist
        blacklist = blacklist.filter(item => item !== currentHost);
      } else {
        // Add to blacklist
        if (!blacklist.includes(currentHost)) {
          blacklist.push(currentHost);
        }
        // Force-stop scrolling UI if running
        updatePowerUI(false);
        sendMessageToTab({ action: "stop" });
      }

      chrome.storage.local.set({ blacklist: blacklist }, () => {
        updateDomainBtnUI(isSiteEnabled);
        // Refresh active settings status
        loadSettings();
      });
    });
  });

  // Settings Dashboard Button
  optionsBtn.addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
  });
});
