"""expand AI usage accounting for real provider metadata and quota reports

Revision ID: f73b1c8d9a10
Revises: c4d8f2a1b602
Create Date: 2026-12-23
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "f73b1c8d9a10"
down_revision: Union[str, None] = "e5a2b9c8d704"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("ai_usage", sa.Column("provider", sa.String(64), server_default="google-gemini", nullable=False))
    op.add_column("ai_usage", sa.Column("learning_space_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("ai_usage", sa.Column("learning_space_title", sa.String(200), nullable=True))
    op.add_column("ai_usage", sa.Column("request_id", sa.String(64), nullable=True))
    op.add_column("ai_usage", sa.Column("prompt_fingerprint", sa.String(64), nullable=True))
    op.add_column("ai_usage", sa.Column("status", sa.String(24), server_default="success", nullable=False))
    op.add_column("ai_usage", sa.Column("usage_available", sa.Boolean(), server_default=sa.text("false"), nullable=False))
    op.add_column("ai_usage", sa.Column("error_message", sa.Text(), nullable=True))
    op.add_column("ai_usage", sa.Column("usage_metadata", postgresql.JSONB(), server_default=sa.text("'{}'::jsonb"), nullable=False))
    op.execute("UPDATE ai_usage SET status = CASE WHEN outcome = 'success' THEN 'success' ELSE 'error' END, usage_available = total_tokens IS NOT NULL")
    op.create_index("ix_ai_usage_user_created", "ai_usage", ["user_id", "created_at"], unique=False)
    op.create_index("ix_ai_usage_provider_model_created", "ai_usage", ["provider", "model", "created_at"], unique=False)
    op.create_index("ix_ai_usage_user_fingerprint_created", "ai_usage", ["user_id", "prompt_fingerprint", "created_at"], unique=False)
    op.create_unique_constraint("uq_ai_usage_request_id", "ai_usage", ["request_id"])


def downgrade() -> None:
    op.drop_constraint("uq_ai_usage_request_id", "ai_usage", type_="unique")
    op.drop_index("ix_ai_usage_user_fingerprint_created", table_name="ai_usage")
    op.drop_index("ix_ai_usage_provider_model_created", table_name="ai_usage")
    op.drop_index("ix_ai_usage_user_created", table_name="ai_usage")
    op.drop_column("ai_usage", "usage_metadata")
    op.drop_column("ai_usage", "error_message")
    op.drop_column("ai_usage", "usage_available")
    op.drop_column("ai_usage", "status")
    op.drop_column("ai_usage", "request_id")
    op.drop_column("ai_usage", "prompt_fingerprint")
    op.drop_column("ai_usage", "learning_space_title")
    op.drop_column("ai_usage", "learning_space_id")
    op.drop_column("ai_usage", "provider")
