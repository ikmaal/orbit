// ===== RTI Navie Dashboard JavaScript =====

// Chart.js default configuration for grey theme
Chart.defaults.color = '#9CA3AF';
Chart.defaults.borderColor = '#E5E7EB';
Chart.defaults.font.family = "'Inter', sans-serif";
Chart.defaults.font.size = 11;

// Colors - Grey & White Theme
const colors = {
    rti: '#374151',
    navie: '#059669',
    rtiLight: 'rgba(55, 65, 81, 0.1)',
    navieLight: 'rgba(5, 150, 105, 0.1)',
};

// Store chart instance
let chart = null;
let chartDisplayMode = 'both'; // 'both', 'rti', or 'navie'

// RTI Navie data structure
let rtiNavieData = {
    labels: [],
    rti: [],
    navie: [],
    totalRTI: 0,
    totalNavie: 0,
    topNavieUsers: []
};

// Comparison period data
let comparisonData = {
    previousRTI: 0,
    previousNavie: 0,
    rtiChange: null,       // percentage change
    navieChange: null,
    combinedChange: null,
    periodLabel: ''        // e.g., "vs last month"
};

// Store raw data for filtering
let rawParsedData = null;
let availableErrorTypes = [];
let selectedErrorTypes = []; // Array of selected error types for multi-select
let selectedTimePeriod = 'all'; // Selected time period filter
let customDateFrom = null;
let customDateTo = null;
let currentFeedbackTab = 'OVERVIEW'; // Current feedback tab
let feedbackData = { MAP_ISSUE: [], ROAD_CLOSED: [], ALL: [] }; // Store feedback by error type
let feedbackAnalysis = null; // Store analyzed feedback data
let allUserFeedback = {}; // Store all feedback by user name
let googleSheetUrl = localStorage.getItem('googleSheetUrl') || ''; // Stored Google Sheet URL
let map = null; // Leaflet map instance
let markers = []; // Array of map markers
let markerClusterGroup = null; // Marker cluster group for performance
let heatmapLayer = null; // Heatmap layer
let currentMapView = 'markers'; // 'markers' or 'heatmap'
let allMapData = []; // All location data for filtering

// Set current date
function setCurrentDate() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const today = new Date().toLocaleDateString('en-US', options);
    document.getElementById('current-date').textContent = today;
}

// Update RTI Navie metrics display
function updateRTINavieMetrics() {
    const totalRTI = rtiNavieData.totalRTI;
    const totalNavie = rtiNavieData.totalNavie;
    const combined = totalRTI + totalNavie;
    
    // Check if we're in Navie-only mode (RTI count is 0)
    const navieOnlyMode = totalRTI === 0 && totalNavie > 0;
    
    // Show/hide RTI elements based on mode
    const rtiMetricCard = document.getElementById('rti-metric-card');
    const rtiLegend = document.getElementById('rti-legend');
    const chartTitle = document.getElementById('chart-title-1');
    
    if (navieOnlyMode) {
        // Hide RTI metric card and legend
        if (rtiMetricCard) rtiMetricCard.style.display = 'none';
        if (rtiLegend) rtiLegend.style.display = 'none';
        if (chartTitle) chartTitle.textContent = 'Navie Count Over Time';
        
        // Update combined metric label
        document.getElementById('metric-label-3').textContent = 'Total Navie';
    } else {
        // Show RTI elements
        if (rtiMetricCard) rtiMetricCard.style.display = '';
        if (rtiLegend) rtiLegend.style.display = '';
        if (chartTitle) chartTitle.textContent = 'RTI vs Navie Count Over Time';
        document.getElementById('metric-label-3').textContent = 'Combined Total';
    }
    
    document.getElementById('metric-value-1').textContent = totalRTI.toLocaleString();
    document.getElementById('metric-value-2').textContent = totalNavie.toLocaleString();
    document.getElementById('metric-value-3').textContent = combined.toLocaleString();
    
    // Update change indicators with comparison data
    updateMetricChangeIndicator('metric-change-1', comparisonData.rtiChange, comparisonData.previousRTI, totalRTI > 0);
    updateMetricChangeIndicator('metric-change-2', comparisonData.navieChange, comparisonData.previousNavie, totalNavie > 0);
    updateMetricChangeIndicator('metric-change-3', comparisonData.combinedChange, comparisonData.previousRTI + comparisonData.previousNavie, combined > 0);
}

