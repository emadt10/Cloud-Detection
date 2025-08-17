// frontend/js/main.js

// ===== CONFIGURATION =====
const CONFIG = {
    BACKEND_URL: 'http://127.0.0.1:5000',
    MAX_FILE_SIZE: 15 * 1024 * 1024, // 15MB
    ACCEPTED_FORMATS: ['image/png', 'image/jpeg', 'image/tiff'],
};

// ===== STATE MANAGEMENT =====
let currentFile = null;
let currentResults = null;

// ===== DOM ELEMENT SELECTOR =====
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

// ===== APP INITIALIZATION =====
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    checkBackendStatus();
});

function setupEventListeners() {
    // File Upload
    $('#uploadBtn').addEventListener('click', () => $('#fileInput').click());
    $('#uploadArea').addEventListener('click', () => $('#fileInput').click());
    $('#fileInput').addEventListener('change', handleFileSelect);
    
    // Drag & Drop
    const uploadArea = $('#uploadArea');
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        uploadArea.addEventListener(eventName, preventDefaults, false);
    });
    ['dragenter', 'dragover'].forEach(eventName => {
        uploadArea.addEventListener(eventName, () => uploadArea.classList.add('drag-over'), false);
    });
    ['dragleave', 'drop'].forEach(eventName => {
        uploadArea.addEventListener(eventName, () => uploadArea.classList.remove('drag-over'), false);
    });
    uploadArea.addEventListener('drop', handleDrop, false);

    // Actions
    $('#demoBtn').addEventListener('click', loadDemoImage);
    $('#analyzeBtn').addEventListener('click', analyzeImage);
    $('#clearBtn').addEventListener('click', clearAll);
    
    // CRITICAL FIX: Sidebar Toggle Functionality
    $('#sidebarToggle').addEventListener('click', () => {
        const isMobile = window.innerWidth <= 992;
        const sidebar = $('#sidebar');
        const mainContent = $('.main-content');
        
        if (isMobile) {
            // On mobile, we use the 'show' class
            sidebar.classList.toggle('show');
        } else {
            // On desktop, we use the 'collapsed' class
            sidebar.classList.toggle('collapsed');
            mainContent.classList.toggle('sidebar-collapsed');
        }
    });

    // Downloads
    $('#downloadReport').addEventListener('click', downloadReport);
    $('#downloadMask').addEventListener('click', () => downloadCanvasAsPNG($('#segmentationCanvas'), 'segmentation-mask'));
    $('#downloadCSV').addEventListener('click', downloadCSV);
}


// ===== CORE LOGIC =====

/** Handles file selection from the input element */
function handleFileSelect(event) {
    const file = event.target.files[0];
    if (file) processFile(file);
}

/** Handles file drop event */
function handleDrop(event) {
    const file = event.dataTransfer.files[0];
    if (file) processFile(file);
}

/** Validates and processes the selected file */
function processFile(file) {
    if (!validateFile(file)) return;
    currentFile = file;

    const reader = new FileReader();
    reader.onload = (e) => {
        displayImagePreview(e.target.result);
    };
    reader.readAsDataURL(file);
}

/** Loads and processes the demo image */
async function loadDemoImage() {
    try {
        showToast('info', 'Loading demo image...');
        const response = await fetch('../assets/images/demo-image.jpg');
        const blob = await response.blob();
        const file = new File([blob], 'demo-image.jpg', { type: 'image/jpg' });
        processFile(file);
    } catch (error) {
        showToast('error', 'Failed to load demo image.');
        console.error('Demo Image Error:', error);
    }
}

/** Sends the current image to the backend for analysis */
async function analyzeImage() {
    if (!currentFile) {
        showToast('error', 'Please select an image first.');
        return;
    }

    showLoading(true, 'Analyzing with Attention U-Net...');
    const formData = new FormData();
    formData.append('file', currentFile);

    try {
        const response = await fetch(`${CONFIG.BACKEND_URL}/predict`, {
            method: 'POST',
            body: formData,
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || `Server error: ${response.status}`);
        }

        currentResults = await response.json();
        displayResults(currentResults);
        showToast('success', `Analysis complete in ${currentResults.processing_time}s!`);

    } catch (error) {
        showToast('error', `Analysis failed: ${error.message}`);
        console.error('Analysis Error:', error);
    } finally {
        showLoading(false);
    }
}

