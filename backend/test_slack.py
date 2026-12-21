import os
import requests
from dotenv import load_dotenv

load_dotenv(dotenv_path=".env", override=True)

url = os.getenv("SLACK_WEBHOOK_URL")

print("Webhook found:", bool(url))

if not url:
    print("Slack webhook URL not found. Check your .env file.")
else:
    response = requests.post(
        url,
        json={"text": "KubePulse connected successfully!"}
    )

    print(response.status_code)
    print(response.text)