// Update a single metric change indicator with comparison data
function updateMetricChangeIndicator(elementId, changePercent, previousValue, hasData) {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    // If no comparison data available, show simple status
    if (changePercent === null || comparisonData.periodLabel === '') {
        if (hasData) {
            element.innerHTML = `
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M20 6L9 17l-5-5"></path>
                </svg>
                Data loaded
            `;
            element.className = 'metric-change positive';
        } else {
            element.innerHTML = `
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M5 12h14"></path>
                </svg>
                Upload CSV to load data
            `;
            element.className = 'metric-change neutral';
        }
        return;
    }
    
    // Format the percentage change
    const absChange = Math.abs(changePercent).toFixed(1);
    const isPositive = changePercent > 0;
    const isNegative = changePercent < 0;
    const isNeutral = changePercent === 0;
    
    let iconSvg, statusClass, changeText;
    
    if (isPositive) {
        iconSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 15l-6-6-6 6"></path>
        </svg>`;
        statusClass = 'metric-change increase';
        changeText = `+${absChange}% ${comparisonData.periodLabel}`;
    } else if (isNegative) {
        iconSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M6 9l6 6 6-6"></path>
        </svg>`;
        statusClass = 'metric-change decrease';
        changeText = `-${absChange}% ${comparisonData.periodLabel}`;
    } else {
        iconSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M5 12h14"></path>
        </svg>`;
        statusClass = 'metric-change neutral';
        changeText = `No change ${comparisonData.periodLabel}`;
    }
    
    // Add previous value context
    const prevText = previousValue > 0 ? ` (was ${previousValue.toLocaleString()})` : '';
    
    element.innerHTML = `${iconSvg} <span class="change-value">${changeText}</span><span class="change-prev">${prevText}</span>`;
    element.className = statusClass;
}

// Create RTI vs Navie Chart (Line Chart)
function createChart() {
    const ctx = document.getElementById('progressChart').getContext('2d');
    
    const gradient1 = ctx.createLinearGradient(0, 0, 0, 300);
    gradient1.addColorStop(0, colors.rtiLight);
    gradient1.addColorStop(1, 'rgba(37, 99, 235, 0)');
    
    const gradient2 = ctx.createLinearGradient(0, 0, 0, 300);
    gradient2.addColorStop(0, colors.navieLight);
    gradient2.addColorStop(1, 'rgba(5, 150, 105, 0)');

    chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: rtiNavieData.labels.length > 0 ? rtiNavieData.labels : ['No Data'],
            datasets: [
                {
                    label: 'RTI Count',
                    data: rtiNavieData.rti.length > 0 ? rtiNavieData.rti : [0],
                    borderColor: colors.rti,
                    backgroundColor: gradient1,
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    pointBackgroundColor: colors.rti,
                    pointHoverBorderColor: '#fff',
                    pointHoverBorderWidth: 2,
                },
                {
                    label: 'Navie Count',
                    data: rtiNavieData.navie.length > 0 ? rtiNavieData.navie : [0],
                    borderColor: colors.navie,
                    backgroundColor: gradient2,
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    pointBackgroundColor: colors.navie,
                    pointHoverBorderColor: '#fff',
                    pointHoverBorderWidth: 2,
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false,
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#fff',
                    titleColor: '#1A1A1A',
                    bodyColor: '#6B7280',
                    borderColor: '#E5E7EB',
                    borderWidth: 1,
                    padding: 12,
                    cornerRadius: 8,
                    displayColors: true,
                    usePointStyle: true,
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { padding: 8, font: { size: 11 } }
                },
                y: {
                    grid: { color: '#F3F4F6', drawBorder: false },
                    ticks: { padding: 8, font: { size: 11 } },
                    beginAtZero: true
                }
            }
        }
    });
}

// CSV Upload Handler
function handleCSVUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        const csv = e.target.result;
        const parsed = parseCSV(csv);
        
        if (parsed) {
            parseRTINavieData(parsed);
            showUploadStatus(file.name);
        }
    };
    reader.readAsText(file);
}

// Parse a CSV line handling quoted fields (fields with commas inside quotes)
function parseCSVLine(line, delimiter) {
    const values = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        
        if (char === '"') {
            // Toggle quote state
            inQuotes = !inQuotes;
        } else if (char === delimiter && !inQuotes) {
            // End of field
            values.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    
    // Don't forget the last field
    values.push(current.trim());
    
    return values;
}

// Parse CSV (handles quoted fields with commas)
function parseCSV(csv) {
    const lines = csv.trim().split('\n');
    if (lines.length < 2) return null;
    
    // Detect delimiter - prefer tab if present, otherwise comma
    const firstLine = lines[0];
    const tabCount = (firstLine.match(/\t/g) || []).length;
    const commaCount = (firstLine.match(/,/g) || []).length;
    
    // Use tab if there are more tabs than commas in headers, otherwise comma
    const delimiter = tabCount >= commaCount ? '\t' : ',';
    console.log('Detected delimiter:', delimiter === '\t' ? 'TAB' : 'COMMA');
    
    // Parse headers
    const rawHeaders = parseCSVLine(firstLine, delimiter).map(h => h.toLowerCase().replace(/\s+/g, '_'));
    
    // Find the last non-empty header index
    let lastValidIndex = rawHeaders.length - 1;
    while (lastValidIndex >= 0 && rawHeaders[lastValidIndex] === '') {
        lastValidIndex--;
    }
    
    const headers = rawHeaders.slice(0, lastValidIndex + 1);
    console.log('Headers:', headers);
    
    const data = [];
    
    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        
        // Parse data row handling quoted fields
        const values = parseCSVLine(line, delimiter);
        
        // Debug first row
        if (i === 1) {
            console.log('First data row values count:', values.length);
            console.log('First data row values:', values);
        }
        
        const row = {};
        headers.forEach((header, index) => {
            row[header] = values[index] || '';
        });
        
        data.push(row);
    }
    
    // Debug: show first row mapping
    if (data.length > 0) {
        console.log('First row mapped - errortype:', data[0]['errortype']);
    }
    
    return { headers, data };
}

// Parse RTI Navie specific data
function parseRTINavieData(parsed, filterErrorType = 'all') {
    const { headers, data } = parsed;
    
    // Store raw data for filtering
    rawParsedData = parsed;
    
    // Debug: log all headers to console
    console.log('CSV Headers:', headers);
    
    // Find the product_type column
    const productTypeColumn = headers.find(h => 
        h === 'product_type' || h === 'producttype' || h === 'type' || h === 'product'
    );
    
    // Find the date column
    const dateColumn = headers.find(h => 
        h === 'datenum' || h === 'date' || h === 'datetime' || h === 'created_at' || h === 'timestamp'
    );
    
    // Find the name column
    const nameColumn = headers.find(h => 
        h === 'customer_name' || h === 'customername' || h === 'name' || h === 'user' || h === 'username' || h === 'driver_name' || h === 'drivername'
    );
    
    // Find the error_type column (more flexible matching)
    const errorTypeColumn = headers.find(h => 
        h === 'error_type' || h === 'errortype' || h === 'issue_type' || h === 'issuetype' || 
        h === 'error' || h === 'issue' || h.includes('error') || h.includes('issue')
    );
    
    // Debug: log found columns
    console.log('Found columns:', { productTypeColumn, dateColumn, nameColumn, errorTypeColumn });
    
    // Store the error type column reference for filtering
    let storedErrorTypeColumn = errorTypeColumn;
    
    // Extract unique error types for filter dropdown (only on first load)
    if (filterErrorType === 'all') {
        if (errorTypeColumn) {
            const errorTypes = new Set();
            data.forEach(row => {
                const errorType = (row[errorTypeColumn] || '').trim();
                if (errorType) errorTypes.add(errorType);
            });
            availableErrorTypes = Array.from(errorTypes).sort();
            console.log('Error types found:', availableErrorTypes);
            populateErrorTypeFilter();
        } else {
            console.log('Error type column NOT found in headers');
            availableErrorTypes = [];
        }
    }
    
    // Filter data by error type if specified
    let filteredData = data;
    if (filterErrorType !== 'all') {
        // Re-find the error type column in case it wasn't found before
        const errorCol = headers.find(h => 
            h === 'error_type' || h === 'errortype' || h === 'issue_type' || h === 'issuetype' || 
            h === 'error' || h === 'issue' || h.includes('error') || h.includes('issue')
        );
        
        if (errorCol) {
            // Handle both single value and array of values
            const filterArray = Array.isArray(filterErrorType) ? filterErrorType : [filterErrorType];
            
            filteredData = data.filter(row => {
                const errorType = (row[errorCol] || '').trim();
                return filterArray.includes(errorType);
            });
        }
    }
    
    // Filter data by time period if specified
    if (selectedTimePeriod !== 'all') {
        const dateRange = getDateRange();
        filteredData = filteredData.filter(row => {
            const dateStr = row[dateColumn] || '';
            return isDateInRange(dateStr, dateRange);
        });
    }
    
    // Show/hide filter section based on whether error types exist
    const filtersSection = document.getElementById('filters-section');
    if (filtersSection) {
        filtersSection.style.display = availableErrorTypes.length > 0 ? 'flex' : 'none';
    }
    
    if (productTypeColumn) {
        const navieByName = {};
        let totalRTI = 0;
        let totalNavie = 0;
        
        // First pass: collect all unique months to determine grouping
        const uniqueMonths = new Set();
        const parsedDates = [];
        
        filteredData.forEach(row => {
            const dateStr = row[dateColumn] || '';
            if (dateStr) {
                const parts = dateStr.split(/[\/\-]/);
                if (parts.length >= 3) {
                    const month = parseInt(parts[0]);
                    const day = parseInt(parts[1]);
                    const year = parseInt(parts[2]);
                    if (month >= 1 && month <= 12) {
                        uniqueMonths.add(`${month}-${year}`);
                        parsedDates.push({ month, day, year });
                    }
                }
            }
        });
        
        // Determine if we should group by day (single month) or by month
        const groupByDay = uniqueMonths.size === 1 && parsedDates.length > 0;
        const timeData = {};
        
        filteredData.forEach(row => {
            const productType = (row[productTypeColumn] || '').toLowerCase().trim();
            const dateStr = row[dateColumn] || '';
            const customerName = row[nameColumn] || 'Unknown';
            
            // Parse date (mm/dd/yyyy format)
            let timeKey = 'Unknown';
            let sortKey = 0;
            
            if (dateStr) {
                const parts = dateStr.split(/[\/\-]/);
                if (parts.length >= 3) {
                    const month = parseInt(parts[0]);
                    const day = parseInt(parts[1]);
                    const year = parseInt(parts[2]);
                    
                    if (month >= 1 && month <= 12) {
                        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                                           'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                        
                        if (groupByDay) {
                            // Group by day: show "Jan 1", "Jan 2", etc.
                            timeKey = `${monthNames[month - 1]} ${day}`;
                            sortKey = day;
                        } else {
                            // Group by month: show "Jan 2025", "Feb 2025", etc.
                            timeKey = `${monthNames[month - 1]} ${year}`;
                            sortKey = year * 100 + month;
                        }
                    }
                }
            }
            
            if (!timeData[timeKey]) {
                timeData[timeKey] = { rti: 0, navie: 0, sortKey };
            }
            
            if (productType === 'rti') {
                timeData[timeKey].rti++;
                totalRTI++;
            } else if (productType === 'navie') {
                timeData[timeKey].navie++;
                totalNavie++;
                
                // Track Navie count by name
                if (customerName && customerName !== 'Unknown') {
                    if (!navieByName[customerName]) {
                        navieByName[customerName] = 0;
                    }
                    navieByName[customerName]++;
                }
            }
        });
        
        // Sort time periods chronologically
        const sortedLabels = Object.keys(timeData).sort((a, b) => {
            if (a === 'Unknown') return 1;
            if (b === 'Unknown') return -1;
            return timeData[a].sortKey - timeData[b].sortKey;
        });
        
        // Get top 10 Navie users
        const topNavieUsers = Object.entries(navieByName)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 10);
        
        rtiNavieData.labels = sortedLabels;
        rtiNavieData.rti = sortedLabels.map(m => timeData[m].rti);
        rtiNavieData.navie = sortedLabels.map(m => timeData[m].navie);
        rtiNavieData.totalRTI = totalRTI;
        rtiNavieData.totalNavie = totalNavie;
        rtiNavieData.topNavieUsers = topNavieUsers;
        
    } else {
        // Fallback: try old format with separate RTI/Navie columns
        const rtiColumn = headers.find(h => h.includes('rti') || h === 'rti_count');
        const navieColumn = headers.find(h => h.includes('navie') || h === 'navie_count');
        const labelColumn = headers.find(h => ['month', 'date', 'period', 'week', 'day', 'label'].includes(h)) || headers[0];
        
        if (rtiColumn || navieColumn) {
            rtiNavieData.labels = data.map(row => row[labelColumn] || '');
            rtiNavieData.rti = data.map(row => parseFloat(row[rtiColumn]) || 0);
            rtiNavieData.navie = data.map(row => parseFloat(row[navieColumn]) || 0);
            rtiNavieData.totalRTI = rtiNavieData.rti.reduce((a, b) => a + b, 0);
            rtiNavieData.totalNavie = rtiNavieData.navie.reduce((a, b) => a + b, 0);
            rtiNavieData.topNavieUsers = [];
        }
    }
    
    // Calculate comparison data
    calculateComparisonData(data, headers, filterErrorType);
    
    // Update chart and UI
    updateChart();
    updateRTINavieMetrics();
    updateTopNavieUsers();
    
    // Extract feedback data for the Feedback view
    if (filterErrorType === 'all' || (Array.isArray(filterErrorType) && filterErrorType.length === 0)) {
        extractFeedbackData(data, headers);
        extractMapData(data, headers);
    }
}

// Update chart with new data
function updateChart() {
    if (chart) {
        const navieOnlyMode = rtiNavieData.totalRTI === 0 && rtiNavieData.totalNavie > 0;
        
        chart.data.labels = rtiNavieData.labels;
        
        if (navieOnlyMode) {
            // Hide RTI dataset, only show Navie (data has no RTI)
            chart.data.datasets[0].data = [];
            chart.data.datasets[0].hidden = true;
            chart.data.datasets[1].data = rtiNavieData.navie;
            chart.data.datasets[1].hidden = false;
        } else {
            // Apply chart display mode
            chart.data.datasets[0].data = rtiNavieData.rti;
            chart.data.datasets[1].data = rtiNavieData.navie;
            
            if (chartDisplayMode === 'rti') {
                chart.data.datasets[0].hidden = false;
                chart.data.datasets[1].hidden = true;
            } else if (chartDisplayMode === 'navie') {
                chart.data.datasets[0].hidden = true;
                chart.data.datasets[1].hidden = false;
            } else {
                chart.data.datasets[0].hidden = false;
                chart.data.datasets[1].hidden = false;
            }
        }
        
        chart.update('active');
    }
}

// Toggle chart data display (RTI, Navie, or both)
function toggleChartData(mode) {
    chartDisplayMode = mode;
    
    // Update toggle button states
    document.querySelectorAll('.chart-toggle').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.show === mode) {
            btn.classList.add('active');
        }
    });
    
    // Update legend visibility
    const rtiLegend = document.getElementById('rti-legend');
    const navieLegend = document.getElementById('navie-legend');
    
    if (rtiLegend) {
        rtiLegend.style.display = (mode === 'navie') ? 'none' : 'flex';
    }
    if (navieLegend) {
        navieLegend.style.display = (mode === 'rti') ? 'none' : 'flex';
    }
    
    // Update chart title
    const chartTitle = document.getElementById('chart-title-1');
    if (chartTitle) {
        if (mode === 'rti') {
            chartTitle.textContent = 'RTI Count Over Time';
        } else if (mode === 'navie') {
            chartTitle.textContent = 'Navie Count Over Time';
        } else {
            chartTitle.textContent = 'RTI vs Navie Count Over Time';
        }
    }
    
    // Update chart
    updateChart();
}

// Update top Navie users list
function updateTopNavieUsers() {
    const container = document.getElementById('top-users-list');
    const badge = document.getElementById('top-users-badge');
    const users = rtiNavieData.topNavieUsers;
    
    if (!container) return;
    
    if (users.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                    <circle cx="9" cy="7" r="4"></circle>
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                    <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                </svg>
                <p>Upload a CSV file to see top Navie users</p>
            </div>
        `;
        badge.textContent = 'Upload data to view';
        badge.classList.remove('active');
        return;
    }
    
    const maxCount = users[0].count;
    
    const html = users.map((user, index) => {
        const percentage = maxCount > 0 ? (user.count / maxCount) * 100 : 0;
        const isTop3 = index < 3;
        
        return `
            <div class="user-row">
                <span class="user-rank ${isTop3 ? 'top-3' : ''}">${index + 1}</span>
                <div class="user-info">
                    <span class="user-name" onclick="showUserFeedback('${escapeHtml(user.name).replace(/'/g, "\\'")}')">${escapeHtml(user.name)}</span>
                </div>
                <div class="user-bar-container">
                    <div class="user-bar" style="width: ${percentage}%"></div>
                </div>
                <span class="user-count">${user.count}</span>
            </div>
        `;
    }).join('');
    
    container.innerHTML = html;
    badge.textContent = `${users.length} users`;
    badge.classList.add('active');
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Show user feedback modal
function showUserFeedback(userName) {
    const modal = document.getElementById('user-feedback-modal');
    const title = document.getElementById('user-feedback-title');
    const stats = document.getElementById('user-feedback-stats');
    const list = document.getElementById('user-feedback-list');
    
    if (!modal || !list) return;
    
    const userFeedback = allUserFeedback[userName] || [];
    
    // Update title
    if (title) {
        title.textContent = `Feedback from ${userName}`;
    }
    
    // Count by error type
    const errorTypeCounts = {};
    userFeedback.forEach(item => {
        const type = item.errorType || 'Other';
        errorTypeCounts[type] = (errorTypeCounts[type] || 0) + 1;
    });
    
    // Update stats
    if (stats) {
        stats.innerHTML = `
            <div class="stat-item">
                <span class="stat-label">Total Feedback</span>
                <span class="stat-value">${userFeedback.length}</span>
            </div>
            ${Object.entries(errorTypeCounts).map(([type, count]) => `
                <div class="stat-item">
                    <span class="stat-label">${type}</span>
                    <span class="stat-value">${count}</span>
                </div>
            `).join('')}
        `;
    }
    
    // Sort by date (most recent first)
    const sortedFeedback = [...userFeedback].sort((a, b) => {
        if (!a.dateObj && !b.dateObj) return 0;
        if (!a.dateObj) return 1;
        if (!b.dateObj) return -1;
        return b.dateObj - a.dateObj;
    });
    
    // Render feedback list
    if (sortedFeedback.length === 0) {
        list.innerHTML = `
            <div class="empty-state" style="padding: 40px;">
                <p>No feedback found for this user</p>
            </div>
        `;
    } else {
        list.innerHTML = sortedFeedback.map((item, index) => {
            const errorTypeClass = item.errorType === 'MAP_ISSUE' ? 'map-issue' : 
                                   item.errorType === 'ROAD_CLOSED' ? 'road-closed' :
                                   item.errorType === 'TRAFFIC' ? 'traffic' : 'default';
            
            const needsTranslation = hasNonEnglishChars(item.message);
            const modalFeedbackId = `modal-feedback-${index}`;
            
            return `
                <div class="user-feedback-item" id="${modalFeedbackId}">
                    <div class="feedback-item-header">
                        <span class="feedback-error-type ${errorTypeClass}">${item.errorType || 'Unknown'}</span>
                        <span class="feedback-item-date">${item.date || 'No date'}</span>
                    </div>
                    <div class="feedback-item-message" id="${modalFeedbackId}-message">${escapeHtml(item.message || 'No message')}</div>
                    <div class="feedback-translation" id="${modalFeedbackId}-translation" style="display: none;"></div>
                    <div class="feedback-item-meta">
                        ${needsTranslation ? `<button class="translate-btn" onclick="translateFeedback('${modalFeedbackId}', '${escapeHtml(item.message || '').replace(/'/g, "\\'")}')">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M5 8l6 6"></path>
                                <path d="M4 14l6-6 2-3"></path>
                                <path d="M2 5h12"></path>
                                <path d="M7 2v3"></path>
                                <path d="M22 22l-5-10-5 10"></path>
                                <path d="M14 18h6"></path>
                            </svg>
                            Translate
                        </button>` : ''}
                        ${item.bookingCode ? `<a href="https://geo-tools.myteksi.net/bookings/detail/${encodeURIComponent(item.bookingCode)}" target="_blank">${escapeHtml(item.bookingCode)}</a>` : ''}
                        ${item.city ? `<span>${escapeHtml(item.city)}</span>` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }
    
    // Show modal
    modal.classList.add('open');
}

// Close user feedback modal
function closeUserFeedbackModal() {
    const modal = document.getElementById('user-feedback-modal');
    if (modal) {
        modal.classList.remove('open');
    }
}

// Show upload status
function showUploadStatus(filename) {
    const status = document.getElementById('upload-status');
    const fileNameSpan = document.getElementById('file-name');
    
    if (status && fileNameSpan) {
        fileNameSpan.textContent = filename;
        status.classList.add('visible');
        
        setTimeout(() => {
            status.classList.remove('visible');
        }, 4000);
    }
    
    showNotification('Data loaded from ' + filename);
}

// Refresh data function
function refreshData() {
    const btn = document.querySelector('.refresh-btn');
    const svg = btn.querySelector('svg');
    
    svg.style.animation = 'spin 1s linear infinite';
    btn.disabled = true;
    
    // If Google Sheet is connected, reload data
    if (googleSheetUrl) {
        autoLoadGoogleSheet().finally(() => {
            svg.style.animation = '';
            btn.disabled = false;
        });
    } else {
        setTimeout(() => {
            svg.style.animation = '';
            btn.disabled = false;
            showNotification('Dashboard refreshed');
        }, 800);
    }
}

// Simple notification
function showNotification(message) {
    const existing = document.querySelector('.notification');
    if (existing) existing.remove();
    
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: #111827;
        border: none;
        color: #FFFFFF;
        padding: 10px 16px;
        border-radius: 6px;
        font-size: 12px;
        font-weight: 500;
        z-index: 1000;
        animation: slideIn 0.2s ease;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    `;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideIn 0.2s ease reverse';
        setTimeout(() => notification.remove(), 200);
    }, 2000);
}

// Populate error type filter dropdown with checkboxes
function populateErrorTypeFilter() {
    const optionsContainer = document.getElementById('error-type-options');
    if (!optionsContainer) return;
    
    optionsContainer.innerHTML = '';
    
    // Add checkbox options for each error type
    availableErrorTypes.forEach(errorType => {
        const option = document.createElement('div');
        option.className = 'dropdown-option';
        option.innerHTML = `
            <input type="checkbox" id="filter-${errorType}" value="${errorType}" onchange="updateSelectedFilters()">
            <label for="filter-${errorType}">${errorType}</label>
        `;
        optionsContainer.appendChild(option);
    });
    
    // Reset selected error types
    selectedErrorTypes = [];
    updateSelectedFiltersText();
}

// Toggle filter dropdown visibility
function toggleFilterDropdown() {
    const dropdown = document.getElementById('error-type-dropdown');
    if (dropdown) {
        dropdown.classList.toggle('open');
    }
}

// Close dropdown when clicking outside
document.addEventListener('click', function(e) {
    const container = document.querySelector('.multi-select-container');
    const dropdown = document.getElementById('error-type-dropdown');
    
    if (container && dropdown && !container.contains(e.target)) {
        dropdown.classList.remove('open');
    }
});

// Filter dropdown options by search term
function filterDropdownOptions() {
    const searchInput = document.getElementById('filter-search');
    const searchTerm = searchInput ? searchInput.value.toLowerCase() : '';
    const options = document.querySelectorAll('.dropdown-option');
    
    options.forEach(option => {
        const label = option.querySelector('label');
        if (label) {
            const text = label.textContent.toLowerCase();
            option.style.display = text.includes(searchTerm) ? 'flex' : 'none';
        }
    });
}

// Update selected filters array based on checkboxes
function updateSelectedFilters() {
    const checkboxes = document.querySelectorAll('#error-type-options input[type="checkbox"]:checked');
    selectedErrorTypes = Array.from(checkboxes).map(cb => cb.value);
    updateSelectedFiltersText();
}

// Update the button text to show selected filters
function updateSelectedFiltersText() {
    const textSpan = document.getElementById('selected-filters-text');
    if (!textSpan) return;
    
    if (selectedErrorTypes.length === 0) {
        textSpan.textContent = 'All Error Types';
    } else if (selectedErrorTypes.length === 1) {
        textSpan.textContent = selectedErrorTypes[0];
    } else if (selectedErrorTypes.length === availableErrorTypes.length) {
        textSpan.textContent = 'All Error Types';
    } else {
        textSpan.textContent = `${selectedErrorTypes.length} selected`;
    }
}

// Select all filters
function selectAllFilters() {
    const checkboxes = document.querySelectorAll('#error-type-options input[type="checkbox"]');
    checkboxes.forEach(cb => cb.checked = true);
    updateSelectedFilters();
}

// Clear all filter selections
function clearAllFilters() {
    const checkboxes = document.querySelectorAll('#error-type-options input[type="checkbox"]');
    checkboxes.forEach(cb => cb.checked = false);
    updateSelectedFilters();
}

// Handle time period filter change
function handleTimePeriodChange() {
    const select = document.getElementById('time-period-filter');
    const dateRangeGroup = document.getElementById('date-range-group');
    
    if (!select) return;
    
    selectedTimePeriod = select.value;
    
    // Show/hide custom date range inputs
    if (dateRangeGroup) {
        dateRangeGroup.style.display = selectedTimePeriod === 'custom' ? 'flex' : 'none';
    }
}

// Get date range based on selected time period
function getDateRange() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    switch (selectedTimePeriod) {
        case 'today':
            return { from: today, to: today };
        case 'yesterday':
            const yesterday = new Date(today);
            yesterday.setDate(yesterday.getDate() - 1);
            return { from: yesterday, to: yesterday };
        case '7days':
            const sevenDaysAgo = new Date(today);
            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
            return { from: sevenDaysAgo, to: today };
        case '30days':
            const thirtyDaysAgo = new Date(today);
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            return { from: thirtyDaysAgo, to: today };
        case 'thisMonth':
            const firstDayThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
            return { from: firstDayThisMonth, to: today };
        case 'lastMonth':
            const firstDayLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            const lastDayLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);
            return { from: firstDayLastMonth, to: lastDayLastMonth };
        case 'custom':
            const fromInput = document.getElementById('date-from');
            const toInput = document.getElementById('date-to');
            const from = fromInput && fromInput.value ? new Date(fromInput.value) : null;
            const to = toInput && toInput.value ? new Date(toInput.value) : null;
            return { from, to };
        default:
            return { from: null, to: null };
    }
}

