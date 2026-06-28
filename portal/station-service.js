import { stations } from './data-module.js';
import { escapeHtml } from './utils.js';

// Central single source of stations cache
if (!window.mrrts_station_cache) {
  window.mrrts_station_cache = stations;
}

export const StationService = {
  getStations() {
    return window.mrrts_station_cache;
  },

  search(query) {
    if (!query) return [];
    const normalized = query.toLowerCase().trim();
    if (!normalized) return [];

    const stationsList = this.getStations();
    const exactCode = [];
    const startsWithCode = [];
    const partialMatch = [];

    for (let i = 0; i < stationsList.length; i++) {
      const s = stationsList[i];
      const sCode = s.code.toLowerCase();
      const sName = s.name.toLowerCase();

      if (sCode === normalized) {
        exactCode.push(s);
      } else if (sCode.startsWith(normalized)) {
        startsWithCode.push(s);
      } else if (sName.includes(normalized) || (s.division && s.division.toLowerCase().includes(normalized))) {
        partialMatch.push(s);
      }
    }

    // Merge in prioritized order and cap at 10 suggestions
    const results = [...exactCode, ...startsWithCode, ...partialMatch];
    return results.slice(0, 10);
  }
};

export class StationAutocomplete {
  constructor(inputElement, onSelect = null) {
    if (!inputElement) return;
    this.input = inputElement;
    this.onSelect = onSelect;

    // Turn off browser native autocompletion and datalist overrides
    this.input.removeAttribute('list');
    this.input.setAttribute('autocomplete', 'off');
    this.input.setAttribute('autocorrect', 'off');
    this.input.setAttribute('autocapitalize', 'off');
    this.input.setAttribute('spellcheck', 'false');

    this.dropdown = null;
    this.selectedIndex = -1;
    this.suggestions = [];
    this.debounceTimer = null;

    // Bind event handlers
    this.handleFocus = this.handleFocus.bind(this);
    this.handleInput = this.handleInput.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleBlur = this.handleBlur.bind(this);

    this.setupListeners();
  }

  setupListeners() {
    this.input.addEventListener('input', this.handleInput);
    this.input.addEventListener('keydown', this.handleKeyDown);
    this.input.addEventListener('blur', this.handleBlur);
  }

  destroy() {
    this.removeDropdown();
    this.input.removeEventListener('input', this.handleInput);
    this.input.removeEventListener('keydown', this.handleKeyDown);
    this.input.removeEventListener('blur', this.handleBlur);
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
  }

  handleFocus() {
    // Do nothing on focus
  }

  handleInput() {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    // 250ms debouncer
    this.debounceTimer = setTimeout(() => {
      this.triggerSearch(this.input.value);
    }, 250);
  }

  triggerSearch(val) {
    const trimmed = val.trim();
    if (trimmed.length < 1) {
      this.suggestions = [];
      this.selectedIndex = -1;
      this.removeDropdown();
      return;
    }
    
    // If code or name matches format like 'MYS - Mysuru Central', strip prefix
    let query = trimmed;
    if (trimmed.includes(' - ')) {
      query = trimmed.split(' - ')[0];
    }
    this.suggestions = StationService.search(query);
    this.selectedIndex = -1;
    this.renderDropdown();
  }

  renderDropdown() {
    this.removeDropdown();
    if (this.suggestions.length === 0) return;

    // Do not render if the input element has lost focus
    if (document.activeElement !== this.input) {
      return;
    }

    this.dropdown = document.createElement('div');
    this.dropdown.className = 'search-suggestions-dropdown';
    this.dropdown.style.position = 'absolute';
    this.dropdown.style.width = `${this.input.offsetWidth}px`;
    
    // Position dynamic overlay below input
    const rect = this.input.getBoundingClientRect();
    this.dropdown.style.top = `${rect.bottom + window.scrollY}px`;
    this.dropdown.style.left = `${rect.left + window.scrollX}px`;
    this.dropdown.style.zIndex = '2000';
    this.dropdown.style.maxHeight = '280px';
    this.dropdown.style.overflowY = 'auto';

    this.dropdown.innerHTML = this.suggestions.map((s, idx) => `
      <div class="suggestion-item d-flex justify-content-between align-items-center p-2 border-bottom" data-index="${idx}" style="cursor:pointer; font-size:0.85rem; background:var(--surface);">
        <div>
          <strong>${escapeHtml(s.name)}</strong>
          <div class="text-muted small">${escapeHtml(s.division)} Division · ${escapeHtml(s.type)}</div>
        </div>
        <span class="badge bg-secondary text-white">${escapeHtml(s.code)}</span>
      </div>
    `).join('');

    document.body.appendChild(this.dropdown);

    // Suggestion select trigger
    this.dropdown.querySelectorAll('.suggestion-item').forEach(item => {
      item.addEventListener('mousedown', (e) => {
        e.preventDefault(); // prevent blur input event from hiding suggestion early
        const idx = Number(item.dataset.index);
        this.selectItem(idx);
      });
    });
  }

  removeDropdown() {
    if (this.dropdown) {
      this.dropdown.remove();
      this.dropdown = null;
    }
  }

  handleBlur() {
    // Keep brief timeout to register click event handlers
    setTimeout(() => {
      this.removeDropdown();
    }, 220);
  }

  selectItem(idx) {
    const station = this.suggestions[idx];
    if (station) {
      this.input.value = `${station.code} - ${station.name}`;
      this.removeDropdown();
      if (this.onSelect) {
        this.onSelect(station);
      }
      this.input.dispatchEvent(new Event('change'));
      this.input.dispatchEvent(new Event('input'));
    }
  }

  handleKeyDown(e) {
    if (!this.dropdown) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.selectedIndex = (this.selectedIndex + 1) % this.suggestions.length;
      this.highlightItem();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.selectedIndex = (this.selectedIndex - 1 + this.suggestions.length) % this.suggestions.length;
      this.highlightItem();
    } else if (e.key === 'Enter') {
      if (this.selectedIndex >= 0) {
        e.preventDefault();
        this.selectItem(this.selectedIndex);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      this.removeDropdown();
    }
  }

  highlightItem() {
    const items = this.dropdown.querySelectorAll('.suggestion-item');
    items.forEach((item, idx) => {
      if (idx === this.selectedIndex) {
        item.style.backgroundColor = 'rgba(18, 65, 173, 0.12)';
        item.scrollIntoView({ block: 'nearest' });
      } else {
        item.style.backgroundColor = 'var(--surface)';
      }
    });
  }
}

// Automatically disable autocomplete on all page input fields to guarantee complete privacy
function enforceGlobalPrivacy() {
  document.querySelectorAll('input').forEach(input => {
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('spellcheck', 'false');
  });
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', enforceGlobalPrivacy);
} else {
  enforceGlobalPrivacy();
}
