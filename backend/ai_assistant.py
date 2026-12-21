"""Asks Google Gemini to explain anomalies and suggest troubleshooting steps."""
import os
import requests

# TODO (YOU): create a free key at https://aistudio.google.com/apikey and put it
# in backend/.env as GEMINI_API_KEY (see README step 4). Never commit it.
# TODO (YOU): model names change over time. If you get a "model not found"
# error, open Google AI Studio, copy a current Flash model name and set
# GEMINI_MODEL in backend/.env.
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

SYSTEM_INSTRUCTION = (
    "You are KubePulse, a Kubernetes monitoring assistant. Use only the data given. "
    "Explain what is likely happening in simple language, give 3 to 5 numbered "
    "troubleshooting steps (include kubectl commands where useful), and say when "
    "you are unsure. Keep answers short. Use plain text only, no markdown."
)


def gemini_is_configured():
    return bool(os.getenv("GEMINI_API_KEY"))


def build_prompt(question, overview, recent_alerts, alert=None, container_records=None):
    """Turns the current monitoring data into text the model can read."""
    lines = [
        f"Cluster now: avg CPU {overview['avg_cpu']}%, avg memory {overview['avg_memory']}%, "
        f"{overview['anomaly_count']} anomalies this minute.",
    ]
    if alert:
        lines.append(f"Selected alert: [{alert['type']}] {alert['message']} "
                     f"(namespace {alert['namespace']}, pod {alert['pod_id']}, at {alert['timestamp']})")
    if container_records:
        lines.append("Latest readings for this container (oldest first):")
        for r in container_records:
            lines.append(f"- {r['timestamp']}: CPU {r['cpu']}%, memory {r['memory']}%, "
                         f"status {r['pod_status']}, anomaly={r['is_anomaly']}")
    if recent_alerts:
        lines.append("Recent alerts:")
        for a in recent_alerts[:5]:
            lines.append(f"- [{a['type']}] {a['message']}")
    lines.append(f"Question: {question}")
    return "\n".join(lines)


def ask_assistant(prompt):
    """Sends the prompt to Gemini and returns the answer text."""
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        return "Gemini is not set up yet. Add GEMINI_API_KEY to backend/.env and restart the backend."

    model_name = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
    body = {
        "systemInstruction": {"parts": [{"text": SYSTEM_INSTRUCTION}]},
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
    }
    try:
        response = requests.post(
            GEMINI_URL.format(model=model_name),
            headers={"x-goog-api-key": api_key},
            json=body,
            timeout=30,
        )
        data = response.json()
        if response.status_code != 200:
            message = data.get("error", {}).get("message", "unknown error")
            return f"Gemini error ({response.status_code}): {message}"
        parts = data["candidates"][0]["content"]["parts"]
        return "".join(part.get("text", "") for part in parts)
    except (requests.RequestException, KeyError, IndexError, ValueError) as error:
        return f"Could not get an answer from Gemini: {error}"
