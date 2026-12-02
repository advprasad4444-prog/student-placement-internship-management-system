from sqlalchemy import Column, Integer, String, ForeignKey
from sqlalchemy.orm import relationship
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(100), unique=True, nullable=False)
    password = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False)


class Student(Base):
    __tablename__ = "students"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(100), unique=True, nullable=False)
    phone = Column(String(15))
    roll_no = Column(String(30), unique=True, nullable=False)
    course = Column(String(100))
    year = Column(Integer)
    cgpa = Column(String(50))
    tenth_gpa = Column(String(50))
    intermediate_percentage = Column(String(50))
    backlogs = Column(Integer, default=0)
    technical_skills = Column(String(500))

    applications = relationship(
        "Application",
        back_populates="student"
    )


class Company(Base):
    __tablename__ = "companies"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(100), unique=True, nullable=False)
    phone = Column(String(15))
    location = Column(String(100))


class PlacementDrive(Base):
    __tablename__ = "placement_drives"

    id = Column(Integer, primary_key=True, index=True)
    company_name = Column(String(100), nullable=False)
    job_role = Column(String(100), nullable=False)
    package = Column(String(50))
    location = Column(String(100))
    eligibility = Column(String(200))
    required_branch = Column(String(100))
    required_skills = Column(String(500))
    min_skill_progress = Column(String(20))
    min_cgpa = Column(String(20))
    max_backlogs = Column(Integer)

    applications = relationship(
        "Application",
        back_populates="drive"
    )


class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)

    student_id = Column(
        Integer,
        ForeignKey("students.id"),
        nullable=False
    )

    drive_id = Column(
        Integer,
        ForeignKey("placement_drives.id"),
        nullable=False
    )

    status = Column(String(50), default="Applied")

    # Student details captured at the time of applying.
    # Keeping these on the application preserves what the student submitted
    # even if their profile is updated later.
    full_name = Column(String(100))
    email = Column(String(100))
    phone = Column(String(15))
    roll_no = Column(String(30))
    course = Column(String(100))
    current_year = Column(String(50))
    cgpa = Column(String(50))
    tenth_gpa = Column(String(50))
    intermediate_percentage = Column(String(50))
    backlogs = Column(Integer)
    technical_skills = Column(String(500))
    skill_progress = Column(String(500))

    student = relationship(
        "Student",
        back_populates="applications"
    )

    drive = relationship(
        "PlacementDrive",
        back_populates="applications"
    )