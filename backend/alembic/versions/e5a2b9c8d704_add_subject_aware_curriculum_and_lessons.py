"""add_subject_aware_curriculum_and_lessons

Revision ID: e5a2b9c8d704
Revises: d9e3f1a7c403
Create Date: 2026-12-23 02:10:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'e5a2b9c8d704'
down_revision: Union[str, None] = 'd9e3f1a7c403'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'learning_spaces',
        sa.Column('goal_analysis', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )
    op.add_column(
        'learning_spaces',
        sa.Column('curriculum', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )
    op.add_column(
        'learning_spaces',
        sa.Column('learning_path', postgresql.JSONB(astext_type=sa.Text()), server_default='{}', nullable=False),
    )
    op.add_column(
        'learning_spaces',
        sa.Column('selected_track_id', sa.String(length=128), nullable=True),
    )
    op.add_column(
        'learning_spaces',
        sa.Column('curriculum_version', sa.Integer(), server_default='1', nullable=False),
    )

    op.create_table(
        'topic_lessons',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('space_id', sa.UUID(), nullable=False),
        sa.Column('topic_id', sa.String(length=128), nullable=False),
        sa.Column('lesson_data', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('source_type', sa.String(length=32), server_default='ai-generated', nullable=False),
        sa.Column('quality_checks', postgresql.JSONB(astext_type=sa.Text()), server_default='[]', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['space_id'], ['learning_spaces.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('user_id', 'space_id', 'topic_id', name='uq_topic_lesson_user_space_topic'),
    )
    op.create_index('ix_topic_lessons_user_id', 'topic_lessons', ['user_id'], unique=False)
    op.create_index('ix_topic_lessons_space_id', 'topic_lessons', ['space_id'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_topic_lessons_space_id', table_name='topic_lessons')
    op.drop_index('ix_topic_lessons_user_id', table_name='topic_lessons')
    op.drop_table('topic_lessons')
    op.drop_column('learning_spaces', 'curriculum_version')
    op.drop_column('learning_spaces', 'selected_track_id')
    op.drop_column('learning_spaces', 'learning_path')
    op.drop_column('learning_spaces', 'curriculum')
    op.drop_column('learning_spaces', 'goal_analysis')
