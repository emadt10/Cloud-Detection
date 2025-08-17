# backend/utils.py

import numpy as np
import cv2
from PIL import Image
import base64
import io

# --- Configuration ---
IMG_HEIGHT, IMG_WIDTH, NUM_CLASSES = 256, 256, 5
CLASS_NAMES = ['Fill', 'Clear', 'Shadow', 'Thin Cloud', 'Thick Cloud']
CLASS_COLORS = np.array([
    [255, 0, 0],      # Fill - Red
    [0, 255, 0],      # Clear - Green
    [0, 0, 255],      # Shadow - Blue
    [255, 165, 0],    # Thin Cloud - Orange
    [128, 0, 128]     # Thick Cloud - Purple
], dtype=np.uint8)

# --- Image Processing Functions ---

def preprocess_image(image_array):
    """Preprocesses the image for model prediction."""
    # Ensure image is 3-channel RGB
    if len(image_array.shape) == 2: # Grayscale
        image_array = cv2.cvtColor(image_array, cv2.COLOR_GRAY2RGB)
    elif image_array.shape[2] == 4: # RGBA
        image_array = cv2.cvtColor(image_array, cv2.COLOR_RGBA2RGB)

    resized = cv2.resize(image_array, (IMG_WIDTH, IMG_HEIGHT))
    normalized = resized.astype(np.float32) / 255.0
    return np.expand_dims(normalized, axis=0)

def postprocess_prediction(prediction):
    """Converts model prediction to a segmentation mask."""
    return np.argmax(prediction[0], axis=-1)

def mask_to_rgb(mask):
    """Converts a class mask to an RGB image for visualization."""
    rgb_mask = np.zeros((mask.shape[0], mask.shape[1], 3), dtype=np.uint8)
    for class_id in range(NUM_CLASSES):
        rgb_mask[mask == class_id] = CLASS_COLORS[class_id]
    return rgb_mask

def encode_image_to_base64(image_array):
    """Encodes a NumPy array image to a Base64 string."""
    pil_img = Image.fromarray(image_array)
    buffer = io.BytesIO()
    pil_img.save(buffer, format="PNG")
    img_str = base64.b64encode(buffer.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{img_str}"

# --- Metrics Calculation ---

def calculate_metrics(pred_mask, confidence_scores):
    """Calculates all necessary metrics from the prediction mask and confidence scores."""
    total_pixels = IMG_HEIGHT * IMG_WIDTH
    
    # Per-class metrics
    class_metrics = {}
    for i, class_name in enumerate(CLASS_NAMES):
        pred_class_mask = (pred_mask == i)
        pred_count = int(np.sum(pred_class_mask))
        percentage = (pred_count / total_pixels) * 100
        
        # Confidence for the specific class
        class_confidence = confidence_scores[:, :, i]
        
        class_metrics[class_name] = {
            'pixels': pred_count,
            'percentage': round(percentage, 2),
            'mean_confidence': round(float(np.mean(class_confidence)), 3),
            'max_confidence': round(float(np.max(class_confidence)), 3)
        }

    # Overall summary metrics
    thin_cloud_pixels = class_metrics['Thin Cloud']['pixels']
    thick_cloud_pixels = class_metrics['Thick Cloud']['pixels']
    total_cloud_pixels = thin_cloud_pixels + thick_cloud_pixels
    cloud_coverage = (total_cloud_pixels / total_pixels) * 100

    summary = {
        'cloud_coverage': round(cloud_coverage, 2),
        'shadow_coverage': class_metrics['Shadow']['percentage'],
        'clear_coverage': class_metrics['Clear']['percentage'],
        'mean_confidence_overall': round(float(np.mean(confidence_scores)), 3)
    }
    
    return {
        'per_class': class_metrics,
        'summary': summary
    }