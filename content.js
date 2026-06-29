// InfiniteScroll Pro - Content Script
// Handles smooth auto-scrolling and intelligent auto-paging

let isScrolling = false;
let currentSpeed = 30; // 1 to 100
let autoPagerEnabled = true;
let pagerMode = "click"; // "click" or "append"
let doubleClickToggle = true;
let debugMode = false;

let accumulatedScroll = 0;
let lastTime = 0;
let scrollFrameId = null;
let isPaused = false;
let nextLinkElement = null;
let lastPageUrl = "";
let isPageLoading = false;
let currentPageNumber = 1;
let pagesLoadedCount = parseInt(sessionStorage.getItem("infScrollPagesLoaded")) || 0;
let pageLimit = 0; // 0 = infinite

// Keywords for "next page" detection in different languages
const nextKeywords = [
  "next", "next page", "newer", "older", "older posts", "weiter", "siguiente", "suivant",
  "prossimo", "seguinte", "volgende", "następna", "następny", "следующая", "следующий",
  "下一页", "下一頁", "下页", "下一页 >", "下一页>", "下一页»", "下一页 »", "다음", "다음 페이지",
  "»", ">", "→", "next >", "next»"
];

// Classes/IDs representing next buttons
const nextSelectors = [
  "a[rel='next']",
  "a.next",
  "a.pagination-next",
  "a.btn-next",
  "a.page-next",
  "a.next-page",
  "a[title*='next']",
  "a[title*='Next']",
  "a[aria-label*='next']",
  "a[aria-label*='Next']",
  ".pagination .next a",
  ".pager .next a",
  "a[id*='next']",
  "a[id*='Next']"
];

// Initialize settings from Chrome Storage
function initSettings() {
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
    // Check blacklist first
    const currentDomain = window.location.hostname;
    const isBlacklisted = items.blacklist.some(item => {
      const regex = new RegExp("^" + item.split("*").join(".*") + "$");
      return regex.test(window.location.href) || regex.test(currentDomain);
    });

    if (isBlacklisted) {
      logDebug("Extension disabled on this domain due to blacklist: " + currentDomain);
      return;
    }

    currentSpeed = items.scrollSpeed;
    autoPagerEnabled = items.autoPager;
    pagerMode = items.pagerMode;
    pageLimit = items.pageLimit;
    doubleClickToggle = items.doubleClickToggle;
    debugMode = items.debugMode;

    if (items.scrollingActive) {
      startScrolling();
    }
  });
}

// Log utility
function logDebug(...args) {
  if (debugMode) {
    console.log("[InfiniteScroll Pro]", ...args);
  }
}

// Calculate pixels per second based on slider speed 1-100
function getPixelsPerSecond(speed) {
  // Exponential scaling for a more natural control feel:
  // Speed 1: ~10px/sec
  // Speed 30: ~150px/sec
  // Speed 100: ~1200px/sec
  return Math.round(Math.pow(speed, 1.6) * 0.7 + speed * 8 + 2);
}

// Get the element that actually scrolls the viewport
function getScrollTarget() {
  const doc = document.documentElement;
  const body = document.body;
  if (!body) return doc;
  
  if (doc.scrollTop > 0) return doc;
  if (body.scrollTop > 0) return body;
  
  // Test scroll
  doc.scrollTop = 1;
  if (doc.scrollTop > 0) {
    doc.scrollTop = 0;
    return doc;
  }
  body.scrollTop = 1;
  if (body.scrollTop > 0) {
    body.scrollTop = 0;
    return body;
  }
  
  return doc;
}

