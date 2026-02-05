import os
import requests
from pathlib import Path
from dotenv import load_dotenv
from validator import validate_code

env_path = Path(__file__).parent / ".env"
load_dotenv(dotenv_path=env_path)

API_URL = "https://api.getunbound.ai/v1/chat/completions"
API_KEY = os.getenv("UNBOUND_API_KEY")



def generate_code(user_prompt, model):
    
    
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {API_KEY}",
    }

    payload = {
        "model": model,
        "messages": [
            {
                "role": "system",
                "content": "You are a code generator. Return only code without markdown formatting."
            },
            {
                "role": "user",
                "content": user_prompt
            }
        ]
    }

    response = requests.post(API_URL, headers=headers, json=payload, timeout=60)
    
    code = response.json()['choices'][0]['message']['content']
    return code




num_steps = int(input("How many steps does your workflow have? "))
for i in range(num_steps):
    user_prompt = input("Enter your prompt: ")
    available_models = ["kimi-k2p5", "kimi-k2-instruct-0905"]
    print(f"Available models: {available_models}")
    model = int(input(f"Select a model: {available_models}: "))
    model = available_models[model]
    
    
    print("\nGenerating code...")
    generated_code = generate_code(user_prompt, model)
    if generated_code:
        print(generated_code)
        print(f"Available validation models: {available_models}")
        validate_model = int(input(f"Select a model: {available_models}: "))
        validate_model = available_models[validate_model]
        validate_prompt = input("\nEnter prompt for validation: ")
        
        validation_result = validate_code(generated_code, validate_model,validate_prompt)
        print(validation_result)

        output_file = f"output_{i+1}.txt"
        with open(output_file, "w", encoding="utf-8") as f:
            f.write("USER PROMPT:\n")
            f.write(user_prompt + "\n\n")
            f.write("GENERATED CODE:\n")
            f.write(generated_code + "\n\n")
            
            f.write("VALIDATION RESULT:\n")
            f.write(validation_result + "\n")   
        print(f"\nResults saved to {output_file}")
    else:
        print("Error: Could not generate code")





