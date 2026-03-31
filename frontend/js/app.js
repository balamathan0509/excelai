/**
 * ExcelAI – Main Application Controller (Premium Power BI Edition)
 * Orchestrates the full-screen dashboard, KPI counters, mini-charts,
 * auto-insight highlights, one-click PDF reports, and all feature interactions.
 */

const App = (() => {
    // ─── State ───────────────────────────────────────────────────────────────
    let currentSection = 'upload';
    let fileUploaded = false;
    let aiConfigured = false;
    let cachedHighlights = null;
    let cachedReport = null;
    let cachedAnalysis = null;
    let cachedChartConfigs = null;

    // ─── Section Titles ──────────────────────────────────────────────────────
    const sectionMeta = {
        upload:    { title: 'Upload File',      subtitle: 'Import your spreadsheet to get started' },
        dashboard: { title: 'Dashboard',        subtitle: 'Analytics overview — Power BI style' },
        preview:   { title: 'Data Preview',     subtitle: 'Explore, search, and inspect your data' },
        insights:  { title: 'AI Insights',      subtitle: 'Gemini-powered analysis and suggestions' },
        charts:    { title: 'Visualizations',   subtitle: 'Auto-generated charts and graphs' },
        formula:   { title: 'Formula Builder',  subtitle: 'Create computed columns with expressions' },
    };

    // ─── Init ────────────────────────────────────────────────────────────────
    function init() {
        Upload.init();
        DataTable.initSearch();
        _bindNavigation();
        _bindSettings();
        _bindActionListeners(); // renaming for clarity to avoid conflict
        _bindFormula();
        _bindDashboard();
        _bindCrossFilter();
        _checkAIStatus();
    }

    // ─── Navigation ──────────────────────────────────────────────────────────
    function _bindNavigation() {
        document.querySelectorAll('.nav-item[data-section]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.disabled) return;
                navigateTo(btn.dataset.section);
            });
        });

        document.getElementById('sidebarToggle').addEventListener('click', () => {
            document.getElementById('sidebar').classList.toggle('open');
        });

        document.getElementById('mainContent').addEventListener('click', () => {
            document.getElementById('sidebar').classList.remove('open');
        });
    }

    function navigateTo(section) {
        currentSection = section;

        document.querySelectorAll('.nav-item[data-section]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.section === section);
        });

        document.querySelectorAll('.content-section').forEach(sec => {
            sec.classList.remove('active');
        });
        document.getElementById(`section${_capitalize(section)}`).classList.add('active');

        const meta = sectionMeta[section] || {};
        document.getElementById('sectionTitle').textContent = meta.title || '';
        document.getElementById('sectionSubtitle').textContent = meta.subtitle || '';

        document.getElementById('sidebar').classList.remove('open');
    }

    // ─── Settings ────────────────────────────────────────────────────────────
    function _bindSettings() {
        const modal = document.getElementById('settingsModal');
        const input = document.getElementById('geminiApiKey');
        const status = document.getElementById('apiKeyStatus');

        document.getElementById('settingsBtn').addEventListener('click', () => {
            modal.classList.remove('hidden');
        });

        document.getElementById('closeSettingsBtn').addEventListener('click', () => {
            modal.classList.add('hidden');
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.classList.add('hidden');
        });

        document.getElementById('toggleKeyVisibility').addEventListener('click', () => {
            input.type = input.type === 'password' ? 'text' : 'password';
        });

        document.getElementById('saveApiKeyBtn').addEventListener('click', async () => {
            const key = input.value.trim();
            if (!key) {
                status.className = 'api-key-status error';
                status.textContent = 'Please enter an API key.';
                return;
            }

            try {
                status.className = 'api-key-status';
                status.textContent = '';
                const btn = document.getElementById('saveApiKeyBtn');
                btn.disabled = true;
                btn.textContent = 'Saving...';

                await API.setApiKey(key);

                status.className = 'api-key-status success';
                status.textContent = '✓ API key saved! AI features are now enabled.';
                aiConfigured = true;
                _updateAIBadge(true);

                btn.disabled = false;
                btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg> Save API Key`;

                if (fileUploaded) {
                    _loadAllAI();
                }

            } catch (err) {
                status.className = 'api-key-status error';
                status.textContent = `✗ ${err.message}`;
                const btn = document.getElementById('saveApiKeyBtn');
                btn.disabled = false;
                btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg> Save API Key`;
            }
        });
    }

    async function _checkAIStatus() {
        try {
            const res = await API.getSettingsStatus();
            aiConfigured = res.ai_configured;
            _updateAIBadge(aiConfigured);
        } catch {
            // Backend not running
        }
    }

    function _updateAIBadge(connected) {
        const badge = document.getElementById('aiBadge');
        const text = document.getElementById('aiStatusText');
        if (connected) {
            badge.classList.add('connected');
            text.textContent = 'Gemini Connected';
        } else {
            badge.classList.remove('connected');
            text.textContent = 'AI Not Connected';
        }
    }

    // ─── Dashboard Bindings ──────────────────────────────────────────────────
    function _bindDashboard() {
        document.getElementById('dashAutoClean').addEventListener('click', async () => {
            const btn = document.getElementById('dashAutoClean');
            _setLoading(btn, true, 'Cleaning...');
            try {
                const result = await API.clean();
                DataTable.render(result.data);
                _showCleaningReport(result.report);
                _updateStats(result.data);
                toast('Data cleaned! Dashboard updated.', 'success');
                // Reload AI features with clean data
                _loadAllAI();
            } catch (err) {
                toast(err.message, 'error');
            }
            _setLoading(btn, false, 'Auto Clean');
        });

        document.getElementById('dashOneClickReport').addEventListener('click', _handleOneClickReport);
    }

    function _bindCrossFilter() {
        window.addEventListener('chartFilter', (e) => {
            const { column, value } = e.detail;
            DataTable.setFilter(column, value);
            
            // Show active filter UI
            document.getElementById('dashActiveFilter').classList.remove('hidden');
            document.getElementById('dashFilterText').textContent = `${column} = ${value}`;
            
            // Scroll to table preview to show filtered data
            document.getElementById('navPreview').click();
            toast(`Filtered data by ${column}: ${value}`, 'info');
        });

        document.getElementById('dashClearFilter').addEventListener('click', () => {
            DataTable.clearFilter();
            document.getElementById('dashActiveFilter').classList.add('hidden');
            toast('Filter cleared.', 'info');
        });
    }

    // ─── Actions ─────────────────────────────────────────────────────────────
    function _bindActionListeners() {
        document.getElementById('btnAutoClean').addEventListener('click', _handleClean);
        document.getElementById('btnExplain').addEventListener('click', _handleExplain);
        document.getElementById('btnReport').addEventListener('click', _handleReport);
        document.getElementById('btnOneClickReport').addEventListener('click', _handleOneClickReport);
        document.getElementById('btnReset').addEventListener('click', _handleReset);
        document.getElementById('downloadBtn').addEventListener('click', _handleDownload);
        document.getElementById('downloadPdfBtn').addEventListener('click', _handleDownloadPdf);

        // Close modals
        document.getElementById('closeReportBtn').addEventListener('click', () => {
            document.getElementById('reportModal').classList.add('hidden');
        });
        document.getElementById('closeExplainBtn').addEventListener('click', () => {
            document.getElementById('explainModal').classList.add('hidden');
        });
        document.getElementById('reportModal').addEventListener('click', (e) => {
            if (e.target.id === 'reportModal') e.target.classList.add('hidden');
        });
        document.getElementById('explainModal').addEventListener('click', (e) => {
            if (e.target.id === 'explainModal') e.target.classList.add('hidden');
        });
    }

    async function _handleClean() {
        const btn = document.getElementById('btnAutoClean');
        _setLoading(btn, true, 'Cleaning...');
        try {
            const result = await API.clean();
            DataTable.render(result.data);
            _showCleaningReport(result.report);
            _updateStats(result.data);
            toast('Data cleaned successfully!', 'success');
            navigateTo('preview');
        } catch (err) {
            toast(err.message, 'error');
        }
        _setLoading(btn, false, 'Auto Clean');
    }

    async function _handleExplain() {
        const btn = document.getElementById('btnExplain');
        _setLoading(btn, true, 'Analyzing...');
        try {
            const result = await API.explain();
            _showExplainModal(result.explanation);
        } catch (err) {
            toast(err.message, 'error');
        }
        _setLoading(btn, false, 'Explain Data');
    }

    async function _handleReport() {
        const btn = document.getElementById('btnReport');
        _setLoading(btn, true, 'Generating...');
        try {
            const result = await API.report();
            cachedReport = result.report;
            _showReportModal(result.report);
        } catch (err) {
            toast(err.message, 'error');
        }
        _setLoading(btn, false, 'Generate Report');
    }

    // ─── One Click Report ────────────────────────────────────────────────────
    async function _handleOneClickReport() {
        const btn = event.currentTarget;
        _setLoading(btn, true, 'Building Report...');
        try {
            const [reportRes, highlightRes] = await Promise.all([
                cachedReport ? Promise.resolve({ report: cachedReport }) : API.report(),
                cachedHighlights ? Promise.resolve({ highlights: cachedHighlights }) : API.highlight(),
            ]);

            cachedReport = reportRes.report;
            cachedHighlights = highlightRes.highlights;

            _showOneClickReportModal(reportRes.report, highlightRes.highlights);
            toast('One Click Report generated! Click Download PDF to save.', 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
        _setLoading(btn, false, '⚡ Report PDF');
    }

    function _showOneClickReportModal(report, highlights) {
        const modal = document.getElementById('reportModal');
        const content = document.getElementById('reportContent');

        const now = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

        let html = `
        <div class="pdf-report-header">
            <h2>${_escHtml(report.title || 'Business Intelligence Report')}</h2>
            <div class="pdf-date">Generated on ${now} · Powered by ExcelAI + Gemini</div>
        </div>`;

        // KPI Strip
        if (highlights && highlights.kpis && highlights.kpis.length) {
            html += '<div class="pdf-kpi-strip">';
            highlights.kpis.forEach(kpi => {
                const val = typeof kpi.value === 'number' ? kpi.value.toLocaleString(undefined, { maximumFractionDigits: 1 }) : kpi.value;
                html += `<div class="pdf-kpi-item">
                    <div class="pdf-kpi-val">${_escHtml(kpi.prefix || '')}${val}${_escHtml(kpi.suffix || '')}</div>
                    <div class="pdf-kpi-lbl">${_escHtml(kpi.label)}</div>
                </div>`;
            });
            html += '</div>';
        }

        if (highlights && highlights.key_insight) {
            html += `<div class="key-fact" style="margin-bottom:16px">💡 ${_escHtml(highlights.key_insight)}</div>`;
        }

        html += `<h3>Executive Summary</h3>`;
        html += `<p><strong>${_escHtml(report.executive_summary || '')}</strong></p>`;

        if (report.sections) {
            report.sections.forEach(sec => {
                html += `<div class="report-section">
                    <h4>${_escHtml(sec.heading)}</h4>
                    <p>${_escHtml(sec.content)}</p>
                </div>`;
            });
        }

        if (report.recommendations && report.recommendations.length) {
            html += '<h3>Recommendations</h3><ul>';
            report.recommendations.forEach(r => {
                html += `<li>${_escHtml(r)}</li>`;
            });
            html += '</ul>';
        }

        if (report.conclusion) {
            html += `<h3>Conclusion</h3><p>${_escHtml(report.conclusion)}</p>`;
        }

        content.innerHTML = html;
        modal.classList.remove('hidden');
    }

    // ─── PDF Download ────────────────────────────────────────────────────────
    async function _handleDownloadPdf() {
        const btn = document.getElementById('downloadPdfBtn');
        _setLoading(btn, true, 'Generating PDF...');

        try {
            const content = document.getElementById('reportContent');
            const wrapper = document.createElement('div');
            wrapper.style.cssText = 'background:#fff; color:#1a1a2e; padding:32px; font-family:Inter,sans-serif; max-width:800px;';
            wrapper.innerHTML = content.innerHTML;

            wrapper.querySelectorAll('h3').forEach(h => { h.style.cssText = 'color:#4338ca; margin:20px 0 8px; font-size:16px;'; });
            wrapper.querySelectorAll('h4').forEach(h => { h.style.cssText = 'color:#1e293b; margin-bottom:6px; font-size:14px;'; });
            wrapper.querySelectorAll('p').forEach(p => { p.style.cssText = 'color:#334155; margin-bottom:10px; font-size:12px; line-height:1.7;'; });
            wrapper.querySelectorAll('li').forEach(l => { l.style.cssText = 'color:#334155; margin-bottom:4px; font-size:12px;'; });
            wrapper.querySelectorAll('.report-section').forEach(s => { s.style.cssText = 'background:#f1f5f9; padding:14px; border-radius:8px; margin-bottom:12px; border:1px solid #e2e8f0;'; });
            wrapper.querySelectorAll('.pdf-report-header h2').forEach(h => { h.style.cssText = 'color:#4338ca; font-size:22px; font-weight:800; -webkit-text-fill-color:initial; background:none;'; });
            wrapper.querySelectorAll('.pdf-report-header .pdf-date').forEach(d => { d.style.cssText = 'color:#94a3b8; font-size:11px;'; });
            wrapper.querySelectorAll('.pdf-kpi-strip').forEach(s => { s.style.cssText = 'display:grid; grid-template-columns:repeat(3,1fr); gap:12px; padding:14px; background:#f8fafc; border-radius:8px; margin:14px 0; border:1px solid #e2e8f0;'; });
            wrapper.querySelectorAll('.pdf-kpi-val').forEach(v => { v.style.cssText = 'color:#4338ca; font-size:18px; font-weight:800;'; });
            wrapper.querySelectorAll('.pdf-kpi-lbl').forEach(l => { l.style.cssText = 'color:#64748b; font-size:9px; text-transform:uppercase;'; });
            wrapper.querySelectorAll('.key-fact').forEach(f => { f.style.cssText = 'background:#eef2ff; padding:10px 14px; border-radius:6px; color:#4338ca; font-size:12px; border:1px solid #c7d2fe;'; });

            document.body.appendChild(wrapper);

            const opt = {
                margin: [10, 10, 10, 10],
                filename: 'ExcelAI_Report.pdf',
                image: { type: 'jpeg', quality: 0.98 },
                html2canvas: { scale: 2, useCORS: true },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
            };

            await html2pdf().set(opt).from(wrapper).save();
            document.body.removeChild(wrapper);
            toast('PDF report downloaded!', 'success');
        } catch (err) {
            toast('PDF generation failed: ' + err.message, 'error');
        }

        _setLoading(btn, false, 'Download PDF');
    }

    async function _handleReset() {
        try {
            const result = await API.reset();
            DataTable.render(result.data);
            _updateStats(result.data);
            document.getElementById('cleaningReport').classList.add('hidden');
            cachedHighlights = null;
            cachedReport = null;
            cachedAnalysis = null;
            cachedChartConfigs = null;
            toast('Data reset to original', 'info');
            if (aiConfigured) _loadAllAI();
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    async function _handleDownload() {
        const btn = document.getElementById('downloadBtn');
        _setLoading(btn, true, 'Preparing...');
        try {
            const blob = await API.download();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'processed_data.xlsx';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            toast('File downloaded!', 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
        _setLoading(btn, false, 'Download');
    }

    // ─── Load All AI Features ────────────────────────────────────────────────
    function _loadAllAI() {
        _loadInsights();
        _loadCharts();
        _loadHighlights();
    }

    // ─── AI Insights ─────────────────────────────────────────────────────────
    async function _loadInsights() {
        if (!aiConfigured) {
            _showDashInsightsPlaceholder('Configure Gemini API key for AI insights');
            return;
        }

        const grid = document.getElementById('insightsGrid');
        grid.innerHTML = '<div class="empty-state"><div class="spinner"></div><p>Analyzing your data with Gemini...</p></div>';

        // Dashboard insights loader
        const dashLoader = document.getElementById('dashInsightsLoader');
        if (dashLoader) dashLoader.style.display = '';

        try {
            const result = await API.analyze();
            cachedAnalysis = result.analysis;
            _renderInsights(result.analysis);
            _renderDashInsights(result.analysis);
            _renderDashQuality(result.analysis.data_quality_score || 0, result.analysis.summary || '');
        } catch (err) {
            grid.innerHTML = `<div class="empty-state"><p>⚠ ${_escHtml(err.message)}</p></div>`;
            _showDashInsightsPlaceholder('AI analysis failed');
        }
    }

    function _renderInsights(analysis) {
        const grid = document.getElementById('insightsGrid');
        let html = '';

        const score = analysis.data_quality_score || 0;
        const circumference = 2 * Math.PI * 45;
        const offset = circumference - (score / 100) * circumference;

        html += `
        <div class="quality-card">
            <div class="quality-ring">
                <svg viewBox="0 0 100 100">
                    <defs><linearGradient id="qualGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#818cf8"/><stop offset="100%" stop-color="#06b6d4"/>
                    </linearGradient></defs>
                    <circle class="quality-ring-bg" cx="50" cy="50" r="45"/>
                    <circle class="quality-ring-fill" cx="50" cy="50" r="45" style="stroke-dashoffset: ${offset}"/>
                </svg>
                <div class="quality-score-text">${score}</div>
            </div>
            <div class="quality-info">
                <h3>Data Quality Score</h3>
                <p>${_escHtml(analysis.summary || '')}</p>
            </div>
        </div>`;

        if (analysis.insights) {
            analysis.insights.forEach((insight, i) => {
                const type = insight.type || 'pattern';
                html += `
                <div class="insight-card type-${type}" style="--delay: ${(i + 1) * 0.1}s">
                    <div class="insight-header">
                        <span class="insight-title">${_escHtml(insight.title)}</span>
                        <span class="insight-badge badge-${type}">${type}</span>
                    </div>
                    <p class="insight-description">${_escHtml(insight.description)}</p>
                </div>`;
            });
        }

        grid.innerHTML = html;
    }

    // Dashboard — Compact Insights
    function _renderDashInsights(analysis) {
        const list = document.getElementById('dashInsightsList');
        if (!analysis || !analysis.insights || !analysis.insights.length) {
            list.innerHTML = '<div class="dash-no-data">No insights available</div>';
            return;
        }

        list.innerHTML = analysis.insights.slice(0, 5).map((insight, i) => {
            const type = insight.type || 'pattern';
            const severityIcon = insight.severity === 'critical' ? '🔴' : insight.severity === 'warning' ? '🟡' : '🔵';
            return `<div class="dash-insight-row" style="--delay: ${i * 0.08}s">
                <span class="dash-insight-sev">${severityIcon}</span>
                <div class="dash-insight-body">
                    <div class="dash-insight-title">${_escHtml(insight.title)}</div>
                    <div class="dash-insight-desc">${_escHtml(insight.description)}</div>
                </div>
                <span class="insight-badge badge-${type}" style="font-size:0.6rem">${type}</span>
            </div>`;
        }).join('');
    }

    function _showDashInsightsPlaceholder(msg) {
        const list = document.getElementById('dashInsightsList');
        list.innerHTML = `<div class="dash-no-data">${_escHtml(msg)}</div>`;
    }

    // Dashboard — Quality Ring
    function _renderDashQuality(score, label) {
        const circumference = 2 * Math.PI * 45;
        const offset = circumference - (score / 100) * circumference;
        const ring = document.getElementById('dashQualityRing');
        const scoreEl = document.getElementById('dashQualityScore');
        const labelEl = document.getElementById('dashQualityLabel');

        // Animate the ring
        requestAnimationFrame(() => {
            ring.style.strokeDashoffset = offset;
        });
        scoreEl.textContent = score;
        labelEl.textContent = label || 'Data quality assessment';
    }

    // ─── Auto Insight Highlights ─────────────────────────────────────────────
    async function _loadHighlights() {
        if (!aiConfigured) return;

        const dashColumnsLoader = document.getElementById('dashColumnsLoader');
        if (dashColumnsLoader) dashColumnsLoader.style.display = '';

        try {
            const result = await API.highlight();
            cachedHighlights = result.highlights;
            _renderHighlights(result.highlights);
            _renderDashHighlights(result.highlights);
        } catch (err) {
            console.warn('Highlights failed:', err);
        }
    }

    function _renderHighlights(highlights) {
        if (!highlights) return;

        // Key Insight Banner (Insights tab)
        if (highlights.key_insight) {
            const banner = document.getElementById('keyInsightBanner');
            document.getElementById('keyInsightText').textContent = highlights.key_insight;
            banner.classList.remove('hidden');
        }

        // KPI Cards (Insights tab)
        if (highlights.kpis && highlights.kpis.length) {
            const grid = document.getElementById('kpiGrid');
            grid.classList.remove('hidden');
            _renderKpiCards(grid, highlights.kpis);
        }

        // Column Highlights (Insights tab)
        if (highlights.column_highlights && highlights.column_highlights.length) {
            const container = document.getElementById('columnHighlights');
            const items = document.getElementById('columnHighlightItems');
            container.classList.remove('hidden');
            _renderColumnHighlights(items, highlights.column_highlights);
        }
    }

    // Dashboard highlights
    function _renderDashHighlights(highlights) {
        if (!highlights) return;

        // Key Insight Banner (Dashboard)
        if (highlights.key_insight) {
            const banner = document.getElementById('dashKeyInsightBanner');
            document.getElementById('dashKeyInsightText').textContent = highlights.key_insight;
            banner.classList.remove('hidden');
        }

        // KPI Strip (Dashboard)
        if (highlights.kpis && highlights.kpis.length) {
            const strip = document.getElementById('dashKpiStrip');
            strip.classList.remove('hidden');
            strip.innerHTML = highlights.kpis.map((kpi, i) => {
                const status = kpi.status || 'good';
                const trend = kpi.trend || 'neutral';
                const idLabel = kpi.label.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
                const trendIcon = trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→';
                return `<div class="dash-kpi-card status-${status}" data-id="kpi-${idLabel}" style="--delay: ${i * 0.08}s">
                    <div class="dash-kpi-top-row">
                        <span class="dash-kpi-label">${_escHtml(kpi.label)}</span>
                        <span class="kpi-trend ${trend}">${trendIcon}</span>
                    </div>
                    <div class="dash-kpi-value-row">
                        ${kpi.prefix ? `<span class="dash-kpi-prefix">${_escHtml(kpi.prefix)}</span>` : ''}
                        <span class="dash-kpi-value" data-target="${kpi.value || 0}">0</span>
                        ${kpi.suffix ? `<span class="dash-kpi-suffix">${_escHtml(kpi.suffix)}</span>` : ''}
                    </div>
                    <span class="kpi-status-badge ${status}">${status}</span>
                </div>`;
            }).join('');

            // Animate counters
            requestAnimationFrame(() => {
                strip.querySelectorAll('.dash-kpi-value[data-target]').forEach(el => {
                    _animateCounter(el, parseFloat(el.dataset.target) || 0);
                });
                _initLayoutSortable('dashKpiStrip', 'kpiGroup');
            });
        }

        // Column Health (Dashboard)
        if (highlights.column_highlights && highlights.column_highlights.length) {
            const container = document.getElementById('dashColumnHealth');
            container.innerHTML = highlights.column_highlights.map((col, i) => {
                const imp = col.importance || 'medium';
                const status = col.status || 'good';
                return `<div class="dash-col-row" style="--delay: ${i * 0.06}s">
                    <div class="dash-col-dot ${imp}"></div>
                    <div class="dash-col-info">
                        <span class="dash-col-name">${_escHtml(col.column)}</span>
                        <span class="dash-col-reason">${_escHtml(col.reason)}</span>
                    </div>
                    <span class="kpi-status-badge ${status}">${status}</span>
                </div>`;
            }).join('');
        }
    }

    function _renderKpiCards(grid, kpis) {
        grid.innerHTML = kpis.map((kpi, i) => {
            const status = kpi.status || 'good';
            const trend = kpi.trend || 'neutral';
            const trendIcon = trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→';
            return `
            <div class="kpi-card status-${status}" style="--delay: ${i * 0.1}s">
                <div class="kpi-top">
                    <span class="kpi-label">${_escHtml(kpi.label)}</span>
                    <span class="kpi-status-badge ${status}">${status}</span>
                </div>
                <div class="kpi-value-row">
                    ${kpi.prefix ? `<span class="kpi-prefix">${_escHtml(kpi.prefix)}</span>` : ''}
                    <span class="kpi-value" data-target="${kpi.value || 0}">0</span>
                    ${kpi.suffix ? `<span class="kpi-suffix">${_escHtml(kpi.suffix)}</span>` : ''}
                </div>
                <span class="kpi-trend ${trend}">${trendIcon} ${trend}</span>
                ${kpi.description ? `<div class="kpi-desc">${_escHtml(kpi.description)}</div>` : ''}
            </div>`;
        }).join('');

        requestAnimationFrame(() => {
            grid.querySelectorAll('.kpi-value[data-target]').forEach(el => {
                _animateCounter(el, parseFloat(el.dataset.target) || 0);
            });
        });
    }

    function _renderColumnHighlights(container, highlights) {
        container.innerHTML = `<div class="col-highlight-grid">
            ${highlights.map((col, i) => {
                const imp = col.importance || 'medium';
                const status = col.status || 'good';
                return `
                <div class="col-highlight-item" style="--delay: ${i * 0.08}s">
                    <div class="col-importance-dot ${imp}"></div>
                    <div class="col-highlight-info">
                        <div class="col-highlight-name">${_escHtml(col.column)}</div>
                        <div class="col-highlight-reason">${_escHtml(col.reason)}</div>
                    </div>
                    <div class="col-highlight-status">
                        <span class="kpi-status-badge ${status}">${status}</span>
                    </div>
                </div>`;
            }).join('')}
        </div>`;
    }

    // ─── Animated Counter ────────────────────────────────────────────────────
    function _animateCounter(el, target) {
        const duration = 1800;
        const start = performance.now();
        const isFloat = target % 1 !== 0;

        function step(now) {
            const elapsed = now - start;
            const progress = Math.min(elapsed / duration, 1);
            const ease = 1 - Math.pow(1 - progress, 3);
            const current = target * ease;

            if (isFloat) {
                el.textContent = current.toLocaleString(undefined, { maximumFractionDigits: 1 });
            } else {
                el.textContent = Math.round(current).toLocaleString();
            }

            if (progress < 1) {
                requestAnimationFrame(step);
            } else {
                el.textContent = isFloat
                    ? target.toLocaleString(undefined, { maximumFractionDigits: 1 })
                    : target.toLocaleString();
            }
        }

        requestAnimationFrame(step);
    }

    // ─── Charts ──────────────────────────────────────────────────────────────
    async function _loadCharts() {
        if (!aiConfigured) {
            const dashGrid = document.getElementById('dashChartsGrid');
            dashGrid.innerHTML = '<div class="dash-no-charts">Configure Gemini API key for chart suggestions</div>';
            return;
        }

        const container = document.getElementById('chartsContainer');
        container.innerHTML = '<div class="empty-state"><div class="spinner"></div><p>Generating visualizations...</p></div>';

        const dashGrid = document.getElementById('dashChartsGrid');
        dashGrid.innerHTML = '<div class="dash-loader"><div class="spinner"></div><span>Generating charts...</span></div>';

        try {
            const result = await API.suggestCharts();
            const configs = result.charts?.charts || result.charts || [];
            cachedChartConfigs = configs;
            // Render full charts tab
            await Charts.renderCharts(configs);
            // Render dashboard mini charts
            await Charts.renderDashCharts(configs);
        } catch (err) {
            container.innerHTML = `<div class="empty-state"><p>⚠ ${_escHtml(err.message)}</p></div>`;
            dashGrid.innerHTML = `<div class="dash-no-charts">⚠ ${_escHtml(err.message)}</div>`;
        }
    }

    // ─── Formula ─────────────────────────────────────────────────────────────
    function _bindFormula() {
        document.getElementById('applyFormulaBtn').addEventListener('click', _handleFormula);
        document.getElementById('formulaInput').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') _handleFormula();
        });

        document.querySelectorAll('.formula-examples code').forEach(el => {
            el.addEventListener('click', () => {
                document.getElementById('formulaInput').value = el.textContent;
                document.getElementById('formulaInput').focus();
            });
        });
    }

    async function _handleFormula() {
        const input = document.getElementById('formulaInput');
        const formula = input.value.trim();
        if (!formula) {
            toast('Please enter a formula.', 'warning');
            return;
        }

        const btn = document.getElementById('applyFormulaBtn');
        _setLoading(btn, true, 'Applying...');

        try {
            const result = await API.formula(formula);
            DataTable.render(result.data);
            _updateStats(result.data);
            _updateAvailableColumns(result.data.columns);

            const res = result.result;
            const resultDiv = document.getElementById('formulaResult');
            resultDiv.classList.remove('hidden');
            resultDiv.innerHTML = `✓ Column <strong>"${_escHtml(res.new_column)}"</strong> created! Sample values: ${res.sample_values.join(', ')}`;

            toast(`Column "${res.new_column}" created successfully!`, 'success');
            input.value = '';
        } catch (err) {
            toast(err.message, 'error');
        }

        _setLoading(btn, false, 'Apply');
    }

    // ─── File Uploaded Callback ──────────────────────────────────────────────
    function onFileUploaded(result, filename) {
        fileUploaded = true;

        ['navDashboard', 'navPreview', 'navInsights', 'navCharts', 'navFormula'].forEach(id => {
            document.getElementById(id).disabled = false;
        });

        document.getElementById('downloadBtn').classList.remove('hidden');

        _updateStats(result.data);
        document.getElementById('statFile').textContent = _truncate(filename, 20);
        document.getElementById('statsGrid').classList.remove('hidden');
        document.getElementById('actionBar').classList.remove('hidden');

        // Dashboard file name
        document.getElementById('dashFileName').textContent = filename;

        DataTable.render(result.data);
        _updateAvailableColumns(result.data.columns);

        // Auto-navigate to Dashboard
        navigateTo('dashboard');

        // Load AI features
        if (aiConfigured) {
            _loadAllAI();
        } else {
            // Show placeholders
            _showDashInsightsPlaceholder('Configure Gemini API key in Settings for AI insights');
            document.getElementById('dashChartsGrid').innerHTML = '<div class="dash-no-charts">Configure Gemini API key for chart suggestions</div>';
            document.getElementById('dashColumnHealth').innerHTML = '<div class="dash-no-data">Configure Gemini API key for column analysis</div>';
        }
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────
    function _updateStats(data) {
        document.getElementById('statRows').textContent = data.shape.rows.toLocaleString();
        document.getElementById('statCols').textContent = data.shape.columns;
    }

    function _updateAvailableColumns(columns) {
        const container = document.getElementById('availableColumns');
        container.innerHTML = columns.map(c =>
            `<span class="column-badge">${_escHtml(c)}</span>`
        ).join('');
    }

    function _showCleaningReport(report) {
        const container = document.getElementById('cleaningReport');
        const items = document.getElementById('cleaningReportItems');
        container.classList.remove('hidden');

        items.innerHTML = report.map(item => `
            <div class="clean-item">
                <span class="clean-item-icon">${item.icon}</span>
                <div class="clean-item-text">
                    <div class="clean-item-action">${_escHtml(item.action)}</div>
                    <div class="clean-item-detail">${_escHtml(item.details)}</div>
                </div>
                ${item.count > 0 ? `<span class="clean-item-count">${item.count}</span>` : ''}
            </div>
        `).join('');
    }

    function _showReportModal(report) {
        const modal = document.getElementById('reportModal');
        const content = document.getElementById('reportContent');

        const now = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

        let html = `
        <div class="pdf-report-header">
            <h2>${_escHtml(report.title || 'Analysis Report')}</h2>
            <div class="pdf-date">Generated on ${now}</div>
        </div>`;

        html += `<h3>Executive Summary</h3>`;
        html += `<p><strong>${_escHtml(report.executive_summary || '')}</strong></p>`;

        if (report.sections) {
            report.sections.forEach(sec => {
                html += `<div class="report-section">
                    <h4>${_escHtml(sec.heading)}</h4>
                    <p>${_escHtml(sec.content)}</p>
                </div>`;
            });
        }

        if (report.recommendations && report.recommendations.length) {
            html += '<h3>Recommendations</h3><ul>';
            report.recommendations.forEach(r => {
                html += `<li>${_escHtml(r)}</li>`;
            });
            html += '</ul>';
        }

        if (report.conclusion) {
            html += `<h3>Conclusion</h3><p>${_escHtml(report.conclusion)}</p>`;
        }

        content.innerHTML = html;
        modal.classList.remove('hidden');
    }

    function _showExplainModal(data) {
        const modal = document.getElementById('explainModal');
        const content = document.getElementById('explainContent');

        let html = '';

        if (data.data_type) {
            html += `<p style="color:var(--accent-primary);font-weight:600;margin-bottom:12px">
                Dataset Type: ${_escHtml(data.data_type.charAt(0).toUpperCase() + data.data_type.slice(1))}
                ${data.time_range ? ` · ${_escHtml(data.time_range)}` : ''}
            </p>`;
        }

        if (data.explanation) {
            data.explanation.split('\n').filter(p => p.trim()).forEach(p => {
                html += `<p>${_escHtml(p)}</p>`;
            });
        }

        if (data.key_facts && data.key_facts.length) {
            html += '<h3>Key Facts</h3>';
            data.key_facts.forEach(f => {
                html += `<div class="key-fact">${_escHtml(f)}</div>`;
            });
        }

        content.innerHTML = html;
        modal.classList.remove('hidden');
    }

    function _setLoading(btn, loading, text) {
        if (loading) {
            btn.disabled = true;
            btn._originalHTML = btn.innerHTML;
            btn.innerHTML = `<div class="spinner" style="width:18px;height:18px;border-width:2px"></div> ${text}`;
        } else {
            btn.disabled = false;
            btn.innerHTML = btn._originalHTML || text;
        }
    }

    // ─── Toast System ────────────────────────────────────────────────────────
    function toast(message, type = 'info') {
        const container = document.getElementById('toastContainer');

        const icons = { success: '✓', error: '✗', warning: '⚠', info: 'ℹ' };
        const el = document.createElement('div');
        el.className = `toast toast-${type}`;
        el.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ'}</span><span>${_escHtml(message)}</span>`;
        container.appendChild(el);

        setTimeout(() => {
            el.classList.add('toast-leaving');
            setTimeout(() => el.remove(), 300);
        }, 4000);
    }

    function _capitalize(s) {
        return s.charAt(0).toUpperCase() + s.slice(1);
    }

    function _truncate(s, len) {
        return s.length > len ? s.slice(0, len - 1) + '…' : s;
    }

    function _escHtml(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // ─── Draggable Layout Initialization ─────────────────────────────────────
    function _initLayoutSortable(containerId, groupName) {
        const el = document.getElementById(containerId);
        if (!el || !window.Sortable) return;
        
        Sortable.create(el, {
            group: groupName,
            animation: 150,
            ghostClass: 'sortable-ghost',
            dragClass: 'sortable-drag',
            handle: el.classList.contains('dash-kpi-strip') ? null : '.dash-chart-top', 
            store: {
                get: function (sortable) {
                    const order = localStorage.getItem('excelai_' + sortable.options.group.name);
                    return order ? order.split('|') : [];
                },
                set: function (sortable) {
                    const order = sortable.toArray();
                    localStorage.setItem('excelai_' + sortable.options.group.name, order.join('|'));
                }
            }
        });
    }

    return { init, onFileUploaded, toast, navigateTo };
})();

// ─── Boot ────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', App.init);