// Scroll animation frame loop
function scrollLoop(time) {
  if (!isScrolling || isPaused) {
    scrollFrameId = null;
    return;
  }

  if (!lastTime) lastTime = time;
  let delta = (time - lastTime) / 1000; // time elapsed in seconds
  lastTime = time;

  // Cap delta to prevent huge jumps (e.g. if the tab was suspended/hidden)
  if (delta > 0.1) delta = 0.1;

  const pps = getPixelsPerSecond(currentSpeed);
  accumulatedScroll += pps * delta;

  const scrollAmount = Math.floor(accumulatedScroll);
  if (scrollAmount >= 1) {
    accumulatedScroll -= scrollAmount;
    const target = getScrollTarget();
    target.scrollTop += scrollAmount;
  }

  // Check pager eligibility
  if (autoPagerEnabled && !isPageLoading) {
    checkAutoPager();
  }

  scrollFrameId = requestAnimationFrame(scrollLoop);
}

// Start scrolling
function startScrolling() {
  if (isScrolling) return;
  isScrolling = true;
  isPaused = false;
  lastTime = 0;
  accumulatedScroll = 0;
  logDebug("Auto-scrolling started. Speed:", currentSpeed, "("+ getPixelsPerSecond(currentSpeed) + " px/s)");
  scrollFrameId = requestAnimationFrame(scrollLoop);
  
  // Show a brief visual toast on the page to indicate active status
  showToast("Auto-Scroll Active");
}

// Stop scrolling
function stopScrolling() {
  isScrolling = false;
  isPaused = false;
  if (scrollFrameId) {
    cancelAnimationFrame(scrollFrameId);
    scrollFrameId = null;
  }
  logDebug("Auto-scrolling stopped.");
  showToast("Auto-Scroll Paused");
}

// Toggle Pause (via double-click or hotkey)
function togglePause() {
  if (!isScrolling) return;
  isPaused = !isPaused;
  logDebug(isPaused ? "Auto-scroll paused." : "Auto-scroll resumed.");
  if (!isPaused) {
    lastTime = 0;
    accumulatedScroll = 0;
    scrollFrameId = requestAnimationFrame(scrollLoop);
    showToast("Resumed");
  } else {
    showToast("Paused");
  }
}

// Visual feedback toast overlay
function showToast(message) {
  let toast = document.getElementById("inf-scroll-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "inf-scroll-toast";
    toast.style.cssText = `
      position: fixed;
      bottom: 24px;
      right: 24px;
      background: rgba(13, 12, 21, 0.85);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border: 1px solid rgba(139, 92, 246, 0.4);
      color: #e2e8f0;
      padding: 10px 18px;
      border-radius: 20px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 13px;
      font-weight: 500;
      z-index: 2147483647;
      pointer-events: none;
      box-shadow: 0 4px 20px rgba(0,0,0,0.3), 0 0 10px rgba(139, 92, 246, 0.2);
      transition: opacity 0.3s, transform 0.3s;
      transform: translateY(10px);
      opacity: 0;
    `;
    document.body.appendChild(toast);
  }
  
  toast.textContent = message;
  toast.style.opacity = "1";
  toast.style.transform = "translateY(0)";
  
  // Clear previous timeouts
  if (toast.timeoutId) clearTimeout(toast.timeoutId);
  
  toast.timeoutId = setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(10px)";
  }, 1800);
}

// Find the link to the next page using selectors and keyword heuristics
function findNextPageLink() {
  // First, check explicit/structured next selectors
  for (let selector of nextSelectors) {
    const element = document.querySelector(selector);
    if (element && isElementVisible(element) && isValidNextLink(element)) {
      return element;
    }
  }

  // Fallback to text matching on all anchor elements
  const anchors = document.getElementsByTagName("a");
  for (let anchor of anchors) {
    if (!isElementVisible(anchor)) continue;
    
    const text = anchor.textContent.trim().toLowerCase();
    if (!text) continue;
    
    // Exact or close match for keyword list
    const isMatch = nextKeywords.some(keyword => {
      // Direct equality or surrounded by spaces/symbols
      if (text === keyword) return true;
      if (text.startsWith(keyword + " ") || text.endsWith(" " + keyword)) return true;
      return false;
    });

    if (isMatch && isValidNextLink(anchor)) {
      return anchor;
    }
  }

  // Search buttons or elements with "next" role
  const buttons = document.querySelectorAll("button, [role='button']");
  for (let btn of buttons) {
    if (!isElementVisible(btn)) continue;
    const text = btn.textContent.trim().toLowerCase();
    if (nextKeywords.includes(text) || text.includes("next page") || text.includes("下一页")) {
      return btn;
    }
  }

  return null;
}

