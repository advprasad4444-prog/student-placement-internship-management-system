from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from database import SessionLocal
from models import PlacementDrive, Company, Student, Application
from .security import get_current_user, require_role

router = APIRouter()


class PlacementDriveCreate(BaseModel):
    company_name: str | None = None
    job_role: str
    package: str | None = None
    location: str | None = None
    eligibility: str | None = None
    required_branch: str | None = None
    required_skills: str | None = None
    min_skill_progress: str | None = None
    min_cgpa: str | None = None
    max_backlogs: int | None = None


def drive_dict(drive):
    return {
        "id": drive.id, "company_name": drive.company_name,
        "job_role": drive.job_role, "package": drive.package,
        "location": drive.location, "eligibility": drive.eligibility,
        "required_branch": drive.required_branch,
        "required_skills": drive.required_skills,
        "min_skill_progress": drive.min_skill_progress,
        "min_cgpa": drive.min_cgpa,
        "max_backlogs": drive.max_backlogs
    }


def number(value):
    try:
        return float(str(value).replace('%','').strip())
    except (TypeError, ValueError):
        return None


def parse_skills(value):
    result = {}
    for part in str(value or '').replace(';', ',').split(','):
        part = part.strip()
        if not part:
            continue
        if ':' in part:
            name, score = part.rsplit(':', 1)
        elif '(' in part and '%' in part:
            name, score = part.rsplit('(', 1)
            score = score.replace(')','').replace('%','')
        else:
            name, score = part, '100'
        n = number(score)
        if n is not None:
            result[name.strip().lower()] = n
    return result


def student_snapshot(db, student):
    latest = db.query(Application).filter(Application.student_id == student.id).order_by(Application.id.desc()).first()
    return {
        "id": student.id, "name": student.name, "email": student.email, "phone": student.phone,
        "roll_no": student.roll_no, "course": student.course, "year": student.year,
        "cgpa": student.cgpa or (latest.cgpa if latest else None),
        "tenth_gpa": student.tenth_gpa or (latest.tenth_gpa if latest else None),
        "intermediate_percentage": student.intermediate_percentage or (latest.intermediate_percentage if latest else None),
        "backlogs": student.backlogs if student.backlogs is not None else (latest.backlogs if latest else 0),
        "technical_skills": student.technical_skills or (latest.technical_skills if latest else ''),
        "skill_progress": latest.skill_progress if latest else ''
    }


def matches(drive, student_data):
    branch = (drive.required_branch or '').strip().lower()
    course = (student_data.get('course') or '').strip().lower()
    if branch and branch not in course:
        return False
    cgpa = number(student_data.get('cgpa'))
    min_cgpa = number(drive.min_cgpa)
    if min_cgpa is not None and (cgpa is None or cgpa < min_cgpa):
        return False
    backlogs = student_data.get('backlogs') if student_data.get('backlogs') is not None else 0
    if drive.max_backlogs is not None and backlogs > drive.max_backlogs:
        return False
    required = [x.strip().lower() for x in str(drive.required_skills or '').replace(';', ',').split(',') if x.strip()]
    skills = parse_skills(student_data.get('technical_skills'))
    skills.update(parse_skills(student_data.get('skill_progress')))
    minimum = number(drive.min_skill_progress) or 0
    for req in required:
        found = next((score for name, score in skills.items() if req in name or name in req), None)
        if found is None or found < minimum:
            return False
    return True


@router.get('/placement-drives')
def get_placement_drives(current_user=Depends(get_current_user)):
    db = SessionLocal(); drives = db.query(PlacementDrive).all(); result = [drive_dict(d) for d in drives]; db.close(); return result


@router.get('/placement-drives/{drive_id}')
def get_placement_drive(drive_id: int, current_user=Depends(get_current_user)):
    db = SessionLocal(); drive = db.query(PlacementDrive).filter(PlacementDrive.id == drive_id).first()
    if not drive:
        db.close(); raise HTTPException(status_code=404, detail='Placement drive not found')
    result = drive_dict(drive); db.close(); return result