// Check if a date string (mm/dd/yyyy) is within the date range
function isDateInRange(dateStr, dateRange) {
    if (!dateRange.from && !dateRange.to) return true;
    if (!dateStr) return false;
    
    // Parse mm/dd/yyyy format
    const parts = dateStr.split(/[\/\-]/);
    if (parts.length < 3) return false;
    
    const month = parseInt(parts[0]) - 1;
    const day = parseInt(parts[1]);
    const year = parseInt(parts[2]);
    const date = new Date(year, month, day);
    
    if (isNaN(date.getTime())) return false;
    
    if (dateRange.from && date < dateRange.from) return false;
    if (dateRange.to) {
        const endOfDay = new Date(dateRange.to);
        endOfDay.setHours(23, 59, 59, 999);
        if (date > endOfDay) return false;
    }
    
    return true;
}

// Get the previous period date range based on current selection
function getPreviousPeriodRange() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    switch (selectedTimePeriod) {
        case 'today':
            // Compare to yesterday
            const yesterday = new Date(today);
            yesterday.setDate(yesterday.getDate() - 1);
            return { from: yesterday, to: yesterday, label: 'vs yesterday' };
            
        case 'yesterday':
            // Compare to day before yesterday
            const dayBefore = new Date(today);
            dayBefore.setDate(dayBefore.getDate() - 2);
            return { from: dayBefore, to: dayBefore, label: 'vs prev day' };
            
        case '7days':
            // Compare to previous 7 days
            const prevWeekEnd = new Date(today);
            prevWeekEnd.setDate(prevWeekEnd.getDate() - 8);
            const prevWeekStart = new Date(today);
            prevWeekStart.setDate(prevWeekStart.getDate() - 14);
            return { from: prevWeekStart, to: prevWeekEnd, label: 'vs prev 7 days' };
            
        case '30days':
            // Compare to previous 30 days
            const prevMonthEnd = new Date(today);
            prevMonthEnd.setDate(prevMonthEnd.getDate() - 31);
            const prevMonthStart = new Date(today);
            prevMonthStart.setDate(prevMonthStart.getDate() - 60);
            return { from: prevMonthStart, to: prevMonthEnd, label: 'vs prev 30 days' };
            
        case 'thisMonth':
            // Compare to last month
            const firstDayLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            const lastDayLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);
            return { from: firstDayLastMonth, to: lastDayLastMonth, label: 'vs last month' };
            
        case 'lastMonth':
            // Compare to month before last
            const firstDayTwoMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, 1);
            const lastDayTwoMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 1, 0);
            return { from: firstDayTwoMonthsAgo, to: lastDayTwoMonthsAgo, label: 'vs prev month' };
            
        case 'custom':
            // For custom range, compare to an equal period before
            const fromInput = document.getElementById('date-from');
            const toInput = document.getElementById('date-to');
            if (fromInput && toInput && fromInput.value && toInput.value) {
                const from = new Date(fromInput.value);
                const to = new Date(toInput.value);
                const daysDiff = Math.ceil((to - from) / (1000 * 60 * 60 * 24));
                
                const prevTo = new Date(from);
                prevTo.setDate(prevTo.getDate() - 1);
                const prevFrom = new Date(prevTo);
                prevFrom.setDate(prevFrom.getDate() - daysDiff);
                
                return { from: prevFrom, to: prevTo, label: 'vs prev period' };
            }
            return { from: null, to: null, label: '' };
            
        default:
            // All time: compare first half to second half
            return { from: null, to: null, label: '' };
    }
}

