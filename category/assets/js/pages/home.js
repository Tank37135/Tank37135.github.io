(function () {
    'use strict';

    const reducedMotion = window.TidalUI
        ? window.TidalUI.reduceMotion
        : window.matchMedia('(prefers-reduced-motion: reduce)');

    requestAnimationFrame(function () {
        document.documentElement.classList.add('motion-ready');
    });

    function icon(name, className) {
        return '<svg class="icon ' + (className || '') + '" aria-hidden="true"><use href="#icon-' + name + '"></use></svg>';
    }

    function formatDate(value) {
        return String(value || '').replace(/-/g, '.');
    }

    function renderHeroFacts(site) {
        const facts = document.getElementById('heroFacts');
        if (!facts || !site.hero || !Array.isArray(site.hero.facts)) return;

        facts.innerHTML = site.hero.facts.map(function (fact) {
            return '<div><dt>' + fact.label + '</dt><dd>' + fact.value + '</dd></div>';
        }).join('');

        document.querySelectorAll('[data-copy-label]').forEach(function (button) {
            if (button.closest('.hero, .footer-cta')) {
                button.dataset.copyLabel = site.hero.primaryLabel;
            }
        });

        document.querySelectorAll('.hero__actions [data-copy-text], .footer-cta [data-copy-text]').forEach(function (label) {
            label.textContent = site.hero.primaryLabel;
        });
    }

    function renderStatement(site) {
        const statement = document.querySelector('[data-word-highlight]');
        if (!statement || !site.statement) return;

        const text = site.statement.text;
        let parts;

        if ('Segmenter' in Intl) {
            const segmenter = new Intl.Segmenter('zh', { granularity: 'word' });
            parts = Array.from(segmenter.segment(text), function (item) {
                return item.segment;
            });
        } else {
            parts = Array.from(text);
        }

        statement.replaceChildren();
        parts.forEach(function (part) {
            const span = document.createElement('span');
            span.className = 'statement__word';
            span.textContent = part;
            statement.appendChild(span);
        });
        statement.classList.add('is-word-ready');

        const note = document.querySelector('[data-site-text="statement.note"]');
        if (note) note.textContent = site.statement.note;

        initWordHighlight(statement);
    }

    function initWordHighlight(statement) {
        const section = statement.closest('.statement');
        const words = Array.from(statement.querySelectorAll('.statement__word'));
        let highlightTicking = false;

        function setAllWords(active) {
            words.forEach(function (word) {
                word.classList.toggle('is-lit', active);
            });
        }

        if (reducedMotion.matches) {
            setAllWords(true);
            return;
        }

        function updateHighlight() {
            highlightTicking = false;
            if (!section) return;

            const rect = section.getBoundingClientRect();
            const start = window.innerHeight * 0.92;
            const travel = rect.height + window.innerHeight * 0.34;
            const progress = Math.max(0, Math.min(1, (start - rect.top) / travel));
            const textWidth = statement.getBoundingClientRect().width;
            const trigger = progress * (textWidth + 80);

            words.forEach(function (word) {
                const wordRect = word.getBoundingClientRect();
                const statementRect = statement.getBoundingClientRect();
                const center = wordRect.left - statementRect.left + wordRect.width / 2;
                word.classList.toggle('is-lit', center <= trigger);
            });
        }

        function scheduleHighlight() {
            if (highlightTicking) return;
            highlightTicking = true;
            window.requestAnimationFrame(updateHighlight);
        }

        window.addEventListener('scroll', scheduleHighlight, { passive: true });
        window.addEventListener('resize', scheduleHighlight);
        updateHighlight();
    }

    function rowsMarkup(rows) {
        return '<dl class="detail-rows">' + rows.map(function (row) {
            return '<div class="detail-row"><dt>' + row.label + '</dt><dd>' + row.value + '</dd></div>';
        }).join('') + '</dl>';
    }

    function specsMarkup(specs) {
        return '<dl class="spec-grid">' + specs.map(function (spec) {
            return '<div class="spec-item"><dt>' + spec.label + '</dt><dd>' + spec.value + '</dd></div>';
        }).join('') + '</dl>';
    }

    function notesMarkup(notes) {
        return '<div class="note-list">' + notes.map(function (note) {
            return [
                '<div class="note-item">',
                '<span class="note-item__mark">' + icon('check') + '</span>',
                '<div><h4>' + note.title + '</h4><p>' + note.description + '</p></div>',
                '</div>'
            ].join('');
        }).join('') + '</div>';
    }

    function panelMarkup(tab) {
        let body = '';
        if (tab.rows) body = rowsMarkup(tab.rows);
        if (tab.specs) body = specsMarkup(tab.specs);
        if (tab.notes) body = notesMarkup(tab.notes);

        return [
            '<div class="server-panel" role="tabpanel" id="panel-' + tab.id + '" aria-labelledby="tab-' + tab.id + '" hidden>',
            '<div class="server-panel__head"><h3>' + tab.title + '</h3><p>' + tab.description + '</p></div>',
            body,
            '</div>'
        ].join('');
    }

    function renderServerTabs(site) {
        const tabsRoot = document.getElementById('serverTabs');
        const panelsRoot = document.getElementById('serverPanels');
        const details = site.serverDetails;
        if (!tabsRoot || !panelsRoot || !details || !Array.isArray(details.tabs)) return;

        const tabs = details.tabs;
        tabsRoot.style.setProperty('--tab-count', tabs.length);
        tabsRoot.innerHTML = '<span class="segmented__indicator" aria-hidden="true"></span>' + tabs.map(function (tab, index) {
            const selected = index === 0 ? 'true' : 'false';
            const tabIndex = index === 0 ? '0' : '-1';
            return [
                '<button class="segmented__button ' + (index === 0 ? 'is-active' : '') + '"',
                ' type="button" role="tab" id="tab-' + tab.id + '"',
                ' aria-selected="' + selected + '" aria-controls="panel-' + tab.id + '"',
                ' tabindex="' + tabIndex + '" data-tab-index="' + index + '">',
                tab.label,
                '</button>'
            ].join('');
        }).join('');

        panelsRoot.innerHTML = tabs.map(panelMarkup).join('');
        const buttons = Array.from(tabsRoot.querySelectorAll('.segmented__button'));
        const panels = Array.from(panelsRoot.querySelectorAll('.server-panel'));

        function activate(index, focus) {
            const nextIndex = Math.max(0, Math.min(tabs.length - 1, index));
            tabsRoot.style.setProperty('--tab-index', nextIndex);

            buttons.forEach(function (button, buttonIndex) {
                const active = buttonIndex === nextIndex;
                button.classList.toggle('is-active', active);
                button.setAttribute('aria-selected', String(active));
                button.tabIndex = active ? 0 : -1;
            });

            panels.forEach(function (panel, panelIndex) {
                const active = panelIndex === nextIndex;
                panel.hidden = !active;
                if (active && !reducedMotion.matches && panel.animate) {
                    panel.animate([
                        { opacity: 0, transform: 'translateY(8px)' },
                        { opacity: 1, transform: 'translateY(0)' }
                    ], {
                        duration: 360,
                        easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
                    });
                }
            });

            if (focus) buttons[nextIndex].focus();
        }

        buttons.forEach(function (button, index) {
            button.addEventListener('click', function () {
                activate(index, false);
            });

            button.addEventListener('keydown', function (event) {
                let next = index;
                if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
                else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
                else if (event.key === 'Home') next = 0;
                else if (event.key === 'End') next = tabs.length - 1;
                else return;

                event.preventDefault();
                activate(next, true);
            });
        });

        activate(0, false);
    }

    function renderWorld(site) {
        const grid = document.getElementById('worldGrid');
        if (!grid || !site.world || !Array.isArray(site.world.items)) return;

        grid.innerHTML = site.world.items.map(function (item) {
            return [
                '<article class="world-card">',
                '<button class="world-card__media image-zoom-trigger" type="button"',
                ' aria-label="查看' + item.title + '实景" aria-haspopup="dialog">',
                '<img src="' + item.image + '" alt="' + item.alt + '" loading="lazy" width="1400" height="1050">',
                '</button>',
                '<div class="world-card__body">',
                '<h3>' + item.title + '</h3>',
                '<p>' + item.description + '</p>',
                '</div>',
                '</article>'
            ].join('');
        }).join('');

        if (window.TidalLightbox) {
            window.TidalLightbox.init('.world-card .image-zoom-trigger');
        }
    }

    function renderOperations(site) {
        const grid = document.getElementById('operationsGrid');
        if (!grid || !site.operations || !Array.isArray(site.operations.items)) return;

        grid.innerHTML = site.operations.items.map(function (item) {
            return [
                '<a class="operation-card" href="' + item.href + '">',
                '<span class="operation-card__top">',
                '<span class="operation-card__icon">' + icon(item.icon) + '</span>',
                '<span class="operation-card__arrow">' + icon('arrow-up-right') + '</span>',
                '</span>',
                '<div><h3>' + item.title + '</h3><p>' + item.description + '</p></div>',
                '</a>'
            ].join('');
        }).join('');
    }

    function renderResources(site) {
        const grid = document.getElementById('resourceGrid');
        if (!grid || !site.resources || !Array.isArray(site.resources.items)) return;

        grid.innerHTML = site.resources.items.map(function (item) {
            return [
                '<a class="resource-card" href="' + item.href + '" target="_blank" rel="noopener noreferrer">',
                '<span class="resource-card__icon">' + icon(item.icon) + '</span>',
                '<h3>' + item.title + '</h3>',
                '<p>' + item.description + '</p>',
                '<span class="resource-card__link">' + item.label + icon('arrow-up-right') + '</span>',
                '</a>'
            ].join('');
        }).join('');
    }

    function renderFaq(site) {
        const list = document.getElementById('faqList');
        if (!list || !site.faq || !Array.isArray(site.faq.items)) return;

        list.innerHTML = site.faq.items.map(function (item) {
            return [
                '<article class="faq-item">',
                '<h3>' + item.question + '</h3>',
                '<p>' + item.answer + '</p>',
                '</article>'
            ].join('');
        }).join('');
    }

    function renderFooterColumns(site) {
        const columns = document.getElementById('footerColumns');
        if (!columns || !site.footer || !Array.isArray(site.footer.columns)) return;

        columns.innerHTML = site.footer.columns.map(function (column) {
            return [
                '<div class="footer-column">',
                '<h3>' + column.title + '</h3>',
                '<ul>',
                column.links.map(function (link) {
                    return '<li><a href="' + link.href + '">' + link.label + '</a></li>';
                }).join(''),
                '</ul>',
                '</div>'
            ].join('');
        }).join('');
    }

    function renderLatestUpdate() {
        const target = document.getElementById('latestUpdate');
        if (!target) return;

        fetch(new URL('assets/data/history.json', window.location.href), { cache: 'no-cache' })
            .then(function (response) {
                if (!response.ok) throw new Error('历史记录读取失败');
                return response.json();
            })
            .then(function (data) {
                const events = Array.isArray(data.events) ? data.events.slice() : [];
                events.sort(function (a, b) {
                    return new Date(b.date) - new Date(a.date);
                });
                const latest = events[0];
                if (!latest) throw new Error('没有历史记录');

                target.innerHTML = [
                    '<span class="latest-update__label">最近更新 · ' + formatDate(latest.date) + '</span>',
                    '<p class="latest-update__text"><strong>' + latest.title + '</strong>' + latest.summary + '</p>'
                ].join('');
            })
            .catch(function () {
                target.innerHTML = [
                    '<span class="latest-update__label">最近更新</span>',
                    '<p class="latest-update__text">历史记录暂不可用，可前往归档页查看。</p>'
                ].join('');
            });
    }

    function initPage(site) {
        if (!site) return;
        renderHeroFacts(site);
        renderStatement(site);
        renderServerTabs(site);
        renderWorld(site);
        renderOperations(site);
        renderResources(site);
        renderFaq(site);
        renderFooterColumns(site);
        renderLatestUpdate();
    }

    if (window.TidalUI && window.TidalUI.siteReady) {
        window.TidalUI.siteReady.then(initPage).catch(function () {
            renderLatestUpdate();
        });
    } else {
        renderLatestUpdate();
    }
})();
