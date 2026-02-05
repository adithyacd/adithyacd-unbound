import requests
import os
from dotenv import load_dotenv
from pathlib import Path

env_path = Path(__file__).parent / ".env"
load_dotenv(dotenv_path=env_path)

API_KEY = os.getenv("UNBOUND_API_KEY")  
API_URL = "https://api.getunbound.ai/v1/chat/completions"
def validate_code(code, model,prompt):
    """Use AI to validate the generated code and check for errors."""
    
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {API_KEY}",
    }

    payload = {
        "model": model,
        "messages": [
            {
                "role": "system",
                "content": "You are a code reviewer. Check the given code for errors, bugs, and issues. Provide a brief validation report."
            },
            {
                "role": "user",
                "content": f"Please validate this code with the prompt {prompt} and report any errors or issues:\n\n{code}"
            }
        ]
    }

    response = requests.post(API_URL, headers=headers, json=payload, timeout=60)
    
    if response.status_code == 200:
        return response.json()['choices'][0]['message']['content']
    else:
        return "Error: Could not validate code"