// Calculate comparison data between current and previous period
function calculateComparisonData(data, headers, filterErrorType) {
    const previousRange = getPreviousPeriodRange();
    comparisonData.periodLabel = previousRange.label;
    
    if (!previousRange.from || !previousRange.to) {
        // Can't calculate comparison for "all time"
        comparisonData.rtiChange = null;
        comparisonData.navieChange = null;
        comparisonData.combinedChange = null;
        comparisonData.previousRTI = 0;
        comparisonData.previousNavie = 0;
        return;
    }
    
    const productTypeColumn = headers.find(h => 
        h === 'product_type' || h === 'producttype' || h === 'type' || h === 'product'
    );
    
    const dateColumn = headers.find(h => 
        h === 'datenum' || h === 'date' || h === 'datetime' || h === 'created_at' || h === 'timestamp'
    );
    
    const errorTypeColumn = headers.find(h => 
        h === 'error_type' || h === 'errortype' || h === 'issue_type' || h === 'issuetype' || 
        h === 'error' || h === 'issue' || h.includes('error') || h.includes('issue')
    );
    
    if (!productTypeColumn || !dateColumn) {
        comparisonData.rtiChange = null;
        comparisonData.navieChange = null;
        comparisonData.combinedChange = null;
        return;
    }
    
    // Filter data for previous period
    let previousData = data;
    
    // Apply error type filter if specified
    if (filterErrorType !== 'all' && errorTypeColumn) {
        const filterArray = Array.isArray(filterErrorType) ? filterErrorType : [filterErrorType];
        previousData = previousData.filter(row => {
            const errorType = (row[errorTypeColumn] || '').trim();
            return filterArray.includes(errorType);
        });
    }
    
    // Filter by previous date range
    previousData = previousData.filter(row => {
        const dateStr = row[dateColumn] || '';
        return isDateInRange(dateStr, previousRange);
    });
    
    // Count RTI and Navie for previous period
    let prevRTI = 0;
    let prevNavie = 0;
    
    previousData.forEach(row => {
        const productType = (row[productTypeColumn] || '').toLowerCase().trim();
        if (productType === 'rti') {
            prevRTI++;
        } else if (productType === 'navie') {
            prevNavie++;
        }
    });
    
    comparisonData.previousRTI = prevRTI;
    comparisonData.previousNavie = prevNavie;
    
    // Calculate percentage changes
    if (prevRTI > 0) {
        comparisonData.rtiChange = ((rtiNavieData.totalRTI - prevRTI) / prevRTI) * 100;
    } else if (rtiNavieData.totalRTI > 0) {
        comparisonData.rtiChange = 100; // Went from 0 to something
    } else {
        comparisonData.rtiChange = 0;
    }
    
    if (prevNavie > 0) {
        comparisonData.navieChange = ((rtiNavieData.totalNavie - prevNavie) / prevNavie) * 100;
    } else if (rtiNavieData.totalNavie > 0) {
        comparisonData.navieChange = 100;
    } else {
        comparisonData.navieChange = 0;
    }
    
    const prevCombined = prevRTI + prevNavie;
    const currentCombined = rtiNavieData.totalRTI + rtiNavieData.totalNavie;
    
    if (prevCombined > 0) {
        comparisonData.combinedChange = ((currentCombined - prevCombined) / prevCombined) * 100;
    } else if (currentCombined > 0) {
        comparisonData.combinedChange = 100;
    } else {
        comparisonData.combinedChange = 0;
    }
}

// Apply filters (multi-select)
function applyFilters() {
    // Close the dropdown
    const dropdown = document.getElementById('error-type-dropdown');
    if (dropdown) dropdown.classList.remove('open');
    
    if (rawParsedData) {
        // Pass selected error types array (empty means all)
        const filterValues = selectedErrorTypes.length === 0 ? 'all' : selectedErrorTypes;
        parseRTINavieData(rawParsedData, filterValues);
        
        // Also filter the map
        filterMapBySelectedTypes();
        
        const totalRecords = rtiNavieData.totalRTI + rtiNavieData.totalNavie;
        
        if (filterValues === 'all' || selectedErrorTypes.length === 0) {
            showNotification(`All error types: ${totalRecords} records`);
        } else if (selectedErrorTypes.length === 1) {
            showNotification(`${selectedErrorTypes[0]}: ${totalRecords} records`);
        } else {
            showNotification(`${selectedErrorTypes.length} filters: ${totalRecords} records`);
        }
    }
}

// Clear all filters and reset
function clearFilters() {
    clearAllFilters();
    
    // Reset time period filter
    selectedTimePeriod = 'all';
    const timePeriodFilter = document.getElementById('time-period-filter');
    if (timePeriodFilter) timePeriodFilter.value = 'all';
    
    const dateRangeGroup = document.getElementById('date-range-group');
    if (dateRangeGroup) dateRangeGroup.style.display = 'none';
    
    const dateFrom = document.getElementById('date-from');
    const dateTo = document.getElementById('date-to');
    if (dateFrom) dateFrom.value = '';
    if (dateTo) dateTo.value = '';
    
    if (rawParsedData) {
        parseRTINavieData(rawParsedData, 'all');
        
        // Reset map to show all markers
        const mapFilter = document.getElementById('map-filter');
        if (mapFilter) mapFilter.value = 'all';
        displayMapMarkers(allMapData);
        
        showNotification('Filters cleared');
    }
}

// Switch between Dashboard and Feedback views
function switchView(viewName) {
    // Update nav items
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.dataset.view === viewName) {
            item.classList.add('active');
        }
    });
    
    // Update view content
    document.querySelectorAll('.view-content').forEach(view => {
        view.classList.remove('active');
    });
    
    const targetView = document.getElementById(viewName + '-view');
    if (targetView) {
        targetView.classList.add('active');
    }
    
    // Update feedback date if switching to feedback view
    if (viewName === 'feedback') {
        const feedbackDate = document.getElementById('feedback-date');
        if (feedbackDate) {
            const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
            feedbackDate.textContent = new Date().toLocaleDateString('en-US', options);
        }
        renderFeedbackList();
    }
    
    return false; // Prevent default link behavior
}

// Switch feedback tabs (OVERVIEW, MAP_ISSUE, ROAD_CLOSED)
function switchFeedbackTab(tabName) {
    currentFeedbackTab = tabName;
    
    // Update tab buttons
    document.querySelectorAll('.feedback-tab').forEach(tab => {
        tab.classList.remove('active');
        if (tab.dataset.tab === tabName) {
            tab.classList.add('active');
        }
    });
    
    // Show/hide appropriate container
    const overviewContainer = document.getElementById('overview-container');
    const feedbackListContainer = document.getElementById('feedback-list-container');
    
    if (tabName === 'OVERVIEW') {
        if (overviewContainer) overviewContainer.style.display = 'block';
        if (feedbackListContainer) feedbackListContainer.style.display = 'none';
        renderOverview();
    } else {
        if (overviewContainer) overviewContainer.style.display = 'none';
        if (feedbackListContainer) feedbackListContainer.style.display = 'block';
        
        // Update title
        const title = document.getElementById('feedback-title');
        if (title) {
            title.textContent = tabName.replace('_', ' ') + ' Feedback';
        }
        
        renderFeedbackList();
    }
}

