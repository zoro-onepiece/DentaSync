import google.generativeai as genai
import os

# Yahan apni API key daalein
API_KEY = "<api_key>"
genai.configure(api_key=API_KEY)

print("Fetching available Gemini Models...\n")
print("-" * 60)

try:
    for m in genai.list_models():
        if 'generateContent' in m.supported_generation_methods:
            print(f"Model Name: {m.name}")
            print(f"Display Name: {m.display_name}")
            print(f"Input Token Limit: {m.input_token_limit}")
            print(f"Output Token Limit: {m.output_token_limit}")
            print("-" * 60)
except Exception as e:
    print(f"Error fetching models: {e}")