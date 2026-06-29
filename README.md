# InfiniteScroll Pro 🚀

A modern, high-performance, and feature-rich Google Chrome extension that provides premium auto-scrolling and intelligent multi-page document auto-paging (splicing) on any web page. 

## Short Description
An elegant, premium Chrome extension for smooth auto-scrolling and intelligent auto-paging (splicing next pages inline) with customizable speeds, hotkey controls, and page-load limits.

---

## 🌟 Key Features

*   **Smooth Auto-Scrolling**: Continuously scrolls web pages using delta-time based requestAnimationFrame for sub-pixel fluid motion.
*   **Intelligent Auto-Pager (Splicing)**: Automatically detects next-page links, fetches content via AJAX, and splices next page contents directly at the bottom without full page reloads.
*   **Page Load Limit Control**: Set exact counts of pages to load (e.g. stop after loading 3 pages) with an **OK** confirmation button in the UI.
*   **Tab-Persistent Paging**: Counters are kept inside `sessionStorage` to properly track and enforce page load limits across full-document navigations.
*   **Customizable Hotkeys**: Toggle auto-scrolling instantly with customizable shortcut triggers (defaults to `Ctrl+Shift+H`).
*   **Options & Exclusion Settings**: Full-featured dashboard to configure default scroll rates, pager modes, and maintain a domain blacklist to disable automatic execution on specific sites.
*   **Obsidian Dark UI Theme**: Beautiful, glassmorphism inspired card deck interface with micro-animations and status toasts.

---

## 🛠️ Installation

To run this extension locally in developer mode:

1.  Clone this repository to your local machine:
    ```bash
    git clone https://github.com/your-username/auto-scroller.git
    ```
2.  Open **Google Chrome** and navigate to:
    ```
    chrome://extensions
    ```
3.  Toggle the **Developer mode** switch in the top-right corner.
4.  Click the **Load unpacked** button in the top-left.
5.  Select the project directory `d:\plugs\google extention\auto scroller` (or whichever folder contains `manifest.json`).

---

## 📖 Usage Guide

*   **Toggle Auto-Scroll**: Double-click anywhere on a webpage, press `Ctrl+Shift+H`, or toggle the main power switch in the popup card.
*   **Set Paging Limit**: Type a number in the **Page Load Limit** field in the popup, then click **OK** to start a paging-limited session.
*   **Pause Scrolling**: Hovering over the page, focusing inputs, or pressing the spacebar will temporarily pause scrolling.
*   **Exclusion**: Click the "Enable on this site" toggle in the popup to blacklist the current domain.