// Extract feedback data from parsed CSV
function extractFeedbackData(data, headers) {
    const errorTypeColumn = headers.find(h => 
        h === 'error_type' || h === 'errortype' || h === 'issue_type' || h === 'issuetype' || 
        h === 'error' || h === 'issue' || h.includes('error') || h.includes('issue')
    );
    
    const messagesColumn = headers.find(h => 
        h === 'messages' || h === 'message' || h === 'feedback' || h === 'description' || h === 'issue_description'
    );
    
    const nameColumn = headers.find(h => 
        h === 'customer_name' || h === 'customername' || h === 'name' || h === 'user' || h === 'username' || h === 'driver_name' || h === 'drivername'
    );
    
    const dateColumn = headers.find(h => 
        h === 'datenum' || h === 'date' || h === 'datetime' || h === 'created_at' || h === 'timestamp' || h === 'timesec'
    );
    
    const cityColumn = headers.find(h => 
        h === 'city_name' || h === 'city' || h === 'location'
    );
    
    const bookingCodeColumn = headers.find(h => 
        h === 'bookingcode' || h === 'booking_code' || h === 'booking' || h === 'code' || h === 'order_id' || h === 'orderid'
    );
    
    const latlongColumn = headers.find(h => 
        h === 'latlong' || h === 'lat_long' || h === 'coordinates' || h === 'location' || h === 'geo'
    );
    
    const remarksColumn = headers.find(h => 
        h === 'remarks' || h === 'remark' || h === 'notes' || h === 'note' || h === 'comment' || h === 'comments'
    );
    
    // Reset feedback data
    feedbackData = { MAP_ISSUE: [], ROAD_CLOSED: [], ALL: [] };
    allUserFeedback = {};
    
    if (!errorTypeColumn || !messagesColumn) return;
    
    data.forEach(row => {
        const errorType = (row[errorTypeColumn] || '').trim();
        const message = (row[messagesColumn] || '').trim();
        const name = (row[nameColumn] || 'Unknown').trim();
        const date = (row[dateColumn] || '').trim();
        const city = (row[cityColumn] || '').trim();
        const bookingCode = (row[bookingCodeColumn] || '').trim();
        const latlong = (row[latlongColumn] || '').trim();
        
        // Parse date for sorting (mm/dd/yyyy format)
        let dateObj = null;
        if (date) {
            const parts = date.split(/[\/\-]/);
            if (parts.length >= 3) {
                const month = parseInt(parts[0]) - 1; // JS months are 0-indexed
                const day = parseInt(parts[1]);
                const year = parseInt(parts[2]);
                dateObj = new Date(year, month, day);
            }
        }
        
        const remarks = (row[remarksColumn] || '').trim();
        
        const feedbackItem = {
            message,
            name,
            date,
            dateObj,
            city,
            bookingCode,
            latlong,
            errorType,
            remarks
        };
        
        // Store ALL feedback
        if (message) {
            feedbackData.ALL.push(feedbackItem);
        }
        
        // Store by error type
        if (message && (errorType === 'MAP_ISSUE' || errorType === 'ROAD_CLOSED')) {
            feedbackData[errorType].push(feedbackItem);
        }
        
        // Store by user name (all feedback)
        if (name && name !== 'Unknown' && message) {
            if (!allUserFeedback[name]) {
                allUserFeedback[name] = [];
            }
            allUserFeedback[name].push(feedbackItem);
        }
    });
    
    // Analyze feedback for overview
    analyzeFeedback();
    
    // Sort feedback by date (most recent first)
    feedbackData.MAP_ISSUE.sort((a, b) => {
        if (!a.dateObj && !b.dateObj) return 0;
        if (!a.dateObj) return 1;
        if (!b.dateObj) return -1;
        return b.dateObj - a.dateObj;
    });
    
    feedbackData.ROAD_CLOSED.sort((a, b) => {
        if (!a.dateObj && !b.dateObj) return 0;
        if (!a.dateObj) return 1;
        if (!b.dateObj) return -1;
        return b.dateObj - a.dateObj;
    });
    
    // Update tab counts
    const mapIssueCount = document.getElementById('map-issue-count');
    const roadClosedCount = document.getElementById('road-closed-count');
    
    if (mapIssueCount) mapIssueCount.textContent = feedbackData.MAP_ISSUE.length;
    if (roadClosedCount) roadClosedCount.textContent = feedbackData.ROAD_CLOSED.length;
}

// Render the feedback list for the current tab
function renderFeedbackList() {
    const container = document.getElementById('feedback-list');
    const badge = document.getElementById('feedback-badge');
    
    if (!container) return;
    
    const items = feedbackData[currentFeedbackTab] || [];
    
    if (items.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                </svg>
                <p>No ${currentFeedbackTab.replace('_', ' ')} feedback found</p>
            </div>
        `;
        if (badge) badge.textContent = '0 messages';
        return;
    }
    
    const iconClass = currentFeedbackTab === 'MAP_ISSUE' ? 'map-issue' : 'road-closed';
    const iconSvg = currentFeedbackTab === 'MAP_ISSUE' 
        ? '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle>'
        : '<circle cx="12" cy="12" r="10"></circle><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line>';
    
    const html = items.slice(0, 100).map((item, index) => {
        // Parse latlong for Google Maps link
        let mapLink = '';
        if (item.latlong) {
            // Handle both "lat,long" and "lat long" formats
            const coords = item.latlong.replace(/,/g, ',').trim();
            if (coords) {
                mapLink = `https://www.google.com/maps?q=${encodeURIComponent(coords)}`;
            }
        }
        
        // Check if message might need translation (contains non-ASCII characters)
        const needsTranslation = hasNonEnglishChars(item.message);
        const feedbackId = `feedback-${currentFeedbackTab}-${index}`;
        
        return `
        <div class="feedback-item" id="${feedbackId}">
            <div class="feedback-icon ${iconClass}">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    ${iconSvg}
                </svg>
            </div>
            <div class="feedback-content">
                <div class="feedback-message" id="${feedbackId}-message">${escapeHtml(item.message)}</div>
                <div class="feedback-translation" id="${feedbackId}-translation" style="display: none;"></div>
                <div class="feedback-meta">
                    ${needsTranslation ? `<button class="translate-btn" onclick="translateFeedback('${feedbackId}', '${escapeHtml(item.message).replace(/'/g, "\\'")}')">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M5 8l6 6"></path>
                            <path d="M4 14l6-6 2-3"></path>
                            <path d="M2 5h12"></path>
                            <path d="M7 2v3"></path>
                            <path d="M22 22l-5-10-5 10"></path>
                            <path d="M14 18h6"></path>
                        </svg>
                        Translate
                    </button>` : ''}
                    ${item.bookingCode ? `<a href="https://geo-tools.myteksi.net/bookings/detail/${encodeURIComponent(item.bookingCode)}" target="_blank" class="booking-code-link" title="View booking details">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                            <polyline points="14 2 14 8 20 8"></polyline>
                        </svg>
                        ${escapeHtml(item.bookingCode)}
                    </a>` : ''}
                    <span>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                            <circle cx="12" cy="7" r="4"></circle>
                        </svg>
                        ${escapeHtml(item.name)}
                    </span>
                    ${item.city ? `<span>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                            <circle cx="12" cy="10" r="3"></circle>
                        </svg>
                        ${escapeHtml(item.city)}
                    </span>` : ''}
                    ${item.date ? `<span>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                            <line x1="16" y1="2" x2="16" y2="6"></line>
                            <line x1="8" y1="2" x2="8" y2="6"></line>
                            <line x1="3" y1="10" x2="21" y2="10"></line>
                        </svg>
                        ${escapeHtml(item.date)}
                    </span>` : ''}
                </div>
            </div>
            ${mapLink ? `<a href="${mapLink}" target="_blank" class="map-btn" title="View on Google Maps">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                    <circle cx="12" cy="10" r="3"></circle>
                </svg>
            </a>` : ''}
        </div>
    `;
    }).join('');
    
    container.innerHTML = html;
    if (badge) badge.textContent = `${items.length} messages`;
}

// Check if text contains non-English characters (Malay with special chars, Chinese, etc.)
function hasNonEnglishChars(text) {
    if (!text) return false;
    // Check for Chinese characters
    const hasChinese = /[\u4e00-\u9fff]/.test(text);
    // Check for Malay/Indonesian common words or non-ASCII
    const hasMalay = /\b(tidak|saya|anda|ini|itu|dengan|untuk|dari|yang|di|ke|ada|akan|bisa|maaf|tolong|jalan|lokasi|peta|alamat|salah|benar)\b/i.test(text);
    // Check for non-ASCII characters that might indicate other languages
    const hasNonAscii = /[^\x00-\x7F]/.test(text);
    
    return hasChinese || hasMalay || hasNonAscii;
}

// Translation cache to avoid re-translating
const translationCache = {};

