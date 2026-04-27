# Backend setup

This backend only returns real emotion results when `DeepFace` can be imported successfully.

## Current problem

The default `python` on this machine is `3.14.4`, and the detector stack was not available there. The app therefore fell back and could not produce a real emotion label.

## Recommended fix

Use Python `3.13` for the backend on this machine. Python `3.14` is too new for this stack.

## Setup steps on Windows

1. Install backend dependencies with Python 3.13:
   `py -3.13 -m pip install -r requirements.txt`
2. Start the API with Python 3.13:
   `set PORT=5001 && py -3.13 app.py`
3. Verify the detector is ready:
   Open `http://127.0.0.1:5001/health`

When the setup is correct, `/health` should report `"detector": "deepface"`.
The backend also forces `DEEPFACE_HOME` into `backend/.runtime` so DeepFace can create its cache and weight folders without touching `C:\Users\Client\.deepface`.
