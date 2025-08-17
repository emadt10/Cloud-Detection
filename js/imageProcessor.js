/**
 * Draws the segmentation mask onto a canvas element.
 * @param {HTMLCanvasElement} canvas - The canvas element to draw on.
 * @param {number[][]} maskData - The 2D array representing the segmentation mask.
 * @param {number[][]} classColors - Array of RGB color arrays.
 */
function drawSegmentationMask(canvas, maskData, classColors) {
    const height = maskData.length;
    const width = maskData[0].length;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    
    const imageData = ctx.createImageData(width, height);
    
    for (let i = 0; i < height; i++) {
        for (let j = 0; j < width; j++) {
            const classId = maskData[i][j];
            const color = classColors[classId] || [0, 0, 0]; // Default to black if ID is invalid
            const pixelIndex = (i * width + j) * 4;
            
            imageData.data[pixelIndex] = color[0];      // R
            imageData.data[pixelIndex + 1] = color[1];  // G
            imageData.data[pixelIndex + 2] = color[2];  // B
            imageData.data[pixelIndex + 3] = 255;       // A
        }
    }
    
    ctx.putImageData(imageData, 0, 0);
}

/**
 * Draws the original image with a semi-transparent segmentation mask overlaid.
 * @param {HTMLCanvasElement} canvas - The canvas element to draw on.
 * @param {string} originalImageSrc - The data URL of the original image.
 * @param {number[][]} maskData - The 2D array representing the segmentation mask.
 * @param {number[][]} classColors - Array of RGB color arrays.
 */
function drawOverlay(canvas, originalImageSrc, maskData, classColors) {
    const height = maskData.length;
    const width = maskData[0].length;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    const img = new Image();
    img.onload = () => {
        // 1. Draw the original image first
        ctx.drawImage(img, 0, 0, width, height);
        
        // 2. Draw the mask on top with transparency
        ctx.globalAlpha = 0.5; // Set transparency for the mask
        const tempCanvas = document.createElement('canvas');
        drawSegmentationMask(tempCanvas, maskData, classColors);
        ctx.drawImage(tempCanvas, 0, 0, width, height);

        // Reset alpha for any future drawing
        ctx.globalAlpha = 1.0;
    };
    img.src = originalImageSrc;
}