"""add_plan_modal_dismissed_at_to_users

Revision ID: b7c2e1f4a901
Revises: fa19c181ce75
Create Date: 2026-12-23 01:05:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'b7c2e1f4a901'
down_revision: Union[str, None] = 'fa19c181ce75'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'users',
        sa.Column('plan_modal_dismissed_at', sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column('users', 'plan_modal_dismissed_at')