// Translate feedback message
async function translateFeedback(feedbackId, originalText) {
    const translationDiv = document.getElementById(`${feedbackId}-translation`);
    const translateBtn = document.querySelector(`#${feedbackId} .translate-btn`);
    
    if (!translationDiv) return;
    
    // Check if already translated (toggle visibility)
    if (translationDiv.style.display !== 'none' && translationDiv.textContent) {
        translationDiv.style.display = 'none';
        if (translateBtn) {
            translateBtn.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M5 8l6 6"></path>
                    <path d="M4 14l6-6 2-3"></path>
                    <path d="M2 5h12"></path>
                    <path d="M7 2v3"></path>
                    <path d="M22 22l-5-10-5 10"></path>
                    <path d="M14 18h6"></path>
                </svg>
                Translate
            `;
        }
        return;
    }
    
    // Check cache first
    if (translationCache[originalText]) {
        displayTranslation(translationDiv, translationCache[originalText], translateBtn);
        return;
    }
    
    // Show loading state
    if (translateBtn) {
        translateBtn.innerHTML = `
            <svg class="spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 12a9 9 0 1 1-6.219-8.56"></path>
            </svg>
            Translating...
        `;
        translateBtn.disabled = true;
    }
    
    try {
        // Detect source language and translate to English
        // Using MyMemory free translation API
        const response = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(originalText)}&langpair=autodetect|en`);
        
        if (!response.ok) {
            throw new Error('Translation failed');
        }
        
        const data = await response.json();
        
        if (data.responseStatus === 200 && data.responseData) {
            const translatedText = data.responseData.translatedText;
            const detectedLang = data.responseData.detectedLanguage || 'auto';
            
            // Cache the translation
            translationCache[originalText] = {
                text: translatedText,
                lang: detectedLang
            };
            
            displayTranslation(translationDiv, { text: translatedText, lang: detectedLang }, translateBtn);
        } else {
            throw new Error('Translation not available');
        }
        
    } catch (error) {
        console.error('Translation error:', error);
        translationDiv.innerHTML = `<span class="translation-error">Translation unavailable. Try again later.</span>`;
        translationDiv.style.display = 'block';
        
        if (translateBtn) {
            translateBtn.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M5 8l6 6"></path>
                    <path d="M4 14l6-6 2-3"></path>
                    <path d="M2 5h12"></path>
                    <path d="M7 2v3"></path>
                    <path d="M22 22l-5-10-5 10"></path>
                    <path d="M14 18h6"></path>
                </svg>
                Retry
            `;
            translateBtn.disabled = false;
        }
    }
}

// Display the translated text
function displayTranslation(translationDiv, translation, translateBtn) {
    const langName = getLanguageName(translation.lang);
    translationDiv.innerHTML = `
        <span class="translation-label">English translation${langName ? ` (from ${langName})` : ''}:</span>
        <span class="translation-text">${escapeHtml(translation.text)}</span>
    `;
    translationDiv.style.display = 'block';
    
    if (translateBtn) {
        translateBtn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M5 8l6 6"></path>
                <path d="M4 14l6-6 2-3"></path>
                <path d="M2 5h12"></path>
                <path d="M7 2v3"></path>
                <path d="M22 22l-5-10-5 10"></path>
                <path d="M14 18h6"></path>
            </svg>
            Hide
        `;
        translateBtn.disabled = false;
    }
}

// Get readable language name from code
function getLanguageName(langCode) {
    const languages = {
        'ms': 'Malay',
        'id': 'Indonesian',
        'zh': 'Chinese',
        'zh-CN': 'Chinese',
        'zh-TW': 'Chinese',
        'ta': 'Tamil',
        'th': 'Thai',
        'vi': 'Vietnamese',
        'ja': 'Japanese',
        'ko': 'Korean',
        'hi': 'Hindi',
        'ar': 'Arabic',
        'tl': 'Tagalog'
    };
    return languages[langCode] || '';
}

// ===== Feedback Analysis Functions =====

// Singapore areas and neighborhoods for location extraction
const singaporeAreas = [
    // Central Region
    'Orchard', 'Somerset', 'Dhoby Ghaut', 'City Hall', 'Raffles Place', 'Marina Bay',
    'Bugis', 'Rochor', 'Little India', 'Farrer Park', 'Novena', 'Newton', 'Toa Payoh',
    'Bishan', 'Ang Mo Kio', 'Serangoon', 'Hougang', 'Kovan', 'Potong Pasir',
    'Kallang', 'Geylang', 'Aljunied', 'Paya Lebar', 'Eunos', 'Kembangan', 'Bedok',
    'Tampines', 'Pasir Ris', 'Changi', 'Simei', 'Tanah Merah',
    // West Region
    'Jurong East', 'Jurong West', 'Clementi', 'Dover', 'Buona Vista', 'Commonwealth',
    'Queenstown', 'Redhill', 'Tiong Bahru', 'Outram', 'Chinatown', 'Tanjong Pagar',
    'Harbourfront', 'Telok Blangah', 'Bukit Merah', 'Boon Lay', 'Pioneer', 'Tuas',
    'Choa Chu Kang', 'Bukit Panjang', 'Bukit Batok', 'Bukit Gombak', 'Hillview',
    // North Region
    'Woodlands', 'Marsiling', 'Admiralty', 'Sembawang', 'Yishun', 'Khatib',
    'Yio Chu Kang', 'Lentor', 'Springleaf',
    // Northeast Region
    'Sengkang', 'Punggol', 'Buangkok', 'Kangkar', 'Rivervale', 'Compassvale',
    // East Region  
    'Marine Parade', 'Katong', 'Joo Chiat', 'East Coast', 'Siglap', 'Bedok North',
    'Upper East Coast', 'Changi Village', 'Loyang', 'Pasir Ris',
    // Popular landmarks/areas
    'NUS', 'NTU', 'SMU', 'Sentosa', 'Vivocity', 'ION', 'Plaza Singapura',
    'Suntec', 'Esplanade', 'MBS', 'Gardens by the Bay', 'Botanic Gardens',
    'Zoo', 'Night Safari', 'Jurong Bird Park', 'Science Centre',
    'Changi Airport', 'Jewel', 'Henderson', 'Mount Faber', 'Labrador',
    'West Coast', 'Clementi Woods', 'Holland Village', 'Dempsey', 'Tanglin',
    'Stevens', 'Napier', 'River Valley', 'Robertson Quay', 'Clarke Quay',
    'Boat Quay', 'Fullerton', 'Shenton Way', 'Cecil', 'Robinson',
    'SGH', 'NUH', 'CGH', 'TTSH', 'Khoo Teck Puat', 'Mount Elizabeth',
    // Roads
    'Orchard Road', 'Bukit Timah', 'Thomson', 'Upper Thomson', 'Balestier',
    'Lavender', 'Beach Road', 'Victoria Street', 'North Bridge', 'South Bridge',
    'Serangoon Road', 'Jalan Besar', 'Bencoolen', 'Selegie', 'Prinsep',
    'Upper Serangoon', 'Bartley', 'MacPherson', 'Circuit Road', 'Sims',
    'Geylang Road', 'Changi Road', 'East Coast Road', 'Marine Parade Road',
    'Tampines Road', 'Pasir Ris Drive', 'Loyang', 'Simei Street',
    'Bedok North', 'Bedok South', 'New Upper Changi',
    'PIE', 'CTE', 'TPE', 'KPE', 'ECP', 'AYE', 'BKE', 'SLE', 'MCE'
];

// Analyze all feedback data
function analyzeFeedback() {
    const allFeedback = feedbackData.ALL;
    
    if (allFeedback.length === 0) {
        feedbackAnalysis = null;
        return;
    }
    
    // Count by error type
    const errorTypeCounts = {};
    const areaCounts = {};
    const reporterCounts = {};
    const dateCounts = {};
    const allWords = [];
    
    allFeedback.forEach(item => {
        // Error type counts
        const et = item.errorType || 'Unknown';
        errorTypeCounts[et] = (errorTypeCounts[et] || 0) + 1;
        
        // Extract specific areas from message and remarks
        const textToSearch = `${item.message || ''} ${item.remarks || ''}`.toLowerCase();
        singaporeAreas.forEach(area => {
            if (textToSearch.includes(area.toLowerCase())) {
                areaCounts[area] = (areaCounts[area] || 0) + 1;
            }
        });
        
        // Reporter counts
        if (item.name && item.name !== 'Unknown') {
            reporterCounts[item.name] = (reporterCounts[item.name] || 0) + 1;
        }
        
        // Date counts
        if (item.date) {
            dateCounts[item.date] = (dateCounts[item.date] || 0) + 1;
        }
        
        // Extract keywords from message
        if (item.message) {
            const words = extractKeywords(item.message);
            allWords.push(...words);
        }
    });
    
    // Get top keywords
    const wordCounts = {};
    allWords.forEach(word => {
        wordCounts[word] = (wordCounts[word] || 0) + 1;
    });
    
    const topKeywords = Object.entries(wordCounts)
        .filter(([word, count]) => count >= 2 && word.length > 2)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15)
        .map(([word, count]) => ({ word, count }));
    
    // Get top areas (specific Singapore locations)
    const topAreas = Object.entries(areaCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([area, count]) => ({ area, count }));
    
    // Get top reporters
    const topReporters = Object.entries(reporterCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({ name, count }));
    
    // Calculate trend (compare last 7 days vs previous 7 days)
    const today = new Date();
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const fourteenDaysAgo = new Date(today);
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);
    
    let recentCount = 0;
    let previousCount = 0;
    
    allFeedback.forEach(item => {
        if (item.dateObj) {
            if (item.dateObj >= sevenDaysAgo) {
                recentCount++;
            } else if (item.dateObj >= fourteenDaysAgo) {
                previousCount++;
            }
        }
    });
    
    const trendChange = previousCount > 0 
        ? ((recentCount - previousCount) / previousCount * 100).toFixed(1)
        : (recentCount > 0 ? 100 : 0);
    
    // Generate insights
    const insights = generateInsights(allFeedback, errorTypeCounts, topAreas, topKeywords, trendChange);
    
    feedbackAnalysis = {
        total: allFeedback.length,
        mapIssue: errorTypeCounts['MAP_ISSUE'] || 0,
        roadClosed: errorTypeCounts['ROAD_CLOSED'] || 0,
        other: allFeedback.length - (errorTypeCounts['MAP_ISSUE'] || 0) - (errorTypeCounts['ROAD_CLOSED'] || 0),
        errorTypeCounts,
        topAreas,
        topReporters,
        topKeywords,
        recentCount,
        previousCount,
        trendChange,
        insights
    };
}

// Extract keywords from message
function extractKeywords(message) {
    // Common stop words to filter out
    const stopWords = new Set([
        'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
        'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does',
        'did', 'will', 'would', 'could', 'should', 'may', 'might', 'must', 'can', 'this', 'that',
        'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'my', 'your', 'his',
        'her', 'its', 'our', 'their', 'not', 'no', 'yes', 'up', 'down', 'out', 'from', 'into',
        'yang', 'dan', 'di', 'ke', 'dari', 'ini', 'itu', 'ada', 'tidak', 'untuk', 'dengan',
        'saya', 'anda', 'dia', 'mereka', 'kami', 'kita', 'sudah', 'akan', 'bisa', 'juga'
    ]);
    
    // Extract words
    const words = message.toLowerCase()
        .replace(/[^\w\s]/g, ' ')
        .split(/\s+/)
        .filter(word => word.length > 2 && !stopWords.has(word) && !/^\d+$/.test(word));
    
    return words;
}

// Generate insights from analysis
function generateInsights(allFeedback, errorTypeCounts, topAreas, topKeywords, trendChange) {
    const insights = [];
    
    // Most common issue type
    const sortedErrorTypes = Object.entries(errorTypeCounts).sort((a, b) => b[1] - a[1]);
    if (sortedErrorTypes.length > 0) {
        const [topType, topCount] = sortedErrorTypes[0];
        const percentage = ((topCount / allFeedback.length) * 100).toFixed(0);
        insights.push({
            type: 'issue',
            icon: 'alert',
            text: `${topType.replace('_', ' ')} is the most common issue (${percentage}% of all feedback)`
        });
    }
    
    // Top problem areas in Singapore
    if (topAreas.length > 0) {
        const topAreasList = topAreas.slice(0, 3).map(a => a.area).join(', ');
        insights.push({
            type: 'location',
            icon: 'map',
            text: `Top problem areas: ${topAreasList} (${topAreas[0].count} reports in ${topAreas[0].area})`
        });
    }
    
    // Trend insight
    if (parseFloat(trendChange) > 20) {
        insights.push({
            type: 'trend',
            icon: 'trending-up',
            text: `⚠️ Issues increased by ${trendChange}% in the last 7 days - attention needed`
        });
    } else if (parseFloat(trendChange) < -20) {
        insights.push({
            type: 'trend',
            icon: 'trending-down',
            text: `✅ Issues decreased by ${Math.abs(trendChange)}% in the last 7 days - good progress`
        });
    } else {
        insights.push({
            type: 'trend',
            icon: 'activity',
            text: `Issues are stable over the last 7 days (${trendChange}% change)`
        });
    }
    
    // Common keywords insight
    if (topKeywords.length > 0) {
        const keywordList = topKeywords.slice(0, 3).map(k => k.word).join(', ');
        insights.push({
            type: 'keywords',
            icon: 'tag',
            text: `Common themes: ${keywordList}`
        });
    }
    
    // Multiple reporters insight
    const activeReporters = Object.values(allUserFeedback).filter(f => f.length >= 3).length;
    if (activeReporters > 0) {
        insights.push({
            type: 'reporters',
            icon: 'users',
            text: `${activeReporters} users have reported 3+ issues - consider following up`
        });
    }
    
    return insights;
}