// Validate that a link actually points to another page (not scroll anchor or javascript:void)
function isValidNextLink(element) {
  const href = element.getAttribute("href");
  if (!href) return element.tagName === "BUTTON" || element.getAttribute("role") === "button";
  if (href.startsWith("#")) return false;
  if (href.startsWith("javascript:")) return false;
  if (href === "/") return false;
  return true;
}

// Check if element is visible on the screen
function isElementVisible(element) {
  const rect = element.getBoundingClientRect();
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    window.getComputedStyle(element).display !== "none" &&
    window.getComputedStyle(element).visibility !== "hidden"
  );
}

// Check if we need to load or trigger the next page
function checkAutoPager() {
  const scrollTarget = getScrollTarget();
  const scrollHeight = scrollTarget.scrollHeight;
  const scrollTop = scrollTarget.scrollTop;
  const clientHeight = window.innerHeight;

  // Trigger when reaching close to the bottom (e.g. 1.2 times window height remaining)
  const threshold = clientHeight * 1.5;
  const remainingDistance = scrollHeight - (scrollTop + clientHeight);

  if (remainingDistance < threshold) {
    triggerNextPage();
  }
}

// Activate next page
function triggerNextPage() {
  if (pageLimit > 0 && pagesLoadedCount >= pageLimit) {
    logDebug("Page load limit reached (" + pageLimit + "). Stopping auto-pager.");
    showPageDivider(`Page Limit Reached (${pageLimit} Pages Loaded)`);
    stopScrolling();
    return;
  }

  nextLinkElement = findNextPageLink();
  if (!nextLinkElement) {
    logDebug("Near page bottom, but no Next page link detected.");
    return;
  }

  const nextUrl = nextLinkElement.getAttribute("href");
  // Prevent duplicate load triggers for the same URL
  if (nextUrl && nextUrl === lastPageUrl) return;

  logDebug("Next page link detected! Triggering pagination via mode:", pagerMode);
  isPageLoading = true;
  lastPageUrl = nextUrl;
  currentPageNumber++;
  pagesLoadedCount++;
  sessionStorage.setItem("infScrollPagesLoaded", pagesLoadedCount);

  if (pagerMode === "click") {
    // Show loading bar/indicator
    showPageDivider(`Clicking Next Page (Page ${currentPageNumber})...`);
    setTimeout(() => {
      nextLinkElement.click();
      isPageLoading = false;
    }, 800);
  } else {
    // Append mode - AJAX append
    appendNextPage(nextLinkElement);
  }
}

