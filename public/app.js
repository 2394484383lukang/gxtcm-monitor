// SPA Router for GXTCM Monitor
// Dynamically loads tab modules and handles tab switching

(function() {
  'use strict';

  // Current state
  const state = {
    currentTab: 'overview',
    loadedTabs: new Set()
  };

  // DOM Elements
  const tabContentEl = document.getElementById('tab-content');
  const mainTabsEl = document.getElementById('main-tabs');
  const lightboxEl = document.getElementById('lightbox');
  const lightboxImgEl = document.getElementById('lightbox-img');
  const lightboxVideoEl = document.getElementById('lightbox-video');
  const lightboxInfoEl = document.getElementById('lightbox-info');
  const lightboxBackdropEl = lightboxEl.querySelector('.lightbox-backdrop');

  // Shared utilities for all tab modules
  window.utils = {
    formatSize(bytes) {
      if (bytes == null) return '-';
      if (bytes < 1024) return bytes + ' B';
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
      return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    },

    formatTime(ts) {
      const d = new Date(ts);
      return d.toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    },

    formatDuration(seconds) {
      if (seconds == null) return '-';
      if (seconds < 60) return seconds + 's';
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      if (secs === 0) return mins + 'min';
      return mins + 'min ' + secs + 's';
    },

    escapeHtml(str) {
      const div = document.createElement('div');
      div.textContent = str;
      return div.innerHTML;
    },

    async fetchJSON(url) {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }
      return res.json();
    },

    APP_COLORS: {
      chrome: '#2196f3',
      wechat: '#4caf50',
      terminal: '#e94560',
      wps: '#ff9800',
      douban: '#9c27b0',
      'enterprise-wechat': '#00bcd4'
    },

    SENSITIVE_KEYWORDS: [
      'password',
      'pwd',
      'secret',
      'key',
      'token',
      'auth',
      'login',
      'credential'
    ]
  };

  // Load a tab module dynamically
  async function loadTab(tabName) {
    if (state.loadedTabs.has(tabName)) {
      return true;
    }

    try {
      const script = document.createElement('script');
      script.src = `/tabs/${tabName}.js`;
      script.onload = () => {
        state.loadedTabs.add(tabName);
      };
      document.head.appendChild(script);
      return true;
    } catch (err) {
      console.error(`Failed to load tab module: ${tabName}`, err);
      tabContentEl.innerHTML = `<div class="empty-state"><p>加载模块失败: ${tabName}</p></div>`;
      return false;
    }
  }

  // Switch to a tab
  async function switchTab(tabName) {
    if (tabName === state.currentTab) return;

    // Update tab button states
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    state.currentTab = tabName;

    // Show loading state
    tabContentEl.innerHTML = '<div class="loading">加载中...</div>';

    // Load the tab module
    await loadTab(tabName);

    // Call the tab's render method
    const tabModule = window['tab_' + tabName];
    if (tabModule && typeof tabModule.render === 'function') {
      try {
        tabModule.render(tabContentEl);
      } catch (err) {
        console.error(`Failed to render tab: ${tabName}`, err);
        tabContentEl.innerHTML = `<div class="empty-state"><p>渲染失败: ${err.message}</p></div>`;
      }
    } else {
      tabContentEl.innerHTML = `<div class="empty-state"><p>Tab 模块未找到: ${tabName}</p></div>`;
    }
  }

  // Lightbox functions
  function openLightboxImage(src, info) {
    lightboxImgEl.src = src;
    lightboxImgEl.style.display = 'block';
    lightboxVideoEl.style.display = 'none';
    lightboxVideoEl.pause();
    lightboxInfoEl.textContent = info || '';
    lightboxEl.style.display = 'flex';
  }

  function openLightboxVideo(src, info) {
    lightboxVideoEl.src = src;
    lightboxVideoEl.style.display = 'block';
    lightboxImgEl.style.display = 'none';
    lightboxInfoEl.textContent = info || '';
    lightboxEl.style.display = 'flex';
  }

  function closeLightbox() {
    lightboxEl.style.display = 'none';
    lightboxVideoEl.pause();
    lightboxImgEl.src = '';
    lightboxVideoEl.src = '';
    lightboxInfoEl.textContent = '';
  }

  // Initialize tab button click handlers
  function initTabHandlers() {
    mainTabsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn');
      if (btn) {
        const tabName = btn.dataset.tab;
        switchTab(tabName);
      }
    });
  }

  // Initialize lightbox handlers
  function initLightboxHandlers() {
    // Close on backdrop click
    lightboxBackdropEl.addEventListener('click', closeLightbox);

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeLightbox();
      }
    });
  }

  // Initialize the app
  function init() {
    initTabHandlers();
    initLightboxHandlers();

    // Load default tab
    switchTab(state.currentTab);
  }

  // Start the app when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
