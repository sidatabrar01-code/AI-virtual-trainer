# Run instructions

Open PowerShell in the project root.

```powershell
python -m venv venv
venv\Scripts\activate
pip install -r backend\requirements.txt
uvicorn backend.main:app --reload
```

Open http://127.0.0.1:8000

If you previously ran an older copy, stop the old server and use this folder as the new project.

Camera requires browser permission. MediaPipe is loaded only when the user clicks Enable camera, so a CDN failure no longer disables the entire application UI.
