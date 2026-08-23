# RestoWatch backend

The API is built with FastAPI, async SQLAlchemy, PostgreSQL (`asyncpg`), and Pydantic.

## Setup

```bash
cd backend
python3 -m pip install -r requirements.txt
cp .env.example .env
```

Set `DATABASE_URL` to a reachable PostgreSQL database. The application creates missing tables on startup and maps the existing Prisma table names, so existing data can be reused. Run it with:

```bash
npm start
# or
python3 -m uvicorn app.main:app --reload --port 5000
```

Interactive API docs are available at `http://localhost:5000/docs`.

Evidence files are accepted through the `evidence` multipart field and stored under `UPLOAD_DIR`.