@router.get('/company/placement-drives')
def get_company_placement_drives(current_user=Depends(require_role('company'))):
    db = SessionLocal(); company = db.query(Company).filter(Company.email == current_user.email).first()
    if not company:
        db.close(); return {'message': 'Company profile not found', 'drives': []}
    drives = db.query(PlacementDrive).filter(PlacementDrive.company_name == company.name).all()
    result = [drive_dict(d) for d in drives]
    data = {'company': {'id': company.id, 'name': company.name, 'email': company.email, 'phone': company.phone, 'location': company.location}, 'drives': result}
    db.close(); return data


@router.post('/company/placement-drives')
def create_company_placement_drive(drive: PlacementDriveCreate, current_user=Depends(require_role('company'))):
    db = SessionLocal(); company = db.query(Company).filter(Company.email == current_user.email).first()
    if not company:
        db.close(); raise HTTPException(status_code=404, detail='Company profile not found')
    new_drive = PlacementDrive(company_name=company.name, job_role=drive.job_role, package=drive.package, location=drive.location, eligibility=drive.eligibility, required_branch=drive.required_branch, required_skills=drive.required_skills, min_skill_progress=drive.min_skill_progress, min_cgpa=drive.min_cgpa, max_backlogs=drive.max_backlogs)
    db.add(new_drive); db.commit(); db.refresh(new_drive); result = {'message': 'Placement drive created successfully', 'drive': drive_dict(new_drive)}; db.close(); return result


@router.get('/company/placement-drives/{drive_id}/matching-students')
def get_matching_students(drive_id: int, current_user=Depends(require_role('company'))):
    db = SessionLocal(); company = db.query(Company).filter(Company.email == current_user.email).first(); drive = db.query(PlacementDrive).filter(PlacementDrive.id == drive_id).first()
    if not company or not drive or drive.company_name != company.name:
        db.close(); raise HTTPException(status_code=404, detail='Placement drive not found')
    students = []
    for student in db.query(Student).all():
        data = student_snapshot(db, student)
        if matches(drive, data):
            applied = db.query(Application).filter(Application.student_id == student.id, Application.drive_id == drive.id).first()
            data['applied'] = applied is not None
            data['application_status'] = applied.status if applied else None
            students.append(data)
    db.close(); return {'drive': drive_dict(drive), 'students': students}


@router.post('/placement-drives')
def create_placement_drive(drive: PlacementDriveCreate, current_user=Depends(require_role('admin'))):
    db = SessionLocal(); new_drive = PlacementDrive(company_name=drive.company_name or '', job_role=drive.job_role, package=drive.package, location=drive.location, eligibility=drive.eligibility, required_branch=drive.required_branch, required_skills=drive.required_skills, min_skill_progress=drive.min_skill_progress, min_cgpa=drive.min_cgpa, max_backlogs=drive.max_backlogs); db.add(new_drive); db.commit(); db.refresh(new_drive); result = {'message': 'Placement drive created successfully', 'drive_id': new_drive.id}; db.close(); return result


@router.put('/placement-drives/{drive_id}')
def update_placement_drive(drive_id: int, drive: PlacementDriveCreate, current_user=Depends(require_role('admin'))):
    db = SessionLocal(); existing = db.query(PlacementDrive).filter(PlacementDrive.id == drive_id).first()
    if not existing:
        db.close(); return {'message': 'Placement drive not found'}
    for field in ['company_name','job_role','package','location','eligibility','required_branch','required_skills','min_skill_progress','min_cgpa','max_backlogs']:
        setattr(existing, field, getattr(drive, field) if getattr(drive, field) is not None else ('' if field == 'company_name' else None))
    db.commit(); db.close(); return {'message': 'Placement drive updated successfully'}


@router.delete('/placement-drives/{drive_id}')
def delete_placement_drive(drive_id: int, current_user=Depends(require_role('admin'))):
    db = SessionLocal(); drive = db.query(PlacementDrive).filter(PlacementDrive.id == drive_id).first()
    if not drive:
        db.close(); return {'message': 'Placement drive not found'}
    db.delete(drive); db.commit(); db.close(); return {'message': 'Placement drive deleted successfully'}
