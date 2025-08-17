# backend/app.py

from flask import Flask, request, jsonify
from flask_cors import CORS
import numpy as np
from PIL import Image
import io
import time

# Import our custom modules
import model_handler
import utils

# Initialize Flask App and CORS
app = Flask(__name__)
CORS(app)  # This allows requests from our frontend

# Load the model when the application starts
try:
    model_handler.load_model()
except Exception as e:
    print(f"FATAL: Could not load model. {e}")
    # Exit or handle appropriately if the model is essential
    exit()

@app.route('/predict', methods=['POST'])
def predict():
    """
    API endpoint to receive an image, perform segmentation, and return results.
    """
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    
    file = request.files['file']
    
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
        
    if file:
        try:
            start_time = time.time()
            
            # 1. Read and decode the image
            image_bytes = file.read()
            image = Image.open(io.BytesIO(image_bytes))
            image_array = np.array(image)

            # 2. Preprocess the image for the model
            processed_image = utils.preprocess_image(image_array)

            # 3. Get model prediction
            prediction = model_handler.predict(processed_image)
            
            # 4. Post-process the prediction
            pred_mask = utils.postprocess_prediction(prediction)
            confidence_scores = prediction[0]
            rgb_mask = utils.mask_to_rgb(pred_mask)
            
            # 5. Calculate metrics
            metrics = utils.calculate_metrics(pred_mask, confidence_scores)
            
            # 6. Encode result image to Base64 to send in JSON
            mask_base64 = utils.encode_image_to_base64(rgb_mask)
            
            processing_time = time.time() - start_time
            
            # 7. Construct the JSON response
            response_data = {
                # 'mask_image_url': mask_base64,
                'mask_array': pred_mask.tolist(),
                'metrics': metrics,
                'processing_time': round(processing_time, 2),
                'class_names': utils.CLASS_NAMES,
                'class_colors': utils.CLASS_COLORS.tolist() # Send colors to frontend
            }
            
            return jsonify(response_data)
        
            

        except Exception as e:
            print(f"Error during prediction: {e}")
            return jsonify({'error': f'An error occurred: {str(e)}'}), 500

if __name__ == '__main__':
    # Use host='0.0.0.0' to make it accessible on your network
    app.run(host='0.0.0.0', port=5000, debug=True)