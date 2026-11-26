# TaskFlow on Kubernetes with Argo CD (GitOps)

<div dir="rtl">

**שם הצוות:** Team Michael

האפליקציה רצה ב-Kubernetes (minikube), ו-Argo CD מנהל את הפריסה שלה. כל שינוי בפריסה נעשה ב-Git, ו-Argo CD מחיל אותו על הקלאסטר. אף פעם לא מריצים `kubectl apply` על קובצי האפליקציה.

## מבנה

| קובץ / תיקייה | מה יש בו |
|---|---|
| `Dockerfile` | אימג' של האפליקציה (Node.js 22): ה-API וה-dashboard באותו שרת, פורט 3000 |
| `k8s/namespace.yaml` | Namespace `taskflow` |
| `k8s/deployment.yaml` | Deployment עם 3 replicas, משתני סביבה `TEAM_NAME` ו-`APP_MESSAGE`, readiness/liveness probes ו-resources |
| `k8s/service.yaml` | Service מסוג NodePort על 30100 |
| `argocd/application.yaml` | Application של Argo CD שמסתנכרן מהתיקייה `k8s/` בענף `main`, עם `automated`, `prune` ו-`selfHeal` |
| `screenshots/` | צילומי מסך |

הטקסט שבפס העליון של האפליקציה (שם הצוות וההודעה) מגיע ממשתני הסביבה ב-`k8s/deployment.yaml`. ליד הסטטוס של ה-API מוצג שם ה-Pod שענה. לכן אפשר לשנות את הטקסט דרך Git בלי לבנות אימג' חדש.

## הרצה מאפס

```bash
minikube start --driver=docker --container-runtime=docker

# Argo CD
kubectl create namespace argocd
kubectl apply -n argocd --server-side -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml

# build the image straight into minikube (the Deployment uses imagePullPolicy: Never)
eval $(minikube docker-env)
docker build -t taskflow:v1 .

# one-time: register the app in Argo CD; from here on, every change goes through Git
kubectl apply -f argocd/application.yaml

# app URL (keep this terminal open)
minikube service taskflow -n taskflow --url

# Argo CD UI: https://localhost:8080 , user admin
kubectl port-forward -n argocd svc/argocd-server 8080:443
kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath='{.data.password}' | base64 -d; echo
```

**כתובת האפליקציה:** הכתובת ש-`minikube service taskflow -n taskflow --url` מדפיס (למשל `http://127.0.0.1:41785`), או `http://<minikube ip>:30100`. הקלאסטר הוא minikube מקומי, אז הכתובת עובדת רק מהמחשב שמריץ אותו.

## בדיקת GitOps: שינוי דרך Git

בקומיט `8a19a44` שיניתי ב-`k8s/deployment.yaml` את `replicas` מ-2 ל-3 ואת `APP_MESSAGE` מ-"Deployed with Argo CD" ל-"Updated through Git", ועשיתי `git push`.

- Argo CD זיהה את הקומיט לבד, בלי `kubectl apply` ובלי לחיצה על Sync. זה לקח בערך 2.5 דקות, כי ברירת המחדל היא בדיקה של הריפו כל 3 דקות.
- נוצר ReplicaSet חדש, ה-Pods הוחלפו ב-rolling update ל-3 Pods עם ההודעה החדשה, והאפליקציה חזרה ל-**Synced** ו-**Healthy**.

## בונוס: שינוי ידני ו-self-heal

ביצעתי שני שינויים ישירות ב-Kubernetes:

```bash
kubectl scale deployment taskflow -n taskflow --replicas=5
kubectl set env deployment/taskflow -n taskflow APP_MESSAGE='Manual change with kubectl'
```

**מה קרה:**
1. מיד אחרי השינוי Argo CD סימן את האפליקציה **OutOfSync**: המצב בקלאסטר כבר לא תאם את מה שב-Git.
2. כיוון ש-`selfHeal: true` מוגדר, Argo CD התחיל סנכרון אוטומטי באותה שנייה (`Initiated automated sync`). בתוך כ-2 שניות הוא החזיר את `replicas=3` ואת `APP_MESSAGE=Updated through Git`.
3. אחרי כ-9 שניות, כשה-Pods התייצבו, האפליקציה חזרה ל-**Synced** ו-**Healthy**.

**המסקנה:** ה-Git הוא מקור האמת. שינוי ידני ב-Kubernetes יוצר פער בין המצב בפועל להגדרה ב-Git, ו-self-heal סוגר את הפער ומחזיר את מה שב-Git. כדי לשנות משהו באמת צריך לשנות אותו ב-Git. בלי self-heal, Argo CD רק היה מסמן OutOfSync, והשינוי הידני היה נשאר עד Sync ידני או עד השינוי הבא ב-Git.

## צילומי מסך

| קובץ | מה רואים |
|---|---|
| `screenshots/01-argocd-synced-healthy.png` | Argo CD במצב Synced ו-Healthy אחרי הפריסה הראשונה |
| `screenshots/02-app-running.png` | האפליקציה רצה, עם שם הצוות ושם ה-Pod |
| `screenshots/03-argocd-after-git-change.png` | Argo CD במצב Synced על הקומיט של השינוי, עם ReplicaSet חדש ו-3 Pods |
| `screenshots/04-app-after-git-change.png` | האפליקציה מציגה "Updated through Git" |
| `screenshots/05-self-heal-manual-change.png` | השינוי הידני וההחזרה האוטומטית של self-heal, כולל האירועים של Argo CD |

</div>

---

# TaskFlow

TaskFlow is a small task management web application. It has a REST API built with **Node.js + Express** and a dashboard written in plain **HTML, CSS and JavaScript** (no frameworks). Tasks are stored in a JSON file.

