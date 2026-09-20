from __future__ import annotations

from pydantic import BaseModel


class Message(BaseModel):
    message: str


class PaginatedMeta(BaseModel):
    page: int
    limit: int
    total: int
    pages: int


class PaginatedResponse(BaseModel):
    items: list
    meta: PaginatedMeta