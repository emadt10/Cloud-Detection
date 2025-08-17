// frontend/js/chartUtils.js

/**
 * Renders a pie chart for class distribution using Plotly.
 * @param {string} elementId - The ID of the container element for the chart.
 * @param {object} metrics - The per_class metrics object from the backend.
 * @param {string[]} classNames - Array of class names.
 * @param {number[][]} classColors - Array of RGB color arrays.
 */
function renderPieChart(elementId, metrics, classNames, classColors) {
    const percentages = classNames.map(name => metrics[name]?.percentage || 0);
    const hexColors = classColors.map(rgb => `rgb(${rgb.join(',')})`);

    const data = [{
        labels: classNames,
        values: percentages,
        type: 'pie',
        marker: { colors: hexColors, line: { color: '#ffffff', width: 2 } },
        textinfo: 'percent',
        hoverinfo: 'label+percent',
        insidetextorientation: 'radial',
        automargin: true // NEW: Helps with label fitting
    }];

    const layout = {
        title: { text: 'Land Cover Distribution', font: { size: 16 } },
        showlegend: false, // CHANGED: Legend removed to save space
        margin: { t: 50, b: 20, l: 20, r: 20 },
        paper_bgcolor: 'rgba(0,0,0,0)',
        plot_bgcolor: 'rgba(0,0,0,0)',
    };
    
    Plotly.newPlot(elementId, data, layout, { responsive: true, displaylogo: false });
}

/**
 * Renders a gauge chart for cloud coverage using Plotly.
 * @param {string} elementId - The ID of the container element for the chart.
 * @param {number} cloudCoverage - The total cloud coverage percentage.
 */
function renderGaugeChart(elementId, cloudCoverage) {
    const data = [{
        type: "indicator",
        mode: "gauge+number",
        value: cloudCoverage,
        title: { text: "Total Cloud Coverage", font: { size: 16 } },
        gauge: {
            axis: { range: [null, 100], ticksuffix: '%' },
            bar: { color: "#2c3e50" },
            steps: [
                { range: [0, 25], color: "rgba(44, 160, 44, 0.3)" },
                { range: [25, 50], color: "rgba(255, 127, 14, 0.3)" },
                { range: [50, 75], color: "rgba(31, 119, 180, 0.4)" },
                { range: [75, 100], color: "rgba(148, 103, 189, 0.5)" }
            ],
        }
    }];

    const layout = {
        height: 300,
        margin: { t: 60, b: 20, l: 30, r: 30 },
        paper_bgcolor: 'rgba(0,0,0,0)',
        plot_bgcolor: 'rgba(0,0,0,0)',
    };
    
    Plotly.newPlot(elementId, data, layout, { responsive: true, displaylogo: false });
}