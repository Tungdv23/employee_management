from datetime import datetime
from math import sqrt
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.face_embedding import FaceEmbedding
from app.models.employee import Employee
from app.models.work_session import WorkSession
from app.schemas.face import (
    FaceEnrollRequest,
    FaceCheckRequest,
    FaceStatus,
    FaceMatchResult,
)
import json

router = APIRouter()


def to_float_list(values: List[float]) -> List[float]:
    return [float(x) for x in values]


def normalize(vec: List[float]) -> List[float]:
    norm = sum(x * x for x in vec) ** 0.5
    if norm == 0:
        return vec
    return [x / norm for x in vec]


def euclidean(a: List[float], b: List[float]) -> float:
    if not a or not b or len(a) != len(b):
        return float("inf")
    return sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))


@router.post("/enroll-face", response_model=FaceStatus)
def enroll_face(payload: FaceEnrollRequest, db: Session = Depends(get_db)):
    employee = db.query(Employee).filter(Employee.id == payload.employee_id).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    embedding_json = json.dumps(normalize(to_float_list(payload.embedding)))
    existing = (
        db.query(FaceEmbedding)
        .filter(FaceEmbedding.employee_id == payload.employee_id)
        .first()
    )
    if existing:
        existing.embedding = embedding_json
        existing.snapshot = payload.snapshot
    else:
        db.add(
            FaceEmbedding(
                employee_id=payload.employee_id,
                embedding=embedding_json,
                snapshot=payload.snapshot,
            )
        )
    db.commit()
    return FaceStatus(registered=True)


@router.get("/employees/{employee_id}/face", response_model=FaceStatus)
def check_face(employee_id: int, db: Session = Depends(get_db)):
    exists = (
        db.query(FaceEmbedding)
        .filter(FaceEmbedding.employee_id == employee_id)
        .first()
    )
    return FaceStatus(registered=bool(exists))


@router.post("/checkin", response_model=FaceMatchResult)
def checkin(payload: FaceCheckRequest, db: Session = Depends(get_db)):
    query = db.query(FaceEmbedding)
    if payload.employee_id is not None:
        query = query.filter(FaceEmbedding.employee_id == payload.employee_id)
    embeddings = query.all()
    if not embeddings:
        raise HTTPException(status_code=404, detail="No embeddings registered")

    query_vec = normalize(to_float_list(payload.embedding))
    best = None
    for item in embeddings:
        try:
            vec = json.loads(item.embedding)
        except Exception:
            continue
        vec = normalize(to_float_list(vec))
        if len(vec) != len(query_vec):
            continue
        dist = euclidean(query_vec, vec)
        if best is None or dist < best[1]:
            best = (item.employee_id, dist)

    if best is None:
        raise HTTPException(status_code=400, detail="No comparable embeddings")

    employee_id, distance = best
    matched = distance <= payload.threshold
    now = datetime.utcnow()

    if matched:
        if payload.type == "checkin":
            session = WorkSession(
                employee_id=employee_id, checkin=now, checkout=now
            )
            db.add(session)
        else:  # checkout
            session = (
                db.query(WorkSession)
                .filter(WorkSession.employee_id == employee_id)
                .order_by(WorkSession.checkin.desc())
                .first()
            )
            if session:
                session.checkout = now
        db.commit()

    return FaceMatchResult(
        employee_id=employee_id,
        distance=distance,
        matched=matched,
        timestamp=now,
    )