// ===== UI UPDATES =====

/** Displays the selected image and its metadata */
function displayImagePreview(dataUrl) {
    $('#originalImage').src = dataUrl;
    $('#imageSize').textContent = `${(currentFile.size / 1024 / 1024).toFixed(2)} MB`;
    $('#imageFormat').textContent = currentFile.type.split('/')[1].toUpperCase();

    const img = new Image();
    img.onload = () => {
        $('#imageDimensions').textContent = `${img.width} × ${img.height} pixels`;
    };
    img.src = dataUrl;

    $('#previewSection').style.display = 'block';
    $('#resultsSection').style.display = 'none';
}

/** Displays all results from the backend response */
function displayResults(data) {
    // Populate Legend in Sidebar
    const legendContainer = $('#legendContainer');
    legendContainer.innerHTML = ''; // Clear previous legend
    data.class_names.forEach((name, i) => {
        const color = `rgb(${data.class_colors[i].join(',')})`;
        legendContainer.innerHTML += `
            <div class="legend-item">
                <div class="color-box" style="background-color: ${color};"></div>
                <span>${name}</span>
            </div>`;
    });
    
    // Render images and charts
    $('#resultOriginal').src = $('#originalImage').src;
    drawSegmentationMask($('#segmentationCanvas'), data.mask_array, data.class_colors);
    drawOverlay($('#overlayCanvas'), $('#originalImage').src, data.mask_array, data.class_colors);
    renderPieChart('pieChart', data.metrics.per_class, data.class_names, data.class_colors);
    renderGaugeChart('gaugeChart', data.metrics.summary.cloud_coverage);

    // Update metric cards and tables
    updateMetricCards(data.metrics);
    updateStatisticsTable(data.metrics.per_class, data.class_names, data.class_colors);
    updateWeatherCard(data.metrics.summary);

    $('#resultsSection').style.display = 'block';
    $('#resultsSection').scrollIntoView();
}

/** Updates the four main metric cards */
function updateMetricCards(metrics) {
    $('#cloudCoverage').textContent = `${metrics.summary.cloud_coverage.toFixed(1)}%`;
    $('#clearSky').textContent = `${metrics.summary.clear_coverage.toFixed(1)}%`;
    $('#shadowCoverage').textContent = `${metrics.summary.shadow_coverage.toFixed(1)}%`;
    $('#modelConfidence').textContent = `${(metrics.summary.mean_confidence_overall * 100).toFixed(1)}%`;
}

/** Populates the detailed statistics table */
function updateStatisticsTable(perClassMetrics, classNames, classColors) {
    const tbody = $('#statisticsBody');
    tbody.innerHTML = '';
    classNames.forEach((name, i) => {
        const stats = perClassMetrics[name];
        const color = `rgb(${classColors[i].join(',')})`;
        const row = `
            <tr>
                <td><div class="color-box" style="background-color: ${color};"></div> ${name}</td>
                <td>${stats.pixels.toLocaleString()}</td>
                <td>${stats.percentage.toFixed(2)}%</td>
                <td>${stats.mean_confidence.toFixed(3)}</td>
                <td>${stats.max_confidence.toFixed(3)}</td>
            </tr>`;
        tbody.innerHTML += row;
    });
}

/** Updates the weather condition summary card */
function updateWeatherCard(summary) {
    let condition, emoji, suitability, visibility, cardClass;
    const { cloud_coverage, shadow_coverage } = summary;

    if (cloud_coverage > 75) { [condition, emoji] = ["Heavy Cloud Cover", "☁️"]; } 
    else if (cloud_coverage > 50) { [condition, emoji] = ["Moderate Clouds", "⛅️"]; } 
    else if (cloud_coverage > 20) { [condition, emoji] = ["Light Clouds", "🌤️"]; } 
    else { [condition, emoji] = ["Clear Sky", "☀️"]; }

    suitability = cloud_coverage < 30 ? 'Ground observations' : 'Weather monitoring';
    visibility = shadow_coverage > 10 ? 'Poor due to shadows' : 'Good';

    $('#weatherEmoji').textContent = emoji;
    $('#weatherCondition').textContent = condition;
    $('#visibility').textContent = visibility;
    $('#suitability').textContent = suitability;
}

