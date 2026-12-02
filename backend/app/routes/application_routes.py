from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from database import SessionLocal
from models import Application, Student, PlacementDrive, Company
from .security import get_current_user, require_role


router = APIRouter()


class StudentApplicationCreate(BaseModel):
    drive_id: int
    full_name: str = Field(min_length=1)
    email: str = Field(min_length=3)
    phone: str = Field(min_length=1)
    roll_no: str = Field(min_length=1)
    course: str = Field(min_length=1)
    current_year: str = Field(min_length=1)
    cgpa: str = Field(min_length=1)
    tenth_gpa: str = Field(min_length=1)
    intermediate_percentage: str = Field(min_length=1)
    backlogs: int = Field(ge=0)
    technical_skills: str = Field(min_length=1)
    skill_progress: str | None = None


class AdminApplicationUpdate(BaseModel):
    student_id: int
    drive_id: int
    status: str = "Applied"


class ApplicationStatusUpdate(BaseModel):
    status: str


@router.get("/applications")
def get_applications(current_user=Depends(get_current_user)):
    db = SessionLocal()
    applications = db.query(Application).all()
    result = []
    for application in applications:
        result.append({
            "id": application.id,
            "student_id": application.student_id,
            "drive_id": application.drive_id,
            "status": application.status,
            "full_name": application.full_name,
            "email": application.email,
            "phone": application.phone,
            "roll_no": application.roll_no,
            "course": application.course,
            "current_year": application.current_year,
            "cgpa": application.cgpa,
            "tenth_gpa": application.tenth_gpa,
            "intermediate_percentage": application.intermediate_percentage,
            "backlogs": application.backlogs,
            "technical_skills": application.technical_skills,
        "skill_progress": application.skill_progress
        })
    db.close()
    return result


def application_dict(application):
    return {
        "id": application.id,
        "student_id": application.student_id,
        "drive_id": application.drive_id,
        "status": application.status,
        "full_name": application.full_name,
        "email": application.email,
        "phone": application.phone,
        "roll_no": application.roll_no,
        "course": application.course,
        "current_year": application.current_year,
        "cgpa": application.cgpa,
        "tenth_gpa": application.tenth_gpa,
        "intermediate_percentage": application.intermediate_percentage,
        "backlogs": application.backlogs,
        "technical_skills": application.technical_skills
    }


@router.get("/company/applications")
def get_company_applications(current_user=Depends(require_role("company"))):
    db = SessionLocal()
    company = db.query(Company).filter(Company.email == current_user.email).first()
    if company is None:
        db.close()
        return {"message": "Company profile not found", "applications": []}

    drives = db.query(PlacementDrive).filter(PlacementDrive.company_name == company.name).all()
    drive_ids = [drive.id for drive in drives]
    applications = [] if not drive_ids else db.query(Application).filter(Application.drive_id.in_(drive_ids)).all()

    result = []
    for application in applications:
        drive = db.query(PlacementDrive).filter(PlacementDrive.id == application.drive_id).first()
        data = application_dict(application)
        data["job_role"] = drive.job_role if drive else "Unknown"
        data["company_name"] = drive.company_name if drive else company.name
        result.append(data)

    db.close()
    return {
        "company": {"id": company.id, "name": company.name, "email": company.email},
        "applications": result
    }


@router.patch("/company/applications/{application_id}/status")
def update_company_application_status(application_id: int, application: ApplicationStatusUpdate, current_user=Depends(require_role("company"))):
    db = SessionLocal()
    company = db.query(Company).filter(Company.email == current_user.email).first()
    existing = db.query(Application).filter(Application.id == application_id).first()
    if not company or not existing:
        db.close()
        raise HTTPException(status_code=404, detail="Application not found")
    drive = db.query(PlacementDrive).filter(PlacementDrive.id == existing.drive_id).first()
    if not drive or drive.company_name != company.name:
        db.close()
        raise HTTPException(status_code=403, detail="You cannot update this application")
    existing.status = application.status
    db.commit()
    db.close()
    return {"message": "Application status updated successfully"}


@router.get("/students/me/applications")
def get_my_applications(current_user=Depends(require_role("student"))):
    db = SessionLocal()
    student = db.query(Student).filter(Student.email == current_user.email).first()
    if student is None:
        db.close()
        return []
    applications = db.query(Application).filter(Application.student_id == student.id).all()
    result = []
    for application in applications:
        drive = db.query(PlacementDrive).filter(PlacementDrive.id == application.drive_id).first()
        data = application_dict(application)
        data["company_name"] = drive.company_name if drive else "Unknown"
        data["job_role"] = drive.job_role if drive else "Unknown"
        data["package"] = drive.package if drive else None
        data["location"] = drive.location if drive else None
        result.append(data)
    db.close()
    return result


