/**
 * ExcelAI – Chart Generator (Premium Power BI Edition)
 * Creates Chart.js visualizations with dark theme, smooth animations,
 * detailed hover tooltips, Power BI aesthetics, sparklines and image export.
 */

const Charts = (() => {
    const chartInstances = [];
    const dashChartInstances = [];

    // Premium color palette
    const COLORS = [
        'rgba(129, 140, 248, 0.85)',  // indigo
        'rgba(6, 182, 212, 0.85)',    // cyan
        'rgba(52, 211, 153, 0.85)',   // green
        'rgba(251, 191, 36, 0.85)',   // amber
        'rgba(248, 113, 113, 0.85)',  // red
        'rgba(167, 139, 250, 0.85)',  // violet
        'rgba(244, 114, 182, 0.85)',  // pink
        'rgba(96, 165, 250, 0.85)',   // blue
    ];

    const COLORS_SOLID = COLORS.map(c => c.replace('0.85', '1'));
    const COLORS_HOVER = COLORS.map(c => c.replace('0.85', '0.95'));

    // Default Chart.js dark theme
    Chart.defaults.color = '#8892a8';
    Chart.defaults.borderColor = 'rgba(99, 115, 171, 0.08)';
    Chart.defaults.font.family = "'Inter', sans-serif";

    function destroyAll() {
        chartInstances.forEach(c => c.destroy());
        chartInstances.length = 0;
    }

    function destroyDash() {
        dashChartInstances.forEach(c => c.destroy());
        dashChartInstances.length = 0;
    }

    // ─── Full-size Charts (Charts tab) ───────────────────────────────────────
    async function renderCharts(chartConfigs) {
        destroyAll();
        const container = document.getElementById('chartsContainer');
        container.innerHTML = '';

        if (!chartConfigs || !chartConfigs.length) {
            container.innerHTML = `<div class="empty-state">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
                <p>No chart suggestions available</p>
            </div>`;
            return;
        }

        for (let i = 0; i < chartConfigs.length; i++) {
            const config = chartConfigs[i];
            try {
                const dataRes = await API.chartData({
                    x_column: config.x_column,
                    y_column: config.y_column,
                    aggregation: config.aggregation || 'sum',
                });

                const chartType = _normalizeChartType(config.type);
                const card = document.createElement('div');
                card.className = 'chart-card';
                card.style.setProperty('--delay', `${i * 0.15}s`);
                card.innerHTML = `
                    <div class="chart-card-header">
                        <h4>${_escHtml(config.title)}<span class="chart-type-badge">${chartType}</span></h4>
                        <button class="chart-export-btn" data-chart-idx="${i}" title="Export as PNG">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                        </button>
                    </div>
                    <p class="chart-desc">${_escHtml(config.description || '')}</p>
                    <div class="chart-canvas-wrapper">
                        <canvas id="chart-${i}"></canvas>
                    </div>`;
                container.appendChild(card);

                const ctx = document.getElementById(`chart-${i}`).getContext('2d');
                const chart = _createChart(ctx, chartType, dataRes.labels, dataRes.values, config.title, i, false, config.x_column);
                chartInstances.push(chart);
            } catch (err) {
                console.warn(`Chart ${i} failed:`, err);
            }
        }

        // Bind export buttons
        container.querySelectorAll('.chart-export-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.chartIdx);
                _exportChartPng(chartInstances[idx], `chart_${idx + 1}`);
            });
        });
    }

    // ─── Dashboard Mini Charts ───────────────────────────────────────────────
    async function renderDashCharts(chartConfigs) {
        destroyDash();
        const container = document.getElementById('dashChartsGrid');
        container.innerHTML = '';

        const countEl = document.getElementById('dashChartCount');

        if (!chartConfigs || !chartConfigs.length) {
            container.innerHTML = `<div class="dash-no-charts">No AI chart suggestions yet. Configure your Gemini API key.</div>`;
            countEl.textContent = '0 charts';
            return;
        }

        countEl.textContent = `${chartConfigs.length} chart${chartConfigs.length > 1 ? 's' : ''}`;

        for (let i = 0; i < chartConfigs.length; i++) {
            const config = chartConfigs[i];
            try {
                const dataRes = await API.chartData({
                    x_column: config.x_column,
                    y_column: config.y_column,
                    aggregation: config.aggregation || 'sum',
                });

                const chartType = _normalizeChartType(config.type);
                const idLabel = config.title.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
                const card = document.createElement('div');
                card.className = 'dash-chart-card';
                card.setAttribute('data-id', `chart-${idLabel}`);
                card.style.setProperty('--delay', `${i * 0.12}s`);
                card.innerHTML = `
                    <div class="dash-chart-top">
                        <span class="dash-chart-title">${_escHtml(config.title)}</span>
                        <span class="chart-type-badge">${chartType}</span>
                    </div>
                    <div class="dash-chart-canvas-wrap">
                        <canvas id="dash-chart-${i}"></canvas>
                    </div>`;
                container.appendChild(card);

                const ctx = document.getElementById(`dash-chart-${i}`).getContext('2d');
                const chart = _createChart(ctx, chartType, dataRes.labels, dataRes.values, config.title, i, true, config.x_column);
                dashChartInstances.push(chart);
            } catch (err) {
                console.warn(`Dash chart ${i} failed:`, err);
            }
        }

        if (window.Sortable) {
            Sortable.create(container, {
                group: 'charts',
                animation: 150,
                ghostClass: 'sortable-ghost',
                dragClass: 'sortable-drag',
                handle: '.dash-chart-top',
                store: {
                    get: function (sortable) {
                        const order = localStorage.getItem('excelai_charts');
                        return order ? order.split('|') : [];
                    },
                    set: function (sortable) {
                        const order = sortable.toArray();
                        localStorage.setItem('excelai_charts', order.join('|'));
                    }
                }
            });
        }
    }

    // ─── Chart Factory ───────────────────────────────────────────────────────
    function _createChart(ctx, type, labels, values, title, colorIndex, mini, xColumn) {
        const isPie = type === 'pie' || type === 'doughnut';
        const ci = colorIndex % COLORS.length;

        // Build gradient for area fills
        let areaGradient = null;
        if (type === 'line' || type === 'bar') {
            areaGradient = ctx.createLinearGradient(0, 0, 0, mini ? 140 : 280);
            areaGradient.addColorStop(0, COLORS[ci].replace('0.85', '0.35'));
            areaGradient.addColorStop(1, COLORS[ci].replace('0.85', '0.02'));
        }

        const dataset = {
            data: values,
            label: title,
            borderWidth: isPie ? 2 : (mini ? 2 : 2.5),
            borderRadius: isPie ? 0 : (mini ? 4 : 8),
            hoverOffset: isPie ? 16 : 0,
        };

        if (isPie) {
            dataset.backgroundColor = COLORS.slice(0, values.length);
            dataset.hoverBackgroundColor = COLORS_HOVER.slice(0, values.length);
            dataset.borderColor = 'rgba(8, 11, 22, 0.9)';
        } else if (type === 'line') {
            dataset.fill = true;
            dataset.backgroundColor = areaGradient;
            dataset.borderColor = COLORS_SOLID[ci];
            dataset.tension = 0.4;
            dataset.pointBackgroundColor = COLORS_SOLID[ci];
            dataset.pointBorderColor = '#080b16';
            dataset.pointBorderWidth = mini ? 1 : 2;
            dataset.pointRadius = mini ? 2 : 5;
            dataset.pointHoverRadius = mini ? 5 : 9;
            dataset.pointHoverBorderWidth = 3;
            dataset.pointHoverBorderColor = '#fff';
        } else {
            dataset.backgroundColor = areaGradient || COLORS[ci];
            dataset.borderColor = COLORS_SOLID[ci];
            dataset.hoverBackgroundColor = COLORS_HOVER[ci];
            dataset.borderSkipped = false;
        }

        const total = values.reduce((a, b) => a + (Number(b) || 0), 0);

        const options = {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: isPie ? 'nearest' : 'index',
                intersect: isPie,
            },
            onClick: (e, elements, chart) => {
                if (!elements || elements.length === 0) return;
                const index = elements[0].index;
                const label = chart.data.labels[index];
                if (xColumn && label) {
                    window.dispatchEvent(new CustomEvent('chartFilter', {
                        detail: { column: xColumn, value: label }
                    }));
                }
            },
            onHover: (e, elements) => {
                e.native.target.style.cursor = elements && elements.length ? 'pointer' : 'default';
            },
            plugins: {
                legend: {
                    display: isPie && !mini,
                    position: 'bottom',
                    labels: {
                        padding: 18,
                        usePointStyle: true,
                        pointStyleWidth: 10,
                        font: { size: 12, weight: '500' },
                    },
                },
                tooltip: {
                    enabled: true,
                    backgroundColor: 'rgba(13, 17, 32, 0.96)',
                    titleFont: { size: mini ? 12 : 14, weight: '700' },
                    bodyFont: { size: mini ? 11 : 12, weight: '400' },
                    footerFont: { size: 11, weight: '600', style: 'italic' },
                    padding: mini ? { top: 8, bottom: 8, left: 10, right: 10 } : { top: 14, bottom: 14, left: 16, right: 16 },
                    cornerRadius: 12,
                    borderColor: 'rgba(129, 140, 248, 0.2)',
                    borderWidth: 1,
                    displayColors: !mini,
                    boxWidth: 10,
                    boxHeight: 10,
                    boxPadding: 6,
                    usePointStyle: true,
                    caretSize: 8,
                    caretPadding: 8,
                    callbacks: {
                        title: (items) => items[0] ? `📊 ${items[0].label}` : '',
                        label: (item) => {
                            const val = Number(item.raw) || 0;
                            const formatted = val.toLocaleString(undefined, { maximumFractionDigits: 2 });
                            return ` Value: ${formatted}`;
                        },
                        afterLabel: (item) => {
                            if (total > 0) {
                                const pct = ((Number(item.raw) / total) * 100).toFixed(1);
                                return ` Share: ${pct}%`;
                            }
                            return '';
                        },
                        footer: (items) => {
                            if (!isPie && items.length > 0 && !mini) {
                                const max = Math.max(...values);
                                const validMin = values.filter(v => v > 0);
                                const min = validMin.length ? Math.min(...validMin) : 0;
                                return `Range: ${min.toLocaleString()} – ${max.toLocaleString()}`;
                            }
                            return '';
                        },
                    },
                },
            },
            scales: isPie ? {} : {
                x: {
                    grid: { display: false },
                    ticks: {
                        font: { size: mini ? 9 : 11, weight: '500' },
                        maxRotation: 45,
                        maxTicksLimit: mini ? 6 : 12,
                        color: '#8892a8',
                    },
                    border: { display: false },
                },
                y: {
                    grid: {
                        color: 'rgba(99, 115, 171, 0.06)',
                        lineWidth: 1,
                    },
                    ticks: {
                        font: { size: mini ? 9 : 11, weight: '500' },
                        color: '#8892a8',
                        maxTicksLimit: mini ? 4 : 8,
                        callback: (val) => {
                            if (val >= 1_000_000) return (val / 1_000_000).toFixed(1) + 'M';
                            if (val >= 1_000) return (val / 1_000).toFixed(1) + 'K';
                            return val;
                        },
                    },
                    border: { display: false },
                },
            },
            animation: {
                duration: mini ? 800 : 1200,
                easing: 'easeOutQuart',
                delay: (context) => {
                    if (context.type === 'data') {
                        return context.dataIndex * (mini ? 40 : 80);
                    }
                    return 0;
                },
            },
            transitions: {
                active: { animation: { duration: 200 } },
            },
        };

        return new Chart(ctx, { type, data: { labels, datasets: [dataset] }, options });
    }

    // ─── Export Chart as PNG ──────────────────────────────────────────────────
    function _exportChartPng(chart, name) {
        if (!chart) return;
        const link = document.createElement('a');
        link.download = `${name}.png`;
        link.href = chart.toBase64Image('image/png', 1);
        link.click();
    }

    function _normalizeChartType(type) {
        type = (type || 'bar').toLowerCase();
        if (['bar', 'line', 'pie', 'doughnut'].includes(type)) return type;
        return 'bar';
    }

    function _escHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    return { renderCharts, renderDashCharts, destroyAll, destroyDash };
})();
