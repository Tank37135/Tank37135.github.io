(function () {
    'use strict';

    var storageKey = 'tidal-theme';
    var saved = null;

    try {
        saved = window.localStorage.getItem(storageKey);
    } catch (error) {
        saved = null;
    }

    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme = saved === 'light' || saved === 'dark'
        ? saved
        : (prefersDark ? 'dark' : 'light');

    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;

    var themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) {
        themeColor.setAttribute('content', theme === 'dark' ? '#0c0a08' : '#f4f6f2');
    }
})();
