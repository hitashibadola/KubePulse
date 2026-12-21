# KubePulse

AI-powered Kubernetes monitoring and alert intelligence.

- **Random Forest** predicts each container's CPU and memory for the next minute.
- **Isolation Forest** flags unusual container behaviour.
- **Slack** gets a message for threshold breaches and anomalies.
- **Gemini** explains anomalies and suggests troubleshooting steps.
- **React dashboard** shows usage, forecasts, anomalies, alert history and an AI chat.

There is no live cluster in this project. The backend **replays `backend/sample_data.csv`** (20 containers, one minute every 3 seconds) as if it were live data. The dataset is synthetic, so treat the results as a demo.

## Folder structure

```
KubePulse/
├── ML/model_training.ipynb      Colab notebook: explore, train, evaluate, save
├── ML/saved_models/             keep a copy of your .pkl files here
├── backend/
│   ├── main.py                  FastAPI app, replay loop, API endpoints
│   ├── model.py                 loads .pkl files, features, predictions
│   ├── alerts.py                thresholds, alert history, Slack
│   ├── ai_assistant.py          Gemini
│   ├── sample_data.csv          data that is replayed
│   └── saved_models/            PUT THE .pkl FILES HERE
├── frontend/                    React (Vite) dashboard
├── Dockerfile, docker-compose.yml
```

## What you need to do

| # | Step |
|---|------|
| 1 | Train the models in Colab (below) |
| 2 | Copy the two `.pkl` files into `backend/saved_models/` |
| 3 | Set the scikit-learn version in `backend/requirements.txt` to the one the notebook printed |
| 4 | Create `backend/.env` and add your Slack webhook and Gemini key |
| 5 | Run the app (local or Docker) |

### 1. Train the models (Google Colab)
1. Open [colab.research.google.com](https://colab.research.google.com), then File > Upload notebook > `ML/model_training.ipynb`.
2. Run all cells. When asked, upload `kubepulse_dataset.csv`.
3. Read the results in sections 5 and 6. Section 7 downloads `random_forest.pkl` and `isolation_forest.pkl`.
4. Note the line `scikit-learn version: x.y.z` from section 1.

### 2 and 3. Copy the models and match the version
Copy both `.pkl` files into `backend/saved_models/` (and `ML/saved_models/`). Edit `backend/requirements.txt` so `scikit-learn==` matches the Colab version. If the versions differ, the backend prints a warning and loading may fail.

### 4. Credentials
```bash
cp backend/.env.example backend/.env
```
- **Slack:** [api.slack.com/apps](https://api.slack.com/apps) > Create New App > Incoming Webhooks > turn on > Add New Webhook to Workspace. Paste the URL into `SLACK_WEBHOOK_URL`.
- **Gemini:** create a key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey) and paste it into `GEMINI_API_KEY`. If you get "model not found", set `GEMINI_MODEL` to a current Flash model name from AI Studio.

### 5. Run it

**Option A: local (two terminals)**
```bash
# Terminal 1: backend
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --port 8000

# Terminal 2: frontend
cd frontend
npm install
npm run dev                                             # open http://localhost:5173
```

**Option B: Docker (one container for backend and frontend)**
```bash
docker compose up --build                               # open http://localhost:8000
```
After retraining, copy the new `.pkl` files and run `docker compose restart`.

### Check the integrations
- Slack: `curl -X POST http://localhost:8000/api/test-slack` should return `{"sent":true}` and post in your channel.
- Gemini: click **Explain** next to any alert, or type a question in the AI assistant.
- The status dots in the dashboard header show whether the models, Slack and Gemini are set up.

## API

| Endpoint | What it returns |
|---|---|
| `GET /api/health` | models / Slack / Gemini status |
| `GET /api/containers` | monitored containers |
| `GET /api/overview` | cluster averages, thresholds, history |
| `GET /api/metrics/{container_id}` | recent readings with forecast and anomaly flag |
| `GET /api/anomalies` | recently flagged readings |
| `GET /api/alerts` | alert history |
| `POST /api/assistant` | `{question, alert_id?, container_id?}` returns `{answer}` |
| `POST /api/test-slack` | sends a test message |

## Settings (`backend/.env`)
`CPU_THRESHOLD`, `MEMORY_THRESHOLD` (default 85%), `ALERT_COOLDOWN_MINUTES` (no repeat of the same alert for one container, default 20), `REPLAY_SECONDS` (default 3).

## Notes on the models
- The Random Forest predicts the *change* to the next minute. In testing it beat the "next = now" baseline on MAE, RMSE and R2 (RMSE about 4.4 vs 5.5 for CPU), though the MAE gain is small because this data is smooth.
- The Isolation Forest is unsupervised and scored against `anomaly_label` only afterwards (F1 about 0.5). It never sees `pod_status` or the label while training. Tune `contamination` in notebook section 6 to trade precision against recall.
- Your numbers in Colab will differ slightly from these.
- Alerts are not filtered by anomaly score, so some anomaly alerts are borderline. Raise the bar in `alerts.py` if it is too noisy.

## Troubleshooting
- **"ML models not found" banner:** the `.pkl` files are not in `backend/saved_models/`. The dashboard still works without them, minus predictions and anomalies.
- **Backend warns about scikit-learn version:** fix step 3, then reinstall.
- **Dashboard says it cannot reach the backend:** the backend must run on port 8000.
- **No Slack message:** run the test command above and check the webhook URL has no spaces.
