(function () {
    'use strict';

    const scriptUrl = document.currentScript
        ? document.currentScript.src
        : new URL('assets/js/shared.js', window.location.href).href;
    const dataUrl = new URL('../data/site.json', scriptUrl);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const desktopQuery = window.matchMedia('(min-width: 1025px)');
    const themeStorageKey = 'tidal-theme';

    const header = document.getElementById('siteHeader');
    const menu = document.getElementById('siteMenu');
    const menuToggle = document.getElementById('siteMenuToggle');
    const menuPanel = menu ? menu.querySelector('.site-mobile-menu__panel') : null;
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMsg');
    const scrollProgress = document.getElementById('scrollProgress');

    let menuOpen = false;
    let menuHideTimer = null;
    let lastFocusedElement = null;
    let toastTimer = null;
    let themeTransitionTimer = null;
    let copyTimers = new WeakMap();
    let scrollTicking = false;
    let siteData = null;

    function getPathValue(source, path) {
        return path.split('.').reduce(function (value, key) {
            return value && Object.prototype.hasOwnProperty.call(value, key)
                ? value[key]
                : undefined;
        }, source);
    }

    function getCurrentPageKey() {
        if (document.body && document.body.dataset.pageKey) {
            return document.body.dataset.pageKey;
        }
        const path = window.location.pathname.replace(/\\/g, '/');
        const knownPages = ['rules', 'operations', 'bans', 'archive', 'privacy'];
        return knownPages.find(function (key) {
            return path.includes('/' + key + '/');
        }) || 'home';
    }

    function getSiteRoot() {
        const brand = document.querySelector('.site-brand');
        return brand ? brand.getAttribute('href') || './' : './';
    }

    function createBrandMark() {
        return [
            '<span class="site-brand__mark" aria-hidden="true">',
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">',
            '<path d="M4 8h12M7 12h13M4 16h11"></path>',
            '</svg>',
            '</span>'
        ].join('');
    }

    function renderBrand(data, root) {
        document.querySelectorAll('.site-brand').forEach(function (brand) {
            brand.setAttribute('href', root);
            brand.setAttribute('aria-label', data.brand.name + '首页');
            brand.innerHTML = createBrandMark() + [
                '<span>',
                '<span class="site-brand__name">' + data.brand.name + '</span>',
                '<span class="site-brand__latin">' + data.brand.latin + '</span>',
                '</span>'
            ].join('');
        });
    }

    function renderNavItems(list, data, root, activeKey) {
        if (!list) return;
        list.innerHTML = data.navigation.map(function (item) {
            const href = root + item.href;
            const current = item.key === activeKey ? ' aria-current="page"' : '';
            return '<li><a href="' + href + '"' + current + '>' + item.label + '</a></li>';
        }).join('');
    }

    function renderNavigation(data, root) {
        const activeKey = getCurrentPageKey();
        document.querySelectorAll('.site-nav ul, .site-mobile-nav ul').forEach(function (list) {
            renderNavItems(list, data, root, activeKey);
        });
    }

    function setTextBindings(data) {
        document.querySelectorAll('[data-site-text]').forEach(function (element) {
            const value = getPathValue(data, element.dataset.siteText);
            if (value !== undefined && value !== null) {
                element.textContent = String(value);
            }
        });

        document.querySelectorAll('[data-server-host]').forEach(function (element) {
            element.textContent = data.server.host;
        });

        document.querySelectorAll('[data-server-capacity]').forEach(function (element) {
            element.textContent = data.server.capacity + ' 人';
        });

        document.querySelectorAll('[data-server-version]').forEach(function (element) {
            element.textContent = data.server.version;
        });

        document.querySelectorAll('[data-server-runtime]').forEach(function (element) {
            element.textContent = data.server.runtime;
        });

        document.querySelectorAll('[data-site-year]').forEach(function (element) {
            element.textContent = String(new Date().getFullYear());
        });
    }

    function renderLegacyFooter(data) {
        document.querySelectorAll('.footer-info').forEach(function (element) {
            element.innerHTML = [
                '<span>' + data.server.host + '</span>',
                '<span>' + data.server.capacity + ' 人容量</span>',
                '<span>' + data.brand.name + '</span>'
            ].join('');
        });

        document.querySelectorAll('.footer').forEach(function (element) {
            const socials = element.querySelector('.socials');
            if (socials) {
                socials.querySelectorAll('a').forEach(function (link) {
                    const href = link.getAttribute('href');
                    if (!href || href === '#') {
                        link.remove();
                    }
                });
                if (!socials.children.length) {
                    socials.hidden = true;
                }
            }
        });
    }

    function applySiteData(data) {
        siteData = data;
        const root = getSiteRoot();
        renderBrand(data, root);
        renderNavigation(data, root);
        setTextBindings(data);
        renderLegacyFooter(data);
        document.body.classList.add('site-data-ready');
    }

    const siteReady = fetch(dataUrl, { cache: 'no-cache' })
        .then(function (response) {
            if (!response.ok) {
                throw new Error('站点数据读取失败：' + response.status);
            }
            return response.json();
        })
        .then(function (data) {
            applySiteData(data);
            return data;
        })
        .catch(function (error) {
            console.error(error);
            document.body.classList.add('site-data-unavailable');
            return null;
        });

    function updateScrollState() {
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;

        if (header) {
            header.classList.toggle('is-scrolled', scrollTop > 24);
        }

        if (scrollProgress) {
            const scrollable = document.documentElement.scrollHeight - window.innerHeight;
            const progress = scrollable > 0 ? Math.min(1, scrollTop / scrollable) : 0;
            scrollProgress.style.transform = 'scaleX(' + progress + ')';
            scrollProgress.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
        }

        scrollTicking = false;
    }

    function requestScrollUpdate() {
        if (!scrollTicking) {
            scrollTicking = true;
            window.requestAnimationFrame(updateScrollState);
        }
    }

    window.addEventListener('scroll', requestScrollUpdate, { passive: true });
    window.addEventListener('resize', requestScrollUpdate);
    updateScrollState();

    function openMenu() {
        if (!menu || !menuToggle || menuOpen) return;
        window.clearTimeout(menuHideTimer);
        lastFocusedElement = document.activeElement;
        menu.hidden = false;
        menu.setAttribute('aria-hidden', 'false');
        menuToggle.setAttribute('aria-expanded', 'true');
        menuToggle.setAttribute('aria-label', '关闭导航菜单');
        document.body.classList.add('menu-open');
        menuOpen = true;

        requestAnimationFrame(function () {
            menu.classList.add('is-open');
            window.setTimeout(function () {
                const firstLink = menuPanel && menuPanel.querySelector('.site-mobile-nav a');
                if (firstLink) firstLink.focus();
            }, reducedMotion.matches ? 0 : 220);
        });
    }

    function closeMenu(restoreFocus) {
        if (!menu || !menuToggle || !menuOpen) return;
        menu.classList.remove('is-open');
        menu.setAttribute('aria-hidden', 'true');
        menuToggle.setAttribute('aria-expanded', 'false');
        menuToggle.setAttribute('aria-label', '打开导航菜单');
        document.body.classList.remove('menu-open');
        menuOpen = false;

        menuHideTimer = window.setTimeout(function () {
            menu.hidden = true;
        }, reducedMotion.matches ? 0 : 220);

        if (restoreFocus) {
            const target = lastFocusedElement || menuToggle;
            target.focus();
        }
    }

    if (menuToggle) {
        menuToggle.addEventListener('click', function () {
            if (menuOpen) {
                closeMenu(true);
            } else {
                openMenu();
            }
        });
    }

    if (menu) {
        menu.querySelectorAll('[data-menu-close]').forEach(function (button) {
            button.addEventListener('click', function () {
                closeMenu(true);
            });
        });

        menu.querySelectorAll('.site-mobile-nav a').forEach(function (link) {
            link.addEventListener('click', function () {
                closeMenu(false);
            });
        });
    }

    document.addEventListener('keydown', function (event) {
        if (!menuOpen) return;

        if (event.key === 'Escape') {
            event.preventDefault();
            closeMenu(true);
            return;
        }

        if (event.key !== 'Tab' || !menuPanel) return;

        const focusable = Array.from(
            menuPanel.querySelectorAll('a[href], button:not([disabled])')
        ).filter(function (element) {
            return element.offsetParent !== null;
        });

        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    });

    desktopQuery.addEventListener('change', function (event) {
        if (event.matches && menuOpen) closeMenu(false);
    });

    function showToast(message) {
        if (!toast || !toastMessage) return;
        toastMessage.textContent = message;
        toast.classList.add('show');
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(function () {
            toast.classList.remove('show');
        }, 2800);
    }

    function readSavedTheme() {
        try {
            return window.localStorage.getItem(themeStorageKey);
        } catch (error) {
            return null;
        }
    }

    function persistTheme(theme) {
        try {
            window.localStorage.setItem(themeStorageKey, theme);
        } catch (error) {
            // Theme still applies for the current page when storage is unavailable.
        }
    }

    function updateThemeToggle(button) {
        if (!button) return;
        const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
        const nextLabel = theme === 'dark' ? '切换到亮色主题' : '切换到暗色主题';
        button.setAttribute('aria-label', nextLabel);
        button.setAttribute('title', nextLabel);
        button.setAttribute('aria-pressed', String(theme === 'light'));
    }

    function applyTheme(nextTheme, persist) {
        const theme = nextTheme === 'dark' ? 'dark' : 'light';
        const previousTheme = document.documentElement.dataset.theme;

        document.documentElement.dataset.theme = theme;
        document.documentElement.style.colorScheme = theme;

        const themeColor = document.querySelector('meta[name="theme-color"]');
        if (themeColor) {
            themeColor.setAttribute('content', theme === 'dark' ? '#0c0a08' : '#f4f6f2');
        }

        document.querySelectorAll('[data-theme-toggle]').forEach(updateThemeToggle);

        if (persist) {
            persistTheme(theme);
        }

        if (previousTheme && previousTheme !== theme && !reducedMotion.matches) {
            document.documentElement.classList.add('theme-switching');
            window.clearTimeout(themeTransitionTimer);
            themeTransitionTimer = window.setTimeout(function () {
                document.documentElement.classList.remove('theme-switching');
            }, 460);
        }
    }

    function createThemeToggle() {
        const actions = document.querySelector('.site-header .site-actions');
        if (!actions || actions.querySelector('[data-theme-toggle]')) {
            document.querySelectorAll('[data-theme-toggle]').forEach(updateThemeToggle);
            return;
        }

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'theme-toggle';
        button.dataset.themeToggle = '';
        button.innerHTML = [
            '<svg class="theme-toggle__icon theme-toggle__sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">',
            '<circle cx="12" cy="12" r="3.5"></circle>',
            '<path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path>',
            '</svg>',
            '<svg class="theme-toggle__icon theme-toggle__moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">',
            '<path d="M20 15.2A8.5 8.5 0 0 1 8.8 4 8.5 8.5 0 1 0 20 15.2Z"></path>',
            '</svg>'
        ].join('');

        updateThemeToggle(button);
        button.addEventListener('click', function () {
            const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
            const next = current === 'dark' ? 'light' : 'dark';
            applyTheme(next, true);
            showToast(next === 'light' ? '已切换到亮色主题' : '已切换到暗色主题');
        });

        const menuButton = actions.querySelector('.site-menu-toggle');
        actions.insertBefore(button, menuButton || null);
    }

    function animateCopyFeedback(button) {
        if (!button || reducedMotion.matches || !button.animate) return;
        button.getAnimations().forEach(function (animation) {
            animation.cancel();
        });
        button.animate([
            { transform: 'scale(0.97)' },
            { transform: 'scale(1.012)' },
            { transform: 'scale(1)' }
        ], {
            duration: 360,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        });
    }

    function setCopyState(button, copied) {
        if (!button) return;
        const label = button.querySelector('[data-copy-text]');
        const baseLabel = button.dataset.copyLabel || '复制服务器地址';
        window.clearTimeout(copyTimers.get(button));
        button.classList.toggle('is-copied', copied);
        if (label) {
            label.textContent = copied ? '已复制' : baseLabel;
        }

        if (copied) {
            animateCopyFeedback(button);
            copyTimers.set(button, window.setTimeout(function () {
                button.classList.remove('is-copied');
                if (label) label.textContent = baseLabel;
            }, 1800));
        }
    }

    function fallbackCopy(text) {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();

        try {
            return document.execCommand('copy');
        } catch (error) {
            return false;
        } finally {
            textarea.remove();
        }
    }

    function copyIp(button) {
        const host = siteData ? siteData.server.host : 'mc.tank37135.cn';

        function success() {
            setCopyState(button, true);
            showToast('已复制服务器地址：' + host);
        }

        function failure() {
            showToast('复制失败，请手动复制：' + host);
        }

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(host)
                .then(success)
                .catch(function () {
                    if (fallbackCopy(host)) {
                        success();
                    } else {
                        failure();
                    }
                });
            return;
        }

        if (fallbackCopy(host)) {
            success();
        } else {
            failure();
        }
    }

    document.querySelectorAll('[data-copy-ip]').forEach(function (button) {
        button.addEventListener('click', function () {
            copyIp(button);
        });
    });

    document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
        anchor.addEventListener('click', function (event) {
            const hash = anchor.getAttribute('href');
            if (!hash || hash === '#') return;

            const target = document.querySelector(hash);
            if (!target) return;

            event.preventDefault();
            target.scrollIntoView({
                behavior: reducedMotion.matches ? 'auto' : 'smooth',
                block: 'start'
            });
            history.pushState(null, '', hash);
            target.setAttribute('tabindex', '-1');
            target.focus({ preventScroll: true });
        });
    });

    createThemeToggle();
    applyTheme(
        document.documentElement.dataset.theme || (darkModeQuery.matches ? 'dark' : 'light'),
        false
    );

    darkModeQuery.addEventListener('change', function (event) {
        if (!readSavedTheme()) {
            applyTheme(event.matches ? 'dark' : 'light', false);
        }
    });

    window.TidalUI = {
        notify: showToast,
        reduceMotion: reducedMotion,
        setTheme: function (theme) {
            applyTheme(theme, true);
        },
        siteReady: siteReady,
        getSiteData: function () {
            return siteData;
        }
    };
})();
