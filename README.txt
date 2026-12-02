# Student Placement System — Clean Company-Side Version

This is the clean working baseline for the Student Placement System.

## Structure
- backend/ — FastAPI + SQLAlchemy + PostgreSQL
- frontend/ — HTML/CSS/JavaScript
- requirements.txt — Python dependencies

## Important
- Do NOT run backend/create_tables.py. It drops existing tables/data.
- The backend startup automatically adds the new Company/Student/Placement fields without deleting existing data.
- PostgreSQL database expected: placement_system

## Backend
From the backend folder:

Windows CMD:
```
..\venv\Scripts\activate
uvicorn main:app --reload
```

If venv does not exist yet, from the project root:
```
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
cd backend
uvicorn main:app --reload
```

## Frontend
Open a second terminal in frontend:
```
python -m http.server 5500
```
Then open http://127.0.0.1:5500

## Company workflow
Company Login -> Create Placement Drive -> enter requirements -> Save -> Find Matching Students -> View details/contact -> update application status.

Student skill progress format:
Python:85, SQL:70, PostgreSQL:75