// Render the overview
function renderOverview() {
    if (!feedbackAnalysis) {
        // Show empty state
        return;
    }
    
    const analysis = feedbackAnalysis;
    
    // Update summary stats
    document.getElementById('overview-total').textContent = analysis.total.toLocaleString();
    document.getElementById('overview-map-issue').textContent = analysis.mapIssue.toLocaleString();
    document.getElementById('overview-road-closed').textContent = analysis.roadClosed.toLocaleString();
    document.getElementById('overview-other').textContent = analysis.other.toLocaleString();
    document.getElementById('overview-total-badge').textContent = `${analysis.total} total`;
    
    // Render insights
    const insightsList = document.getElementById('insights-list');
    if (insightsList && analysis.insights.length > 0) {
        insightsList.innerHTML = analysis.insights.map(insight => `
            <div class="insight-item ${insight.type}">
                <div class="insight-icon">
                    ${getInsightIcon(insight.icon)}
                </div>
                <div class="insight-text">${insight.text}</div>
            </div>
        `).join('');
    }
    
    // Render top locations (specific Singapore areas)
    const locationsList = document.getElementById('top-locations-list');
    if (locationsList) {
        if (analysis.topAreas && analysis.topAreas.length > 0) {
            const maxCount = analysis.topAreas[0].count;
            locationsList.innerHTML = analysis.topAreas.map((item, index) => `
                <div class="location-item">
                    <span class="location-rank">${index + 1}</span>
                    <span class="location-name">${escapeHtml(item.area)}</span>
                    <div class="location-bar-container">
                        <div class="location-bar" style="width: ${(item.count / maxCount) * 100}%"></div>
                    </div>
                    <span class="location-count">${item.count}</span>
                </div>
            `).join('');
        } else {
            locationsList.innerHTML = '<p class="no-data">No specific areas mentioned in feedback</p>';
        }
    }
    
    // Render keywords cloud
    const keywordsCloud = document.getElementById('keywords-cloud');
    if (keywordsCloud) {
        if (analysis.topKeywords.length > 0) {
            const maxCount = analysis.topKeywords[0].count;
            keywordsCloud.innerHTML = analysis.topKeywords.map(item => {
                const size = Math.max(0.7, Math.min(1.5, 0.7 + (item.count / maxCount)));
                return `<span class="keyword-tag" style="font-size: ${size}em">${escapeHtml(item.word)}</span>`;
            }).join('');
        } else {
            keywordsCloud.innerHTML = '<p class="no-data">No keywords extracted</p>';
        }
    }
    
    // Render top reporters
    const reportersList = document.getElementById('top-reporters-list');
    if (reportersList) {
        if (analysis.topReporters.length > 0) {
            reportersList.innerHTML = analysis.topReporters.map((item, index) => `
                <div class="reporter-item">
                    <span class="reporter-rank">${index + 1}</span>
                    <span class="reporter-name" onclick="showUserFeedback('${escapeHtml(item.name).replace(/'/g, "\\'")}')">${escapeHtml(item.name)}</span>
                    <span class="reporter-count">${item.count} reports</span>
                </div>
            `).join('');
        } else {
            reportersList.innerHTML = '<p class="no-data">No reporter data available</p>';
        }
    }
    
    // Render trend summary
    const trendSummary = document.getElementById('trend-summary');
    if (trendSummary) {
        const isPositive = parseFloat(analysis.trendChange) > 0;
        const isNegative = parseFloat(analysis.trendChange) < 0;
        
        trendSummary.innerHTML = `
            <div class="trend-comparison">
                <div class="trend-period">
                    <span class="trend-label">Last 7 days</span>
                    <span class="trend-value">${analysis.recentCount}</span>
                </div>
                <div class="trend-arrow ${isPositive ? 'up' : isNegative ? 'down' : 'flat'}">
                    ${isPositive ? '↑' : isNegative ? '↓' : '→'}
                </div>
                <div class="trend-period">
                    <span class="trend-label">Previous 7 days</span>
                    <span class="trend-value">${analysis.previousCount}</span>
                </div>
            </div>
            <div class="trend-change ${isPositive ? 'increase' : isNegative ? 'decrease' : 'stable'}">
                ${isPositive ? '+' : ''}${analysis.trendChange}% change
            </div>
        `;
    }
}

// Get SVG icon for insight
function getInsightIcon(iconName) {
    const icons = {
        'alert': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>',
        'map': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>',
        'trending-up': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>',
        'trending-down': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"></polyline><polyline points="17 18 23 18 23 12"></polyline></svg>',
        'activity': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>',
        'tag': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>',
        'users': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>'
    };
    return icons[iconName] || icons['alert'];
}

// ===== Map Functions =====

// Initialize the Leaflet map
function initializeMap() {
    const mapContainer = document.getElementById('location-map');
    if (!mapContainer || map) return;
    
    // Clear empty state
    mapContainer.innerHTML = '';
    
    // Create map centered on Singapore
    map = L.map('location-map').setView([1.3521, 103.8198], 11);
    
    // Add Carto Positron tiles (clean, light design)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 20
    }).addTo(map);
}

// Extract map data from parsed CSV
function extractMapData(data, headers) {
    const latlongColumn = headers.find(h => 
        h === 'latlong' || h === 'lat_long' || h === 'coordinates' || h === 'geo'
    );
    
    const errorTypeColumn = headers.find(h => 
        h === 'error_type' || h === 'errortype' || h === 'issue_type' || h === 'issuetype' || 
        h === 'error' || h === 'issue' || h.includes('error') || h.includes('issue')
    );
    
    const messagesColumn = headers.find(h => 
        h === 'messages' || h === 'message' || h === 'feedback' || h === 'description'
    );
    
    const nameColumn = headers.find(h => 
        h === 'customer_name' || h === 'customername' || h === 'name' || h === 'user' || h === 'driver_name' || h === 'drivername'
    );
    
    const bookingCodeColumn = headers.find(h => 
        h === 'bookingcode' || h === 'booking_code' || h === 'booking'
    );
    
    const dateColumn = headers.find(h => 
        h === 'datenum' || h === 'date' || h === 'datetime'
    );
    
    allMapData = [];
    
    if (!latlongColumn) return;
    
    data.forEach(row => {
        const latlong = (row[latlongColumn] || '').trim();
        if (!latlong) return;
        
        // Parse lat,long
        const coords = latlong.split(',').map(c => parseFloat(c.trim()));
        if (coords.length < 2 || isNaN(coords[0]) || isNaN(coords[1])) return;
        
        // Validate coordinates are in Singapore region
        const lat = coords[0];
        const lng = coords[1];
        if (lat < 1.1 || lat > 1.5 || lng < 103.5 || lng > 104.1) return;
        
        allMapData.push({
            lat,
            lng,
            errorType: (row[errorTypeColumn] || '').trim(),
            message: (row[messagesColumn] || '').trim(),
            name: (row[nameColumn] || 'Unknown').trim(),
            bookingCode: (row[bookingCodeColumn] || '').trim(),
            date: (row[dateColumn] || '').trim()
        });
    });
    
    // Update map filter dropdown
    updateMapFilterDropdown();
    
    // Display markers
    displayMapMarkers(allMapData);
}

// Update map filter dropdown with error types
function updateMapFilterDropdown() {
    const select = document.getElementById('map-filter');
    if (!select) return;
    
    const errorTypes = new Set();
    allMapData.forEach(item => {
        if (item.errorType) errorTypes.add(item.errorType);
    });
    
    select.innerHTML = '<option value="all">All Error Types</option>';
    Array.from(errorTypes).sort().forEach(type => {
        const option = document.createElement('option');
        option.value = type;
        option.textContent = type;
        select.appendChild(option);
    });
}

// Display markers on the map with clustering for performance
function displayMapMarkers(data) {
    if (!map) {
        initializeMap();
    }
    
    // Remove existing cluster group
    if (markerClusterGroup) {
        map.removeLayer(markerClusterGroup);
    }
    
    // Remove heatmap if visible
    if (heatmapLayer) {
        map.removeLayer(heatmapLayer);
        heatmapLayer = null;
    }
    
    // Create new cluster group with performance settings
    markerClusterGroup = L.markerClusterGroup({
        maxClusterRadius: 50,
        spiderfyOnMaxZoom: true,
        showCoverageOnHover: false,
        zoomToBoundsOnClick: true,
        disableClusteringAtZoom: 16,
        chunkedLoading: true,
        chunkInterval: 200,
        chunkDelay: 50
    });
    
    // Color mapping for error types
    const colorMap = {
        'MAP_ISSUE': '#D97706',
        'ROAD_CLOSED': '#DC2626',
        'TRAFFIC': '#2563EB',
        'UNKNOWN': '#6B7280'
    };
    
    markers = [];
    
    // Add markers to cluster group
    data.forEach(item => {
        const color = colorMap[item.errorType] || '#374151';
        
        // Create custom icon
        const icon = L.divIcon({
            className: 'custom-div-icon',
            html: `<div style="
                background: ${color};
                width: 12px;
                height: 12px;
                border-radius: 50%;
                border: 2px solid white;
                box-shadow: 0 2px 4px rgba(0,0,0,0.3);
            "></div>`,
            iconSize: [16, 16],
            iconAnchor: [8, 8]
        });
        
        const marker = L.marker([item.lat, item.lng], { icon });
        
        // Create popup content
        const popupContent = `
            <div class="marker-popup">
                <div class="popup-title">${item.errorType || 'Location'}</div>
                <div class="popup-meta">
                    ${item.bookingCode ? `<strong>Booking:</strong> ${escapeHtml(item.bookingCode)}<br>` : ''}
                    ${item.name ? `<strong>Name:</strong> ${escapeHtml(item.name)}<br>` : ''}
                    ${item.date ? `<strong>Date:</strong> ${escapeHtml(item.date)}<br>` : ''}
                    ${item.message ? `<strong>Message:</strong> ${escapeHtml(item.message.substring(0, 100))}${item.message.length > 100 ? '...' : ''}` : ''}
                </div>
            </div>
        `;
        
        marker.bindPopup(popupContent, { maxWidth: 300 });
        markerClusterGroup.addLayer(marker);
        markers.push(marker);
    });
    
    // Add cluster group to map
    map.addLayer(markerClusterGroup);
    
    // Update badge
    const badge = document.getElementById('map-badge');
    if (badge) {
        badge.textContent = `${data.length} locations`;
    }
    
    // Fit map to markers if we have any
    if (markers.length > 0) {
        const bounds = markerClusterGroup.getBounds();
        if (bounds.isValid()) {
            map.fitBounds(bounds.pad(0.1));
        }
    }
}

// Filter map markers by error type
function filterMapMarkers() {
    const select = document.getElementById('map-filter');
    const filterValue = select ? select.value : 'all';
    
    let filteredData = allMapData;
    if (filterValue !== 'all') {
        filteredData = allMapData.filter(item => item.errorType === filterValue);
    }
    
    // Apply time period filter
    if (selectedTimePeriod !== 'all') {
        const dateRange = getDateRange();
        filteredData = filteredData.filter(item => {
            return isDateInRange(item.date, dateRange);
        });
    }
    
    // Display based on current view mode
    if (currentMapView === 'heatmap') {
        displayHeatmap(filteredData);
    } else {
        displayMapMarkers(filteredData);
    }
}

