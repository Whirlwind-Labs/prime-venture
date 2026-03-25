/**
 * Chart.js Configuration and Helper Functions
 */

// Color Palette
const chartColors = {
    // Brand Core
    orange: '#8B5CF6',
    orangeLight: '#A78BFA',
    orangeDark: '#7C3AED',
    black: '#1A1A1A',
    white: '#FFFFFF',
    gray: '#737373',
    grayLight: '#E8E8E8',

    // Platform colors - Vibrant Glass Theme
    instagram: '#E1306C', // Pink/Red (Vibrant)
    facebook: '#3B82F6',  // Bright Blue (Vibrant)
    linkedin: '#0EA5E9',  // Sky Blue (Vibrant)
    youtube: '#EF4444',   // Bright Red (Vibrant)
    twitter: '#8B5CF6',   // Brand Purple

    // Chart palette - Purple-led Mix
    palette: [
        '#8B5CF6', // Brand Purple
        '#A78BFA', // Purple Light
        '#06B6D4', // Cyan/Teal
        '#F43F5E', // Rose/Hot Pink
        '#F59E0B', // Amber/Yellow
        '#10B981', // Emerald Green
        '#6366F1', // Indigo
        '#EC4899'  // Pink
    ]
};

// Default Chart.js configuration
Chart.defaults.font.family = "'Inter', sans-serif";
Chart.defaults.color = chartColors.gray;
Chart.defaults.plugins.legend.labels.usePointStyle = true;
Chart.defaults.plugins.legend.labels.padding = 20;
Chart.defaults.plugins.tooltip.backgroundColor = chartColors.black;
Chart.defaults.plugins.tooltip.titleFont = { weight: '600' };
Chart.defaults.plugins.tooltip.padding = 12;
Chart.defaults.plugins.tooltip.cornerRadius = 8;
Chart.defaults.elements.line.tension = 0.4; // Smooth curves
Chart.defaults.elements.line.fill = true;   // Area chart
Chart.defaults.elements.point.radius = 0;   // Clean look (no points)
Chart.defaults.elements.point.hitRadius = 20; // Expanded hover area
Chart.defaults.elements.bar.borderRadius = 6;

// Chart instances storage
const chartInstances = {};

/**
 * Create or update a line chart
 */
function createLineChart(canvasId, data, options = {}) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return null;

    if (chartInstances[canvasId]) {
        chartInstances[canvasId].destroy();
    }

    const defaultOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'top',
                align: 'end'
            }
        },
        scales: {
            x: {
                grid: {
                    display: false
                }
            },
            y: {
                beginAtZero: true,
                grid: {
                    color: chartColors.grayLight
                }
            }
        }
    };

    chartInstances[canvasId] = new Chart(ctx, {
        type: 'line',
        data: {
            labels: data.labels || [],
            datasets: data.datasets.map((dataset, index) => ({
                label: dataset.label,
                data: dataset.data,
                borderColor: dataset.color || chartColors.palette[index % chartColors.palette.length],
                backgroundColor: `${dataset.color || chartColors.palette[index % chartColors.palette.length]}20`,
                fill: dataset.fill !== false,
                pointRadius: 4,
                pointHoverRadius: 6,
                ...dataset
            }))
        },
        options: { ...defaultOptions, ...options }
    });

    return chartInstances[canvasId];
}

/**
 * Create or update a bar chart
 */
function createBarChart(canvasId, data, options = {}) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return null;

    if (chartInstances[canvasId]) {
        chartInstances[canvasId].destroy();
    }

    const defaultOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: data.datasets.length > 1
            }
        },
        scales: {
            x: {
                grid: {
                    display: false
                }
            },
            y: {
                beginAtZero: true,
                grid: {
                    color: chartColors.grayLight
                }
            }
        }
    };

    chartInstances[canvasId] = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.labels || [],
            datasets: data.datasets.map((dataset, index) => ({
                label: dataset.label,
                data: dataset.data,
                backgroundColor: dataset.colors || chartColors.palette[index % chartColors.palette.length],
                borderRadius: 6,
                ...dataset
            }))
        },
        options: { ...defaultOptions, ...options }
    });

    return chartInstances[canvasId];
}

/**
 * Create or update a doughnut/pie chart
 */