@router.get("/students/{student_id}/applications")
def get_student_applications(student_id: int, current_user=Depends(get_current_user)):
    db = SessionLocal()
    applications = db.query(Application).filter(Application.student_id == student_id).all()
    result = [application_dict(a) for a in applications]
    db.close()
    return result


@router.get("/placement-drives/{drive_id}/applications")
def get_drive_applications(drive_id: int, current_user=Depends(require_role("admin"))):
    db = SessionLocal()
    applications = db.query(Application).filter(Application.drive_id == drive_id).all()
    result = [application_dict(a) for a in applications]
    db.close()
    return result


@router.post("/applications")
def create_application(application: StudentApplicationCreate, current_user=Depends(require_role("student"))):
    db = SessionLocal()

    drive = db.query(PlacementDrive).filter(PlacementDrive.id == application.drive_id).first()
    if drive is None:
        db.close()
        raise HTTPException(status_code=404, detail="Placement drive not found")

    # The logged-in account owns the application. Never trust a student_id from the browser.
    student = db.query(Student).filter(Student.email == current_user.email).first()
    if student is None:
        student = Student(
            name=application.full_name,
            email=current_user.email,
            phone=application.phone,
            roll_no=application.roll_no,
            course=application.course,
            year=int(application.current_year) if application.current_year.isdigit() else None
        )
        db.add(student)
        db.flush()
    else:
        student.name = application.full_name
        student.phone = application.phone
        student.roll_no = application.roll_no
        student.course = application.course
        if application.current_year.isdigit():
            student.year = int(application.current_year)
        student.cgpa = application.cgpa
        student.tenth_gpa = application.tenth_gpa
        student.intermediate_percentage = application.intermediate_percentage
        student.backlogs = application.backlogs
        student.technical_skills = application.technical_skills

    existing_application = db.query(Application).filter(
        Application.student_id == student.id,
        Application.drive_id == application.drive_id
    ).first()
    if existing_application is not None:
        db.rollback()
        db.close()
        raise HTTPException(status_code=409, detail="You have already applied for this placement drive")

    new_application = Application(
        student_id=student.id,
        drive_id=application.drive_id,
        status="Applied",
        full_name=application.full_name,
        email=application.email,
        phone=application.phone,
        roll_no=application.roll_no,
        course=application.course,
        current_year=application.current_year,
        cgpa=application.cgpa,
        tenth_gpa=application.tenth_gpa,
        intermediate_percentage=application.intermediate_percentage,
        backlogs=application.backlogs,
        technical_skills=application.technical_skills,
        skill_progress=application.skill_progress
    )
    db.add(new_application)
    db.commit()
    db.refresh(new_application)
    db.close()
    return {"message": "Application submitted successfully", "application_id": new_application.id}


@router.put("/applications/{application_id}")
def update_application(application_id: int, application: AdminApplicationUpdate, current_user=Depends(require_role("admin"))):
    db = SessionLocal()
    existing_application = db.query(Application).filter(Application.id == application_id).first()
    if existing_application is None:
        db.close()
        return {"message": "Application not found"}
    duplicate_application = db.query(Application).filter(
        Application.student_id == application.student_id,
        Application.drive_id == application.drive_id,
        Application.id != application_id
    ).first()
    if duplicate_application is not None:
        db.close()
        return {"message": "Another application already exists for this student and placement drive"}
    existing_application.student_id = application.student_id
    existing_application.drive_id = application.drive_id
    existing_application.status = application.status
    db.commit()
    db.close()
    return {"message": "Application updated successfully"}


@router.patch("/applications/{application_id}/status")
def update_application_status(application_id: int, application: ApplicationStatusUpdate, current_user=Depends(require_role("admin"))):
    db = SessionLocal()
    existing_application = db.query(Application).filter(Application.id == application_id).first()
    if existing_application is None:
        db.close()
        return {"message": "Application not found"}
    existing_application.status = application.status
    db.commit()
    db.close()
    return {"message": "Application status updated successfully"}


@router.delete("/applications/{application_id}")
def delete_application(application_id: int, current_user=Depends(require_role("admin"))):
    db = SessionLocal()
    application = db.query(Application).filter(Application.id == application_id).first()
    if application is None:
        db.close()
        return {"message": "Application not found"}
    db.delete(application)
    db.commit()
    db.close()
    return {"message": "Application deleted successfully"}