// Reset map view to Singapore
function resetMapView() {
    if (map) {
        map.setView([1.3521, 103.8198], 11);
    }
}

// Filter map by selected error types and time period from main filters
function filterMapBySelectedTypes() {
    if (!allMapData.length) return;
    
    let filteredData = allMapData;
    
    // Filter by error types
    if (selectedErrorTypes.length > 0) {
        filteredData = filteredData.filter(item => selectedErrorTypes.includes(item.errorType));
    }
    
    // Filter by time period
    if (selectedTimePeriod !== 'all') {
        const dateRange = getDateRange();
        filteredData = filteredData.filter(item => {
            return isDateInRange(item.date, dateRange);
        });
    }
    
    // Update map filter dropdown to match
    const mapFilter = document.getElementById('map-filter');
    if (mapFilter) {
        if (selectedErrorTypes.length === 0) {
            mapFilter.value = 'all';
        } else if (selectedErrorTypes.length === 1) {
            mapFilter.value = selectedErrorTypes[0];
        } else {
            mapFilter.value = 'all'; // Multiple selected, show all in dropdown
        }
    }
    
    // Display based on current view mode
    if (currentMapView === 'heatmap') {
        displayHeatmap(filteredData);
    } else {
        displayMapMarkers(filteredData);
    }
}

// Set map view mode (markers or heatmap)
function setMapView(viewMode) {
    currentMapView = viewMode;
    
    // Update toggle button states
    const markersBtn = document.getElementById('markers-view-btn');
    const heatmapBtn = document.getElementById('heatmap-view-btn');
    
    if (markersBtn) {
        markersBtn.classList.toggle('active', viewMode === 'markers');
    }
    if (heatmapBtn) {
        heatmapBtn.classList.toggle('active', viewMode === 'heatmap');
    }
    
    // Get currently filtered data
    let filteredData = getFilteredMapData();
    
    // Display appropriate view
    if (viewMode === 'heatmap') {
        // Hide markers, show heatmap
        if (markerClusterGroup && map) {
            map.removeLayer(markerClusterGroup);
        }
        displayHeatmap(filteredData);
    } else {
        // Hide heatmap, show markers
        if (heatmapLayer && map) {
            map.removeLayer(heatmapLayer);
            heatmapLayer = null;
        }
        displayMapMarkers(filteredData);
    }
}

// Get filtered map data based on current filters
function getFilteredMapData() {
    let filteredData = allMapData;
    
    // Apply error type filter from dropdown
    const mapFilter = document.getElementById('map-filter');
    const filterValue = mapFilter ? mapFilter.value : 'all';
    
    if (filterValue !== 'all') {
        filteredData = filteredData.filter(item => item.errorType === filterValue);
    } else if (selectedErrorTypes.length > 0) {
        filteredData = filteredData.filter(item => selectedErrorTypes.includes(item.errorType));
    }
    
    // Apply time period filter
    if (selectedTimePeriod !== 'all') {
        const dateRange = getDateRange();
        filteredData = filteredData.filter(item => {
            return isDateInRange(item.date, dateRange);
        });
    }
    
    return filteredData;
}

// Display heatmap layer
function displayHeatmap(data) {
    if (!map) {
        initializeMap();
    }
    
    // Remove existing heatmap layer
    if (heatmapLayer) {
        map.removeLayer(heatmapLayer);
    }
    
    // Remove markers if visible
    if (markerClusterGroup) {
        map.removeLayer(markerClusterGroup);
    }
    
    if (data.length === 0) {
        // Update badge
        const badge = document.getElementById('map-badge');
        if (badge) {
            badge.textContent = '0 locations';
        }
        return;
    }
    
    // For heatmap, we just need [lat, lng] - intensity comes from point density
    // Using uniform intensity lets the density determine the color
    const heatData = data.map(item => [item.lat, item.lng]);
    
    // Create heatmap layer with adjusted settings for better gradient display
    heatmapLayer = L.heatLayer(heatData, {
        radius: 20,          // Smaller radius for tighter hotspots
        blur: 25,            // More blur for smoother gradients
        maxZoom: 15,         // Zoom level where points reach full intensity
        minOpacity: 0.3,     // Lower min opacity to show gradient better
        gradient: {          // Blue to red gradient (cold to hot)
            0.0: 'rgba(0, 0, 255, 0)',
            0.1: '#3b82f6',   // Blue
            0.2: '#22d3ee',   // Cyan
            0.3: '#10b981',   // Green
            0.4: '#84cc16',   // Lime
            0.5: '#eab308',   // Yellow
            0.6: '#f97316',   // Orange
            0.8: '#ef4444',   // Red
            1.0: '#991b1b'    // Dark red
        }
    });
    
    heatmapLayer.addTo(map);
    
    // Update badge
    const badge = document.getElementById('map-badge');
    if (badge) {
        badge.textContent = `${data.length} locations (heatmap)`;
    }
    
    // Fit bounds if we have data
    if (data.length > 0) {
        const bounds = L.latLngBounds(data.map(item => [item.lat, item.lng]));
        if (bounds.isValid()) {
            map.fitBounds(bounds.pad(0.1));
        }
    }
}

// ===== Google Sheet Functions =====

// Toggle Google Sheet modal
function toggleGoogleSheetModal() {
    const modal = document.getElementById('gsheet-modal');
    if (modal) {
        modal.classList.toggle('open');
        
        // Pre-fill URL if already saved
        if (modal.classList.contains('open')) {
            const urlInput = document.getElementById('gsheet-url');
            if (urlInput && googleSheetUrl) {
                urlInput.value = googleSheetUrl;
            }
            updateGoogleSheetStatus('', '');
        }
    }
}

// Update status message in modal
function updateGoogleSheetStatus(message, type) {
    const status = document.getElementById('gsheet-status');
    if (status) {
        status.textContent = message;
        status.className = 'gsheet-status';
        if (type) {
            status.classList.add(type);
        }
    }
}

// Fetch with CORS proxy
async function fetchWithCorsProxy(url) {
    // List of CORS proxies to try
    const corsProxies = [
        'https://corsproxy.io/?',
        'https://api.allorigins.win/raw?url=',
    ];
    
    // First try direct fetch (might work in some cases)
    try {
        const directResponse = await fetch(url);
        if (directResponse.ok) {
            return await directResponse.text();
        }
    } catch (e) {
        console.log('Direct fetch failed, trying CORS proxies...');
    }
    
    // Try each CORS proxy
    for (const proxy of corsProxies) {
        try {
            const proxyUrl = proxy + encodeURIComponent(url);
            const response = await fetch(proxyUrl);
            if (response.ok) {
                const text = await response.text();
                if (text && text.length > 10) {
                    return text;
                }
            }
        } catch (e) {
            console.log(`Proxy ${proxy} failed, trying next...`);
        }
    }
    
    throw new Error('Could not fetch data. Please check the URL is correct and the sheet is published.');
}

// Connect to Google Sheet
async function connectGoogleSheet() {
    const urlInput = document.getElementById('gsheet-url');
    const url = urlInput ? urlInput.value.trim() : '';
    
    if (!url) {
        updateGoogleSheetStatus('Please enter a URL', 'error');
        return;
    }
    
    // Validate URL format
    if (!url.includes('docs.google.com')) {
        updateGoogleSheetStatus('Please use a Google Sheets URL', 'error');
        return;
    }
    
    // Convert share URL to published CSV URL if needed
    let csvUrl = url;
    if (!url.includes('output=csv')) {
        // Try to convert to CSV export URL
        const match = url.match(/\/d\/([a-zA-Z0-9-_]+)/);
        if (match) {
            csvUrl = `https://docs.google.com/spreadsheets/d/${match[1]}/export?format=csv`;
        }
    }
    
    updateGoogleSheetStatus('Connecting...', 'loading');
    
    try {
        // Fetch the CSV data using CORS proxy
        const csv = await fetchWithCorsProxy(csvUrl);
        
        if (!csv || csv.length < 10) {
            throw new Error('No data received. Check if the sheet is shared correctly.');
        }
        
        // Parse the CSV
        const parsed = parseCSV(csv);
        
        if (!parsed || parsed.data.length === 0) {
            throw new Error('Could not parse the data. Check the sheet format.');
        }
        
        // Save URL to localStorage
        googleSheetUrl = csvUrl;
        localStorage.setItem('googleSheetUrl', csvUrl);
        
        // Process the data
        parseRTINavieData(parsed);
        
        updateGoogleSheetStatus(`Connected! Loaded ${parsed.data.length} rows.`, 'success');
        showNotification('Google Sheet connected successfully');
        
        // Close modal after short delay
        setTimeout(() => {
            toggleGoogleSheetModal();
        }, 1500);
        
    } catch (error) {
        console.error('Google Sheet connection error:', error);
        updateGoogleSheetStatus(error.message, 'error');
    }
}

// Disconnect Google Sheet
function disconnectGoogleSheet() {
    googleSheetUrl = '';
    localStorage.removeItem('googleSheetUrl');
    
    const urlInput = document.getElementById('gsheet-url');
    if (urlInput) {
        urlInput.value = '';
    }
    
    updateGoogleSheetStatus('Disconnected', 'success');
    showNotification('Google Sheet disconnected');
}

// Auto-load data from saved Google Sheet URL
async function autoLoadGoogleSheet() {
    if (!googleSheetUrl) return;
    
    try {
        const csv = await fetchWithCorsProxy(googleSheetUrl);
        if (!csv || csv.length < 10) return;
        
        const parsed = parseCSV(csv);
        if (!parsed || parsed.data.length === 0) return;
        
        parseRTINavieData(parsed);
        showNotification('Data loaded from Google Sheet');
        
    } catch (error) {
        console.error('Auto-load error:', error);
        showNotification('Failed to load Google Sheet data');
    }
}

// Refresh data from Google Sheet
function refreshGoogleSheet() {
    if (googleSheetUrl) {
        autoLoadGoogleSheet();
    }
}

// Add animation styles
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
    }
`;
document.head.appendChild(style);

// Initialize dashboard
document.addEventListener('DOMContentLoaded', () => {
    setCurrentDate();
    createChart();
    
    // Set up time period filter event listener
    const timePeriodFilter = document.getElementById('time-period-filter');
    if (timePeriodFilter) {
        timePeriodFilter.addEventListener('change', handleTimePeriodChange);
    }
    
    // Auto-load from Google Sheet if URL is saved
    if (googleSheetUrl) {
        autoLoadGoogleSheet();
    }
});

// Handle window resize
window.addEventListener('resize', () => {
    if (chart) chart.resize();
});
