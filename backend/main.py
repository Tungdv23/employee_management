from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1 import departments, positions, employees, work_sessions, salaries, face

app = FastAPI()

# CORS cho frontend (vite dev 5173, có thể thêm origin khác nếu cần)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5173",
        "http://localhost:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Đăng ký các router
app.include_router(departments.router, prefix="/api/v1/departments", tags=["Departments"])
app.include_router(positions.router, prefix="/api/v1/positions", tags=["Positions"])
app.include_router(employees.router, prefix="/api/v1/employees", tags=["Employees"])
app.include_router(work_sessions.router, prefix="/api/v1/work_sessions", tags=["Work Sessions"])
app.include_router(salaries.router, prefix="/api/v1/salaries", tags=["Salaries"])
app.include_router(face.router, prefix="/api/v1", tags=["Face Attendance"])
