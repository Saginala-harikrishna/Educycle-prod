
import uuid
from pydantic import BaseModel, ConfigDict


class CollegeResponse(BaseModel):
    id: uuid.UUID
    name: str
    short_name: str | None
    city: str
    state: str

    model_config = ConfigDict(from_attributes=True)
