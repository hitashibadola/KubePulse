import joblib

rf = joblib.load("saved_models/random_forest.pkl")
iso = joblib.load("saved_models/isolation_forest.pkl")

print("Random Forest loaded successfully!")
print("Isolation Forest loaded successfully!")