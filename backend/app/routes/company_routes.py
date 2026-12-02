from fastapi import APIRouter, Depends
from pydantic import BaseModel

from database import SessionLocal
from models import Company
from .security import require_role


router = APIRouter()


class CompanyCreate(BaseModel):
    name: str
    email: str
    phone: str | None = None
    location: str | None = None


@router.get("/companies")
def get_companies(
    current_user=Depends(require_role("admin"))
):
    db = SessionLocal()

    companies = db.query(Company).all()

    result = []

    for company in companies:
        result.append({
            "id": company.id,
            "name": company.name,
            "email": company.email,
            "phone": company.phone,
            "location": company.location
        })

    db.close()

    return result


@router.post("/companies")
def create_company(
    company: CompanyCreate,
    current_user=Depends(require_role("admin"))
):
    db = SessionLocal()

    existing_company = db.query(Company).filter(
        Company.email == company.email
    ).first()

    if existing_company:
        db.close()
        return {
            "message": "Email already exists"
        }

    new_company = Company(
        name=company.name,
        email=company.email,
        phone=company.phone,
        location=company.location
    )

    db.add(new_company)
    db.commit()
    db.refresh(new_company)

    db.close()

    return {
        "message": "Company created successfully",
        "company_id": new_company.id
    }


@router.put("/companies/{company_id}")
def update_company(
    company_id: int,
    company: CompanyCreate,
    current_user=Depends(require_role("admin"))
):
    db = SessionLocal()

    existing_company = db.query(Company).filter(
        Company.id == company_id
    ).first()

    if existing_company is None:
        db.close()
        return {
            "message": "Company not found"
        }

    existing_company.name = company.name
    existing_company.email = company.email
    existing_company.phone = company.phone
    existing_company.location = company.location

    db.commit()

    db.close()

    return {
        "message": "Company updated successfully"
    }


@router.delete("/companies/{company_id}")
def delete_company(
    company_id: int,
    current_user=Depends(require_role("admin"))
):
    db = SessionLocal()

    company = db.query(Company).filter(
        Company.id == company_id
    ).first()

    if company is None:
        db.close()
        return {
            "message": "Company not found"
        }

    db.delete(company)
    db.commit()

    db.close()

    return {
        "message": "Company deleted successfully"
    }