/** Resets the entire UI to its initial state */
function clearAll() {
    currentFile = null;
    currentResults = null;
    $('#fileInput').value = '';
    $('#previewSection').style.display = 'none';
    $('#resultsSection').style.display = 'none';
    showToast('info', 'Cleared all data.');
}

// ===== HELPER & UTILITY FUNCTIONS =====
const preventDefaults = (e) => { e.preventDefault(); e.stopPropagation(); };
const showLoading = (isLoading, text) => {
    $('#loadingOverlay').style.display = isLoading ? 'flex' : 'none';
    if (text) $('#loadingText').textContent = text;
};

/** Checks if the backend is reachable */
async function checkBackendStatus() {
    const statusDiv = $('#backendStatus');
    try {
        await fetch(`${CONFIG.BACKEND_URL}/predict`, { method: 'OPTIONS' });
        statusDiv.innerHTML = `<i class="fas fa-circle status-online"></i><span>Backend Connected</span>`;
    } catch (e) {
        statusDiv.innerHTML = `<i class="fas fa-circle status-offline"></i><span>Backend Disconnected</span>`;
        showToast('error', 'Cannot connect to backend. Please ensure it is running.');
    }
}

/** Validates a file based on size and type */
function validateFile(file) {
    if (file.size > CONFIG.MAX_FILE_SIZE) {
        showToast('error', `File is too large (Max: ${CONFIG.MAX_FILE_SIZE / 1024 / 1024}MB)`);
        return false;
    }
    if (!CONFIG.ACCEPTED_FORMATS.includes(file.type)) {
        showToast('error', 'Invalid file type. Please use PNG, JPG, or TIFF.');
        return false;
    }
    return true;
}

/** Shows a Bootstrap toast notification */
function showToast(type, message) {
    const toastEl = $('#appToast');
    $('#toastTitle').textContent = type.charAt(0).toUpperCase() + type.slice(1);
    $('#toastBody').textContent = message;

    const icon = $('#toastIcon');
    const toast = new bootstrap.Toast(toastEl);
    if (type === 'success') icon.className = 'fas fa-check-circle text-success me-2';
    if (type === 'error') icon.className = 'fas fa-times-circle text-danger me-2';
    if (type === 'info') icon.className = 'fas fa-info-circle text-info me-2';
    
    toast.show();
}

// ===== DOWNLOAD FUNCTIONS =====
function downloadReport() {
    if (!currentResults) return;
    const { metrics, processing_time, class_names } = currentResults;
    const cloudCoverage = metrics.summary.cloud_coverage;
    
    let report = `Cloud Detection Analysis Report\n=================================\n`;
    report += `Generated on: ${new Date().toLocaleString()}\n\n`;
    report += `SUMMARY\n-------\n`;
    report += `- Total Cloud Coverage: ${cloudCoverage.toFixed(2)}%\n`;
    report += `- Shadow Coverage: ${metrics.summary.shadow_coverage.toFixed(2)}%\n`;
    report += `- Clear Sky: ${metrics.summary.clear_coverage.toFixed(2)}%\n`;
    report += `- Average Model Confidence: ${(metrics.summary.mean_confidence_overall * 100).toFixed(1)}%\n\n`;
    report += `DETAILED BREAKDOWN\n------------------\n`;
    class_names.forEach(name => {
        const data = metrics.per_class[name];
        report += `- ${name}: ${data.percentage.toFixed(2)}% (${data.pixels.toLocaleString()} pixels)\n`;
    });
    report += `\nProcessing Time: ${processing_time} seconds\n`;

    downloadTextFile(report, 'cloud-analysis-report.txt');
}

function downloadCSV() {
    if (!currentResults) return;
    const { metrics, class_names } = currentResults;

    let csv = 'Class,Pixels,Percentage,Mean_Confidence,Max_Confidence\n';
    class_names.forEach(name => {
        const data = metrics.per_class[name];
        csv += `${name},${data.pixels},${data.percentage.toFixed(2)},${data.mean_confidence.toFixed(3)},${data.max_confidence.toFixed(3)}\n`;
    });

    downloadTextFile(csv, 'cloud-metrics.csv');
}

function downloadCanvasAsPNG(canvas, filename) {
    const link = document.createElement('a');
    link.download = `${filename}_${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
}

function downloadTextFile(content, filename) {
    const link = document.createElement('a');
    const file = new Blob([content], { type: 'text/plain' });
    link.href = URL.createObjectURL(file);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
}