// Append next page contents asynchronously
async function appendNextPage(linkElement) {
  const url = linkElement.href;
  if (!url) {
    isPageLoading = false;
    return;
  }

  showPageDivider(`Loading Next Page (Page ${currentPageNumber})...`, true);

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("HTTP error " + response.status);
    
    const htmlText = await response.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlText, "text/html");

    // Attempt to identify the main content container in both current page and fetched page
    const mainContainerSelector = findMainContentSelector(document, doc);
    
    if (mainContainerSelector) {
      const sourceContainer = doc.querySelector(mainContainerSelector);
      const targetContainer = document.querySelector(mainContainerSelector);

      if (sourceContainer && targetContainer) {
        logDebug("Appending content using selector:", mainContainerSelector);
        
        // Create separator element
        const separator = document.createElement("div");
        separator.className = "inf-scroll-page-separator";
        separator.style.cssText = `
          display: block;
          width: 100%;
          text-align: center;
          margin: 40px 0;
          padding: 15px;
          border-top: 1px dashed rgba(139, 92, 246, 0.4);
          border-bottom: 1px dashed rgba(139, 92, 246, 0.4);
          background: rgba(139, 92, 246, 0.05);
          color: #8b5cf6;
          font-weight: bold;
          font-family: inherit;
          clear: both;
        `;
        separator.innerHTML = `✦ Page ${currentPageNumber} Loaded ✦`;
        
        // Remove existing temporary loading element
        const tempDivider = document.getElementById("inf-scroll-temp-divider");
        if (tempDivider) tempDivider.remove();

        // Append separator and children of source container
        targetContainer.appendChild(separator);
        
        // Append all child nodes
        const fragment = document.createDocumentFragment();
        while (sourceContainer.firstChild) {
          fragment.appendChild(sourceContainer.firstChild);
        }
        targetContainer.appendChild(fragment);

        // Update current URL and browser history without reloading
        window.history.pushState({}, doc.title, url);
        document.title = doc.title;

        // Re-locate next link elements for the new page layout
        logDebug("Splicing page append successful!");
      } else {
        logDebug("Failed to find source/target container elements even with selector. Falling back to navigation.");
        window.location.href = url;
      }
    } else {
      logDebug("Unable to determine main content container selector. Falling back to navigation.");
      window.location.href = url;
    }
  } catch (error) {
    console.error("[InfiniteScroll Pro] Page append error:", error);
    showPageDivider("Load Failed. Clicking link instead...");
    setTimeout(() => {
      linkElement.click();
    }, 1000);
  } finally {
    isPageLoading = false;
  }
}

// Heuristic to locate the main content element selector common to both documents
function findMainContentSelector(currentDoc, newDoc) {
  // A list of common main content IDs and classes
  const commonSelectors = [
    "article", "main", "[role='main']",
    "#content", ".content", "#main", ".main",
    "#posts", ".posts", "#articles", ".articles",
    ".post-container", ".blog-posts", ".post-feed"
  ];

  for (let selector of commonSelectors) {
    if (currentDoc.querySelector(selector) && newDoc.querySelector(selector)) {
      return selector;
    }
  }

  // Fallback heuristic: find element with largest amount of text or child paragraphs
  // Let's check common parent of all paragraphs
  const currentP = currentDoc.querySelector("p");
  if (currentP && currentP.parentElement) {
    const parent = currentP.parentElement;
    let selector = "";
    if (parent.id) {
      selector = "#" + parent.id;
    } else if (parent.className) {
      selector = "." + parent.className.split(" ").filter(c => c).join(".");
    } else {
      selector = parent.tagName.toLowerCase();
    }
    if (currentDoc.querySelector(selector) && newDoc.querySelector(selector)) {
      return selector;
    }
  }

  return null;
}

