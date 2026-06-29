// InfiniteScroll Pro - Background Service Worker
// Manages global hotkeys and synchronizes extension state

// Initialize default settings on installation
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get({
    scrollingActive: false,
    scrollSpeed: 30,
    autoPager: true,
    pagerMode: "click",
    doubleClickToggle: true,
    debugMode: false,
    blacklist: []
  }, (items) => {
    chrome.storage.local.set(items);
  });
  console.log("InfiniteScroll Pro background worker initialized.");
});

// Listen for keyboard command triggers (e.g. Alt+S to toggle auto-scroll)
chrome.commands.onCommand.addListener((command) => {
  if (command === "toggle-scroll") {
    // Retrieve the active tab
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs.length === 0) return;
      const activeTab = tabs[0];
      
      // Request active scroll status from tab or storage
      chrome.storage.local.get("scrollingActive", (data) => {
        const newStatus = !data.scrollingActive;
        
        // Save state to storage
        chrome.storage.local.set({ scrollingActive: newStatus }, () => {
          // Tell the content script in the active tab to start or stop
          chrome.tabs.sendMessage(activeTab.id, { 
            action: newStatus ? "start" : "stop",
            speed: data.scrollSpeed
          }, (response) => {
            // If response is undefined, content script might not be injected
            if (chrome.runtime.lastError) {
              console.log("Could not communicate with tab. Content script might not be loaded yet.");
            }
          });
        });
      });
    });
  }
});
