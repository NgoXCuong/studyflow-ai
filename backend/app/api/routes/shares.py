import secrets
import string
from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select

from app.api.dependencies import CurrentUser, Database, require_same_origin
from app.models.auth import User
from app.models.quizzes import Quiz, QuizQuestion
from app.models.shares import SharedItem
from app.models.study_materials import StudyMaterial

router = APIRouter(prefix="/shares", tags=["shares"])
ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _generate_code(db) -> str:
    for _ in range(12):
        code = "SF-" + "".join(secrets.choice(ALPHABET) for _ in range(6))
        if db.scalar(select(SharedItem.id).where(SharedItem.code == code)) is None:
            return code
    raise HTTPException(500, "Không thể tạo mã chia sẻ duy nhất, vui lòng thử lại.")


class ShareCreateInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: Literal["flashcards", "mindmap", "quiz"]
    resource_id: UUID


class ShareCreatedOutput(BaseModel):
    code: str
    kind: Literal["flashcards", "mindmap", "quiz"]
    title: str
    owner_name: str
    created_at: datetime


class ShareDetailOutput(ShareCreatedOutput):
    payload: dict[str, Any]


@router.post(
    "",
    response_model=ShareCreatedOutput,
    status_code=201,
    dependencies=[Depends(require_same_origin)],
)
def create_share(data: ShareCreateInput, user: CurrentUser, db: Database):
    title = ""
    payload: dict[str, Any] = {}

    if data.kind in ("flashcards", "mindmap"):
        material = db.scalar(
            select(StudyMaterial).where(
                StudyMaterial.id == data.resource_id,
                StudyMaterial.owner_id == user.id,
                StudyMaterial.kind == data.kind,
            )
        )
        if material is None:
            raise HTTPException(404, "Không tìm thấy học liệu để chia sẻ.")
        title = material.title
        content = material.content or {}
        if data.kind == "flashcards":
            cards = [
                {
                    "front": c.get("front", ""),
                    "back": c.get("back", ""),
                    "excerpt": c.get("excerpt"),
                }
                for c in content.get("cards", [])
            ]
            if not cards:
                raise HTTPException(422, "Bộ Flashcard chưa có thẻ nào.")
            payload = {"cards": cards}
        else:
            nodes = [
                {
                    "id": n.get("id", ""),
                    "parent_id": n.get("parent_id"),
                    "label": n.get("label", ""),
                    "note": n.get("note", ""),
                    "excerpt": n.get("excerpt"),
                }
                for n in content.get("nodes", [])
            ]
            if not nodes:
                raise HTTPException(422, "Sơ đồ tư duy chưa có nhánh nào.")
            payload = {"nodes": nodes}
    else:
        quiz = db.scalar(
            select(Quiz).where(Quiz.id == data.resource_id, Quiz.owner_id == user.id)
        )
        if quiz is None:
            raise HTTPException(404, "Không tìm thấy bộ Quiz để chia sẻ.")
        questions = db.scalars(
            select(QuizQuestion)
            .where(QuizQuestion.quiz_id == quiz.id)
            .order_by(QuizQuestion.position)
        ).all()
        if not questions:
            raise HTTPException(422, "Bộ Quiz chưa có câu hỏi nào.")
        title = quiz.title
        payload = {
            "difficulty": quiz.difficulty,
            "questions": [
                {
                    "id": str(q.id),
                    "question": q.question,
                    "choices": list(q.choices),
                    "correct_index": q.correct_index,
                    "explanation": q.explanation,
                    "topic": q.topic,
                }
                for q in questions
            ],
        }

    item = SharedItem(
        code=_generate_code(db),
        kind=data.kind,
        owner_id=user.id,
        title=title,
        payload=payload,
    )
    db.add(item)
    db.flush()
    return {
        "code": item.code,
        "kind": item.kind,
        "title": item.title,
        "owner_name": user.full_name,
        "created_at": item.created_at,
    }


@router.get("/{code}", response_model=ShareDetailOutput)
def read_share(code: str, db: Database):
    normalized = code.strip().upper()
    row = db.execute(
        select(SharedItem, User.full_name)
        .join(User, User.id == SharedItem.owner_id)
        .where(SharedItem.code == normalized)
    ).first()
    if row is None:
        raise HTTPException(404, "Mã chia sẻ không tồn tại hoặc đã hết hạn.")
    item, owner_name = row
    return {
        "code": item.code,
        "kind": item.kind,
        "title": item.title,
        "owner_name": owner_name,
        "payload": item.payload,
        "created_at": item.created_at,
    }
