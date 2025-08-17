# backend/model_handler.py

import tensorflow as tf
import numpy as np

# --- Configuration ---
NUM_CLASSES = 5

# --- Custom Model Objects (Losses and Metrics) ---
# These are required to load the model if it was trained with them.

def dice_coefficient(y_true, y_pred, smooth=1e-6):
    y_true_f = tf.reshape(y_true, [-1, NUM_CLASSES])
    y_pred_f = tf.reshape(y_pred, [-1, NUM_CLASSES])
    intersection = tf.reduce_sum(y_true_f * y_pred_f, axis=0)
    union = tf.reduce_sum(y_true_f + y_pred_f, axis=0)
    dice = (2.0 * intersection + smooth) / (union + smooth)
    return tf.reduce_mean(dice)

def dice_loss(y_true, y_pred):
    return 1.0 - dice_coefficient(y_true, y_pred)

def weighted_categorical_crossentropy(class_weights):
    def loss(y_true, y_pred):
        y_pred = tf.clip_by_value(y_pred, 1e-7, 1.0 - 1e-7)
        ce_loss = -tf.reduce_sum(y_true * tf.math.log(y_pred), axis=-1)
        weights = tf.reduce_sum(class_weights * y_true, axis=-1)
        return ce_loss * weights
    return loss

def combined_loss(y_true, y_pred):
    class_weights = tf.constant([3.523, 0.412, 15.000, 1.442, 0.656])
    ce_loss = weighted_categorical_crossentropy(class_weights)(y_true, y_pred)
    d_loss = dice_loss(y_true, y_pred)
    return 0.1 * tf.reduce_mean(ce_loss) + 0.9 * d_loss

def shadow_iou(y_true, y_pred):
    shadow_true = y_true[:, :, :, 2]
    shadow_pred = y_pred[:, :, :, 2]
    shadow_pred_binary = tf.cast(shadow_pred > 0.5, tf.float32)
    intersection = tf.reduce_sum(shadow_true * shadow_pred_binary)
    union = tf.reduce_sum(shadow_true + shadow_pred_binary) - intersection
    iou = (intersection + 1e-6) / (union + 1e-6)
    return iou

# --- Model Loading ---
MODEL = None

def load_model():
    """Loads the Keras model with custom objects."""
    global MODEL
    if MODEL is None:
        try:
            print("Loading AI model...")
            custom_objects = {
                'combined_loss': combined_loss,
                'dice_coefficient': dice_coefficient,
                'shadow_iou': shadow_iou,
                'dice_loss': dice_loss
            }
            model_path = "./models/attention_unet_2.keras"
            MODEL = tf.keras.models.load_model(model_path, custom_objects=custom_objects)
            print("✅ Model loaded successfully!")
        except Exception as e:
            print(f"❌ Error loading model: {e}")
            raise e
    return MODEL

def predict(image_array):
    """Runs prediction on a preprocessed image array."""
    model = load_model()
    if model is None:
        raise Exception("Model is not loaded.")
    
    prediction = model.predict(image_array, verbose=0)
    return prediction