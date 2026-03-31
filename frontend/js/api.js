/**
 * ExcelAI – API Client
 * Centralized fetch wrapper for all backend communication.
 */

const API = (() => {
    const BASE_URL = "https://excelai-jf4h.onrender.com";

    async function request(endpoint, options = {}) {
        const url = `${BASE_URL}${endpoint}`;
        const config = {
            headers: { 'Content-Type': 'application/json' },
            ...options,
        };

        // Don't override Content-Type for FormData
        if (options.body instanceof FormData) {
            delete config.headers['Content-Type'];
        }

        try {
            const res = await fetch(url, config);
            if (!res.ok) {
                const err = await res.json().catch(() => ({ detail: res.statusText }));
                throw new Error(err.detail || `Request failed (${res.status})`);
            }

            // Check if response is a file download
            const contentType = res.headers.get('Content-Type') || '';
            if (contentType.includes('spreadsheet') || contentType.includes('octet-stream')) {
                return res.blob();
            }

            return res.json();
        } catch (err) {
            if (err.name === 'TypeError' && err.message.includes('fetch')) {
                throw new Error('Cannot connect to backend. Make sure the server is running on port 8000.');
            }
            throw err;
        }
    }

    return {
        health: () => request('/api/health'),

        setApiKey: (apiKey) =>
            request('/api/settings/apikey', {
                method: 'POST',
                body: JSON.stringify({ api_key: apiKey }),
            }),

        getSettingsStatus: () => request('/api/settings/status'),

        upload: (file) => {
            const formData = new FormData();
            formData.append('file', file);
            return request('/api/upload', { method: 'POST', body: formData });
        },

        clean: () => request('/api/clean', { method: 'POST' }),

        analyze: () => request('/api/analyze', { method: 'POST' }),

        suggestions: () => request('/api/suggestions', { method: 'POST' }),

        explain: () => request('/api/explain', { method: 'POST' }),

        report: () => request('/api/report', { method: 'POST' }),

        suggestCharts: () => request('/api/suggest-charts', { method: 'POST' }),

        highlight: () => request('/api/highlight', { method: 'POST' }),

        chartData: (config) =>
            request('/api/chart-data', {
                method: 'POST',
                body: JSON.stringify(config),
            }),

        formula: (formulaStr) =>
            request('/api/formula', {
                method: 'POST',
                body: JSON.stringify({ formula: formulaStr }),
            }),

        download: () =>
            request('/api/download', { method: 'POST' }),

        reset: () => request('/api/reset', { method: 'POST' }),
    };
})();
