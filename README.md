# Medi-Sense AI — SDG 3 Emergency Health Platform (Chennai)

Full-stack responsive emergency health web application built for **SDG Goal 3 (Good Health & Well-Being)** using **React + Vite**, **Node.js + Express + MongoDB (Mongoose)**, **Socket.io**, **Anthropic Claude AI**, **Twilio WhatsApp/SMS**, **Multi-Language Web Speech Recognition**, and a trained **ML Clinical Triage Model**.

## Tech Stack
- **Frontend (`/client`)**: React 18, Vite, React Router v6, Socket.io Client, plain CSS with custom design tokens.
- **Backend (`/server`)**: Node.js, Express, Mongoose (with automatic local persistent JSON-store fallback when `mongod` is not running), JWT (`jsonwebtoken`), `bcryptjs`, Helmet, CORS, `express-rate-limit`, Socket.io.
- **AI & Machine Learning**:
  - Backend proxy to Anthropic Claude (`CLAUDE_MODEL`, default `claude-sonnet-4-20250514`, `max_tokens: 1100`) with dynamic persistent patient record system prompts.
  - Built-in **Clinical Triage ML Model (`server/ml/triageMLModel.js`)**: TF-IDF + Multinomial Naive Bayes multilingual symptom classifier + Gradient-Descent Logistic Regression risk scorer trained on `server/data/trainingData.js`.
- **Multi-Language Recognition**: Supports English (`en-IN`), Tamil (`ta-IN`), Hindi (`hi-IN`), Telugu (`te-IN`), Malayalam (`ml-IN`), and Kannada (`kn-IN`) for both Web Speech API voice input and ML/Claude triage.
- **Emergency Notifications**: Twilio WhatsApp with SMS fallback (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`, `TWILIO_SMS_FROM`); logs formatted alerts to the server console if keys are omitted.

## Setup, Seed & Run

### 1. Configure Environment
Copy `.env.example` to `.env` in the project root:
```bash
cp .env.example .env
```
Fill in `MONGODB_URI`, `JWT_SECRET`, `ANTHROPIC_API_KEY` (optional — falls back to trained ML model), and Twilio credentials (optional — logs to console when omitted).

### 2. Install Dependencies
```bash
npm run install:all
```

### 3. Seed Database (10 Chennai Hospitals, Demo Patient, 8 Blood Donors)
```bash
npm run seed
```

### 4. Run in Development
Start the backend (port `5000`) and Vite frontend (port `5173`):
```bash
# Terminal 1
npm run dev:server

# Terminal 2
npm run dev:client
```
Or build the React client and serve everything from Express (`http://127.0.0.1:5000`):
```bash
npm run build
npm start
```

## Backend API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/signup` | Register user with `+91` phone validation, guardian contact & bcrypt hash |
| `POST` | `/api/auth/login` | Authenticate user, increment `sessionCount`, issue JWT |
| `POST` | `/api/auth/demo` | Sign in / seed high-risk demo patient (`Arjun Kumar`) |
| `GET` | `/api/auth/me` | Get authenticated user and medical profile |
| `GET` / `PUT` | `/api/profile` | Read or save conditions, emergencies, medications, allergies & risk level |
| `GET` | `/api/hospitals` | List Chennai hospitals sorted by Haversine distance (`?lat=&lng=`) |
| `POST` | `/api/sos` | Locate nearest hospital, dispatch Twilio/console guardian alert, return medical alert card |
| `POST` | `/api/chat` | Send symptom text / base64 image + language to Claude / ML triage engine |
| `GET` / `POST` / `DELETE` | `/api/chat/history` | Fetch, append, or clear last 30 chat messages |
| `GET` | `/api/sessions` | Fetch last 20 triage session logs |
| `GET` | `/api/ml/metrics` | Inspect trained ML model accuracy and vocabulary stats |
| `GET` | `/api/blood/donors` | Find matching opted-in donors within 10km (with ABO/Rh fallback) |
| `POST` | `/api/blood/request` | Create active blood request & emit Socket.io `blood:new` |
| `POST` | `/api/blood/cancel` | Cancel active blood request & emit Socket.io `blood:cancelled` |
| `POST` | `/api/blood/respond` | Accept (`coming`) or decline (`stopped`) & emit Socket.io `blood:response` |

## Verification Test Checklist
1. **Signup**: Create a new user with `+91` mobile + guardian contact, save Health Profile Setup, verify risk calculation.
2. **Demo Login**: Click `🚀 Demo Login (skip auth)` -> verify `Arjun Kumar`, `HIGH RISK`, Heart Attack history.
3. **SOS**: Tap `SOS` -> verify GPS detection/fallback, nearest hospital, `CallingOverlay` medical alert & guardian alert log.
4. **Blood Flow (Two Browser Windows)**: Log in as two matching blood-group users, broadcast `I Need Blood`, confirm `I'll Help 🩸` in window 2, verify real-time Socket.io update & toast in window 1.
5. **AI Chat Triad**: Tap `🤒 Fever` -> answer follow-up -> verify structured Triad (`Risk Level`, `Health Tips`, `Urgency`) & session log on Profile.
6. **Image Upload**: Attach a wound/rash photo via `📸 Image`, verify preview & triage response.
7. **Voice & Multi-Language**: Switch language (`ta-IN` / `hi-IN` / `en-IN`), tap `🎙️ Voice`, speak symptoms and verify auto-send.