## Features

- View, create, edit and delete tasks
- Change a task's status (Pending, In Progress, Completed)
- Filter tasks by status and search by title
- Summary counts, loading and error messages, responsive layout (light and dark mode)
- Request validation, consistent JSON error responses, and request logging
- JSON file storage that survives restarts and repairs itself if the file is missing or corrupt

## Requirements

- Node.js 18 or newer (tested with Node 22)
- npm

## Running the application

```bash
cd backend
npm install
npm start
```

Then open:

- Dashboard: <http://localhost:3000>
- API: <http://localhost:3000/api>

For development, `npm run dev` restarts the server automatically when files change (`node --watch`).

### Configuration (environment variables)

| Variable    | Default                     | Description                          |
|-------------|-----------------------------|--------------------------------------|
| `PORT`      | `3000`                      | HTTP port                            |
| `HOST`      | `0.0.0.0`                   | Network interface to bind            |
| `DATA_FILE` | `backend/src/data/tasks.json` | Path to the JSON data file         |
| `LOG_LEVEL` | `info`                      | `debug`, `info`, `warn` or `error`   |

Example: `PORT=8080 DATA_FILE=/tmp/tasks.json npm start`

## Project structure

```
TaskFlow/
├── backend/
│   ├── src/
│   │   ├── routes/
│   │   │   ├── tasks.js          # /api/tasks endpoints
│   │   │   └── health.js         # /api/health endpoint
│   │   ├── services/
│   │   │   ├── taskService.js    # task business logic
│   │   │   └── storage.js        # JSON file persistence
│   │   ├── middleware/
│   │   │   ├── requestLogger.js  # one log line per request
│   │   │   └── errorHandler.js   # 404 + JSON error responses
│   │   ├── utils/
│   │   │   ├── validation.js     # request validation
│   │   │   ├── errors.js         # HttpError class
│   │   │   └── logger.js         # timestamped leveled logger
│   │   ├── data/
│   │   │   └── tasks.json        # task data (created automatically)
│   │   ├── app.js                # Express app setup
│   │   └── server.js             # entry point
│   ├── package.json
│   └── .gitignore
├── frontend/
│   ├── index.html
│   ├── css/style.css
│   └── js/app.js
└── README.md
```

## Data model

```json
{
  "id": "2c59d6c9-3e43-4f9b-acdb-7f32d3173686",
  "title": "Write report",
  "description": "Q4 summary",
  "status": "pending",
  "createdAt": "2026-11-26T13:12:54.988Z",
  "updatedAt": "2026-11-26T13:12:54.988Z"
}
```

| Field         | Rules                                                     |
|---------------|-----------------------------------------------------------|
| `title`       | Required, non-empty string, max 100 characters            |
| `description` | Optional string, max 1000 characters (defaults to `""`)   |
| `status`      | `pending`, `in-progress` or `completed` (default `pending`) |

`id`, `createdAt` and `updatedAt` are set by the server.

## API endpoints

All requests and responses use JSON. Errors have the form `{ "error": "message", "details": [...] }` (`details` appears only on validation errors).

| Method | Endpoint                 | Description                         | Success | Errors        |
|--------|--------------------------|-------------------------------------|---------|---------------|
| GET    | `/api/health`            | Health check                        | 200     |               |
| GET    | `/api/tasks`             | List tasks (newest first)           | 200     | 400           |
| GET    | `/api/tasks/:id`         | Get one task                        | 200     | 404           |
| POST   | `/api/tasks`             | Create a task                       | 201     | 400           |
| PUT    | `/api/tasks/:id`         | Update a task's title, description and status | 200 | 400, 404 |
| PATCH  | `/api/tasks/:id/status`  | Change only the status              | 200     | 400, 404      |
| DELETE | `/api/tasks/:id`         | Delete a task                       | 204     | 404           |

`GET /api/tasks` accepts optional query parameters:

- `status`: `pending`, `in-progress` or `completed`
- `search`: case-insensitive match on the title

`PUT` replaces the title and description. If `status` is left out, the current status is kept.

### Examples

```bash
# Health
curl http://localhost:3000/api/health

# Create
curl -X POST http://localhost:3000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Write report","description":"Q4 summary"}'

# List, filter and search
curl http://localhost:3000/api/tasks
curl "http://localhost:3000/api/tasks?status=pending&search=report"

# Get / update / change status / delete
curl http://localhost:3000/api/tasks/<id>
curl -X PUT http://localhost:3000/api/tasks/<id> \
  -H "Content-Type: application/json" \
  -d '{"title":"Write final report","description":"Q4","status":"in-progress"}'
curl -X PATCH http://localhost:3000/api/tasks/<id>/status \
  -H "Content-Type: application/json" \
  -d '{"status":"completed"}'
curl -X DELETE http://localhost:3000/api/tasks/<id>
```

## Storage behavior

- If the data file or its folder is missing, it is created with an empty list at startup.
- If the file contains invalid JSON or is not a JSON array, it is copied to `tasks.json.corrupt-<timestamp>` and replaced with an empty list. A warning is logged.
- Records without an `id` and `title` are skipped, and a warning is logged.
- Writes go to a temporary file that is then renamed into place, and they run one at a time, so concurrent requests can't corrupt the file.

## Logging

Every request is logged with its method, URL, status code and duration:

```
[2026-11-26T13:15:26.615Z] INFO  TaskFlow running at http://localhost:3000
[2026-11-26T13:15:27.002Z] INFO  POST /api/tasks 201 4.1ms
[2026-11-26T13:15:27.010Z] WARN  GET /api/tasks/abc 404 0.9ms
```
