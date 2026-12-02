from fastapi import FastAPI, Depends
from sqlalchemy import inspect, text
from fastapi.middleware.cors import CORSMiddleware

from app.routes.student_routes import router as student_router
from app.routes.company_routes import router as company_router
from app.routes.placement_drive_routes import router as placement_drive_router
from app.routes.application_routes import router as application_router
from app.routes.auth_routes import router as auth_router
from app.routes.security import get_current_user
from database import engine


app = FastAPI(title="Student Placement System")


def ensure_application_columns():
    """Add new placement/student/application columns without deleting existing data."""
    columns = {
        "full_name": "VARCHAR(100)",
        "email": "VARCHAR(100)",
        "phone": "VARCHAR(15)",
        "roll_no": "VARCHAR(30)",
        "course": "VARCHAR(100)",
        "current_year": "VARCHAR(50)",
        "cgpa": "VARCHAR(50)",
        "tenth_gpa": "VARCHAR(50)",
        "intermediate_percentage": "VARCHAR(50)",
        "backlogs": "INTEGER",
        "technical_skills": "VARCHAR(500)",
        "skill_progress": "VARCHAR(500)"
    }
    inspector = inspect(engine)
    existing = {column["name"] for column in inspector.get_columns("applications")} if "applications" in inspector.get_table_names() else set()
    if not existing:
        return
    with engine.begin() as connection:
        for name, definition in columns.items():
            if name not in existing:
                connection.execute(text(f'ALTER TABLE applications ADD COLUMN {name} {definition}'))


@app.on_event("startup")
def startup_schema_update():
    ensure_application_columns()
    table_columns = {
        "students": {
            "cgpa": "VARCHAR(50)",
            "tenth_gpa": "VARCHAR(50)",
            "intermediate_percentage": "VARCHAR(50)",
            "backlogs": "INTEGER DEFAULT 0",
            "technical_skills": "VARCHAR(500)"
        },
        "placement_drives": {
            "required_branch": "VARCHAR(100)",
            "required_skills": "VARCHAR(500)",
            "min_skill_progress": "VARCHAR(20)",
            "min_cgpa": "VARCHAR(20)",
            "max_backlogs": "INTEGER"
        }
    }
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    with engine.begin() as connection:
        for table, columns in table_columns.items():
            if table not in tables:
                continue
            existing = {column["name"] for column in inspector.get_columns(table)}
            for name, definition in columns.items():
                if name not in existing:
                    connection.execute(text(f'ALTER TABLE {table} ADD COLUMN {name} {definition}'))


# Allow frontend to communicate with the backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "message": "Placement System API is running"
    }


@app.get("/protected-test")
def protected_test(
    current_user=Depends(get_current_user)
):
    return {
        "message": "You are authenticated",
        "user_id": current_user.id,
        "email": current_user.email,
        "role": current_user.role
    }


app.include_router(student_router)
app.include_router(company_router)
app.include_router(placement_drive_router)
app.include_router(application_router)
app.include_router(auth_router)