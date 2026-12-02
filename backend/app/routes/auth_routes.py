from fastapi import APIRouter
from pydantic import BaseModel

from database import SessionLocal
from models import User
from .auth import (
    hash_password,
    verify_password,
    create_access_token
)


router = APIRouter()


ALLOWED_ROLES = {
    "student",
    "company",
    "admin"
}


class RegisterRequest(BaseModel):
    email: str
    password: str
    role: str


class LoginRequest(BaseModel):
    email: str
    password: str


@router.post("/register")
def register_user(user: RegisterRequest):
    db = SessionLocal()

    if user.role not in ALLOWED_ROLES:
        db.close()
        return {
            "message": "Invalid role",
            "allowed_roles": list(ALLOWED_ROLES)
        }

    existing_user = db.query(User).filter(
        User.email == user.email
    ).first()

    if existing_user is not None:
        db.close()
        return {
            "message": "Email already registered"
        }

    hashed_password = hash_password(user.password)

    new_user = User(
        email=user.email,
        password=hashed_password,
        role=user.role
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    db.close()

    return {
        "message": "User registered successfully",
        "user_id": new_user.id,
        "email": new_user.email,
        "role": new_user.role
    }


@router.post("/login")
def login_user(user: LoginRequest):
    db = SessionLocal()

    existing_user = db.query(User).filter(
        User.email == user.email
    ).first()

    if existing_user is None:
        db.close()
        return {
            "message": "Invalid email or password"
        }

    password_valid = verify_password(
        user.password,
        existing_user.password
    )

    if not password_valid:
        db.close()
        return {
            "message": "Invalid email or password"
        }

    access_token = create_access_token({
        "user_id": existing_user.id,
        "email": existing_user.email,
        "role": existing_user.role
    })

    db.close()

    return {
        "message": "Login successful",
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": existing_user.id,
        "email": existing_user.email,
        "role": existing_user.role
    }