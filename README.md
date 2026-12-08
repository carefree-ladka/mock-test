# MockTest

Exam-style mock test taker (SSC CGL / testbook look-alike). Paste a JSON paper, set marks, take the test, review with solutions. Everything is stored in your browser (localStorage); no backend.

## Run
    npm install
    npm run dev

## Deploy to GitHub Pages
1. Push this folder to a GitHub repo (branch `main`).
2. Repo → Settings → Pages → Source: **GitHub Actions**.
3. Every push to `main` deploys via `.github/workflows/deploy.yml`.

(Or `npm run build` and publish `dist/`. The build uses relative paths so any repo name works.)

## JSON format
    {
      "title": "Percentage - Mock 1",
      "durationMins": 15,
      "marksCorrect": 2,
      "marksWrong": 0.5,
      "questions": [
        { "text": "...", "options": ["a","b","c","d"], "answer": "C", "explanation": "...", "section": "optional" }
      ]
    }
`answer` can be a letter (A-D), a 1-based number, or the exact option text. A bare array of questions also works.