// Display temporary loading indicator or divider between pages
function showPageDivider(text, isLoadingState = false) {
  let divider = document.getElementById("inf-scroll-temp-divider");
  if (!divider) {
    divider = document.createElement("div");
    divider.id = "inf-scroll-temp-divider";
    divider.style.cssText = `
      display: block;
      width: 90%;
      max-width: 800px;
      margin: 30px auto;
      padding: 20px;
      text-align: center;
      border: 1px solid rgba(139, 92, 246, 0.2);
      border-radius: 12px;
      background: rgba(13, 12, 21, 0.9);
      color: #a78bfa;
      font-size: 14px;
      font-weight: 500;
      font-family: inherit;
      box-shadow: 0 4px 12px rgba(0,0,0,0.1);
      clear: both;
      transition: all 0.3s;
    `;
    document.body.appendChild(divider);
  }

  if (isLoadingState) {
    divider.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: center; gap: 10px;">
        <svg style="animation: spin 1s linear infinite; width: 18px; height: 18px;" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="12" cy="12" r="10" stroke="rgba(139, 92, 246, 0.2)" stroke-width="4"></circle>
          <path d="M12 2C6.47715 2 2 6.47715 2 12C2 13.5997 2.37562 15.1116 3.0434 16.4526" stroke="#8b5cf6" stroke-width="4" stroke-linecap="round"></path>
        </svg>
        <span>${text}</span>
      </div>
      <style>
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
      </style>
    `;
  } else {
    divider.textContent = text;
  }
}

// Double click gesture handler
document.addEventListener("dblclick", (e) => {
  if (!doubleClickToggle) return;

  // Don't toggle scrolling if the user double-clicked on text inputs, links, buttons, or editable spaces
  const target = e.target;
  const editableTags = ["INPUT", "TEXTAREA", "SELECT", "OPTION", "A", "BUTTON", "LABEL"];
  if (editableTags.includes(target.tagName) || target.isContentEditable || target.closest("a") || target.closest("button")) {
    return;
  }

  // Clear selections caused by double click
  try {
    window.getSelection().removeAllRanges();
  } catch (err) {}

  togglePause();
});

// Arrow Keys navigation support (Left arrow back, Right arrow advance)
document.addEventListener("keydown", (e) => {
  // Ignore when in text inputs
  const activeEle = document.activeElement;
  if (activeEle && (activeEle.tagName === "INPUT" || activeEle.tagName === "TEXTAREA" || activeEle.isContentEditable)) {
    return;
  }

  if (e.key === "ArrowRight") {
    // Check if we can trigger next page manual navigation
    const nextBtn = findNextPageLink();
    if (nextBtn) {
      logDebug("Right Arrow pressed. Navigating to next page.");
      showToast("Next Page");
      nextBtn.click();
    }
  } else if (e.key === "ArrowLeft") {
    // Go back in history
    logDebug("Left Arrow pressed. Navigating back in history.");
    showToast("Previous Page");
    window.history.back();
  }
});

// Listener for messages from background/popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  logDebug("Message received in content script:", message);
  
  if (message.action === "start") {
    currentSpeed = message.speed || currentSpeed;
    if (message.resetCounter) {
      pagesLoadedCount = 0;
      sessionStorage.setItem("infScrollPagesLoaded", 0);
    }
    startScrolling();
    sendResponse({ status: "running" });
  } else if (message.action === "startWithLimit") {
    currentSpeed = message.speed || currentSpeed;
    pageLimit = message.limit;
    pagesLoadedCount = 0; // Reset loaded count so we load N pages from this point forward
    sessionStorage.setItem("infScrollPagesLoaded", 0);
    startScrolling();
    sendResponse({ status: "running" });
  } else if (message.action === "stop") {
    stopScrolling();
    sendResponse({ status: "stopped" });
  } else if (message.action === "updateSpeed") {
    currentSpeed = message.speed;
    logDebug("Speed updated to:", currentSpeed);
    sendResponse({ status: "speedUpdated" });
  } else if (message.action === "updateConfig") {
    autoPagerEnabled = message.autoPager;
    pagerMode = message.pagerMode;
    pageLimit = message.pageLimit;
    doubleClickToggle = message.doubleClickToggle;
    debugMode = message.debugMode;
    sendResponse({ status: "configUpdated" });
  } else if (message.action === "togglePause") {
    togglePause();
    sendResponse({ status: isPaused ? "paused" : "running" });
  } else if (message.action === "getStatus") {
    sendResponse({
      isScrolling: isScrolling,
      isPaused: isPaused,
      speed: currentSpeed,
      autoPager: autoPagerEnabled,
      pagerMode: pagerMode,
      pageLimit: pageLimit,
      doubleClickToggle: doubleClickToggle,
      currentPage: currentPageNumber,
      pagesLoaded: pagesLoadedCount
    });
  }
});

// Initialize on page load
initSettings();
