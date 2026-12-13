"""Public share codes for flashcards, mindmaps, and quizzes."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

revision = "0013_shared_items"
down_revision = "0012_study_materials"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "shared_items",
        sa.Column("id", sa.Uuid(), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("code", sa.Text(), nullable=False, unique=True),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("owner_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("payload", JSONB(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("kind IN ('flashcards','mindmap','quiz')"),
        sa.CheckConstraint("btrim(code) <> ''"),
        sa.CheckConstraint("btrim(title) <> ''"),
    )
    op.create_index("shared_items_owner_idx", "shared_items", ["owner_id"])


def downgrade():
    op.drop_table("shared_items")
