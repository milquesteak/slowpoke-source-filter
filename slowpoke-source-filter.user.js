// ==UserScript==
// @name         Slowpoke Pics Source Filter
// @namespace    http://tampermonkey.net/
// @version      3.0
// @description  Filter Slowpoke Pics sources with ✅/❌ checkboxes.
// @author       milquesteak
// @match        https://slow.pics/c/*
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    let enabledSources = new Set();
    let totalSources = 0;

    function injectCSS() {
        const style = document.createElement('style');
        style.textContent = `
            #images-dropdown input[type="checkbox"].source-filter-checkbox,
            .dropdown-menu input[type="checkbox"].source-filter-checkbox,
            input.source-filter-checkbox[type="checkbox"] {
                -webkit-appearance: checkbox !important;
                -moz-appearance: checkbox !important;
                appearance: checkbox !important;
                width: 18px !important;
                height: 18px !important;
                min-width: 18px !important;
                min-height: 18px !important;
                max-width: 18px !important;
                max-height: 18px !important;
                margin: 0 8px 0 0 !important;
                padding: 0 !important;
                display: inline-block !important;
                vertical-align: middle !important;
                position: relative !important;
                opacity: 1 !important;
                visibility: visible !important;
                pointer-events: auto !important;
                border: 1px solid #888 !important;
                background: white !important;
            }
            .dropdown-item.source-filter-item {
                display: flex !important;
                align-items: center !important;
                padding: 0.25rem 1rem !important;
            }
            .source-filter-text {
                flex: 1 !important;
                vertical-align: middle !important;
            }
        `;
        document.head.appendChild(style);
    }

    function init() {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', setup);
        } else {
            setup();
        }
    }

    function setup() {
        injectCSS();

        const imagesDropdown = document.getElementById('images-dropdown');
        if (!imagesDropdown) {
            setTimeout(setup, 500);
            return;
        }

        let dropdownItems = imagesDropdown.querySelectorAll('a.dropdown-item[id^="dropdown-image-"]');
        totalSources = dropdownItems.length;

        if (totalSources === 0) {
            setTimeout(setup, 500);
            return;
        }

        for (let i = 0; i < totalSources; i++) {
            enabledSources.add(i);
        }

        function cleanNavbarText() {
            const activeImageName = document.getElementById('active-image-name');
            const hiddenImageName = document.getElementById('hidden-image-name');

            if (activeImageName) {
                const text = activeImageName.textContent;
                const cleaned = text.replace(/[✅❌]\s*/g, '');
                if (text !== cleaned) {
                    activeImageName.textContent = cleaned;
                }
            }

            if (hiddenImageName) {
                const text = hiddenImageName.textContent;
                const cleaned = text.replace(/[✅❌]\s*/g, '');
                if (text !== cleaned) {
                    hiddenImageName.textContent = cleaned;
                }
            }
        }

        const activeImageName = document.getElementById('active-image-name');
        if (activeImageName) {
            const navbarObserver = new MutationObserver(cleanNavbarText);
            navbarObserver.observe(activeImageName, {
                childList: true,
                characterData: true,
                subtree: true
            });
        }

        const hiddenImageName = document.getElementById('hidden-image-name');
        if (hiddenImageName) {
            const hiddenObserver = new MutationObserver(cleanNavbarText);
            hiddenObserver.observe(hiddenImageName, {
                childList: true,
                characterData: true,
                subtree: true
            });
        }

        function refreshCheckboxes() {
            dropdownItems = imagesDropdown.querySelectorAll('a.dropdown-item[id^="dropdown-image-"]');

            const existingCheckbox = imagesDropdown.querySelector('.text-checkbox');
            if (!existingCheckbox) {
                addCheckboxesToDropdown(dropdownItems);

                const existingShowAll = Array.from(imagesDropdown.querySelectorAll('a.dropdown-item'))
                    .find(item => item.textContent.includes('Show All Sources'));
                if (!existingShowAll) {
                    addShowAllButton(imagesDropdown);
                }
            }
        }

        imagesDropdown.addEventListener('shown.bs.dropdown', refreshCheckboxes);

        const dropdownTrigger = document.getElementById('images');
        if (dropdownTrigger) {
            dropdownTrigger.addEventListener('click', function() {
                setTimeout(refreshCheckboxes, 150);
            });
        }

        const observer = new MutationObserver(function(mutations) {
            const hasRelevantChanges = mutations.some(mutation => {
                return Array.from(mutation.addedNodes).some(node =>
                    node.nodeType === 1 && (node.matches('a.dropdown-item') || node.querySelector('a.dropdown-item'))
                ) || Array.from(mutation.removedNodes).some(node =>
                    node.nodeType === 1 && node.classList && node.classList.contains('text-checkbox')
                );
            });

            if (hasRelevantChanges) {
                setTimeout(refreshCheckboxes, 200);
            }
        });

        observer.observe(imagesDropdown, {
            childList: true,
            subtree: true
        });

        overrideKeyboardNavigation();

        overrideClickNavigation();
    }

    function addCheckboxesToDropdown(dropdownItems) {
        dropdownItems.forEach((item, index) => {
            const originalText = item.textContent.trim();
            const isEnabled = enabledSources.has(index);
            const initialEmoji = isEnabled ? '✅' : '❌';

            item.innerHTML = `
                <span class="text-checkbox" data-checked="${isEnabled}" id="text-checkbox-${index}"
                      style="display: inline-block !important; width: 24px !important; font-size: 16px !important;
                             cursor: pointer !important; user-select: none !important; margin-right: 6px !important;
                             text-align: center !important;">${initialEmoji}</span>
                <span class="source-filter-text">${originalText}</span>
            `;

            item.style.cssText = 'display: block !important; padding: 0.25rem 1rem !important;';

            const checkbox = item.querySelector('.text-checkbox');

            if (!checkbox) return;

            checkbox.addEventListener('click', function(e) {
                e.stopPropagation();
                e.preventDefault();

                const isChecked = this.getAttribute('data-checked') === 'true';
                const newChecked = !isChecked;

                if (isChecked && enabledSources.size === 1) {
                    const originalText = this.textContent;
                    this.textContent = '⚠️';
                    setTimeout(() => {
                        this.textContent = originalText;
                    }, 200);
                    return;
                }

                this.setAttribute('data-checked', newChecked.toString());

                if (newChecked) {
                    this.textContent = '✅';
                    enabledSources.add(index);
                } else {
                    this.textContent = '❌';
                    enabledSources.delete(index);
                }
            });
        });
    }

    function addShowAllButton(dropdown) {
        const dividers = dropdown.querySelectorAll('.dropdown-divider');
        const lastDivider = dividers[dividers.length - 1];

        if (lastDivider) {
            const showAllItem = document.createElement('a');
            showAllItem.href = '#';
            showAllItem.className = 'dropdown-item';
            showAllItem.style.cssText = 'text-align: center !important;';
            showAllItem.textContent = '✅ Show All Sources';

            showAllItem.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();

                for (let i = 0; i < totalSources; i++) {
                    enabledSources.add(i);
                    const checkbox = document.getElementById(`text-checkbox-${i}`);
                    if (checkbox) {
                        checkbox.setAttribute('data-checked', 'true');
                        checkbox.textContent = '✅';
                    }
                }
            });

            dropdown.insertBefore(showAllItem, lastDivider);
        }
    }

    function getCurrentImageIndex() {
        const activeItem = document.querySelector('#images-dropdown a.dropdown-item.active');
        if (activeItem) {
            const match = activeItem.id.match(/dropdown-image-(\d+)/);
            if (match) {
                return parseInt(match[1]);
            }
        }
        return 0;
    }

    function getNextEnabledIndex(currentIndex, direction) {
        if (enabledSources.size === 0 || enabledSources.size === totalSources) {
            return (currentIndex + direction + totalSources) % totalSources;
        }

        if (enabledSources.size === 1) {
            return Array.from(enabledSources)[0];
        }

        let nextIndex = currentIndex;
        let attempts = 0;
        const maxAttempts = totalSources;

        do {
            nextIndex = direction > 0
                ? (nextIndex + 1) % totalSources
                : (nextIndex - 1 + totalSources) % totalSources;
            attempts++;

            if (enabledSources.has(nextIndex)) {
                return nextIndex;
            }
        } while (attempts < maxAttempts);

        return currentIndex;
    }

    function switchToImage(imageIndex) {
        const dropdownItem = document.getElementById(`dropdown-image-${imageIndex}`);
        if (dropdownItem) {
            dropdownItem.click();
        }
    }

    function overrideKeyboardNavigation() {
        document.addEventListener('keydown', function(e) {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
                    return;
                }

                if (enabledSources.size === totalSources || enabledSources.size === 0) {
                    return;
                }

                if (enabledSources.size === 1) {
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                }

                const currentIndex = getCurrentImageIndex();
                const direction = e.key === 'ArrowRight' ? 1 : -1;
                const nextIndex = getNextEnabledIndex(currentIndex, direction);

                if (nextIndex !== currentIndex) {
                    e.preventDefault();
                    e.stopPropagation();
                    switchToImage(nextIndex);
                }
            }
        }, true);
    }

    function overrideClickNavigation() {
        const imageContainer = document.querySelector('.image-container');
        if (imageContainer) {
            const image = imageContainer.querySelector('#image');
            if (image) {
                image.addEventListener('click', function(e) {
                    if (enabledSources.size === totalSources || enabledSources.size === 0) {
                        return;
                    }

                    if (enabledSources.size === 1) {
                        e.preventDefault();
                        e.stopPropagation();
                        return;
                    }

                    const currentIndex = getCurrentImageIndex();
                    const nextIndex = getNextEnabledIndex(currentIndex, 1);

                    if (nextIndex !== currentIndex) {
                        e.preventDefault();
                        e.stopPropagation();
                        switchToImage(nextIndex);
                    }
                }, true);
            }
        }
    }

    init();
})();
