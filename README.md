# TeamHub

TeamHub is a web application where college club and intramural sports teams
manage schedules, rosters, and attendance in one place. It replaces group
chats and spreadsheets with a single source of truth, so captains can plan
quickly and players always know where to be.

## Features

- Register and log in
- Create a team (you become captain) and join a team with an invite code
- Shared calendar for practices, games, and meetings
- RSVP to events (Going, Maybe, Not going)
- Captains can edit and cancel events
- Captains can see an attendance summary for each event, including who has not responded
- Roster management: captains can promote players to captain, change roles, and remove members
- Announcements: captains post updates for the whole team
- Loading messages, error messages, and a layout that works on phones

  
## Live App

(https://teamhub-frontend-880809135221.us-central1.run.app)

## Technology Stack

- **Frontend:** React (Vite), served by Nginx
- **Backend:** Node.js and Express, with JWT login tokens and bcrypt password hashing
- **Database:** PostgreSQL (Docker container locally, Neon in production)
- **Testing:** Jest and Supertest (backend), Vitest and Testing Library (frontend)
- **Containers:** Docker and Docker Compose
- **CI/CD:** GitHub Actions
- **Hosting:** Google Cloud Run
- **Project management:** Jira and Confluence

## Architecture

The React frontend calls the Express REST API. The API stores data in
PostgreSQL. In production, the frontend and backend run as two separate
Cloud Run services, and the backend connects to a Neon database through the
DATABASE_URL environment variable. The frontend is built with the backend's
URL set as VITE_API_URL.

## Getting Started (with Docker)

1. Clone the repo: `git clone https://github.com/RafordWj23/TeamHub.git`
2. Go into the folder: `cd TeamHub`
3. Copy the example settings: `cp .env.example .env` and set your own values
4. Start everything: `docker compose up --build`
5. Open http://localhost:3000 (the API runs at http://localhost:5000)

The database tables are created automatically when the backend starts.
Docker must be installed and running.

## Running the Tests

- Backend (needs the database running with `docker compose up db -d`):
  `cd backend` then `DATABASE_URL=postgres://teamhub:[db password]@localhost:5432/teamhub JWT_SECRET=test-secret npm test`
- Frontend: `cd frontend` then `npm test`

## CI/CD Pipeline

The workflow is in `.github/workflows/deploy.yml`.

- **Test job:** runs on every push and pull request to main. It starts a
  PostgreSQL service, then runs the backend and frontend tests.
- **Deploy job:** runs only on pushes to main, and only if the test job passes.
  It deploys the backend to Cloud Run, checks /api/health, builds the frontend
  with the backend URL, and deploys it.
- **Safe failure:** if the health check fails, traffic is rolled back to the
  previous backend revision. A failing test blocks deployment completely.
- **Authentication:** GitHub Actions logs in to Google Cloud with Workload
  Identity Federation, so no service account key is stored.
- **Secrets needed:** GCP_PROJECT_ID, GCP_REGION, DATABASE_URL, JWT_SECRET.

  
## API Overview

| Method | Route | Description |
|---|---|---|
| POST | /api/register, /api/login | Create an account and log in |
| GET, POST | /api/teams | List your teams or create one |
| POST | /api/teams/join | Join a team with an invite code |
| GET | /api/teams/:id/members | List the roster |
| PUT, DELETE | /api/teams/:id/members/:userId | Change a role or remove a member (captains) |
| GET, POST | /api/teams/:id/events | List events or create one (captains) |
| PUT | /api/events/:id | Edit an event (captains) |
| POST | /api/events/:id/cancel | Cancel an event (captains) |
| POST | /api/events/:id/rsvp | RSVP to an event |
| GET | /api/events/:id/attendance | Attendance summary (captains) |
| GET, POST | /api/teams/:id/announcements | List or post announcements (captains post) |

## Deployment

The backend and frontend are deployed as separate Google Cloud Run services.
The backend connects to a Neon PostgreSQL database through the `DATABASE_URL`
environment variable. The frontend is built with the backend's URL set as
`VITE_API_URL`. Secrets are not stored in the repository.

## Project Management
- Jira: (https://winstonraford.atlassian.net/jira/software/projects/FP/summary)
- Confluence: (https://winstonraford.atlassian.net/wiki/spaces/~712020596640cbc4a54761821d388ebbe2757c/pages/294913/Project+Overview?atlOrigin=eyJpIjoiMjY3MmMwZTE4MzI1NDkxOTg4NjQ1NTg4YTNiMjMwODMiLCJwIjoiYyJ9)

## Git Workflow

Every feature was built on its own branch and merged into main with a pull
request, across all three sprints. Examples:  fix/node-version, feature/sprint3-backend, and
feature/sprint3-frontend.


## How AI Helped
[Claude and GitHub Copilot]

- * Generated the starter Express
  API, the PostgreSQL schema, and the React components. I tested them and fixed problems.

- * Helped debug Docker Compose errors, such as running the compose file from the wrong folder and a missing frontend Dockerfile.

- * Helped with Google Cloud deployment, including fixing a
  storage permissions error and connecting the backend to a Neon database.

- * What I did myself: set up the Google Cloud, Neon, GitHub, Jira, and
  Confluence accounts, ran and tested every step, chose Neon and Cloud Run,
  reviewed and merged pull requests, and fixed errors by reading logs.
 
  



