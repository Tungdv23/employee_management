from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict


class FaceEnrollRequest(BaseModel):
    employee_id: int
    embedding: List[float]
    snapshot: Optional[str] = None


class FaceCheckRequest(BaseModel):
    embedding: List[float]
    threshold: float = 0.8  # mặc định rộng tay hơn để giảm false reject
    type: str = "checkin"  # checkin | checkout
    employee_id: int | None = None  # nếu muốn chỉ so khớp với nhân viên cụ thể


class FaceStatus(BaseModel):
    registered: bool


class FaceMatchResult(BaseModel):
    employee_id: int
    distance: float
    matched: bool
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True)

