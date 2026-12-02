from fastapi import APIRouter, Depends
from pydantic import BaseModel

from database import SessionLocal
from models import Student
from .security import require_role


router = APIRouter()


class StudentCreate(BaseModel):
    name: str
    email: str
    phone: str | None = None
    roll_no: str
    course: str | None = None
    year: int | None = None


@router.get("/students/me")
def get_my_student_profile(
    current_user=Depends(require_role("student"))
):
    db = SessionLocal()

    student = db.query(Student).filter(
        Student.email == current_user.email
    ).first()

    if student is None:
        db.close()
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Student profile not found")

    result = {
        "id": student.id,
        "name": student.name,
        "email": student.email,
        "phone": student.phone,
        "roll_no": student.roll_no,
        "course": student.course,
        "year": student.year,
        "cgpa": student.cgpa,
        "tenth_gpa": student.tenth_gpa,
        "intermediate_percentage": student.intermediate_percentage,
        "backlogs": student.backlogs,
        "technical_skills": student.technical_skills
    }

    db.close()
    return result


@router.get("/students")
def get_students(
    current_user=Depends(require_role("admin"))
):
    db = SessionLocal()

    students = db.query(Student).all()

    result = []

    for student in students:
        result.append({
            "id": student.id,
            "name": student.name,
            "email": student.email,
            "phone": student.phone,
            "roll_no": student.roll_no,
            "course": student.course,
            "year": student.year,
            "cgpa": student.cgpa,
            "tenth_gpa": student.tenth_gpa,
            "intermediate_percentage": student.intermediate_percentage,
            "backlogs": student.backlogs,
            "technical_skills": student.technical_skills
        })

    db.close()

    return result


@router.post("/students")
def create_student(
    student: StudentCreate,
    current_user=Depends(require_role("admin"))
):
    db = SessionLocal()

    existing_email = db.query(Student).filter(
        Student.email == student.email
    ).first()

    if existing_email:
        db.close()
        return {
            "message": "Email already exists"
        }

    existing_roll = db.query(Student).filter(
        Student.roll_no == student.roll_no
    ).first()

    if existing_roll:
        db.close()
        return {
            "message": "Roll number already exists"
        }

    new_student = Student(
        name=student.name,
        email=student.email,
        phone=student.phone,
        roll_no=student.roll_no,
        course=student.course,
        year=student.year
    )

    db.add(new_student)
    db.commit()
    db.refresh(new_student)

    db.close()

    return {
        "message": "Student created successfully",
        "student_id": new_student.id
    }


@router.put("/students/{student_id}")
def update_student(
    student_id: int,
    student: StudentCreate,
    current_user=Depends(require_role("admin"))
):
    db = SessionLocal()

    existing_student = db.query(Student).filter(
        Student.id == student_id
    ).first()

    if existing_student is None:
        db.close()
        return {
            "message": "Student not found"
        }

    existing_student.name = student.name
    existing_student.email = student.email
    existing_student.phone = student.phone
    existing_student.roll_no = student.roll_no
    existing_student.course = student.course
    existing_student.year = student.year

    db.commit()

    db.close()

    return {
        "message": "Student updated successfully"
    }


@router.delete("/students/{student_id}")
def delete_student(
    student_id: int,
    current_user=Depends(require_role("admin"))
):
    db = SessionLocal()

    student = db.query(Student).filter(
        Student.id == student_id
    ).first()

    if student is None:
        db.close()
        return {
            "message": "Student not found"
        }

    db.delete(student)
    db.commit()

    db.close()

    return {
        "message": "Student deleted successfully"
    }