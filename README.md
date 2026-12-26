# Interview Prep AI

A local TypeScript project for interview practice, resume checks and coding exercises. React and Vite build the browser app. Express serves the app and API together. Mongoose stores accounts and results in MongoDB. JavaScript and Python exercises run locally using WebAssembly. Groq provides optional AI feedback.

## First run on Windows

1. Use Node.js 24 with npm. Start MongoDB Community Server locally. If it is installed as a Windows service, open Services, find MongoDB and click Start. The default connection uses 127.0.0.1 on port 27017 and a database named interview_prep_ai. You can use another MongoDB connection by editing MONGO_URI after setup.
2. Extract the ZIP into its own folder. In VS Code open the folder containing setup.mjs and package.json. Open a Command Prompt terminal in this folder.
3. Run these commands one at a time.

```cmd
npm run setup
npm test
npm start
```

Setup installs locked dependencies from npm, prepares the local Monaco editor, generates a private signing key in server/.env on first use and builds both applications. Installation requires internet access. Repeating setup preserves an existing server/.env file. The 15 automated checks run real local coding exercises and simulate external service replies. They require no database or provider keys.

Open [Interview Prep AI](http://127.0.0.1:5000) and create a test account. Use [the health endpoint](http://127.0.0.1:5000/api/health) to see the database connection and which integrations are configured. These flags do not check credentials or service availability.

Keep the terminal open while using the app. Press Ctrl+C to stop. For later sessions start MongoDB and run only `npm start`. After editing TypeScript run `npm run build` and restart. The API binds only to the local machine.

## Quick walkthrough

- Open Mock Interview. Choose a track, start, then answer all three questions. Each submitted answer is saved. Refreshing the session URL restores submitted answers. Drafts are temporary. Choose Finish interview to record completion and receive 50 XP once per session.
- Practice uses prepared questions and self-check tips. There is no grade for practice. AI scoring uses the average of three validated answer scores. A missing grade leaves the overall score blank. AI estimates can be wrong.
- Use a PDF with selectable text, at least 40 words and recognizable resume sections. The parser reads up to ten pages and 100,000 characters. The 5 MB upload limit applies. The checklist allocates 35 points for role skills, 20 for experience, 15 for projects and 10 each for education, keywords and structure. It cannot predict hiring decisions.
- Open Questions to choose one of five exercises. The app is TypeScript. JavaScript and Python are the languages available for running practice solutions. Some templates include worked examples. Each first accepted problem earns 25 XP. Company names are illustrative.

## Optional AI feedback

In server/.env set GROQ_API_KEY to your own key. Restart the app. Choose Use Groq on the interview setup page. The default model is openai/gpt-oss-20b on Groq. If you change GROQ_MODEL, choose one supporting strict structured outputs. The server uses Node's built-in fetch and validates replies with Zod.

The selected track and, if you enable personalization, detected skill names go to Groq. Questions and submitted answer text go to Groq for grading in AI sessions. If generation fails the app identifies the fallback as practice. If grading fails your answer is saved without a score. AI code review requires Groq and sends the submitted snippet for analysis. Quotas or costs may apply.

The browser can read questions aloud. Optional dictation depends on browser support and permission. The browser may send audio to its speech service. You can always type.

## Running code

Open [Code Editor](http://127.0.0.1:5000/editor) and choose Two Sum. Run the preset example in JavaScript or Python. Expect `[0, 1]` for the sample. Submit the correct solution to check all three cases. A second accepted submission in another language earns no extra XP.

By default the editor uses QuickJS for JavaScript and CPython 3.12 for Python. Both run in WebAssembly workers after installation. You can practice offline without installing Python. Use synchronous functions and console.log or print. Node.js APIs, interactive input, third-party Python packages and some standard library modules are unavailable. Each run has a three-second time budget after startup and limits on memory and output.

Leave `JUDGE0_URL` empty in `server/.env` for local execution. The legacy ce.judge0.com setting also selects local execution. The health endpoint should show `codeRunner` as `local-wasm` and `judgeEnabled` as false.

### Optional external judge

A custom Judge0 CE endpoint sends submitted code to that service. Use only a trusted, isolated installation with network restrictions and resource limits. Set its HTTPS base URL without the submissions path. Loopback HTTP is supported for development. Set JUDGE0_TOKEN if needed and confirm JUDGE0_JS_ID and JUDGE0_PY_ID match the installation. The server polls for results and uses base64 submissions. Restart after configuration changes.

## Privacy and scope

This is a local learning app. Use fictional data. The server stores account details, password hashes, submitted answers, code submissions, reviews, resume filenames and analysis summaries in MongoDB. New PDF uploads are parsed in memory and their raw text is omitted from saved reports. Keep MongoDB private. No existing database is bundled or migrated.

Keep server/.env, credentials and database backups out of shared files and screenshots. The demo stores a seven-day login token in browser local storage. Before public deployment review authentication, browser storage, data retention, upload isolation, provider policies and judge security. No cloud deployment is included.
