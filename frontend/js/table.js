/**
 * ExcelAI – Data Table Renderer
 * Renders data into paginated HTML tables with type badges and live search.
 */

const DataTable = (() => {
    const ROWS_PER_PAGE = 50;
    let currentPage = 1;
    let cachedData = null;
    let searchTerm = '';
    let activeFilter = null; // { column, value }

    function render(data) {
        cachedData = data;
        currentPage = 1;
        searchTerm = '';
        const searchInput = document.getElementById('tableSearch');
        if (searchInput) searchInput.value = '';
        _renderPage();
        _renderPagination();
        _updateInfo();

        // Show table, hide empty state
        document.getElementById('dataTable').classList.remove('hidden');
        document.getElementById('tableEmpty').style.display = 'none';
    }

    function initSearch() {
        const searchInput = document.getElementById('tableSearch');
        if (!searchInput) return;
        let debounce = null;
        searchInput.addEventListener('input', () => {
            clearTimeout(debounce);
            debounce = setTimeout(() => {
                searchTerm = searchInput.value.trim().toLowerCase();
                currentPage = 1;
                _renderPage();
                _renderPagination();
                _updateInfo();
            }, 250);
        });
    }

    function setFilter(column, value) {
        if (!cachedData) return;
        activeFilter = { column, value };
        currentPage = 1;
        _renderPage();
        _renderPagination();
        _updateInfo();
    }

    function clearFilter() {
        activeFilter = null;
        currentPage = 1;
        _renderPage();
        _renderPagination();
        _updateInfo();
    }

    function _getFilteredRows() {
        if (!cachedData) return [];
        let rows = cachedData.rows;

        // Apply column-specific cross-filter first
        if (activeFilter && activeFilter.column) {
            const colIndex = cachedData.columns.indexOf(activeFilter.column);
            if (colIndex > -1) {
                // If value is null, filter out, otherwise strict match (or contains). Let's do exact match string.
                rows = rows.filter(r => String(r[colIndex]) === String(activeFilter.value));
            }
        }

        if (!searchTerm) return rows;
        return rows.filter(row =>
            row.some(cell => String(cell).toLowerCase().includes(searchTerm))
        );
    }

    function _renderPage() {
        if (!cachedData) return;

        const { columns, dtypes } = cachedData;
        const filteredRows = _getFilteredRows();
        const start = (currentPage - 1) * ROWS_PER_PAGE;
        const end = Math.min(start + ROWS_PER_PAGE, filteredRows.length);
        const pageRows = filteredRows.slice(start, end);

        // Header
        const thead = document.getElementById('dataTableHead');
        thead.innerHTML = `<tr>
            <th>#</th>
            ${columns.map((c) => {
                const dtype = dtypes ? dtypes[c] || '' : '';
                const badge = _dtypeBadge(dtype);
                return `<th>${_escHtml(c)}${badge}</th>`;
            }).join('')}
        </tr>`;

        // Body
        const tbody = document.getElementById('dataTableBody');
        if (pageRows.length === 0 && searchTerm) {
            tbody.innerHTML = `<tr><td colspan="${columns.length + 1}" style="text-align:center;padding:32px;color:var(--text-muted)">No rows match "${_escHtml(searchTerm)}"</td></tr>`;
        } else {
            tbody.innerHTML = pageRows.map((row, ri) => {
                return `<tr>
                    <td class="row-index">${start + ri + 1}</td>
                    ${row.map(cell => {
                        const cellStr = String(cell).toLowerCase();
                        const highlighted = searchTerm && cellStr.includes(searchTerm)
                            ? _highlightMatch(String(cell), searchTerm)
                            : _escHtml(cell);
                        return `<td>${highlighted}</td>`;
                    }).join('')}
                </tr>`;
            }).join('');
        }
    }

    function _highlightMatch(cellText, term) {
        if (!term) return _escHtml(cellText);
        const escaped = _escHtml(cellText);
        const regex = new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
        return escaped.replace(regex, '<mark class="search-highlight">$1</mark>');
    }

    function _renderPagination() {
        if (!cachedData) return;
        const filteredRows = _getFilteredRows();
        const totalPages = Math.ceil(filteredRows.length / ROWS_PER_PAGE);
        const container = document.getElementById('pagination');

        if (totalPages <= 1) {
            container.innerHTML = '';
            return;
        }

        let html = '';
        html += `<button class="page-btn" data-page="prev" ${currentPage === 1 ? 'disabled' : ''}>‹</button>`;

        const maxVisible = 5;
        let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
        let endPage = Math.min(totalPages, startPage + maxVisible - 1);
        if (endPage - startPage < maxVisible - 1) {
            startPage = Math.max(1, endPage - maxVisible + 1);
        }

        if (startPage > 1) {
            html += `<button class="page-btn" data-page="1">1</button>`;
            if (startPage > 2) html += `<span style="color:var(--text-muted);padding:0 4px">…</span>`;
        }

        for (let p = startPage; p <= endPage; p++) {
            html += `<button class="page-btn ${p === currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`;
        }

        if (endPage < totalPages) {
            if (endPage < totalPages - 1) html += `<span style="color:var(--text-muted);padding:0 4px">…</span>`;
            html += `<button class="page-btn" data-page="${totalPages}">${totalPages}</button>`;
        }

        html += `<button class="page-btn" data-page="next" ${currentPage === totalPages ? 'disabled' : ''}>›</button>`;

        container.innerHTML = html;

        container.querySelectorAll('.page-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const page = btn.dataset.page;
                const filteredTotal = Math.ceil(_getFilteredRows().length / ROWS_PER_PAGE);
                if (page === 'prev') currentPage = Math.max(1, currentPage - 1);
                else if (page === 'next') currentPage = Math.min(filteredTotal, currentPage + 1);
                else currentPage = parseInt(page);
                _renderPage();
                _renderPagination();
                _updateInfo();
            });
        });
    }

    function _updateInfo() {
        if (!cachedData) return;
        const filteredRows = _getFilteredRows();
        const total = filteredRows.length;
        const start = total > 0 ? (currentPage - 1) * ROWS_PER_PAGE + 1 : 0;
        const end = Math.min(currentPage * ROWS_PER_PAGE, total);
        const allTotal = cachedData.rows.length;
        const filtered = searchTerm ? ` (filtered from ${allTotal})` : '';
        document.getElementById('tableInfo').textContent =
            `Showing ${start}–${end} of ${total} rows${filtered} · ${cachedData.columns.length} columns`;
    }

    function _dtypeBadge(dtype) {
        if (!dtype) return '';
        let label = 'text';
        if (dtype.includes('int') || dtype.includes('float')) label = 'num';
        else if (dtype.includes('datetime')) label = 'date';
        else if (dtype.includes('bool')) label = 'bool';
        return `<span class="dtype-badge">${label}</span>`;
    }

    function _escHtml(val) {
        if (val === null || val === undefined || val === '') return '<span style="color:var(--text-muted)">—</span>';
        const div = document.createElement('div');
        div.textContent = String(val);
        return div.innerHTML;
    }

    function getColumns() {
        return cachedData ? cachedData.columns : [];
    }

    function getFilteredRows() {
        return _getFilteredRows();
    }

    return { render, getColumns, initSearch, setFilter, clearFilter, getFilteredRows };
})();
