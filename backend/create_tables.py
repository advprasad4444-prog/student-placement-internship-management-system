from database import engine, Base
from models import User, Student, Company, PlacementDrive, Application


Base.metadata.drop_all(bind=engine)
Base.metadata.create_all(bind=engine)


print("All tables recreated successfully")