function createDoughnutChart(canvasId, data, options = {}) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return null;

    if (chartInstances[canvasId]) {
        chartInstances[canvasId].destroy();
    }

    const defaultOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'right'
            }
        },
        cutout: options.pie ? '0%' : '60%'
    };

    chartInstances[canvasId] = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: data.labels || [],
            datasets: [{
                data: data.values,
                backgroundColor: data.colors || chartColors.palette,
                borderWidth: 2,
                borderColor: chartColors.white,
                hoverOffset: 10
            }]
        },
        options: { ...defaultOptions, ...options }
    });

    return chartInstances[canvasId];
}

/**
 * Create or update a horizontal bar chart
 */
function createHorizontalBarChart(canvasId, data, options = {}) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return null;

    if (chartInstances[canvasId]) {
        chartInstances[canvasId].destroy();
    }

    const defaultOptions = {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: false
            }
        },
        scales: {
            x: {
                beginAtZero: true,
                grid: {
                    color: chartColors.grayLight
                }
            },
            y: {
                grid: {
                    display: false
                }
            }
        }
    };

    chartInstances[canvasId] = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.labels || [],
            datasets: [{
                data: data.values,
                backgroundColor: data.colors || chartColors.orange,
                borderRadius: 6
            }]
        },
        options: { ...defaultOptions, ...options }
    });

    return chartInstances[canvasId];
}

/**
 * Create retention curve chart
 */
function createRetentionChart(canvasId, retentionData, options = {}) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return null;

    if (chartInstances[canvasId]) {
        chartInstances[canvasId].destroy();
    }

    const labels = retentionData.map(d => `${Math.round(d.timeRatio * 100)}%`);
    const values = retentionData.map(d => d.audienceWatchRatio * 100);

    const defaultOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: false
            },
            tooltip: {
                callbacks: {
                    label: (context) => `${context.parsed.y.toFixed(1)}% still watching`
                }
            }
        },
        scales: {
            x: {
                title: {
                    display: true,
                    text: 'Video Progress'
                },
                grid: {
                    display: false
                }
            },
            y: {
                beginAtZero: true,
                max: 100,
                title: {
                    display: true,
                    text: 'Audience Retention %'
                },
                grid: {
                    color: chartColors.grayLight
                }
            }
        }
    };

    chartInstances[canvasId] = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [{
                data: values,
                borderColor: chartColors.orange,
                backgroundColor: `${chartColors.orange}30`,
                fill: true,
                pointRadius: 0,
                pointHoverRadius: 6
            }]
        },
        options: { ...defaultOptions, ...options }
    });

    return chartInstances[canvasId];
}

/**
 * Create reactions breakdown chart
 */
function createReactionsChart(canvasId, reactions) {
    const labels = ['👍 Like', '❤️ Love', '😂 Haha', '😮 Wow', '😢 Sad', '😠 Angry'];
    const values = [
        reactions.like || 0,
        reactions.love || 0,
        reactions.haha || 0,
        reactions.wow || 0,
        reactions.sad || 0,
        reactions.angry || 0
    ];
    const colors = ['#1877F2', '#F0284A', '#F7B928', '#F7B928', '#F7B928', '#E55C00'];

    return createDoughnutChart(canvasId, { labels, values, colors });
}

/**
 * Update chart data
 */
function updateChartData(canvasId, newData) {
    if (chartInstances[canvasId]) {
        chartInstances[canvasId].data = newData;
        chartInstances[canvasId].update();
    }
}

/**
 * Destroy a chart
 */
function destroyChart(canvasId) {
    if (chartInstances[canvasId]) {
        chartInstances[canvasId].destroy();
        delete chartInstances[canvasId];
    }
}

/**
 * Destroy all charts
 */
function destroyAllCharts() {
    Object.keys(chartInstances).forEach(canvasId => {
        destroyChart(canvasId);
    });
}

/**
 * Format large numbers
 */
function formatNumber(num) {
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    }
    return num?.toString() || '0';
}

/**
 * Format duration in seconds to readable format
 */
function formatDuration(seconds) {
    if (!seconds) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Format percentage
 */
function formatPercentage(value) {
    if (typeof value !== 'number') return '0%';
    return value.toFixed(1) + '%';
}
