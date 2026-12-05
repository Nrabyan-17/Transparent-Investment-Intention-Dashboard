import joblib
import os

# Tentukan path folder models
models_dir = "models"

# 1. Membaca Label Encoder
label_encoder_path = os.path.join(models_dir, "label_encoder.pkl")
if os.path.exists(label_encoder_path):
    print("=== MENGANALISIS LABEL ENCODER ===")
    le = joblib.load(label_encoder_path)
    print("Tipe Objek:", type(le))
    if hasattr(le, "classes_"):
        print("Daftar Kelas (Target):", le.classes_)
    print("-" * 40)

# 2. Membaca Best Model
best_model_path = os.path.join(models_dir, "best_model.pkl")
if os.path.exists(best_model_path):
    print("\n=== MENGANALISIS BEST MODEL ===")
    model = joblib.load(best_model_path)
    print("Tipe Objek:", type(model))
    print("Detail Model:")
    print(model)
    print("-" * 40)
else:
    print(f"\n[Warning] File {best_model_path} tidak ditemukan.")
